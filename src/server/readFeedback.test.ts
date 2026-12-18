import { describe, expect, it } from 'vitest';
import { FEEDBACK_NOTE_MAX as NOTE_MAX } from '../photo/types';
import { checkReadFeedback, expiredPhotoKeys } from './readFeedback';

const reading = { garment: 'top', silhouette: { value: 'straight', confidence: 'high' } };
const no = { verdict: 'no', off: ['seam'], note: '', reading, piece: 'dress', drafted: { skirt: { noSeam: 'shift' } } };
const body = (o: object) => JSON.stringify(o);

describe('checkReadFeedback', () => {
  it('takes a "Yes" with nothing off, and a "Not quite" that says what was off', () => {
    expect(checkReadFeedback(body({ ...no, verdict: 'yes', off: [] }))?.verdict).toBe('yes');
    expect(checkReadFeedback(body(no))?.off).toEqual(['seam']);
  });

  it('takes a shared photo with a "Not quite" only', () => {
    const photo = { image: 'aGVsbG8=', mediaType: 'image/jpeg' };
    expect(checkReadFeedback(body({ ...no, photo }))?.photo).toEqual(photo);
    expect(checkReadFeedback(body({ ...no, verdict: 'yes', off: [], photo }))).toBeNull();
    expect(checkReadFeedback(body({ ...no, photo: { ...photo, mediaType: 'image/gif' } }))).toBeNull();
  });

  it('turns away a "Not quite" with nothing picked, unknown fields, and a long note', () => {
    expect(checkReadFeedback(body({ ...no, off: [] }))).toBeNull();
    expect(checkReadFeedback(body({ ...no, off: ['colour'] }))).toBeNull();
    expect(checkReadFeedback(body({ ...no, email: 'a@b.c' }))).toBeNull();
    expect(checkReadFeedback(body({ ...no, note: 'x'.repeat(NOTE_MAX + 1) }))).toBeNull();
    expect(checkReadFeedback('not json')).toBeNull();
  });

  it('keeps everything but the photo small', () => {
    expect(checkReadFeedback(body({ ...no, drafted: { pad: 'x'.repeat(50_000) } }))).toBeNull();
  });
});

describe('expiredPhotoKeys', () => {
  const now = new Date('2026-12-18T03:20:00Z');
  it('deletes photos from more than 90 days ago and keeps the rest', () => {
    const keys = ['2026-09-18/101010-aaaa', '2026-09-19/101010-bbbb', '2026-12-18/031900-cccc', 'stray'];
    expect(expiredPhotoKeys(keys, now)).toEqual(['2026-09-18/101010-aaaa']);
  });
});
