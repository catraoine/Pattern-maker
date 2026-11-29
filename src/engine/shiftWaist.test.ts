import { describe, expect, it } from 'vitest';
import { draftDress } from './dress';
import { randomBody, rng } from './randomBodies';
import { SHIFT_WAIST, shiftWaistDart } from './shiftWaist';

// A shift with optional waist darts (a Blush Shift fit tester's ask, Nov 27; Cat: "Add darts", Nov 29).
const shift = (m: Parameters<typeof draftDress>[0], shaped: boolean) =>
  draftDress(m, { fit: 'regular', neckline: 'crew', sleeve: 'none', darts: 'bust', bustDart: 'french', bustEase: 5, shiftBack: 'shaped', ...(shaped ? { shiftWaist: 'shaped' as const } : {}) }, { silhouette: 'straight', length: 'mini', noSeam: 'shift', flareCm: 4 });

describe('a shift with waist darts', () => {
  it('takes each dart from the room at the waist, never more than its most, and none when there is too little to sew', () => {
    expect(shiftWaistDart(100, 70)).toBe(SHIFT_WAIST.dart);
    expect(shiftWaistDart(100, 84)).toBeCloseTo(1.5);
    expect(shiftWaistDart(100, 87)).toBe(0);
    expect(shiftWaistDart(100, 95)).toBe(0);
  });

  it('comes in at the waist and nowhere else, keeping room to slip on, on 40 random bodies', () => {
    let shapedBodies = 0;
    for (let s = 1; s <= 40; s++) {
      const m = randomBody(rng(s));
      const [plain, shaped] = [shift(m, false), shift(m, true)];
      const dart = shaped.bodice.waistDarts;
      expect(shaped.warnings).toEqual(plain.warnings);
      expect(shaped.bodice.finishedBust).toBe(plain.bodice.finishedBust);
      if (dart.front < 0.3) {
        // Too close at the waist for darts: the shift is the straight one.
        expect(shaped.bodice.finishedWaist).toBe(plain.bodice.finishedWaist);
        continue;
      }
      shapedBodies++;
      expect(dart.front).toBe(dart.back);
      expect(dart.front).toBeGreaterThanOrEqual(SHIFT_WAIST.least);
      expect(dart.front).toBeLessThanOrEqual(SHIFT_WAIST.dart);
      expect(shaped.bodice.finishedWaist).toBeLessThan(plain.bodice.finishedWaist);
      expect(shaped.bodice.finishedWaist - m.waist).toBeGreaterThanOrEqual(SHIFT_WAIST.room - 0.2);
    }
    expect(shapedBodies).toBeGreaterThan(20);
  });

  it('is never drafted on a dress cut on the bias, which has no Waist choice to switch it off', () => {
    const m = randomBody(rng(4));
    const bias = (shaped: boolean) =>
      draftDress(m, { fit: 'regular', neckline: 'scoop', sleeve: 'none', darts: 'bust', bustEase: 4, ...(shaped ? { shiftWaist: 'shaped' as const } : {}) }, { silhouette: 'straight', length: 'maxi', noSeam: 'bias', flareCm: 16, slit: 'none' });
    expect(bias(true).bodice.waistDarts).toEqual(bias(false).bodice.waistDarts);
  });
});
