// POST a photo (base64 JSON), get back the closest skirt style options. Needs ANTHROPIC_API_KEY set in
// Netlify: Site configuration > Environment variables.
import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { blobCounts } from '../../src/server/blobCounts';
import { analyzeBack, analyzePhoto, checkDrawing, checkPhoto, missingKeys, type AnalyzeInput, type CheckInput, type Tokens } from '../../src/photo/analyze';
import { FIT_FLAG_CAPS, readFitPhotos } from '../../src/photo/fitFlags';
import { TESTER_CAPS, TESTER_POOL, isTesterCode, takeAllowance, type Allowance } from '../../src/photo/limit';
import { testerCodeCounted } from '../../src/server/testerCodeCheck';

// Provided by the Netlify runtime.
declare const Netlify: { env: { get(name: string): string | undefined } };


// Visitors are counted by a hash of their IP address, so no address is stored.
const visitorId = (ip: string | undefined) => createHash('sha256').update(ip ?? 'unknown').digest('hex').slice(0, 24);

/**
 * Fit flags (Cat, Dec 25): a tester's fit photos read so Fit sees the ones with the most to look at first. Only the
 * photo reader's own code (EVAL_CODES) opens it, never a tester's code or a visitor, because it is run by Claude on
 * photos testers sent, not by anyone in the app. Its readings have their own count, so it never uses up anyone's.
 */
async function fitFlags(req: Request, body: AnalyzeInput, key: string | undefined, visitor: string) {
  if (!key) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 });
  let allowance: Allowance = 'ok';
  try {
    // Its code checks are counted apart too, so a day of fit sets never runs into the other functions' 30 checks.
    if (!(await testerCodeCounted(req.headers.get('x-tester-code'), Netlify.env.get('EVAL_CODES'), blobCounts('fit-code-checks'), visitor, 'fit-photo')))
      return Response.json({ ok: false, error: 'limit_reached' }, { status: 403 });
    allowance = await takeAllowance(blobCounts('fit-flag-limits'), visitor, new Date(), FIT_FLAG_CAPS);
  } catch (e) {
    // If the counter can't be reached, nothing is read: an uncounted reading is one the caps can't stop.
    console.error('fit flag limit check failed', e);
    allowance = 'busy';
  }
  if (allowance !== 'ok') return Response.json({ ok: false, error: allowance }, { status: 429 });
  const result = await readFitPhotos(body, new Anthropic({ apiKey: key }));
  const status = result.ok ? 200 : result.error === 'failed' ? 502 : 400;
  return Response.json(result, { status });
}

async function countMissing(keys: string[]) {
  try {
    const store = blobCounts('missing-details');
    for (const k of keys) await store.take(k, Infinity);
  } catch (e) {
    console.error('missing detail count failed', e);
  }
}

export default async (req: Request, context: { ip?: string }) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const key = Netlify.env.get('ANTHROPIC_API_KEY');
  let body: AnalyzeInput;
  try {
    body = (await req.json()) as AnalyzeInput;
  } catch {
    return Response.json({ ok: false, error: 'bad_image' }, { status: 400 });
  }
  const bad = checkPhoto(body);
  if (bad) return Response.json({ ok: false, error: bad }, { status: 400 });
  if (body.view === 'fit') return fitFlags(req, body, key, visitorId(context.ip));

  // The self-check that follows each reading has caps of its own, the same size, so it never uses up a reading.
  const store = body.view === 'check' ? 'check-limits' : 'photo-limits';
  // The photo reader's own test runs are told what each reading cost, so their scores carry the real price.
  let evalRun = false;
  if (key) {
    let allowance: Allowance = 'ok';
    try {
      // A fit tester's code (sent from Your account) counts them in the testers' own, larger allowance. So does a code
      // kept for the photo reader's own test sets (EVAL_CODES, Cat Dec 24), which only reads photos: it opens nothing
      // else a tester code does, and is kept apart so it can be taken out without touching any tester's code.
      const codes = [Netlify.env.get('TESTER_CODES'), Netlify.env.get('EVAL_CODES')].filter(Boolean).join(',');
      const tester = await testerCodeCounted(req.headers.get('x-tester-code'), codes, blobCounts('wrong-code-limits'), visitorId(context.ip), body.view === 'check' ? 'check' : 'photo');
      evalRun = tester && isTesterCode(req.headers.get('x-tester-code'), Netlify.env.get('EVAL_CODES'));
      allowance = tester
        ? await takeAllowance(blobCounts(store), visitorId(context.ip), new Date(), TESTER_CAPS, TESTER_POOL)
        : await takeAllowance(blobCounts(store), visitorId(context.ip));
    } catch (e) {
      // If the counter can't be reached, nothing is read: an uncounted reading is one the caps can't stop.
      console.error('photo limit check failed', e);
      allowance = 'busy';
    }
    if (allowance !== 'ok') return Response.json({ ok: false, error: allowance }, { status: 429 });
  }

  const client = key ? new Anthropic({ apiKey: key }) : null;
  if (body.view === 'check') {
    const checked = await checkDrawing(body as CheckInput, client);
    const status = checked.ok ? 200 : checked.error === 'not_configured' ? 503 : checked.error === 'failed' ? 502 : 400;
    return Response.json(checked, { status });
  }
  // A back photo is read for its back details only, and counted like any reading.
  if (body.view === 'back') {
    const back = await analyzeBack(body, client);
    if (back.ok && back.back.shown) await countMissing(missingKeys({ garment: body.garment ?? 'other', missing: back.back.missing }));
    const status = back.ok ? 200 : back.error === 'not_configured' ? 503 : back.error === 'failed' ? 502 : 400;
    return Response.json(back, { status });
  }
  const tokens: Tokens = { in: 0, out: 0 };
  const result = await analyzePhoto(body, client, tokens);
  // What the app couldn't match is counted by name and garment (never with who sent it), so the most wanted details show up.
  if (result.ok) await countMissing(missingKeys(result.reading));
  const status = result.ok ? 200 : result.error === 'not_configured' ? 503 : result.error === 'failed' ? 502 : 400;
  return Response.json(evalRun ? { ...result, tokens } : result, { status });
};

// Netlify turns away more than 10 requests a minute from one address before the function even starts, so a script
// hammering it never reaches Claude or uses function time. The daily caps above still do the everyday work.
export const config = { rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
