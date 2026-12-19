// POST a "Did we read it right?" answer from the photo screen (src/server/readFeedback.ts says what one holds). Answers
// go in the "read-feedback" Netlify Blobs store, one entry each, keyed by date; a photo the sewist chose to share goes
// in "read-feedback-photos" under the same key, and clear-old-photos deletes it after 90 days. Open the site in
// Netlify, then Blobs, to read them. Nothing that identifies the sender is kept.
import { createHash, randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { blobCounts } from '../../src/server/blobCounts';
import { checkReadFeedback } from '../../src/server/readFeedback';
import { takeAllowance } from '../../src/photo/limit';

// More than a day's photo readings, so every reading can be answered, and a ceiling for the whole site.
const CAPS = { visitor: 30, all: 1000 };

// Senders are counted by a hash of their IP address, so no address is stored.
const visitorId = (ip: string | undefined) => createHash('sha256').update(ip ?? 'unknown').digest('hex').slice(0, 24);

export default async (req: Request, context: { ip?: string }) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const feedback = checkReadFeedback(await req.text());
  if (!feedback) return Response.json({ ok: false, error: 'bad_feedback' }, { status: 400 });

  try {
    // Fails closed: a counter that can't be reached throws, and nothing is stored.
    if ((await takeAllowance(blobCounts('read-feedback-limits'), visitorId(context.ip), new Date(), CAPS)) !== 'ok') {
      return Response.json({ ok: false, error: 'limit_reached' }, { status: 429 });
    }
    const at = new Date().toISOString();
    const key = `${at.slice(0, 10)}/${at.slice(11, 19).replace(/:/g, '')}-${randomUUID().slice(0, 8)}`;
    const { photo, ...answer } = feedback;
    // The photo first: an answer that says it has a photo always does.
    if (photo) await getStore('read-feedback-photos').set(key, photo.image, { metadata: { mediaType: photo.mediaType } });
    await getStore('read-feedback').setJSON(key, { ...answer, photo: !!photo, receivedAt: at });
  } catch (e) {
    console.error('read feedback not stored', e);
    return Response.json({ ok: false, error: 'failed' }, { status: 502 });
  }
  return Response.json({ ok: true });
};
