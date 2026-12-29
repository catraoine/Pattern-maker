import { describe, expect, it } from 'vitest';
import { HouseLook, lookFlat } from '../collection';
import { isBodice, isDress, isOuter, isTee, isTrousers } from '../garments';
import { EXAMPLE_VALUES } from '../measurements';
import { styleOnly } from './feedbackStyle';
import { skirtDetailOf } from '../engine/skirtVolume';
import { PIECE_KINDS, seamUnsure, withWaistSeam, backMissing, backWords, choicesFor, mainPiece, pieceNote, piecesToPick, skirtChoices, withBack } from './garments';
import type { PhotoMeasures, PhotoReading, TopReading } from './types';

const top: TopReading = {
  fit: { value: 'regular', confidence: 'medium' },
  neckline: 'v',
  sleeve: 'short',
  sleeveShape: 'puff',
  length: 'waist',
  seams: 'darts',
  opening: 'back',
  collar: 'none',
  peplum: 'none',
  boned: false,
  knit: false,
  waistSeam: true,
};

const dress: PhotoReading = {
  garment: 'dress',
  pieces: [{ garment: 'dress', x: 0.5, y: 0.5 }],
  silhouette: { value: 'a_line', confidence: 'high' },
  length: { value: 'knee', confidence: 'medium' },
  fit: { value: 'regular', confidence: 'medium' },
  shape: { hemAt: 0.56, hemFullness: 1.5, flareAt: null, confidence: 'medium' },
  extras: { volume: 'none', asymHem: 'none', pockets: true, elasticWaist: false },
  top,
  trousers: null,
  outer: null,
  details: '',
};

const outfit: PhotoReading = {
  ...dress,
  garment: 'jacket',
  pieces: [
    { garment: 'jacket', x: 0.5, y: 0.3 },
    { garment: 'trousers', x: 0.5, y: 0.75 },
    { garment: 'jacket', x: 0.4, y: 0.3 },
  ],
  top: { ...top, neckline: 'crew', knit: true, sleeve: 'long', sleeveShape: 'straight', length: 'hip' },
  trousers: { fit: { value: 'fitted', confidence: 'medium' }, leg: 'wide', length: 'ankle', elasticWaist: false, opening: 'side_zip', pockets: 'slant' },
  outer: { fit: { value: 'regular', confidence: 'high' }, length: 'knee', front: 'double', collar: 'notched', pockets: 'welt', shaping: 'princess', pads: 'structured', flare: 'straight' },
};

/** The garment drafts on the sample body, the way the collection checks its looks. */
const drafts = (r: PhotoReading, g: (typeof PIECE_KINDS)[number]) => lookFlat({ choices: choicesFor(r, g) } as HouseLook, EXAMPLE_VALUES) !== undefined;

describe('a photo read as any garment', () => {
  it('drafts every garment from a dress photo and from an outfit photo', () => {
    for (const r of [dress, outfit]) for (const g of PIECE_KINDS) expect(drafts(r, g), `${r.garment} as ${g}`).toBe(true);
  });

  it('drafts every garment from an older skirt-only reading', () => {
    const { pieces: _p, extras: _e, top: _t, trousers: _tr, outer: _o, ...old } = dress;
    for (const g of PIECE_KINDS) expect(drafts({ ...old, garment: 'skirt' }, g), g).toBe(true);
  });

  it('saves each garment under its own kind', () => {
    expect(isDress(choicesFor(dress, 'dress'))).toBe(true);
    expect(isBodice(choicesFor(dress, 'top'))).toBe(true);
    expect(isTee(choicesFor(dress, 'tee'))).toBe(true);
    expect(isTrousers(choicesFor(outfit, 'trousers'))).toBe(true);
    const coat = choicesFor(outfit, 'coat');
    expect(isOuter(coat) && coat.garment).toBe('coat');
  });

  it('carries the bodice, sleeves and skirt into a dress', () => {
    const c = choicesFor(dress, 'dress');
    if (!isDress(c)) throw new Error('not a dress');
    expect(c.bodice).toMatchObject({ neckline: 'v', sleeve: 'short', sleeveShape: 'puff', length: 'waist', peplum: 'none' });
    expect(c.skirt).toMatchObject({ silhouette: 'a_line', length: 'knee', pockets: 'inseam' });
  });

  it('reads a jacket length as the nearest coat length and back', () => {
    const coat = choicesFor(outfit, 'coat');
    const jacket = choicesFor(outfit, 'jacket');
    expect(isOuter(coat) && coat.length).toBe('knee');
    expect(isOuter(jacket) && jacket.length).toBe('long');
    expect(isOuter(coat) && coat.front).toBe('double');
  });

  it('starts fitted only when the photo clearly shows it', () => {
    const t = choicesFor(outfit, 'trousers');
    expect(isTrousers(t) && t.fit).toBe('regular');
  });

  it('keeps slant pockets only beside a fly', () => {
    const t = choicesFor(outfit, 'trousers');
    expect(isTrousers(t) && t.pockets).toBe('inseam');
  });

  it('labels the pieces only when the photo shows more than one, once each', () => {
    expect(piecesToPick(dress)).toEqual([]);
    expect(piecesToPick(outfit).map((p) => p.garment)).toEqual(['jacket', 'trousers']);
    expect(mainPiece({ ...dress, garment: 'other' })).toBeUndefined();
  });

  it('says when a dress has no waist seam', () => {
    // A dropped seam is drafted where it is, so no note; a dress with no seam that can't be drafted in one gets it.
    expect(pieceNote({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'dropped' } }, 'dress')).toBe('');
    expect(pieceNote({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'none', opening: 'front_buttons' } }, 'dress')).toMatch(/no waist seam/);
    expect(pieceNote(dress, 'dress')).toBe('');
  });

  it('drafts no waist seam when the reading says there is none at the natural waist (Dec 18)', () => {
    // The film's python shift came back as no seam at the waist, its place left at "natural" and its cut "seam": the
    // three disagreed, and the dress was drafted with a seam it doesn't have.
    const shift: PhotoReading = { ...dress, silhouette: { value: 'straight', confidence: 'low' }, fit: { value: 'relaxed', confidence: 'low' }, top: { ...top, fit: { value: 'relaxed', confidence: 'medium' }, seams: 'none', sleeve: 'long', sleeveShape: 'straight', waistSeam: false, waistSeamAt: 'natural', dressCut: 'seam' } };
    const c = choicesFor(shift, 'dress');
    expect(isDress(c) && c.skirt.noSeam).toBe('shift');
    expect(isDress(c) && c.waistSeam).toBeFalsy();
    expect(drafts(shift, 'dress')).toBe(true);
    // A seam that is seen stays: at the waist, and a dropped one where it is.
    const seamed = choicesFor({ ...dress, top: { ...top, waistSeam: true, waistSeamAt: 'natural' } }, 'dress');
    expect(isDress(seamed) && seamed.skirt.noSeam).toBeFalsy();
    const dropped = choicesFor({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'dropped' } }, 'dress');
    expect(isDress(dropped) && dropped.skirt.noSeam).toBeFalsy();
    expect(isDress(dropped) && dropped.waistSeam).toBe('dropped');
  });
});

describe('a button-front dress cut in one (Dec 23)', () => {
  it('is drafted as a shift that buttons down the front, not with a waist seam', () => {
    const r: PhotoReading = { ...dress, fit: { value: 'relaxed', confidence: 'high' }, top: { ...top, fit: { value: 'relaxed', confidence: 'high' }, opening: 'front_buttons', collar: 'shirt', waistSeam: false, waistSeamAt: 'none', dressCut: 'shift' } };
    const c = choicesFor(r, 'dress');
    expect(isDress(c) && c.skirt.noSeam).toBe('shift');
    expect(isDress(c) && c.bodice.closure).toBe('front_buttons');
    expect(isDress(c) && c.skirt.shiftButtons).toBe(true);
  });
  it('keeps the shirt collar of a shirt dress worn open at the neck', () => {
    const r: PhotoReading = { ...dress, fit: { value: 'relaxed', confidence: 'high' }, top: { ...top, fit: { value: 'relaxed', confidence: 'high' }, neckline: 'v', opening: 'front_buttons', collar: 'shirt', waistSeam: false, waistSeamAt: 'none', dressCut: 'shift' } };
    const c = choicesFor(r, 'dress');
    expect(isDress(c) && c.bodice.collar).toBe('shirt');
    expect(isDress(c) && c.bodice.neckline).toBe('crew');
  });
  it('keeps its seam when it is shaped close, a sheath', () => {
    const r: PhotoReading = { ...dress, top: { ...top, opening: 'front_buttons', waistSeam: false, waistSeamAt: 'none', dressCut: 'sheath' } };
    const c = choicesFor(r, 'dress');
    expect(isDress(c) && c.skirt.noSeam).toBeFalsy();
  });
});

describe('an unsure waist seam (Dec 18)', () => {
  it('is unsure only when the three seam answers disagree', () => {
    expect(seamUnsure({ ...dress, top: { ...top, waistSeam: true, waistSeamAt: 'natural', dressCut: 'seam' } })).toBe(false);
    expect(seamUnsure({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'none', dressCut: 'shift' } })).toBe(false);
    expect(seamUnsure({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'dropped', dressCut: 'seam' } })).toBe(false);
    expect(seamUnsure({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'natural', dressCut: 'seam' } })).toBe(true);
    expect(seamUnsure({ ...dress, top: { ...top, waistSeam: true, waistSeamAt: 'none' } })).toBe(true);
    expect(seamUnsure({ ...dress, top: { ...top, waistSeam: false, waistSeamAt: 'none', dressCut: 'seam' } })).toBe(true);
  });
  it('puts the seam back, or takes it off, in one tap', () => {
    const c = choicesFor({ ...dress, top: { ...top, opening: 'back', waistSeam: true, waistSeamAt: 'natural' } }, 'dress');
    if (!isDress(c)) throw new Error('a dress');
    const inOne = withWaistSeam(c, false);
    expect(inOne.skirt.noSeam).toBe('sheath');
    expect(withWaistSeam(inOne, true).skirt.noSeam).toBeUndefined();
  });
});

describe('skirt details from a photo', () => {
  const skirt = (extras: Partial<NonNullable<PhotoReading['extras']>>, more: Partial<PhotoReading> = {}) =>
    skirtChoices({ ...dress, garment: 'skirt', ...more, extras: { volume: 'none', asymHem: 'none', pockets: false, elasticWaist: false, ...extras } });

  it('adds pleats in place of the exact proportions', () => {
    const c = skirt({ volume: 'box' });
    expect(c.pleats).toBe('box');
    expect(c.shape).toBeUndefined();
  });

  it('drops details the shape does not allow', () => {
    expect(skirt({ volume: 'knife' }, { silhouette: { value: 'circle', confidence: 'high' } }).pleats).toBeUndefined();
    expect(skirt({ elasticWaist: true }, { silhouette: { value: 'pencil', confidence: 'high' } }).waist).toBeUndefined();
    expect(skirt({ volume: 'knife', pockets: true }).pockets).toBeUndefined();
  });

  it('adds an elastic waist, pockets and a high-low hem', () => {
    expect(skirt({ elasticWaist: true, pockets: true })).toMatchObject({ waist: 'elastic', pockets: 'inseam' });
    expect(skirt({ asymHem: 'high_low' }).asymHem).toBe('high_low');
  });
});

describe("a photo's exact sizes", () => {
  const body = { waist_to_floor: 104, arm_length: 60 };
  const measures = { neckDepthCm: 22, sleeveEndsAt: 0.4, topHemAt: 0.18, trouserHemAt: 0.8 };
  const read = { ...outfit, top: { ...top, length: 'hip' as const }, measures };

  it('deepens an open neckline, and sets the sleeve, top hem and trouser length on the wearer', () => {
    const c = choicesFor(read, 'top', body);
    expect(isBodice(c) && c.neck?.frontDepth).toBe(22);
    expect(isBodice(c) && c.sleeveCm).toBe(24);
    expect(isBodice(c) && c.dropCm).toBe(19);
    const t = choicesFor(read, 'trousers', body);
    expect(isTrousers(t) && t.lengthCm).toBe(83);
    for (const g of ['top', 'dress', 'trousers'] as const) expect(lookFlat({ choices: choicesFor(read, g, body) } as HouseLook, EXAMPLE_VALUES), g).toBeDefined();
  });

  it("leaves the wearer's measurements out of the style sent with a \"Did we read it right?\" answer", () => {
    // The policy says that answer carries no measurements; sizes set on her body would give them back.
    // Every size a photo can read, so a new one that is scaled to her body can't slip past (the type asks for all).
    const every: Required<PhotoMeasures> = { ...measures, bustRoom: 1.2, kneeRoom: 0.5, legHemRoom: 0.45, outerHemAt: 0.5, outerHemFullness: 1.2, breakCm: 20, buttons: 3, buttonGapCm: 10, shoulderOutCm: 2, yokeAtCm: 12, buttonSizeCm: 2, collarPointCm: 7, lapelWidthCm: 8, notchCm: 3 };
    const all = { ...read, measures: every };
    const her = { waist_to_floor: 104, arm_length: 60, full_bust: 92, full_hip: 100, waist_to_knee: 58, front_hps_to_waist: 44 };
    const other = { waist_to_floor: 106, arm_length: 63, full_bust: 95, full_hip: 103, waist_to_knee: 60, front_hps_to_waist: 46 };
    for (const g of ['top', 'dress', 'trousers', 'jacket', 'coat'] as const) {
      expect(choicesFor(all, g, her), g).not.toEqual(choicesFor(all, g, other));
      expect(styleOnly(choicesFor(all, g, her)), g).toEqual(styleOnly(choicesFor(all, g, other)));
    }
  });

  it('keeps the named choice when the size is close to it, or without the measurements', () => {
    const plain = choicesFor({ ...read, measures: { ...measures, neckDepthCm: 15 } }, 'top', body);
    expect(isBodice(plain) && plain.neck).toBeUndefined();
    const noBody = choicesFor(read, 'trousers');
    expect(isTrousers(noBody) && noBody.lengthCm).toBeUndefined();
  });

  it('leaves a neckline with a collar alone', () => {
    const c = choicesFor({ ...read, top: { ...read.top, neckline: 'scoop', collar: 'peter_pan' } }, 'top', body);
    expect(isBodice(c) && c.neck).toBeUndefined();
  });
});

describe('a back photo', () => {
  const back = { shown: true, backNeck: 'v' as const, opening: 'zip' as const, slit: 'back' as const, vent: false, confidence: 'high' as const, missing: [] };

  it('adds a low back and a slit to a dress, and drafts', () => {
    const before = choicesFor(dress, 'dress');
    const after = withBack(before, back);
    expect(isDress(after) && after.bodice.back).toBe('v');
    expect(isDress(after) && after.skirt.slit).toBe('back');
    expect(backWords(before, after)).toBe('V back, back slit');
    expect(lookFlat({ choices: after } as HouseLook, EXAMPLE_VALUES)).toBeDefined();
  });

  it("takes a jacket's vent away, and changes nothing when the photo isn't the back", () => {
    const jacket = choicesFor(outfit, 'jacket');
    const after = withBack(jacket, back);
    expect(isOuter(after) && after.vent).toBe('none');
    expect(withBack(jacket, { ...back, shown: false })).toEqual(jacket);
  });

  it('lists a back the app has no option for', () => {
    expect(backMissing({ ...back, opening: 'lace_up', missing: ['back bow'] })).toEqual(['lace-up back', 'back bow']);
    expect(backMissing({ ...back, shown: false, opening: 'lace_up' })).toEqual([]);
  });
});

// The retail photo set (Dec 24): a wrap skirt and barrel-leg trousers the reader had no words for.
describe('shapes the reader learnt from the retail photo set', () => {
  const skirt: PhotoReading = { ...dress, garment: 'skirt', silhouette: { value: 'straight', confidence: 'medium' }, top: null, extras: { volume: 'none', asymHem: 'diagonal', pockets: true, elasticWaist: false, wrap: true } };
  it('drafts a skirt read as a wrap as a wrap skirt, its crossing edge not taken for a diagonal hem', () => {
    const c = skirtChoices(skirt, 'skirt');
    expect(c.wrap).toBe(true);
    expect(c.asymHem).toBeUndefined();
    expect(c.pockets).toBeUndefined();
  });
  it('keeps a pleated skirt read as a wrap pleated, as the style screen would', () => {
    const c = skirtChoices({ ...skirt, extras: { ...skirt.extras!, asymHem: 'none', volume: 'knife' } }, 'skirt');
    expect(c.wrap).toBeUndefined();
    expect(skirtDetailOf(c)).toBe('knife');
  });
  it('keeps the uneven hem of a skirt read as a wrap that can\'t be drafted as one', () => {
    const c = skirtChoices({ ...skirt, silhouette: { value: 'trumpet', confidence: 'medium' } }, 'skirt');
    expect(c.wrap).toBeUndefined();
    expect(c.asymHem).toBe('diagonal');
  });
  it('never wraps a dress skirt from this field', () => {
    expect(skirtChoices(skirt, 'dress').wrap).toBeUndefined();
  });
  it('keeps the barrel curve of barrel-leg trousers instead of measured straight widths', () => {
    const barrel: PhotoReading = { ...dress, garment: 'trousers', top: null, trousers: { fit: { value: 'regular', confidence: 'medium' }, leg: 'barrel', length: 'full', elasticWaist: false, opening: 'fly', pockets: 'slant' }, measures: { kneeRoom: 0.6, legHemRoom: 0.35 } as PhotoReading['measures'] };
    const c = choicesFor(barrel, 'trousers', { full_hip: 100, waist_to_floor: 104, waist_to_knee: 58 } as Parameters<typeof choicesFor>[2]);
    expect(isTrousers(c) && c.leg).toBe('barrel');
    expect(isTrousers(c) && c.legCm).toBeUndefined();
  });
});

// The retail photo set (Dec 27): bell and trumpet sleeves the reader had no words for, though the app makes them.
describe('sleeve shapes the reader learnt from the retail photo set', () => {
  const blouse = (sleeve: TopReading['sleeve'], sleeveShape: TopReading['sleeveShape']): PhotoReading => ({ ...dress, garment: 'top', top: { ...top, sleeve, sleeveShape } });
  it('carries bell and trumpet sleeves through to the top', () => {
    for (const shape of ['bell', 'trumpet', 'lantern', 'gigot'] as const) {
      const c = choicesFor(blouse('long', shape), 'top');
      expect(isBodice(c) && c.sleeveShape).toBe(shape);
    }
  });
  it('falls back to a shape the length allows', () => {
    const c = choicesFor(blouse('elbow', 'trumpet'), 'top');
    expect(isBodice(c) && c.sleeveShape).not.toBe('trumpet');
  });
});
