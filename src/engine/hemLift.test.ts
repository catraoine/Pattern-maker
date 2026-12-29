import { describe, expect, it } from 'vitest';
import { LOW_RISE_BALANCE, sideHemLift } from './hemLift';
import { draftSkirt } from './skirt';
import { taggedLength } from './geometry';
import { EXAMPLE_BODY } from '../measurements';
import type { SkirtMeasurements } from './skirt';

// The Black Pleated Skirt's side seam was cut 3 to 4 cm shorter than its centre front, and draped on three bodies
// its side hems hung 17 to 40 mm above the centre hems (CLO, Dec 22). The flared hem is lifted less at the side now.
describe('a flared hem at the side seam', () => {
  it('is lifted three quarters of the way from the one-arc hem to a seam as long as the centre', () => {
    const { lift } = sideHemLift(34.25, 10.75, 8.56);
    const equal = 34.25 - Math.sqrt(34.25 ** 2 - 10.75 ** 2);
    expect(lift).toBeCloseTo(8.56 - 0.75 * (8.56 - equal), 6);
    // Never more than the one-arc hem lifted it, and never less than the equal seam needs.
    expect(lift).toBeLessThan(8.56);
    expect(lift).toBeGreaterThan(equal);
  });
  it('leaves a hem alone that was already lifted no more than an equal seam needs', () => {
    expect(sideHemLift(40, 6, 0.3).lift).toBeCloseTo(0.3, 6);
  });
  for (const flareCm of [6, 10, 14])
    it(`keeps an A-line's side seam within 1 cm of its centre front (flare ${flareCm})`, () => {
      const d = draftSkirt(EXAMPLE_BODY as SkirtMeasurements, { silhouette: 'a_line', length: 'knee', flareCm });
      const front = d.pieces.find((pc) => /front/i.test(pc.name) && !pc.kind)!;
      const side = taggedLength(front.outline, 'side');
      const centre = taggedLength(front.outline, 'fold') || taggedLength(front.outline, 'centre');
      expect(Math.abs(side - centre)).toBeLessThan(1);
      // The hem never falls below the centre hem on its way to the side.
      const { pts, tags } = front.outline.taggedPoints(24);
      const hemYs = pts.filter((_, i) => tags[i] === 'hem' || tags[i - 1] === 'hem').map((q) => q.y);
      const centreY = Math.max(...pts.filter((q) => Math.abs(q.x) < 1e-6).map((q) => q.y));
      expect(Math.max(...hemYs)).toBeLessThanOrEqual(centreY + 0.05);
    });
  // The band of a low-rise skirt sits lower at the front than the back, so its front hem hung low when draped and in
  // a tester's photo. Its hem is raised at the centre front and lowered as much at the centre back.
  it('balances a low-rise skirt front to back at the centres, and not at the side seams', () => {
    const style = { silhouette: 'a_line', length: 'knee', flareCm: 10 } as const;
    const centre = (d: ReturnType<typeof draftSkirt>, name: RegExp) => { const pc = d.pieces.find((x) => name.test(x.name) && !x.kind)!; return taggedLength(pc.outline, 'fold') || taggedLength(pc.outline, 'centre'); };
    const side = (d: ReturnType<typeof draftSkirt>, name: RegExp) => taggedLength(d.pieces.find((x) => name.test(x.name) && !x.kind)!.outline, 'side');
    const low = draftSkirt(EXAMPLE_BODY as SkirtMeasurements, { ...style, rise: 'low' });
    const usual = draftSkirt(EXAMPLE_BODY as SkirtMeasurements, style);
    // The back's centre is cut 1 cm lower at the top than the front's, as on every skirt.
    expect(centre(low, /back/i) - centre(low, /front/i)).toBeCloseTo(centre(usual, /back/i) - centre(usual, /front/i) + 2 * LOW_RISE_BALANCE, 1);
    expect(side(low, /front/i)).toBeCloseTo(side(low, /back/i), 1);
  });
});
