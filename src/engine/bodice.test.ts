import { describe, expect, it } from 'vitest';
import { BodiceMeasurements, SIDE_DART_MAX, blockOf, draftBodice } from './bodice';
import { layout, toSvg } from './export';
import { taggedLength } from './geometry';
import { draftSleeve } from './sleeve';
import { withEstimates } from '../estimate';
import type { MeasurementValues } from '../measurements';

// The three sample bodies from the measurements thread (measurements/validate.test.js).
const A = { full_bust: 92, high_bust: 86, waist: 74, neck: 35, shoulder_width: 38, shoulder_length: 12, across_back: 35, across_front: 32, nape_to_waist: 41, front_hps_to_waist: 44, bust_depth: 26, apex_separation: 18, armscye: 40 };
const B = { full_bust: 102, high_bust: 100, waist: 86, neck: 39, shoulder_width: 45, shoulder_length: 15, across_back: 40, across_front: 37, nape_to_waist: 45, front_hps_to_waist: 44, bust_depth: 26, apex_separation: 20, armscye: 47 };
const C = { full_bust: 132, high_bust: 118, waist: 118, neck: 40, shoulder_width: 39, shoulder_length: 12.5, across_back: 38, across_front: 36, nape_to_waist: 40, front_hps_to_waist: 50, bust_depth: 31, apex_separation: 22, armscye: 52 };

describe('bodice block', () => {
  it('gives the expected darts and sizes for the three sample bodies', () => {
    // Started as the Python prototype's numbers (drafting/pattern/bodice.py). Since then the engine
    // draws shoulders at standard slopes, sizes the armhole from the high bust and gives the armhole
    // more room as ease grows, so the bust dart and armhole differ from the prototype's. Body C's bust
    // dart grew when the side seam was given a curve below the underarm to blend with the back's, then
    // shrank when the side seam was kept from swinging out under the arm; what is left past the side
    // dart's cap goes into the waist dart. The finished waist is the waist seam's length with darts
    // closed, a little over the pieces' width (B's moved a little with the side seam moved forward).
    // Regular ease is 7 cm at the bust and 5 at the waist (was 9 and 6), so every finished size is
    // 1 cm less at the bust, the waist darts a touch smaller and the armhole a little shorter. The waist seam used to
    // step back up to the waist line beside each trued dart leg, and the steps counted in its length; blended in now,
    // the finished waist is 2 to 4 mm less. No side bust dart is under MIN_BUST_DART, 3.8 cm (Rodica's pattern review,
    // Nov 9 2026): A's and B's grew to it, part pinned out of the front armhole, which is that much shorter.
    const expected = {
      A: { bustDart: 3.8, front: 4.33, back: 2.33, armhole: 45.4, bust: 96, waist: 76.5 },
      B: { bustDart: 3.8, front: 2.63, back: 2.63, armhole: 51.9, bust: 106, waist: 89 },
      C: { bustDart: 6, front: 8.61, back: 0.5, armhole: 58, bust: 136, waist: 120.5 },
    };
    for (const [name, body] of Object.entries({ A, B, C })) {
      const d = draftBodice(body);
      const e = expected[name as keyof typeof expected];
      expect(d.bustDart, name).toBeCloseTo(e.bustDart, 1);
      expect(d.waistDarts.front, name).toBeCloseTo(e.front, 1);
      expect(d.waistDarts.back, name).toBeCloseTo(e.back, 1);
      expect(d.armhole, name).toBeCloseTo(e.armhole, 0);
      expect(d.finishedBust, name).toBe(e.bust);
      expect(d.finishedWaist, name).toBe(e.waist);
    }
  });

  it.each(['fitted', 'regular', 'relaxed'] as const)('seams match and ease is applied (%s)', (fit) => {
    for (const body of [A, B, C]) {
      const d = draftBodice(body, { fit });
      expect(Math.abs(d.sideSeam.frontLessDart - d.sideSeam.back)).toBeLessThan(0.05);
      expect(d.shoulder.back - d.shoulder.front).toBeCloseTo(1, 1);
      // A small cup's armhole pin (MIN_BUST_DART) is taken off the armhole on purpose.
      expect(Math.abs(d.armhole + (d.armholePin ?? 0) - (d.armholeTarget ?? 0))).toBeLessThan(1);
    }
  });

  // Three round 1 sewers found the Blush Shift's crew too close at the throat (Cat picked 1 cm lower, Dec 28).
  it("cuts a look's crew neck lower at the centre front by what the look asks, and nothing else with it", () => {
    const top = (d: ReturnType<typeof draftBodice>, name: RegExp) => d.pieces.find((pc) => name.test(pc.name) && !pc.kind)!;
    const cfNeck = (d: ReturnType<typeof draftBodice>) => Math.min(...top(d, /front/i).outline.points().filter((q) => Math.abs(q.x) < 0.01).map((q) => q.y));
    const house = draftBodice(A, { sleeve: 'none' });
    const lower = draftBodice(A, { sleeve: 'none', neckLower: 1 });
    expect(cfNeck(lower) - cfNeck(house)).toBeCloseTo(1, 2);
    expect(taggedLength(top(lower, /front/i).outline, 'neck')).toBeGreaterThan(taggedLength(top(house, /front/i).outline, 'neck') + 0.5);
    expect(taggedLength(top(lower, /back/i).outline, 'neck')).toBeCloseTo(taggedLength(top(house, /back/i).outline, 'neck'), 2);
    expect(lower.armhole).toBe(house.armhole);
    // Another neckline picked on the look is cut at its own depth.
    expect(cfNeck(draftBodice(A, { sleeve: 'none', neckline: 'scoop', neckLower: 1 }))).toBeCloseTo(cfNeck(draftBodice(A, { sleeve: 'none', neckline: 'scoop' })), 2);
  });

  it('warns when the front length is shorter than the back length', () => {
    expect(draftBodice(B).warnings.join(' ')).toMatch(/re-measure/);
    expect(draftBodice(A).warnings).toEqual([]);
  });

  it('exports SVG', () => {
    const sheet = layout(draftBodice(A).pieces, 'Bodice block', []);
    expect(toSvg(sheet)).toContain('BODICE FRONT');
  });
});

describe('bodice styles', () => {
  const hips = { full_hip: 100, waist_to_hip: 21 };
  it('lowers and widens the neckline without changing the shoulder seam match', () => {
    const crew = draftBodice(A);
    for (const neckline of ['scoop', 'v', 'square', 'boat'] as const) {
      const d = draftBodice(A, { neckline });
      expect(d.neck, neckline).toBeGreaterThan(crew.neck);
      expect(d.shoulder.back - d.shoulder.front).toBeCloseTo(1, 1);
      expect(d.shoulder.front).toBeGreaterThanOrEqual(5);
    }
  });

  it('extends to the hip with fish-eye darts and a hem cut to the hip', () => {
    const d = draftBodice({ ...A, ...hips }, { fit: 'regular', length: 'hip' });
    expect(d.finishedHem).toBeCloseTo(107, 0);
    expect(d.backLength).toBeCloseTo(41 + 21, 0);
    expect(d.pieces[0].lines.some((l) => l.segs.length === 4)).toBe(true);
    expect(Math.abs(d.sideSeam.frontLessDart - d.sideSeam.back)).toBeLessThan(0.05);
  });

  it('needs hip measurements for hip lengths', () => {
    expect(() => draftBodice(A, { length: 'high_hip' })).toThrow(/hip/);
  });

  it('drops darts on request', () => {
    expect(draftBodice(A, { fit: 'relaxed', darts: 'bust' }).waistDarts).toEqual({ front: 0, back: 0 });
    expect(draftBodice(A, { fit: 'relaxed', darts: 'none' }).bustDart).toBe(0);
  });
});

// Small, medium and large bodies, bust/high bust/waist/hip, the upper body estimated as a first pattern does.
const SML = { S: [84, 80, 66, 92], M: [96, 90, 78, 104], L: [120, 108, 104, 128] } as const;
const estimated = ([full_bust, high_bust, waist, full_hip]: readonly number[]) => {
  const v = withEstimates({ full_bust, high_bust, waist, full_hip, nape_to_waist: 41.3 } as MeasurementValues);
  return { ...v, shoulder_width: v.across_back! + 3.25 } as unknown as BodiceMeasurements;
};

describe('bodice fit across sizes', () => {
  it('caps the side bust dart and moves the rest into the waist dart', () => {
    // A full cup needs more than one dart can sew smooth: the side dart stops at the cap and the waist
    // dart opens by the rest, so the bust is rounded and the side seam lies flat.
    for (const body of [estimated(SML.L), { ...estimated(SML.L), high_bust: 104 }]) {
      const d = draftBodice(body);
      expect(d.bustDart).toBeLessThanOrEqual(SIDE_DART_MAX + 0.01);
      expect(Math.abs(d.sideSeam.frontLessDart - d.sideSeam.back)).toBeLessThan(0.05);
      // The side dart's legs are trued equal.
      const legs = blockOf(d)[0].lines.find((l) => l.points().length === 3 && Math.abs(l.points()[0].y - l.points()[2].y) > 1)!.points();
      expect(Math.abs(Math.hypot(legs[0].x - legs[1].x, legs[0].y - legs[1].y) - Math.hypot(legs[2].x - legs[1].x, legs[2].y - legs[1].y))).toBeLessThan(0.01);
    }
    const big = draftBodice({ ...estimated(SML.L), high_bust: 104 });
    expect(big.bustToWaist).toBeGreaterThan(0.5);
    // Wider than a waist dart alone is ever drafted (FRONT_DART_MAX, 6.5 cm): the rest is bust shaping.
    expect(big.waistDarts.front).toBeGreaterThan(6.5 + big.bustToWaist! / 2);
    // Small cups keep one side dart as drafted.
    expect(draftBodice(estimated(SML.S)).bustToWaist).toBeUndefined();
  });

  it('keeps the side seam from swinging out under the arm', () => {
    for (const [name, m] of Object.entries(SML)) {
      const front = draftBodice(estimated(m)).pieces[0];
      const at = (n: string) => front.draft!.points.find((q) => q.n === n)!.at;
      expect(at('6').x - at('5').x, name).toBeLessThanOrEqual(3.01);
    }
  });

  it.each(['fitted', 'regular'] as const)('makes the back armhole a little longer than the front (%s)', (fit) => {
    for (const [name, m] of Object.entries(SML)) {
      const d = draftBodice(estimated(m), { fit });
      const [f, b] = blockOf(d);
      const diff = taggedLength(b.outline, 'armhole') - taggedLength(f.outline, 'armhole');
      expect(diff, name).toBeGreaterThanOrEqual(0.3);
      // The front armhole is shorter again by a small cup's armhole pin (MIN_BUST_DART, Rodica's review, Nov 9 2026).
      expect(diff, name).toBeLessThanOrEqual(1.5 + (d.armholePin ?? 0));
      expect(Math.abs(d.sideSeam.frontLessDart - d.sideSeam.back), name).toBeLessThan(0.05);
      const sl = draftSleeve(d, { arm_length: 58, upper_arm: m[0] / 3.4 }, { fit, shape: 'fitted', length: 'long', seamAllowance: 1.5, armholeAllowance: 1, hemAllowance: 2.5 });
      const ease = sl.crownEase.front + sl.crownEase.back;
      expect(ease, name).toBeGreaterThanOrEqual(1.5);
      expect(ease, name).toBeLessThanOrEqual(4);
    }
  });
});
