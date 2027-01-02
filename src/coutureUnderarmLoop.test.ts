import { describe, expect, it } from 'vitest';
import { printedPattern, selfCrossing } from './patternSweep';
import { cutLine } from './engine/piece';
import { INITIAL } from './savedWork';
import { EXAMPLE_BODY, type MeasurementValues } from './measurements';

// A small body's top in couture allowances kept a little loop in its front's cutting line at the underarm, where the
// 2.5 cm side seam allowance meets the 1.5 cm armhole one (bug hunt's random bodies, Jan 2). Cutting one loop out had
// left a crossing with a stretch of the line the clean-up had already passed. This is that body, rounded.
const SMALL = {
  ...EXAMPLE_BODY, height: 153, waist: 68.3, full_hip: 101.5, waist_to_hip: 19.8, waist_to_knee: 53.5, waist_to_floor: 94.1, full_bust: 82.85, high_bust: 80.58, neck: 33.92,
  shoulder_width: 36.13, shoulder_length: 11.55, across_back: 31.7, across_front: 29.09, nape_to_waist: 39.09, front_hps_to_waist: 41.73, bust_depth: 23.72, apex_separation: 14.53,
  underbust: 70, torso_loop: 150, armscye: 38.62,
} as MeasurementValues;

describe('a top in couture allowances on a small body', () => {
  it('has a cutting line that never crosses itself', () => {
    const { made } = printedPattern({ garment: 'bodice', saved: { bodice: { ...INITIAL.bodice, sleeve: 'long' } } as never, finish: { allowances: 'couture' } as never }, SMALL);
    for (const pc of made.pieces) expect(selfCrossing(cutLine(pc)), pc.name).toBeUndefined();
  });
});
