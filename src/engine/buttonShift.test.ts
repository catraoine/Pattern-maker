import { describe, expect, it } from 'vitest';
import { EXAMPLE_VALUES } from '../measurements';
import { draftDress } from './dress';
import { dressGuide } from './instructions';

// A shift cut in one that buttons down the front (seam test set, Dec 23).
const m = EXAMPLE_VALUES as unknown as Parameters<typeof draftDress>[0];
const shift = (closure: 'front_buttons' | 'back_zip', noSeam: 'shift' | 'sheath' = 'shift', shiftButtons = true) =>
  draftDress(m, { neckline: 'crew', closure, collar: 'shirt', fit: 'relaxed', sleeve: 'short' }, { noSeam, shiftButtons, length: 'above_knee', silhouette: 'straight' });

describe('a button-front shift', () => {
  it('opens down the front with no zip and no waist seam', () => {
    const d = shift('front_buttons');
    expect(d.noSeam).toBe('shift');
    expect(d.bodice.closure).toBe('front_buttons');
    expect(d.zipCm).toBe(0);
    expect(d.bodice.zipCm).toBe(0);
    expect(d.overHead).toBeFalsy();
    expect(d.pieces.map((pc) => [pc.name, pc.cut])).toEqual(expect.arrayContaining([['Dress front', 'Cut 2 (1 pair)'], ['Dress back', 'Cut 1 on fold'], ['Front facing', 'Cut 2 (1 pair)']]));
    // The buttons run on down past the hip, toward the hem, not stopping at a bodice's length.
    expect(Math.max(...d.bodice.buttons!.at)).toBeGreaterThan(d.lengthCm - 15);
  });
  it('is sewn with buttonholes and no zip step', () => {
    const titles = dressGuide(shift('front_buttons'), { silhouette: 'straight', length: 'above_knee' }, 2, 1).steps.map((s) => s.title);
    expect(titles).toContain('Make the buttonholes');
    expect(titles).not.toContain('Put in the zip');
  });
  it('leaves a sheath and a back-zip shift as they were', () => {
    expect(shift('front_buttons', 'sheath').bodice.closure).toBe('back_zip');
    expect(shift('back_zip').zipCm).toBeGreaterThan(0);
    // A shift saved with a button closure before it could button still drafts with the back zip it was cut with.
    expect(shift('front_buttons', 'shift', false).bodice.closure).toBe('back_zip');
  });
});
