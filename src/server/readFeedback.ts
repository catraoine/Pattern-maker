// Server side only: checks a "Did we read it right?" answer from the photo screen before it's stored (Cat, Dec 18: every
// read asks, so the reader keeps learning). The answer never carries a name. The photo comes only when the sewist ticked
// "Share this photo", and only with a "Not quite"; it's kept apart from the answer and deleted after PHOTO_DAYS days.
import { z } from 'zod';
import { FEEDBACK_NOTE_MAX as NOTE_MAX, IMAGE_TYPES, MAX_IMAGE_BYTES, OFF_KEYS } from '../photo/types';
/** How long a shared photo is kept, as the share line on the photo screen and the privacy policy say. */
const PHOTO_DAYS = 90;
// The reading and the drafted style are small; the photo, when shared, is the shrunk one the reader was sent.
const MAX_ANSWER_BYTES = 40_000;
const MAX_FEEDBACK_BYTES = MAX_ANSWER_BYTES + MAX_IMAGE_BYTES;

const ReadFeedbackSchema = z
  .object({
    verdict: z.enum(['yes', 'no']),
    off: z.array(z.enum(OFF_KEYS)).max(OFF_KEYS.length),
    note: z.string().max(NOTE_MAX),
    // The reading as the reader gave it and the piece and style as drafted: kept as sent, the size cap bounds them.
    reading: z.record(z.string(), z.unknown()),
    piece: z.string().max(20),
    drafted: z.record(z.string(), z.unknown()),
    photo: z.object({ image: z.string().min(1).max(MAX_IMAGE_BYTES), mediaType: z.enum(IMAGE_TYPES) }).strict().optional(),
  })
  .strict()
  // A "Yes" says nothing was off and never sends the photo; a "Not quite" says what was.
  .refine((f) => (f.verdict === 'yes' ? !f.off.length && !f.photo && !f.note : f.off.length > 0));

type ReadFeedback = z.infer<typeof ReadFeedbackSchema>;

/** The answer to store, or null when the body isn't one (or is too big to be one). */
export function checkReadFeedback(text: string): ReadFeedback | null {
  if (text.length > MAX_FEEDBACK_BYTES) return null;
  try {
    const r = ReadFeedbackSchema.safeParse(JSON.parse(text));
    if (!r.success) return null;
    const { photo, ...answer } = r.data;
    // Everything but the photo must fit the small cap, so the photo is the only big part.
    if (JSON.stringify(answer).length > MAX_ANSWER_BYTES) return null;
    return r.data;
  } catch {
    return null;
  }
}

const DAY_KEY = /^(\d{4}-\d{2}-\d{2})\//;

/** Shared photos older than PHOTO_DAYS days, to delete. A key that doesn't start with its day is never touched. */
export function expiredPhotoKeys(keys: string[], now = new Date(), days = PHOTO_DAYS): string[] {
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  return keys.filter((k) => {
    const day = DAY_KEY.exec(k)?.[1];
    return !!day && day < cutoff;
  });
}
