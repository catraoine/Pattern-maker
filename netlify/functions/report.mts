// POST: the app's report beacon, sent once when a visit ends or the tab is hidden (anonymous daily counts, and crash
// reports with no measurements, names or photos). Kept in the "reports" Netlify Blobs store: daily totals under
// day/<date>, crash reports under crash/<date>/. No IP address or per-person id is stored.
// GET with the key in the x-stats-key header: the owner's read-out of the daily totals, recent crash reports, sign-ups and every fit report sent, as
// JSON, with the latest notes from Help & feedback (a note's screenshot comes back for &shot=<its shot key>, with the key sent in the header). Add &download=1
// to save it as a dated file (the weekly backup of the fit evidence). Needs STATS_KEY set in
// Netlify (Site configuration > Environment variables); without it the read-out is refused.
import { createHash, randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { blobCounts } from '../../src/server/blobCounts';
import { tokenIsOwner } from '../../src/server/owner';
import { alertCrashes } from '../../src/server/crashAlert';
import { shotBytes, type StoredNote } from '../../src/server/notes';
import { addBeacon, checkBeacon, byLanguage, funnel, keyMatches, lastDays, updateDay, type DayStore, type DayTotals, type StoredCrash } from '../../src/server/reports';
import { confirmedAccounts, referrers } from '../../src/server/referral';

// Provided by the Netlify runtime.
declare const Netlify: { env: { get(name: string): string | undefined } };

const reports = () => getStore({ name: 'reports', consistency: 'strong' });

const blobDays = (): DayStore => {
  const store = reports();
  return {
    read: async (key) => {
      const r = await store.getWithMetadata(key, { type: 'json' });
      return r ? { value: r.data as DayTotals, etag: r.etag } : null;
    },
    write: async (key, value, etag) => (await store.setJSON(key, value, etag ? { onlyIfMatch: etag } : { onlyIfNew: true })).modified,
  };
};

// Same-day crash emails (Cat's "apply", Nov 21): to CRASH_ALERT_TO, or else the inbox tester emails are copied to.
// Without RESEND_API_KEY or an address nothing is sent. A send that fails is only logged, after the report is stored,
// and is tried again with the next crash; the email service gets 10 seconds, so a stuck one can't hold reports open.
async function emailCrashes(crashes: StoredCrash[], day: string) {
  const key = Netlify.env.get('RESEND_API_KEY')?.trim();
  const to = (Netlify.env.get('CRASH_ALERT_TO') || Netlify.env.get('TESTER_MAIL_COPY_TO'))?.trim();
  if (!key || !to) return;
  try {
    await alertCrashes(crashes, day, blobCounts('crash-alerts'), async (mail) => {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(mail),
        signal: AbortSignal.timeout(10_000),
      });
      // Only the status: the service's reply could hold the address, which is never logged.
      if (!res.ok) throw new Error(`email service answered ${res.status}`);
    }, to);
  } catch (e) {
    console.error('crash email not sent', e instanceof Error ? e.message : e);
  }
}

async function record(text: string) {
  const beacon = checkBeacon(text);
  if (!beacon) return new Response(null, { status: 400 });
  const at = new Date().toISOString();
  const day = at.slice(0, 10);
  try {
    const crashes = await updateDay(blobDays(), `day/${day}`, (d) => {
      const r = addBeacon(d, beacon, at);
      return { day: r.day, extra: r.crashes };
    });
    const store = reports();
    const time = at.slice(11, 19).replace(/:/g, '');
    await Promise.all((crashes ?? []).map((c) => store.setJSON(`crash/${day}/${time}-${randomUUID().slice(0, 8)}`, c)));
    if (crashes?.length) await emailCrashes(crashes, day);
  } catch (e) {
    // Reports are best effort: the visitor never waits on them or sees a failure.
    console.error('report not stored', e);
  }
  return new Response(null, { status: 204 });
}

// Read-out requests a day from one address (security pass, Dec 23). The read-out holds every sign-up's email, so a key
// mustn't be guessable by trying. Every try is counted before the key is checked, so guesses sent all at once can't
// slip past; 200 leaves plenty for the owner's scripts and screenshots.
const READS = 200;

async function readOut(url: URL, headers: Headers, ip: string | undefined) {
  const expected = Netlify.env.get('STATS_KEY');
  if (!expected) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 });
  // Counted by a hash of the address, so no address is stored. Fails closed: if the counter can't be reached, no key
  // is checked.
  const visitor = `${new Date().toISOString().slice(0, 10)}/visitor/${createHash('sha256').update(ip ?? 'unknown').digest('hex').slice(0, 24)}`;
  try {
    if (!(await blobCounts('stats-key-limits').take(visitor, READS))) return Response.json({ ok: false, error: 'limit_reached' }, { status: 429 });
  } catch (e) {
    console.error('stats key limit failed', e);
    return Response.json({ ok: false, error: 'busy' }, { status: 503 });
  }
  // The key comes only in the x-stats-key header, never in the address (coding rule 8): an address stays in browser
  // history and server logs. A key in the address is turned away without being checked (security pass, Dec 23).
  if (url.searchParams.has('key')) return Response.json({ ok: false, error: 'key_in_header' }, { status: 401 });
  // Or the owner's own sign-in token, from the read-out button in Your account's Owner view: her email, confirmed by
  // Supabase, on OWNER_EMAILS. So she can still open it from a browser without the key ever being typed there.
  const token = headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const owner = !headers.get('x-stats-key') && token ? await tokenIsOwner(token, Netlify.env.get('SUPABASE_URL') ?? Netlify.env.get('VITE_SUPABASE_URL'), Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Netlify.env.get('VITE_SUPABASE_ANON_KEY'), Netlify.env.get('OWNER_EMAILS')) : false;
  if (!owner && !keyMatches(headers.get('x-stats-key'), expected)) return Response.json({ ok: false, error: 'wrong_key' }, { status: 401 });

  const store = reports();
  // One note's screenshot, as a picture. Only with the key in the x-stats-key header, never in the address (coding
  // rule 8): a picture opened by address would leave the key in browser history.
  const shot = url.searchParams.get('shot');
  if (shot) {
    if (!headers.get('x-stats-key')) return Response.json({ ok: false, error: 'key_in_header' }, { status: 401 });
    const data = /^note-shot\/[\w/-]+$/.test(shot) ? await store.get(shot, { type: 'text' }) : null;
    return data ? new Response(shotBytes(data), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }) : new Response(null, { status: 404 });
  }

  const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 30));
  const signupStore = getStore({ name: 'signups', consistency: 'strong' });
  const totals = await Promise.all(
    lastDays(new Date(), days).map(async (day) => ({ day, totals: (await store.get(`day/${day}`, { type: 'json' })) as DayTotals | null })),
  );
  const crashKeys = (await store.list({ prefix: 'crash/' })).blobs
    .map((b) => b.key)
    .sort()
    .reverse()
    .slice(0, 100);
  const crashes = (await Promise.all(crashKeys.map((k) => store.get(k, { type: 'json' })))) as StoredCrash[];
  const noteKeys = (await store.list({ prefix: 'note/' })).blobs
    .map((b) => b.key)
    .sort()
    .reverse()
    .slice(0, 200);
  const notes = (await Promise.all(noteKeys.map((k) => store.get(k, { type: 'json' })))) as StoredNote[];
  const signups = async (prefix: string) => Promise.all((await signupStore.list({ prefix })).blobs.map((b) => signupStore.get(b.key, { type: 'json' })));
  const [testers, news, interest] = await Promise.all([signups('tester/'), signups('news/'), signups('interest/')]);
  const fitStore = getStore('fit-feedback');
  const fitReports = await Promise.all((await fitStore.list()).blobs.map((b) => fitStore.get(b.key, { type: 'json' })));

  const days_ = totals.flatMap(({ day, totals: t }) => (t ? [{ day, ...t }] : []));
  return Response.json(
    {
      ok: true,
      // The four numbers the plan watches weekly (sign-ups by source, printed, fit reported, paid), over these days.
      funnel: funnel(days_),
      days: days_,
      crashes,
      // Notes from Help & feedback, newest first.
      notes,
      // Which language waitlist sign-ups sew in, so the first translation follows them.
      newsByLanguage: byLanguage(news),
      // Who brought friends through their own link, most first: two or more get their Founding invite first (Dec 7).
      // Only friends who have since signed in with that email count towards the free year (a made-up address can't sign in).
      referrers: referrers(news, await confirmedAccounts(Netlify.env.get('SUPABASE_URL') ?? Netlify.env.get('VITE_SUPABASE_URL'), Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY'))),
      signups: { testers, news, interest },
      fitReports,
    },
    { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...(url.searchParams.has('download') ? { 'Content-Disposition': `attachment; filename="maison-trace-backup-${new Date().toISOString().slice(0, 10)}.json"` } : {}) } },
  );
}

export default async (req: Request, context: { ip?: string } = {}) => {
  if (req.method === 'POST') return record(await req.text());
  if (req.method === 'GET') return readOut(new URL(req.url), req.headers, context.ip);
  return new Response('Method not allowed', { status: 405 });
};

// Netlify turns away more than 30 requests a minute from one address before the function starts (security pass,
// Dec 23). The app sends one beacon when a visit ends or the tab is hidden, so real visitors never come near it, but a
// script can no longer flood the daily counts behind the weekly numbers.
export const config = { rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
