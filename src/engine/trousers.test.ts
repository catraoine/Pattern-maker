import { describe, expect, it } from 'vitest';
import { taggedLength } from './geometry';
import { checkPattern } from './qc';
import { inInches } from '../units';
import { randomBody, randomCrotch, rng } from './randomBodies';
import { DEFAULT_TROUSERS, Leg, TROUSER_LENGTHS, TrouserClosure, TrousersMeasurements, draftTrousers, risen, trousersWaistband } from './trousers';
import { trousersGuide } from './trousersGuide';
import { trousersFlat, trousersView } from './flat';
import { trousersSpec } from './spec';
import { withAllowances } from './allowances';
import { layPlans } from './layplan';
import { carriedFitting, toFitting } from './fitting';
import type { Fit } from './skirt';

const EX: TrousersMeasurements = { waist: 76, full_hip: 102, waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 104, crotch_depth: 27, crotch_length: 70 };
const LEGS: Leg[] = ['straight', 'wide', 'tapered', 'culotte', 'flare', 'bootcut'];
const CLOSURES: TrouserClosure[] = ['fly', 'side_zip'];
const FITS: Fit[] = ['fitted', 'regular', 'relaxed'];

describe('trousers back shaping (finding E14)', () => {
  it('shapes the back in its darts, not the centre back seam: two darts at least as big as the front one on an average body, and darts even on a 138 cm hip', () => {
    const d = draftTrousers(EX);
    const front = d.pieces[0].meta.dartsCm as number[];
    const back = d.pieces[1].meta.dartsCm as number[];
    expect(back).toHaveLength(2);
    for (const b of back) expect(b).toBeGreaterThan(0.8 * front[0]);
    const full = draftTrousers({ ...EX, waist: 122, full_hip: 138, waist_to_hip: 23, waist_to_knee: 60, crotch_depth: 31.4, crotch_length: 90.5 }, { leg: 'barrel' });
    expect((full.pieces[1].meta.dartsCm as number[]).length).toBe(2);
  });
});

describe('a low rise band cut to the body (round 1 fit reports, Dec 2026)', () => {
  // Every low-rise tester found the band loose: the round 5 cm below the waist was guessed too big.
  const body = { ...EX, waist: 83, full_hip: 105, waist_to_hip: 21 };
  const down = (cm: number, m = body) => risen(m, -cm).waist;
  // (A rise drops a quarter of the waist to hip at most, 5.25 cm here: halfway to the high hip.)
  it('reads the round below the waist in a straight run to the high hip, guessed 65% of the way to the hip', () => {
    expect(down(5.25)).toBeCloseTo(83 + 0.65 * 22 * 0.5, 5);
  });
  it('uses the high hip where it was measured', () => {
    expect(down(5.25, { ...body, high_hip: 95 })).toBeCloseTo(89, 5);
  });
  it('grows steadily below the waist', () => {
    const rounds = [body.waist, ...[1, 2, 3, 4, 5].map((cm) => down(cm))];
    rounds.forEach((r, i) => i && expect(r - rounds[i - 1]).toBeCloseTo((0.65 * 22) / 10.5, 5));
  });
  it('cuts the band 5 cm down 2 to 3 cm closer than the old curve did (testers measured 2.5 cm loose and more)', () => {
    const old = (m: typeof body) => m.waist + (m.full_hip - m.waist) * (1 - (1 - 5 / m.waist_to_hip) ** 2);
    for (const m of [body, { ...body, waist: 66, full_hip: 86, waist_to_hip: 19.5 }, { ...body, waist: 115, full_hip: 138, waist_to_hip: 23 }]) {
      const closer = old(m) - down(5, m);
      expect(closer).toBeGreaterThan(2);
      expect(closer).toBeLessThan(3);
    }
  });
});

describe('trousers block', () => {
  it('drafts every length, shortest to longest, shorts and knee with legs wide enough for the thigh', () => {
    const d = TROUSER_LENGTHS.map((length) => draftTrousers(EX, { length }));
    for (let i = 1; i < d.length; i++) expect(d[i].lengthCm).toBeGreaterThan(d[i - 1].lengthCm);
    const [shorts, knee] = d;
    expect(shorts.lengthCm - EX.crotch_depth).toBeGreaterThanOrEqual(10);
    expect(shorts.lengthCm).toBeLessThan(EX.waist_to_knee - 10);
    expect(knee.lengthCm).toBe(EX.waist_to_knee + 2);
    // A thigh is well over half the hip round: the shorts' hem must clear it.
    expect(shorts.hemCm).toBeGreaterThan(0.6 * EX.full_hip);
    expect(shorts.hemCm).toBeGreaterThan(draftTrousers(EX).kneeCm);
    expect(shorts.pieces[0].balance?.some((b) => b.label === 'KNEE LINE')).toBe(false);
    for (const t of d) {
      expect(t.crotchCapped).toBe(false);
      expect(checkPattern(t.pieces, { finishedWaist: t.finishedWaist }).filter((c) => !c.ok)).toEqual([]);
    }
  });


  it('drafts the crotch seam to the crotch length with ease, front shorter than back', () => {
    const d = draftTrousers(EX);
    expect(d.crotch.front + d.crotch.back).toBeCloseTo(d.crotch.target, 0);
    expect(d.crotch.target).toBe(73);
    expect(d.crotch.back).toBeGreaterThan(d.crotch.front + 5);
    expect(d.crotchCapped).toBe(false);
  });

  it('gives each leg its own knee and hem, widest for culottes and narrowest tapered', () => {
    const w = Object.fromEntries(LEGS.map((leg) => [leg, draftTrousers(EX, { leg })]));
    expect(w.tapered.hemCm).toBeLessThan(w.straight.hemCm);
    expect(w.straight.hemCm).toBeLessThan(w.wide.hemCm);
    expect(w.wide.hemCm).toBeLessThan(w.culotte.hemCm);
    expect(w.tapered.hemCm).toBeGreaterThanOrEqual(31);
    expect(w.culotte.lengthCm).toBeLessThan(w.straight.lengthCm - 20);
    expect(draftTrousers(EX, { length: 'ankle' }).lengthCm).toBe(w.straight.lengthCm - 6);
  });

  it('adds the fly facing and shield for a fly, and marks the zip in the left side seam otherwise', () => {
    const fly = draftTrousers(EX, { closure: 'fly' });
    expect(fly.pieces.map((pc) => pc.name)).toEqual(['Trousers front', 'Trousers back', 'Fly facing', 'Fly shield']);
    const side = draftTrousers(EX, { closure: 'side_zip' });
    expect(side.pieces).toHaveLength(2);
    expect(side.pieces.every((pc) => pc.labels.some((l) => l.text === 'LEFT ZIP ENDS'))).toBe(true);
    // The facing's centre edge follows the front's centre front from the waist.
    const facing = fly.pieces[2];
    expect(facing.outline.start).toEqual(fly.pieces[0].outline.start);
    expect(taggedLength(facing.outline, 'fly')).toBeCloseTo(fly.zipCm + 2, 0);
  });

  it('passes the seam check for random bodies in every leg, opening and fit', () => {
    const r = rng(2026);
    for (let i = 0; i < 24; i++) {
      const b = randomBody(r);
      const m: TrousersMeasurements = { ...b, ...randomCrotch(b, r) };
      for (const leg of LEGS)
        for (const closure of CLOSURES) {
          const fit = FITS[Math.floor(r() * 3)];
          const d = draftTrousers(m, { leg, closure, fit });
          const bad = checkPattern(d.pieces, { finishedWaist: d.finishedWaist }).filter((c) => !c.ok);
          expect(bad.map((c) => `${i} ${leg} ${closure} ${fit}: ${c.label} ${c.detail}`)).toEqual([]);
          const labels = checkPattern(d.pieces, { finishedWaist: d.finishedWaist }).map((c) => c.label);
          expect(labels).toContain('Inside leg seams');
          expect(labels).toContain('Crotch seam to your crotch length');
          expect(labels).toContain('Crotch seam blends across the inside leg');
        }
    }
  });

  it('cuts shorts for random bodies in every leg, opening and pocket: clear of the thigh, hem risen at the inside leg', () => {
    const r = rng(1104);
    for (let i = 0; i < 16; i++) {
      const b = randomBody(r);
      const m: TrousersMeasurements = { ...b, ...randomCrotch(b, r) };
      for (const leg of LEGS.filter((l) => l !== 'culotte'))
        for (const closure of CLOSURES) {
          const fit = FITS[Math.floor(r() * 3)];
          const pockets = (['none', 'inseam', 'slant'] as const)[Math.floor(r() * 3)];
          const d = draftTrousers(m, { leg, closure, fit, pockets, length: 'shorts' });
          const bad = checkPattern(d.pieces, { finishedWaist: d.finishedWaist }).filter((c) => !c.ok);
          expect(bad.map((c) => `${i} ${leg} ${closure} ${fit} ${pockets}: ${c.label} ${c.detail}`)).toEqual([]);
          // Thigh estimated as in the draft: room for it at the hem with the fit's ease.
          const t = (d.lengthCm - m.crotch_depth) / (m.waist_to_knee - m.crotch_depth);
          expect(d.hemCm).toBeGreaterThanOrEqual(m.full_hip * (0.6 - 0.23 * t) + 4 - 0.2);
          const front = d.pieces[0];
          expect(front.name).toBe('Shorts front');
          expect(front.allowances.hem).toBe(3);
          // Each point starts the run it is tagged with: the hem starts at the side, the inside leg at the hem's end,
          // which is higher (smaller y) by the rise.
          const ring = d.block[0].outline.taggedPoints(4);
          expect(ring.pts[ring.tags.lastIndexOf('hem') + 1].y).toBeCloseTo(ring.pts[ring.tags.indexOf('hem')].y - 1.5, 1);
        }
    }
  });

  it('takes the skirt toile’s waist, hip and sway back, not its darts', () => {
    const c = carriedFitting({ skirt: { issues: { 'skirt-sway-back': 1.5, 'skirt-hip-tight': 2, 'skirt-dart-bubble': 1 }, round: 1, date: '2026-10-01' } }, 'trousers');
    expect(Object.keys(c.fitting.issues).sort()).toEqual(['skirt-hip-tight', 'skirt-sway-back']);
    const plain = draftTrousers(EX);
    const fitted = draftTrousers(EX, { fitting: toFitting(c.fitting, 'skirt') });
    expect(fitted.finishedHip).toBe(plain.finishedHip + 2);
    // A sway back lowers the centre back waist.
    expect(fitted.pieces[1].outline.start.y).toBeGreaterThan(plain.pieces[1].outline.start.y + 1);
  });

  it('makes a waistband, guide, flat, spec and cutting layout', () => {
    for (const closure of CLOSURES) {
      const d = draftTrousers(EX, { ...DEFAULT_TROUSERS, closure });
      const band = trousersWaistband(d, 1.5);
      expect(band.meta.lengthCm).toBeCloseTo(d.finishedWaist + d.waistband.underlap, 0);
      const pieces = [...d.pieces, band].map((pc) => withAllowances(pc, 'home'));
      const lays = layPlans(pieces, 140);
      expect(lays[0].metres).toBeGreaterThan(1.8);
      expect(lays[0].metres).toBeLessThan(3.2);
      const g = trousersGuide(d, lays[0].metres);
      const titles = g.steps.map((s) => s.title);
      expect(new Set(titles).size).toBe(titles.length);
      expect(titles).toContain(closure === 'fly' ? 'Put in the fly zip' : 'Put in the side zip');
      for (const s of g.steps) expect(s.text).toMatch(/^[\x20-\x7e]*$/);
      const flat = trousersFlat(d, EX);
      expect(flat.views).toHaveLength(2);
      expect(flat.width).toBeGreaterThan(80);
      expect(trousersSpec(EX, d).find((r) => r.label === 'Crotch length')?.finished).toBeCloseTo(73, 0);
    }
  });
});

// FO walk (Dec 8): in inches the crotch check read "= 25-5/8 in, drafted to 25-1/2 in" under the list's "within 1/16 in",
// a fault on the face of it. Its own allowance is half a centimetre, and it says so.
describe('the crotch seam check', () => {
  it('says how close it has to be', () => {
    const r = rng(7);
    const b = randomBody(r);
    const d = draftTrousers({ ...b, ...randomCrotch(b, r) }, {});
    const check = checkPattern(d.pieces, { finishedWaist: d.finishedWaist }).find((c) => c.label === 'Crotch seam to your crotch length')!;
    expect(check.detail).toMatch(/with ease, within 0\.5 cm$/);
    expect(inInches(check.detail)).toMatch(/within ¼ in$/);
  });
  // Worn, wide shorts were drawn as on the table, the two legs edge to edge, and read as a skirt on the form (Dec 24).
  it('parts the two legs toward the hem in the worn front drawing, and leaves the sides where they were', () => {
    const d = draftTrousers(EX, { leg: 'wide', length: 'shorts', legCm: { knee: 56, hem: 56 } });
    const at = { waist_to_hip: EX.waist_to_hip, crotch_depth: EX.crotch_depth };
    const hemEdges = (worn: boolean) => {
      const leg = trousersView(d, at, false, worn).shapes[0].filter((q) => q.x >= 0);
      const low = Math.max(...leg.map((q) => q.y));
      const xs = leg.filter((q) => q.y > low - 0.5).map((q) => q.x);
      return { inner: Math.min(...xs), outer: Math.max(...xs) };
    };
    const table = hemEdges(false);
    const worn = hemEdges(true);
    expect(table.inner).toBeLessThan(1);
    expect(worn.inner).toBeGreaterThanOrEqual(3);
    expect(worn.outer).toBeCloseTo(table.outer, 6);
  });
});
