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
/** Each piece's half width at the hip: the side seam's point nearest the hip level. */
function hipWidths(d: ReturnType<typeof shift>, waistToHip: number) {
  return (['front', 'back'] as const).map((side) => {
    const pc = d.pieces.find((x) => x.name === `Dress ${side}`)!;
    const { pts, tags } = pc.outline.taggedPoints(16);
    const hipY = d.bodice[side].waistCentre.y + waistToHip;
    const seam = pts.filter((_, i) => tags[i] === 'side' || tags[i - 1] === 'side');
    return seam.reduce((best, q) => (Math.abs(q.y - hipY) < Math.abs(best.y - hipY) ? q : best)).x;
  });
}

describe("a shift's side seam at the hip", () => {
  it('shares the hip evenly, the front 1 cm wider than the back, whatever the cup', () => {
    for (let s = 1; s <= 12; s++) {
      for (const cup of [2, 6, 10, 16]) {
        const m = body(s, cup);
        const [front, back] = hipWidths(shift(m), m.waist_to_hip);
        // (To within 4 mm: the front's hip sits a little above or below the back's, where its seam is made the same length.)
        expect(front - back).toBeGreaterThan(0.6);
        expect(front - back).toBeLessThan(1.4);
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
