import { describe, expect, it } from 'vitest';
import { draftDress } from './dress';
import { taggedLength } from './geometry';
import { randomBody, rng } from './randomBodies';

// The Blush Shift on a full bust (round 1 fit report, Dec 6): the front was cut 6 cm narrower than the back at the hip,
// because the side seam stayed as far forward there as it is under the arm, and the seam sewed up as a wave.
const shift = (m: Parameters<typeof draftDress>[0]) =>
  draftDress(m, { fit: 'regular', neckline: 'crew', sleeve: 'none', darts: 'bust', bustDart: 'french', bustEase: 5, shiftBack: 'shaped' }, { silhouette: 'straight', length: 'mini', noSeam: 'shift', flareCm: 4 });
/** A random body with its bust set `cup` cm over its high bust. */
const body = (seed: number, cup: number) => {
  const m = randomBody(rng(seed));
  const high = m.high_bust ?? m.full_bust - 5;
  return { ...m, high_bust: high, full_bust: high + cup };
};
/** Each piece's half width at the hip, where the two are sewn together: the back's side seam at the back's hip level, and
 *  the front's the same height above the hem end of its seam. (Not the front's own hip level: a front made longer over a
 *  very full cup, fullCupLength.ts, has its waist lower on the page than the place its seam meets the back's hip.) */
function hipWidths(d: ReturnType<typeof shift>, waistToHip: number) {
  const [front, back] = (['front', 'back'] as const).map((side) => {
    const pc = d.pieces.find((x) => x.name === `Dress ${side}`)!;
    const { pts, tags } = pc.outline.taggedPoints(16);
    return pts.filter((_, i) => tags[i] === 'side' || tags[i - 1] === 'side');
  });
  const nearest = (seam: typeof back, y: number) => seam.reduce((best, q) => (Math.abs(q.y - y) < Math.abs(best.y - y) ? q : best)).x;
  const hemEnd = (seam: typeof back) => Math.max(...seam.map((q) => q.y));
  const hipY = d.bodice.back.waistCentre.y + waistToHip;
  return [nearest(front, hemEnd(front) - (hemEnd(back) - hipY)), nearest(back, hipY)];
}

describe("a shift's side seam at the hip", () => {
  it('shares the hip evenly, the front 1 cm wider than the back, whatever the cup', () => {
    for (let s = 1; s <= 12; s++) {
      for (const cup of [2, 6, 10, 16]) {
        const m = body(s, cup);
        const [front, back] = hipWidths(shift(m), m.waist_to_hip);
        // (To within 2 mm, which is the spacing of the points the seam is read at.)
        expect(front - back).toBeGreaterThan(0.8);
        expect(front - back).toBeLessThan(1.2);
      }
    }
  });

  it('still sews front to back down the side, and keeps the hip and hem their size', () => {
    for (let s = 1; s <= 12; s++) {
      for (const cup of [2, 10, 16]) {
        const d = shift(body(s, cup));
        const [front, back] = ['Dress front', 'Dress back'].map((n) => d.pieces.find((pc) => pc.name === n)!);
        expect(Math.abs(taggedLength(front.outline, 'side') - taggedLength(back.outline, 'side'))).toBeLessThan(0.1);
        expect(d.skirt.hemCm).toBeGreaterThanOrEqual(d.finishedHip + 16 - 0.11);
      }
    }
  });
});
