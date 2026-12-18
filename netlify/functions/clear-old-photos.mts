// Every day: deletes photos shared with a "Not quite" answer once they're 90 days old, as the share line on the photo
// screen and the privacy policy promise (src/server/readFeedback.ts). The answers themselves carry no name and stay.
import { getStore } from '@netlify/blobs';
import { expiredPhotoKeys } from '../../src/server/readFeedback';

// A scheduled function is stopped after 30 seconds; a long backlog carries on in the next day's run.
const BUDGET_MS = 20_000;

export default async () => {
  const started = Date.now();
  const store = getStore({ name: 'read-feedback-photos', consistency: 'strong' });
  const old = expiredPhotoKeys((await store.list()).blobs.map((b) => b.key));
  let cleared = 0;
  for (let i = 0; i < old.length && Date.now() - started < BUDGET_MS; i += 20) {
    const batch = old.slice(i, i + 20);
    await Promise.all(batch.map((k) => store.delete(k)));
    cleared += batch.length;
  }
  if (cleared) console.log(`deleted ${cleared} shared photos past 90 days${cleared < old.length ? ', more left for the next run' : ''}`);
};

// Twenty past three every morning (UTC), clear of the hourly counter clearing at ten past.
export const config = { schedule: '20 3 * * *' };
