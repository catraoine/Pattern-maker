// POST { id }: the welcome back letter for a returning fit tester (src/welcomeLetter.ts), or letter: null for an id with
// no letter. The letters are in the 'welcome-letters' Netlify Blobs store, written by scripts/write-welcome-letters.ts.
// The id comes in the body, never the address, so it isn't kept in request logs. Reads are capped per visitor.
import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { blobCounts } from '../../src/server/blobCounts';
import { takeAllowance } from '../../src/photo/limit';
import { cleanLetter, isLetterId } from '../../src/welcomeLetter';

// A tester opens their letter once; a few more covers a reload or a second device. The ids can't be guessed, so the cap
// is there to stop junk running up the store's reads, and the whole-site figure is far above round 2's testers.
const CAPS = { visitor: 20, all: 20_000 };

const noStore = { 'Cache-Control': 'no-store' };

export default async (req: Request, context: { ip?: string }) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let id: unknown;
  try {
    id = ((await req.json()) as { id?: unknown }).id;
  } catch {
    id = undefined;
  }
  if (!isLetterId(id)) return Response.json({ ok: false, error: 'bad_id' }, { status: 400, headers: noStore });
  try {
    const visitor = createHash('sha256').update(context.ip ?? 'unknown').digest('hex').slice(0, 24);
    if ((await takeAllowance(blobCounts('welcome-letter-limits'), visitor, new Date(), CAPS)) !== 'ok') return Response.json({ ok: false, error: 'limit_reached' }, { status: 429, headers: noStore });
  } catch (e) {
    // If the counter can't be reached, no letter is read: an uncounted read is one the cap can't stop. The tester
    // check does the same.
    console.error('welcome letter limit failed', e);
    return Response.json({ ok: false, error: 'busy' }, { status: 503, headers: noStore });
  }
  try {
    const stored: unknown = await getStore({ name: 'welcome-letters', consistency: 'strong' }).get(id, { type: 'json' });
    return Response.json({ ok: true, letter: cleanLetter(stored) }, { headers: noStore });
  } catch (e) {
    // A letter that can't be read now is tried again on the next visit (the app keeps its id until it plays).
    console.error('welcome letter read failed', e);
    return Response.json({ ok: false, error: 'busy' }, { status: 503, headers: noStore });
  }
};

// Netlify turns away more than 10 requests a minute from one address before the function starts, as the tester check
// does, so a burst can't run up the day's counter.
export const config = { rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
