import { describe, expect, it } from 'vitest';
import { COLLECTION, TESTER_LOOK, lookChoices, lookDropsLength, lookPatchKeeping, lookFabric, lookFlat, lookLowWaistMissing, lookNameOf, lookPatch, lookRenewed, lookResized, lookValues } from './collection';
import { randomBody, rng } from './engine/randomBodies';
import { EXAMPLE_BODY, EXAMPLE_VALUES, isComplete } from './measurements';
import { DEFAULT_BODICE, DEFAULT_JACKET_CHOICES, DEFAULT_TROUSERS_CHOICES, type PatternChoices } from './garments';

describe('the Maison collection', () => {
  it('numbers its looks in order, with unique names', () => {
    // A set's pieces share their look's number, side by side.
    const numbers = [...new Set(COLLECTION.map((l) => l.number))];
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
    for (const n of numbers) {
      const pieces = COLLECTION.filter((l) => l.number === n);
      if (pieces.length > 1) expect(new Set(pieces.map((l) => l.set)).size, `look ${n}`).toBe(1);
      if (pieces.length > 1) expect(pieces[0].set, `look ${n}`).toBeDefined();
    }
    expect(new Set(COLLECTION.map((l) => l.id)).size).toBe(COLLECTION.length);
  });

  it("names each look's colour, so it is drawn in the season's colours", () => {
    for (const look of COLLECTION) expect(lookFabric(look.fabric).colour, look.id).toBeDefined();
  });

  it('draws every look to the sample measurements', () => {
    for (const look of COLLECTION) {
      expect(isComplete(EXAMPLE_VALUES, look.garment)).toBe(true);
      const flat = lookFlat(look, lookValues(look, {}).values);
      expect(flat, look.id).toBeDefined();
      expect(flat!.views.map((v) => v.label)).toEqual(['FRONT', 'BACK']);
    }
  });

  it('draws every look to most bodies', () => {
    let drawn = 0;
    let tried = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const body = { ...EXAMPLE_VALUES, ...randomBody(rng(seed)) };
      for (const look of COLLECTION) {
        tried++;
        if (lookFlat(look, body)) drawn++;
      }
    }
    expect(drawn / tried).toBeGreaterThan(0.95);
  });

  it('saves each look under its garment', () => {
    for (const look of COLLECTION) {
      const patch = lookPatch(look);
      expect(patch.garment).toBe(look.garment);
      const key = look.garment === 'skirt' ? 'choices' : look.garment;
      expect(patch[key]).toBe(look.choices);
    }
  });

  it('draws a long-sleeved look with its sleeves before the arms are measured', () => {
    const shirt = COLLECTION.find((l) => l.id === 'ice-peplum')!;
    const { arm_length: _a, upper_arm: _u, ...noArms } = EXAMPLE_VALUES;
    const withArms = lookFlat(shirt, EXAMPLE_VALUES)!;
    const without = lookFlat(shirt, noArms)!;
    // Sleeves out at each side make it about as wide as when drawn with the arms; without them it is far narrower.
    expect(without.width).toBeGreaterThan(withArms.width * 0.9);
  });
  it("fits a trouser look's drawn length and leg to the wearer, and leaves the sample body's as drawn", () => {
    const bermuda = COLLECTION.find((l) => l.id === 'gold-shorts')!;
    expect(lookChoices(bermuda, EXAMPLE_BODY)).toEqual(bermuda.choices);
    const tall = lookChoices(bermuda, { ...EXAMPLE_BODY, waist_to_knee: EXAMPLE_BODY.waist_to_knee! * 1.1, full_hip: EXAMPLE_BODY.full_hip! * 1.2 }) as { lengthCm: number; legCm: { knee: number; hem: number } };
    const drawn = bermuda.choices as { lengthCm: number; legCm: { knee: number; hem: number } };
    expect(tall.lengthCm).toBeCloseTo(drawn.lengthCm * 1.1, 0);
    // By the hip, plus the little more a hip past 105 cm takes (here 108: 0.6 cm).
    expect(tall.legCm.hem).toBeCloseTo(drawn.legCm.hem * 1.2 + 0.6, 0);
  });
  // Scaled by the hip alone the straight leg read pegged from the back on a 124 cm hip in 3D; about 4 cm more hung straight.
  it("gives a trouser look's leg a little more on a fuller hip, and none up to a 105 cm hip", () => {
    const bermuda = COLLECTION.find((l) => l.id === 'gold-shorts')!;
    const drawn = (bermuda.choices as { legCm: { knee: number; hem: number } }).legCm;
    const hemAt = (hip: number) => (lookChoices(bermuda, { ...EXAMPLE_BODY, full_hip: hip }) as { legCm: { knee: number; hem: number } }).legCm;
    const by = (hip: number) => (drawn.hem * hip) / EXAMPLE_BODY.full_hip!;
    expect(hemAt(105).hem).toBeCloseTo(by(105), 0);
    expect(hemAt(86).hem).toBeCloseTo(by(86), 0);
    expect(hemAt(124).hem - by(124)).toBeGreaterThan(3);
    expect(hemAt(124).hem - by(124)).toBeLessThan(4.6);
    expect(hemAt(124).knee).toBe(hemAt(124).hem);
  });

  // Fit tester walk, Nov 14: a petite tester measured the basics, picked the Blush Shift, then took the rest. The look
  // was made on the sample body, so her mini wasn't let down and Style lost the look's name.
  it('a look made before the measurements were all in is sized again once they are', () => {
    const shift = COLLECTION.find((l) => l.name === 'Blush Shift')!;
    const basics = { waist: 64, full_bust: 82, full_hip: 88, waist_to_floor: 94, height: 152 };
    expect(lookValues(shift, basics).own).toBe(false);
    const made = lookPatch(shift, lookValues(shift, basics).values) as unknown as { dress: PatternChoices };
    const all = { ...basics, high_bust: 78, shoulder_width: 35, nape_to_waist: 37, front_hps_to_waist: 40, bust_depth: 23, waist_to_hip: 20.5, waist_to_knee: 52 };
    expect(lookValues(shift, all).own).toBe(true);
    // Its name holds either way: only the length differs (testers, Nov 17).
    expect(lookNameOf('dress', made.dress, all)).toBe('Blush Shift');
    const again = lookResized('dress', made.dress, all) as unknown as { dress: PatternChoices & { skirt: { lengthCm?: number } } };
    expect(again.dress.skirt.lengthCm).toBeDefined();
    expect(lookNameOf('dress', again.dress, all)).toBe('Blush Shift');
    // Sized once, or changed by the maker, it is left alone.
    expect(lookResized('dress', again.dress, all)).toBeUndefined();
    expect(lookResized('dress', { ...made.dress, fit: 'relaxed' } as PatternChoices, all)).toBeUndefined();
  });

  // Dec 2026: a tester fullest just below her waist could not wear her Chocolate Barrel Trouser, whose low band was cut
  // to a guess of her body there. A look that sits low asks for the low waist; one at the waist never does.
  it('asks a look that sits low for the low waist, and no other', () => {
    const low = COLLECTION.filter((l) => lookLowWaistMissing(l, EXAMPLE_VALUES).length).map((l) => l.id);
    expect(low).toEqual(expect.arrayContaining(['chocolate-barrel', 'black-pleated-skirt', 'gold-shorts']));
    for (const l of COLLECTION.filter((x) => low.includes(x.id))) {
      expect(['skirt', 'trousers'], l.name).toContain(l.garment);
      expect(lookLowWaistMissing(l, { ...EXAMPLE_VALUES, low_waist: 88 }), l.name).toEqual([]);
    }
    const barrel = COLLECTION.find((l) => l.id === 'chocolate-barrel')!;
    expect(lookLowWaistMissing({ choices: { ...barrel.choices, rise: 'mid' } as PatternChoices }, EXAMPLE_VALUES)).toEqual([]);
    expect(lookLowWaistMissing({ choices: { ...barrel.choices, rise: 'mid', riseCm: -5 } as PatternChoices }, EXAMPLE_VALUES)).toEqual(['low_waist']);
  });

  // Code review, Dec 29: the Blush Shift's neck was lowered by a setting on the look, so a shift saved before that no
  // longer matched it. It read "Your dress", was not sized again, and kept the old neck.
  it('a look saved before the house changed its cut is still the look, and takes the cut as it is now', () => {
    const shift = COLLECTION.find((l) => l.name === 'Blush Shift')!;
    const all = { waist: 64, full_bust: 82, full_hip: 88, waist_to_floor: 94, height: 152, high_bust: 78, shoulder_width: 35, nape_to_waist: 37, front_hps_to_waist: 40, bust_depth: 23, waist_to_hip: 20.5, waist_to_knee: 52 };
    type Shift = { bodice: Record<string, unknown>; skirt: Record<string, unknown> };
    const before = (c: Shift): Shift => {
      const { neckLower: _n, ...bodice } = c.bodice;
      return { ...c, bodice };
    };
    const as = (c: Shift) => c as unknown as PatternChoices;
    const now = (lookPatch(shift, all) as unknown as { dress: Shift }).dress;
    expect(now.bodice.neckLower).toBe(1);
    // Saved on her own measurements, with her own length set on the hem handle.
    const saved = before(now);
    const hers: Shift = { ...saved, skirt: { ...saved.skirt, lengthCm: 80 } };
    expect(lookNameOf('dress', as(hers), all)).toBe('Blush Shift');
    const renewed = (lookRenewed('dress', as(hers), all) as unknown as { dress: Shift }).dress;
    expect(renewed.bodice.neckLower).toBe(1);
    expect(renewed.skirt.lengthCm).toBe(80);
    expect({ ...renewed, bodice: { ...renewed.bodice, neckLower: undefined } }).toEqual({ ...hers, bodice: { ...hers.bodice, neckLower: undefined } });
    // Up to date, or changed by the maker, it is left alone.
    expect(lookRenewed('dress', as(renewed), all)).toBeUndefined();
    expect(lookRenewed('dress', as({ ...hers, bodice: { ...hers.bodice, neckline: 'scoop' } }), all)).toBeUndefined();
    // Saved on the sample body before her measurements were all in, it is still sized to her, with the cut as it is now.
    const sample = before((lookPatch(shift, lookValues(shift, { waist: 64 }).values) as unknown as { dress: Shift }).dress);
    const sized = (lookResized('dress', as(sample), all) as unknown as { dress: Shift }).dress;
    expect(sized).toEqual(now);
    // Every look as it is now needs nothing.
    for (const look of COLLECTION) expect(lookRenewed(look.garment, lookChoices(look, lookValues(look, all).values), all), look.name).toBeUndefined();
  });

  // Testers, Nov 17: dragging the Blush Shift's hem on the drawing lost its name (and, on a named length, its cut).
  // A tester's own length keeps the look's name on Style and on the print; any other change still drops it.
  it("keeps a look's name when only its length is changed", () => {
    const lengths: Record<string, (c: Record<string, unknown>) => Record<string, unknown>> = {
      dress: (c) => ({ ...c, skirt: { ...(c.skirt as object), length: 'maxi', lengthCm: 90 } }),
      skirt: (c) => ({ ...c, length: 'midi', kneeShare: undefined, lengthCm: 70 }),
      trousers: (c) => ({ ...c, length: 'cropped', lengthCm: 80 }),
      bodice: (c) => ({ ...c, dropCm: 12 }),
      jacket: (c) => ({ ...c, length: 'hip', dropCm: undefined }),
    };
    for (const look of COLLECTION.filter((l) => lengths[l.garment])) {
      const c = lookChoices(look, EXAMPLE_VALUES) as unknown as Record<string, unknown>;
      expect(lookNameOf(look.garment, lengths[look.garment](c) as unknown as PatternChoices, EXAMPLE_VALUES), look.name).toBe(look.name);
      expect(lookNameOf(look.garment, { ...c, fit: c.fit === 'relaxed' ? 'fitted' : 'relaxed' } as unknown as PatternChoices, EXAMPLE_VALUES), look.name).toBeUndefined();
    }
    // No two looks are the same garment but for their length, so a length never turns one look into another.
    const same = COLLECTION.filter((a) => lengths[a.garment] && COLLECTION.some((b) => b !== a && b.garment === a.garment && lookNameOf(b.garment, lengths[b.garment](lookChoices(a, EXAMPLE_VALUES) as never) as never, EXAMPLE_VALUES) === b.name));
    expect(same.map((l) => l.name)).toEqual([]);
  });
});

// Style offers a tester on a plain garment the look they sew (testers, Nov 18): each one has to be a look in the
// collection, made from that garment, or the offer quietly stops showing.
describe('the fit testers\' looks', () => {
  it('are the five tester pieces, each a look made from its own garment', () => {
    expect(Object.values(TESTER_LOOK).sort()).toEqual(['black-pleated-skirt', 'black-vest', 'blush-shift', 'chocolate-barrel', 'ice-peplum']);
    for (const [garment, id] of Object.entries(TESTER_LOOK)) expect(COLLECTION.find((l) => l.id === id)?.garment, id).toBe(garment);
  });
});

// Pretend tester, Nov 18: opening the tester's look from the plain garment dropped the length she had set on it.
describe('a look opened from the plain garment', () => {
  const look = (id: string) => COLLECTION.find((l) => l.id === id)!;
  it('keeps a length the maker set, and the look\'s own when none was set', () => {
    const trousers = lookPatchKeeping(look('chocolate-barrel'), EXAMPLE_VALUES, { ...DEFAULT_TROUSERS_CHOICES, lengthCm: 94 }, DEFAULT_TROUSERS_CHOICES).trousers as { lengthCm?: number; leg: string };
    expect(trousers.lengthCm).toBe(94);
    expect(trousers.leg).toBe((lookChoices(look('chocolate-barrel'), EXAMPLE_VALUES) as { leg?: string }).leg);
    expect(lookPatchKeeping(look('chocolate-barrel'), EXAMPLE_VALUES, DEFAULT_TROUSERS_CHOICES, DEFAULT_TROUSERS_CHOICES)).toEqual(lookPatch(look('chocolate-barrel'), EXAMPLE_VALUES));
    const vest = lookPatchKeeping(look('black-vest'), EXAMPLE_VALUES, { ...DEFAULT_JACKET_CHOICES, length: 'cropped' }, DEFAULT_JACKET_CHOICES).jacket as { length: string; dropCm?: number };
    expect(vest).toMatchObject({ length: 'cropped' });
    expect(vest.dropCm).toBeUndefined();
    // Still the look, by its name.
    expect(lookNameOf('trousers', trousers as never, EXAMPLE_VALUES)).toBe('Chocolate Barrel Trouser');
  });
  // Cat moved the Ice Peplum's seam up to the waist and lengthened the peplum for round 2 (Dec 31). A tester who saved
  // the top in round 1 opens the look as it is cut now, not the old seam under the old name.
  it('brings a top saved as the look was cut before to the look as it is now, and leaves a changed one alone', () => {
    const peplum = look('ice-peplum');
    const before = peplum.was![0] as unknown as PatternChoices;
    const renewed = lookRenewed('bodice', before, EXAMPLE_VALUES) as unknown as { bodice: Record<string, unknown> };
    expect(renewed.bodice).toEqual(lookChoices(peplum, EXAMPLE_VALUES));
    expect(renewed.bodice.dropCm).toBeUndefined();
    expect(renewed.bodice.peplumDeep).toBe(1.6);
    expect(lookRenewed('bodice', renewed.bodice as unknown as PatternChoices, EXAMPLE_VALUES)).toBeUndefined();
    // One whose seam she had moved gets the new seam too: where the seam sits is the change.
    expect((lookRenewed('bodice', { ...before, length: 'high_hip', dropCm: 9 } as unknown as PatternChoices, EXAMPLE_VALUES) as unknown as { bodice: Record<string, unknown> }).bodice).toEqual(lookChoices(peplum, EXAMPLE_VALUES));
    expect(lookRenewed('bodice', { ...before, neckline: 'scoop' } as unknown as PatternChoices, EXAMPLE_VALUES)).toBeUndefined();
  });
  it('brings a slip saved with the neck it had before to the lower neck, and leaves a changed one alone', () => {
    const slip = look('ivory-slip');
    const before = slip.was![0] as unknown as PatternChoices;
    const renewed = lookRenewed('dress', before, EXAMPLE_VALUES) as unknown as { dress: { bodice: { neck: { frontDepth: number; backDepth: number } } } };
    expect(renewed.dress).toEqual(lookChoices(slip, EXAMPLE_VALUES));
    expect(renewed.dress.bodice.neck.frontDepth).toBe(25);
    expect(renewed.dress.bodice.neck.backDepth).toBe(18);
    expect(lookRenewed('dress', renewed.dress as unknown as PatternChoices, EXAMPLE_VALUES)).toBeUndefined();
    // One whose hem she had moved keeps her hem and gets the neck.
    const longer = JSON.parse(JSON.stringify(before)) as { skirt: { floorClear?: number; lengthCm?: number } };
    longer.skirt.lengthCm = 95;
    delete longer.skirt.floorClear;
    const hers = lookRenewed('dress', longer as unknown as PatternChoices, EXAMPLE_VALUES) as unknown as { dress: { bodice: { neck: { frontDepth: number } }; skirt: { lengthCm?: number; floorClear?: number } } };
    expect(hers.dress.bodice.neck.frontDepth).toBe(25);
    expect(hers.dress.skirt.lengthCm).toBe(95);
    expect(hers.dress.skirt.floorClear).toBeUndefined();
    const changed = JSON.parse(JSON.stringify(before)) as { bodice: { bustEase: number } };
    changed.bodice.bustEase = 8;
    expect(lookRenewed('dress', changed as unknown as PatternChoices, EXAMPLE_VALUES)).toBeUndefined();
  });
  it('leaves a top\'s length to the look, so its peplum can hang', () => {
    expect(lookPatchKeeping(look('ice-peplum'), EXAMPLE_VALUES, { ...DEFAULT_BODICE, length: 'long' }, DEFAULT_BODICE)).toEqual(lookPatch(look('ice-peplum'), EXAMPLE_VALUES));
  });

  it('says when a top\'s length is left behind, and only then', () => {
    expect(lookDropsLength(look('ice-peplum'), { ...DEFAULT_BODICE, length: 'high_hip', dropCm: 9 }, DEFAULT_BODICE)).toBe(true);
    expect(lookDropsLength(look('ice-peplum'), DEFAULT_BODICE, DEFAULT_BODICE)).toBe(false);
    // (The look's own length is the waist since Dec 31; its old seam, 6 cm below, is now a length left behind.)
    expect(lookDropsLength(look('ice-peplum'), { ...DEFAULT_BODICE, length: 'waist', dropCm: 6 }, DEFAULT_BODICE)).toBe(true);
    expect(lookDropsLength(look('ice-peplum'), { ...DEFAULT_BODICE, length: 'waist' }, { ...DEFAULT_BODICE, length: 'high_hip' })).toBe(false);
    // Every other tester look carries the length across, so has nothing to say.
    expect(lookDropsLength(look('chocolate-barrel'), { ...DEFAULT_TROUSERS_CHOICES, lengthCm: 94 }, DEFAULT_TROUSERS_CHOICES)).toBe(false);
  });
});

// A peplum tester with a top's measurements but no waist to hip saw "This look can't be drafted to these measurements"
// on the Ice Peplum's card, and read it as being told she was too big for it (tester, Nov 18). Every look draws.
describe('a look card always has a drawing', () => {
  const IN = 2.54;
  const look = (id: string) => COLLECTION.find((l) => l.id === id)!;
  const topOnly = { height: 66 * IN, full_bust: 44 * IN, high_bust: 41 * IN, waist: 42 * IN, shoulder_width: 17 * IN, nape_to_waist: 18 * IN, front_hps_to_waist: 22.5 * IN, bust_depth: 14.5 * IN, full_hip: 43 * IN };
  it('draws every look to these measurements, or to the sample while one is still to take', () => {
    for (const l of COLLECTION) expect(lookFlat(l, lookValues(l, topOnly).values), l.id).toBeDefined();
    expect(lookValues(look('ice-peplum'), topOnly).own).toBe(false);
    expect(lookValues(look('ice-peplum'), { ...topOnly, waist_to_hip: 21 }).own).toBe(true);
    expect(lookFlat(look('ice-peplum'), { ...topOnly, waist_to_hip: 21 })).toBeDefined();
  });
});
