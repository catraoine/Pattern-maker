import { describe, expect, it } from 'vitest';
import { draftBodice } from './bodice';
import { SHAPES_FOR_LENGTH, SLEEVE_EASE, SleeveLength, VENT_CM, draftSleeve } from './sleeve';
import { checkPattern } from './qc';
import { randomArms, randomBody, rng, sweep } from './randomBodies';
import { DraftError } from './skirt';
import { flareHem } from './sleeveFlare';
import { lanternRound } from './sleeveLantern';
import { MAX_VOLUME } from './sleeveGigot';

const body = { full_bust: 92, high_bust: 86, waist: 76, neck: 35, shoulder_width: 38, shoulder_length: 12, across_back: 35, across_front: 32, nape_to_waist: 41, front_hps_to_waist: 44, bust_depth: 26, apex_separation: 18, armscye: 40 };
const arms = { arm_length: 59, upper_arm: 29, wrist: 16 };
const style = { seamAllowance: 1.5, armholeAllowance: 1, hemAllowance: 2.5 };
const lengths = ['short', 'elbow', 'three_quarter', 'long'] as const;

describe('set-in sleeves', () => {
  it('fits the crown to the armhole with the crown ease for the fit, a little more at the back', () => {
    for (const fit of ['fitted', 'regular', 'relaxed'] as const) {
      const b = draftBodice(body, { fit });
      const d = draftSleeve(b, arms, { ...style, length: 'long', shape: 'straight', fit });
      expect(d.crownEase.front + d.crownEase.back).toBeCloseTo(SLEEVE_EASE[fit].crown, 0);
      expect(d.crownEase.back).toBeGreaterThan(d.crownEase.front);
      expect(d.bicep).toBeCloseTo(arms.upper_arm + SLEEVE_EASE[fit].bicep, 0);
      expect(d.armhole.front + d.armhole.back).toBeCloseTo(b.armhole, 0);
      expect(d.capHeight).toBeGreaterThan(10);
      expect(d.capHeight).toBeLessThan(20);
      expect(d.lengthCm).toBe(60);
      expect(d.warnings).toEqual([]);
    }
  });

  it('turns a fitted long sleeve forward at the elbow with a trued dart, and gathers puff and bishop sleeves into a band', () => {
    const b = draftBodice(body);
    const long = draftSleeve(b, arms, { ...style, length: 'long', shape: 'fitted', fit: 'regular' });
    expect(long.elbowDart).toBe(2);
    // The elbow dart and the vent's tick.
    expect(long.pieces[0].lines).toHaveLength(2);
    expect(long.pieces[0].lines[0].points()).toHaveLength(3);
    const puff = draftSleeve(b, arms, { ...style, length: 'short', shape: 'puff', fit: 'regular' });
    expect(puff.pieces.map((pc) => pc.name)).toEqual(['Sleeve', 'Sleeve band']);
    expect(puff.gathers!.crown).toBeGreaterThan(8);
    expect(puff.hemCm).toBe(arms.upper_arm + 4);
    const bishop = draftSleeve(b, arms, { ...style, length: 'long', shape: 'bishop', fit: 'regular' });
    expect(bishop.gathers!.hem).toBeGreaterThan(20);
    expect(bishop.gathers!.crown).toBeUndefined();
  });

  it('asks for arm measurements, and refuses a shape the length does not allow', () => {
    const b = draftBodice(body);
    expect(() => draftSleeve(b, {}, { ...style, length: 'long', shape: 'straight', fit: 'regular' })).toThrow(DraftError);
    expect(() => draftSleeve(b, arms, { ...style, length: 'short', shape: 'bishop', fit: 'regular' })).toThrow(DraftError);
  });

  it('passes the seam check on 120 random bodies, every length, shape and fit', () => {
    const failures: string[] = [];
    let widened = 0;
    let total = 0;
    for (let seed = 1; seed <= sweep(120); seed++) {
      const r = rng(seed * 977);
      const b = randomBody(rng(seed));
      const a = randomArms(b, r);
      const fit = (['fitted', 'regular', 'relaxed'] as const)[seed % 3];
      const bd = draftBodice(b, { fit, neckline: (['crew', 'scoop', 'v', 'square', 'boat'] as const)[seed % 5] });
      for (const length of lengths)
        for (const shape of SHAPES_FOR_LENGTH[length as SleeveLength]) {
          const d = draftSleeve(bd, a, { ...style, length, shape, fit });
          total++;
          if (d.warnings.length) widened++;
          const pts = d.pieces[0].outline.points();
          if (pts.some((q) => !Number.isFinite(q.x) || !Number.isFinite(q.y))) failures.push(`seed ${seed} ${length} ${shape}: not finite`);
          for (const c of checkPattern([...bd.pieces, ...d.pieces]).filter((c) => /Sleeve/.test(c.label)))
            if (!c.ok) failures.push(`seed ${seed} ${fit} ${length} ${shape}: ${c.label} (${c.detail})`);
        }
    }
    expect(failures.slice(0, 10)).toEqual([]);
    // Widening to reach the armhole is for unusual arms, not the norm.
    expect(widened / total).toBeLessThan(0.05);
  });

  it('gives a fitted long sleeve a wrist vent on the back seam, and brings its hem back to the wrist', () => {
    const b = draftBodice(body);
    for (const wrist of [13, 15, 16, 18]) {
      const d = draftSleeve(b, { ...arms, wrist }, { ...style, length: 'long', shape: 'fitted', fit: 'regular' });
      expect(d.vent).toEqual({ lengthCm: VENT_CM, at: 'back seam' });
      // Wrist plus 6 cm, and no less than 20 cm round.
      expect(d.hemCm).toBeGreaterThanOrEqual(20);
      expect(d.hemCm).toBeGreaterThanOrEqual(wrist + 6 - 0.2);
      expect(d.hemCm).toBeLessThan(Math.max(wrist + 6, 20) + 1);
      const pc = d.pieces[0];
      // The vent is marked: its label, a tick into the sleeve at its top, and a notch on the back seam there.
      expect(pc.labels.some((l) => l.text === 'VENT')).toBe(true);
      const tick = pc.lines.find((ln) => ln.points().length === 2)!;
      expect(tick).toBeDefined();
      const top = tick.points()[0];
      const notch = pc.notches.find(([q]) => Math.hypot(q.x - top.x, q.y - top.y) < 1e-6)!;
      expect(notch).toBeDefined();
      expect(notch[1].x).toBeLessThan(0); // out of the piece, to the back
      // The vent top sits VENT_CM up the back seam from the hem corner, on the stitching line.
      const { pts, tags } = pc.outline.taggedPoints(48);
      const backSeam = pts.filter((_, i) => tags[i] === 'sleeve-back' || tags[i - 1] === 'sleeve-back');
      const hemCorner = backSeam.reduce((lo, q) => (q.y > lo.y ? q : lo));
      expect(Math.hypot(top.x - hemCorner.x, top.y - hemCorner.y)).toBeCloseTo(VENT_CM, 1);
      expect(checkPattern([...b.pieces, ...d.pieces]).filter((c) => /Sleeve/.test(c.label) && !c.ok)).toEqual([]);
    }
    // Other sleeves have no vent: a three-quarter fitted sleeve, a bishop, and a jacket sleeve.
    expect(draftSleeve(b, arms, { ...style, length: 'three_quarter', shape: 'fitted', fit: 'regular' }).vent).toBeUndefined();
    expect(draftSleeve(b, arms, { ...style, length: 'long', shape: 'bishop', fit: 'regular' }).vent).toBeUndefined();
    expect(draftSleeve(b, arms, { ...style, length: 'long', shape: 'fitted', fit: 'regular', outer: 'jacket' }).vent).toBeUndefined();
  });
});

describe('sleeve length anywhere, cap and flutter sleeves', () => {
  const b = draftBodice(body);
  const polyLen = (pts: { x: number; y: number }[]) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
  const edge = (d: ReturnType<typeof draftSleeve>, tag: string) => {
    const { pts, tags } = d.pieces[0].outline.taggedPoints(24);
    return pts.filter((_, i) => tags[i] === tag || (i > 0 && tags[i - 1] === tag));
  };

  it('sets the length anywhere from just below the underarm to the wrist, keeping the crown', () => {
    const named = draftSleeve(b, arms, { ...style, length: 'elbow', shape: 'straight', fit: 'regular' });
    expect(named.length.cm).toBe(named.lengthCm);
    expect(named.length.named.long).toBe(60);
    for (const cm of [named.length.min, 30, 40, 50, named.length.max]) {
      const length = cm < 32 ? 'short' : cm < 43 ? 'elbow' : cm < 53 ? 'three_quarter' : 'long';
      const d = draftSleeve(b, arms, { ...style, length, shape: 'straight', fit: 'regular', lengthCm: cm });
      expect(d.lengthCm).toBeCloseTo(cm, 0);
      expect(d.capHeight).toBeCloseTo(named.capHeight, 0);
      expect(d.crownEase.front + d.crownEase.back).toBeCloseTo(named.crownEase.front + named.crownEase.back, 0);
      expect(checkPattern([...b.pieces, ...d.pieces]).filter((c) => /Sleeve/.test(c.label) && !c.ok)).toEqual([]);
    }
    // Past the ends, it stops at the underarm plus 3 cm and at the wrist.
    expect(draftSleeve(b, arms, { ...style, length: 'short', shape: 'straight', fit: 'regular', lengthCm: 2 }).lengthCm).toBeCloseTo(named.length.min, 0);
    expect(draftSleeve(b, arms, { ...style, length: 'long', shape: 'straight', fit: 'regular', lengthCm: 90 }).lengthCm).toBe(60);
  });

  it('narrows a fitted sleeve smoothly between the named lengths, and darts it only well past the elbow', () => {
    const at = (length: 'elbow' | 'three_quarter' | 'long', cm?: number) => draftSleeve(b, arms, { ...style, length, shape: 'fitted', fit: 'regular', ...(cm ? { lengthCm: cm } : {}) });
    const e = at('elbow');
    const q = at('three_quarter');
    const mid = at('three_quarter', (e.lengthCm + q.lengthCm) / 2 + 1);
    expect(mid.hemCm).toBeLessThan(e.hemCm + 0.5);
    expect(mid.hemCm).toBeGreaterThan(q.hemCm - 0.5);
    expect(at('long', 52).vent).toBeDefined();
  });

  it('cuts a cap sleeve 2.5 cm below the underarm with a small hem, and ignores the slider', () => {
    const d = draftSleeve(b, arms, { ...style, length: 'short', shape: 'cap', fit: 'regular', lengthCm: 40 });
    expect(d.lengthCm).toBeCloseTo(d.capHeight + 2.5, 1);
    expect(d.pieces).toHaveLength(1);
    expect(d.pieces[0].allowances.hem).toBe(1.5);
    expect(d.pieces[0].meta.cap).toBe(true);
  });

  it('fans a flutter out to twice the bicep at the hem, with matching underseams and a narrow hem', () => {
    const plain = draftSleeve(b, arms, { ...style, length: 'short', shape: 'straight', fit: 'regular' });
    const d = draftSleeve(b, arms, { ...style, length: 'short', shape: 'flutter', fit: 'regular' });
    expect(d.hemCm).toBeCloseTo(d.bicep * 2, 0);
    expect(d.crownEase.front + d.crownEase.back).toBeCloseTo(plain.crownEase.front + plain.crownEase.back, 1);
    expect(polyLen(edge(d, 'sleeve-front'))).toBeCloseTo(polyLen(edge(d, 'sleeve-back')), 1);
    expect(d.pieces[0].allowances.hem).toBe(1);
    expect(d.pieces[0].meta.flutter).toBe(true);
    // Longer on the slider, it still fans to twice the bicep.
    const long = draftSleeve(b, arms, { ...style, length: 'short', shape: 'flutter', fit: 'regular', lengthCm: 26 });
    expect(long.lengthCm).toBe(26);
    expect(long.hemCm).toBeCloseTo(long.bicep * 2, 0);
  });

  // Dec 7: a bell spread from the crown like a flutter, and a trumpet close to the elbow then flaring.
  it('spreads a bell from the crown and flares a trumpet below the elbow, the crown fitting the armhole as a straight sleeve does', () => {
    const b = draftBodice(body);
    const straight = draftSleeve(b, arms, { ...style, length: 'long', shape: 'straight', fit: 'regular' });
    const crown = (d: typeof straight) => d.crownEase.front + d.crownEase.back;
    for (const shape of ['bell', 'trumpet'] as const) {
      const soft = draftSleeve(b, arms, { ...style, length: 'long', shape, fit: 'regular' });
      const full = draftSleeve(b, arms, { ...style, length: 'long', shape, fit: 'regular', fullness: 'full' });
      expect(soft.hemCm, shape).toBeGreaterThan(soft.bicep * 1.5);
      expect(full.hemCm, shape).toBeGreaterThan(soft.hemCm + 10);
      expect(Math.abs(crown(soft) - crown(straight)), shape).toBeLessThan(0.6);
      // A narrow hem, as a flutter's: the curve won't turn up deeper.
      expect(soft.pieces[0].allowances.hem, shape).toBe(1);
      expect(soft.pieces[0].meta.flared, shape).toBe(shape);
      // The hem comes to the round its fullness promises, and no lower than the sleeve's length: every slash keeps its
      // length down to the hem (code review, Dec 7: a trumpet's middle hung 6 cm long, a bell's hem came short).
      for (const [d, fullness] of [[soft, 'soft'], [full, 'full']] as const) {
        expect(d.hemCm, `${shape} ${fullness}`).toBeCloseTo(flareHem(shape, fullness, d.bicep), 0);
        const lowest = Math.max(...d.pieces[0].outline.taggedPoints(8).pts.map((q) => q.y));
        expect(lowest, `${shape} ${fullness}`).toBeLessThan(d.lengthCm + 0.5);
      }
    }
    // On a three-quarter sleeve a full trumpet flares as far as its short drop allows, still hanging level.
    const short = draftSleeve(b, arms, { ...style, length: 'three_quarter', shape: 'trumpet', fit: 'regular', fullness: 'full' });
    expect(Math.max(...short.pieces[0].outline.taggedPoints(8).pts.map((q) => q.y))).toBeLessThan(short.lengthCm + 0.5);
    expect(short.hemCm).toBeLessThanOrEqual(flareHem('trumpet', 'full', short.bicep) + 0.5);
    const trumpet = draftSleeve(b, arms, { ...style, length: 'long', shape: 'trumpet', fit: 'regular' });
    const [, elbow] = trumpet.profile!;
    expect(elbow.round).toBeLessThan(trumpet.bicep);
    expect(elbow.at).toBeLessThan(trumpet.lengthCm - 8);
    // A trumpet needs room below the elbow to flare; a bell can be elbow length.
    expect(() => draftSleeve(b, arms, { ...style, length: 'elbow', shape: 'trumpet', fit: 'regular' })).toThrow(DraftError);
    expect(draftSleeve(b, arms, { ...style, length: 'elbow', shape: 'bell', fit: 'regular' }).hemCm).toBeGreaterThan(40);
  });
  // Weekly review, Dec 14: the length slider goes down to 3 cm below the underarm; a trumpet cut that short must still
  // run down from the underarm to its flare, not start its flare above it and fold the sleeve back on itself.
  it('keeps a slider-shortened trumpet flaring below the underarm', () => {
    const b = draftBodice(body);
    const t = draftSleeve(b, arms, { ...style, length: 'three_quarter', shape: 'trumpet', fit: 'regular', lengthCm: 1 });
    const [under, elbow] = t.profile!;
    expect(elbow.at).toBeGreaterThan(under.at);
  });
  // Dec 7: a lantern, cut across halfway down, the top spread to the crown and the bottom narrowing to the hem.
  it('cuts a lantern in two at its seam, the edges the same length and the crown fitting as a straight sleeve does', () => {
    const b = draftBodice(body);
    const straight = draftSleeve(b, arms, { ...style, length: 'long', shape: 'straight', fit: 'regular' });
    const crown = (d: typeof straight) => d.crownEase.front + d.crownEase.back;
    const run = (pc: (typeof straight)['pieces'][number], tag: string) => {
      const { pts, tags } = pc.outline.taggedPoints(24);
      const on = pts.filter((_, i) => tags[i] === tag || tags[(i + pts.length - 1) % pts.length] === tag);
      return on.slice(1).reduce((t, q, i) => t + Math.hypot(q.x - on[i].x, q.y - on[i].y), 0);
    };
    for (const length of ['three_quarter', 'long'] as const)
      for (const fullness of ['soft', 'full'] as const) {
        const d = draftSleeve(b, arms, { ...style, length, shape: 'lantern', fit: 'regular', fullness });
        const label = `${length} ${fullness}`;
        expect(d.pieces.map((pc) => pc.name), label).toEqual(['Sleeve top', 'Sleeve bottom']);
        const [top, bottom] = d.pieces;
        // The two sew edge to edge along the lantern seam, and it is as round as the fullness promises.
        expect(run(top, 'lantern'), label).toBeCloseTo(run(bottom, 'lantern'), 0);
        expect(run(top, 'lantern'), label).toBeCloseTo(lanternRound(fullness, d.bicep), 0);
        // Each piece's underseams sew together.
        for (const pc of [top, bottom]) expect(run(pc, 'sleeve-front'), `${label} ${pc.name}`).toBeCloseTo(run(pc, 'sleeve-back'), 0);
        // It narrows again to a hem the hand passes through.
        expect(d.hemCm, label).toBeLessThan(d.bicep);
        expect(d.profile![1].round, label).toBeGreaterThan(d.bicep * 1.4);
        expect(Math.abs(crown(d) - crown(straight)), label).toBeLessThan(0.6);
        expect(checkPattern([...b.pieces, ...d.pieces]).filter((c) => /Sleeve/.test(c.label) && !c.ok), label).toEqual([]);
      }
  });
});

// Dec 25 (Cat's era picks, sleeves first): the gigot, wide and gathered at the head, close from the elbow to the wrist.
describe('gigot sleeves', () => {
  const b = draftBodice(body);
  const run = (pc: ReturnType<typeof draftSleeve>['pieces'][number], tag: string) => {
    const { pts, tags } = pc.outline.taggedPoints(24);
    const on = pts.filter((_, i) => tags[i] === tag || tags[(i + pts.length - 1) % pts.length] === tag);
    return on.slice(1).reduce((t, q, i) => t + Math.hypot(q.x - on[i].x, q.y - on[i].y), 0);
  };
  it('gathers a wide head into the armhole and narrows to a fitted elbow and wrist, its seams sewing together', () => {
    const fitted = draftSleeve(b, arms, { ...style, length: 'long', shape: 'fitted', fit: 'regular' });
    for (const length of ['three_quarter', 'long'] as const)
      for (const fullness of ['soft', 'full'] as const) {
        const d = draftSleeve(b, arms, { ...style, length, shape: 'gigot', fit: 'regular', fullness });
        const label = `${length} ${fullness}`;
        expect(d.pieces.map((pc) => pc.name), label).toEqual(['Sleeve']);
        expect(d.bicep, label).toBeGreaterThan(arms.upper_arm * 1.6);
        expect(d.capHeight, label).toBeGreaterThan(fitted.capHeight + 4);
        // The crown is gathered in: longer than the armhole by its fullness.
        expect(d.gathers!.crown!, label).toBeGreaterThan(10);
        const [under, elbow, hem] = d.profile!;
        expect(under.round, label).toBe(d.bicep);
        expect(elbow.round, label).toBeLessThan(d.bicep * 0.6);
        expect(hem.round, label).toBeLessThanOrEqual(elbow.round);
        expect(run(d.pieces[0], 'sleeve-front'), label).toBeCloseTo(run(d.pieces[0], 'sleeve-back'), 0);
        // A long one closes at the wrist with a vent, as a fitted sleeve does.
        if (length === 'long') expect(d.vent?.lengthCm, label).toBe(VENT_CM);
        expect(checkPattern([...b.pieces, ...d.pieces]).filter((c) => /Sleeve/.test(c.label) && !c.ok), label).toEqual([]);
      }
  });
  // A gigot's taller crown is gathered up into its head, not let down the arm (open findings ED1, Dec 25): measured from
  // its tall crown's top, its elbow narrowing sat on the upper arm and it ended short of the wrist.
  it('keeps the arm under its head: the underseam, the elbow and the slider lengths as a plain sleeve has them', () => {
    const plain = draftSleeve(b, arms, { ...style, length: 'long', shape: 'straight', fit: 'regular' });
    for (const volume of [1.5, 1.9, 2.3, 2.8]) {
      const d = draftSleeve(b, arms, { ...style, length: 'long', shape: 'gigot', fit: 'regular', volume });
      const up = d.gatheredUp!;
      expect(up, `${volume}`).toBeGreaterThan(3);
      expect(d.lengthCm - d.capHeight, `${volume} underseam`).toBeGreaterThan(plain.lengthCm - plain.capHeight - 2.5);
      expect(d.lengthCm - d.capHeight, `${volume} underseam`).toBeLessThan(plain.lengthCm - plain.capHeight + 2.5);
      // The slider reads down the arm: its long length is a plain sleeve's, and set there it drafts the named long.
      expect(d.length.named.long, `${volume} slider`).toBeCloseTo(plain.length.named.long, 0);
      const set = draftSleeve(b, arms, { ...style, length: 'long', shape: 'gigot', fit: 'regular', volume, lengthCm: d.length.named.long });
      expect(set.lengthCm, `${volume} set on the slider`).toBeCloseTo(d.lengthCm, 0);
      // The elbow narrowing falls at the arm's elbow, below the plain crown, not up on the upper arm.
      expect(d.profile![1].at - up, `${volume} elbow`).toBeGreaterThan(plain.capHeight + 10);
    }
  });
  // Its underseams round the elbow, where the head meets the fitted forearm (open findings ED4, Dec 29): run in as two
  // straight lines they turned there in a hard corner, a point on the sleeve and in All round.
  it('rounds its elbow, with no corner down either underseam', () => {
    for (const volume of [1.5, 1.9, 2.3, 2.8]) {
      const d = draftSleeve(b, arms, { ...style, length: 'long', shape: 'gigot', fit: 'regular', volume });
      const { pts, tags } = d.pieces[0].outline.taggedPoints(24);
      for (const tag of ['sleeve-front', 'sleeve-back']) {
        const on = pts.filter((_, i) => tags[i] === tag || tags[(i + pts.length - 1) % pts.length] === tag);
        let worst = 0;
        for (let i = 1; i < on.length - 1; i++) {
          const a = Math.atan2(on[i].y - on[i - 1].y, on[i].x - on[i - 1].x);
          const c = Math.atan2(on[i + 1].y - on[i].y, on[i + 1].x - on[i].x);
          const turn = Math.abs((((c - a) * 180) / Math.PI + 540) % 360 - 180);
          if (Math.hypot(on[i].x - on[i - 1].x, on[i].y - on[i - 1].y) > 0.05) worst = Math.max(worst, turn);
        }
        expect(worst, `${volume} ${tag}`).toBeLessThan(6);
      }
      expect(run(d.pieces[0], 'sleeve-front'), `${volume}`).toBeCloseTo(run(d.pieces[0], 'sleeve-back'), 0);
    }
  });
  it('grows with the volume set on the From history dial, to no more than its limit', () => {
    const at = (volume: number) => draftSleeve(b, arms, { ...style, length: 'long', shape: 'gigot', fit: 'regular', volume });
    const [subtle, era, bold, runway, past] = [1.5, 1.9, 2.3, 2.8, 9].map(at);
    expect(subtle.bicep).toBeLessThan(era.bicep);
    expect(era.bicep).toBeLessThan(bold.bicep);
    expect(bold.bicep).toBeLessThan(runway.bicep);
    expect(runway.gathers!.crown!).toBeGreaterThan(subtle.gathers!.crown!);
    expect(past.bicep).toBeCloseTo(at(MAX_VOLUME).bicep, 5);
    // The forearm stays the same however big the head.
    expect(runway.hemCm).toBeCloseTo(subtle.hemCm, 1);
  });
  it('widens a puff on the dial too', () => {
    const puff = (volume?: number) => draftSleeve(b, arms, { ...style, length: 'short', shape: 'puff', fit: 'regular', ...(volume ? { volume } : {}) });
    expect(puff(2.4).bicep).toBeGreaterThan(puff().bicep * 1.5);
  });
  it("keeps a Subtle puff lower and narrower than the period one", () => {
    const puff = (volume?: number) => draftSleeve(b, arms, { ...style, length: 'short', shape: 'puff', fit: 'regular', ...(volume ? { volume } : {}) });
    expect(puff(1.2).bicep).toBeLessThan(puff().bicep);
    expect(puff(1.2).capHeight).toBeLessThan(puff().capHeight);
    // Runway still stands well above the period puff.
    expect(puff(2.6).capHeight).toBeGreaterThan(puff().capHeight + 3);
  });
});
