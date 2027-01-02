import { describe, expect, it } from 'vitest';
import { COLLECTION, lookPatch } from './collection';
import { drapeDesign, type SweepGarment } from './drapeSweep';
import type { MeasurementValues } from './measurements';

// The Black Vest fell back to the drawing in All round on the bug hunt walk's larger body (since Nov 12). In its crisp
// cloth the collar is pressed and its outer edge laid straight; on this body the collar's point sits level with the
// next point along its outer edge, and the straightening took the short end edge for the outer one, pulling the long
// outer edge onto the end's line: the collar stretched seven times its cut there. These are the measurements the app
// sews that body with, as its drape job had them on the live walk (Jan 2).
const LARGER: MeasurementValues = {
  waist: 118, full_bust: 132, full_hip: 140, waist_to_floor: 104, height: 165, waist_to_hip: 20.5, waist_to_knee: 58, high_bust: 120, shoulder_width: 38, nape_to_waist: 41, neck: 46,
  shoulder_length: 10.6, across_back: 39.3, across_front: 37.3, front_hps_to_waist: 48.3, bust_depth: 28.4, apex_separation: 20.6, armscye: 51.8,
} as MeasurementValues;

describe('the Black Vest sewn on a larger body', () => {
  for (const crisp of [true, false])
    it(`passes in ${crisp ? 'its crisp' : 'a plain'} wool`, () => {
      const look = COLLECTION.find((l) => l.id === 'black-vest')!;
      const { garment, ...saved } = lookPatch(look, LARGER);
      const out = drapeDesign({ garment: garment as SweepGarment, saved: saved as never, fibre: 'wool', crisp }, LARGER);
      expect(out.quality?.problems ?? []).toEqual([]);
    }, 120_000);
});
