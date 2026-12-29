// The dress: the waist-length bodice and a skirt, joined at the waist. Or, for a dropped waist, a
// bodice that runs on past the waist to the high hip and a shorter skirt joined there, drafted as if
// the high hip were its waist. The skirt is drafted to the bodice rather than to a waistband: its front and back waist seams are walked to the bodice's, front
// to front and back to back, and its darts sit under the bodice's so they run on as one line through
// the seam. One long zip opens the centre back from the neck to below the waist; a shirt dress buttons
// down the front instead, from the neck through the waist seam and on down the skirt.
import { buttonShiftAllowed } from './buttonShift';
import { rucheFor, spread } from './ruche';
import { P, add, len, mul, p, sub, taggedLength, unit } from './geometry';
import type { Piece } from './piece';
import { notchesAlong, withoutNotchesNear } from './pockets';
import { BodiceDraft, BodiceMeasurements, BodiceStyle, DROP_MIN, HEAD_PASS_CM, OVER_HEAD_NECKS, PULL_ON_CM, draftBodice, girthBelowWaist } from './bodice';
import { maxRaise, raiseBodice } from './waistline';
import { snugEmpire } from './empireFit';
import { Buttons, EXTENSION_CM, backOnFold } from './collar';
import { BUTTONS_STOP_ABOVE_HEM, openSkirtFront, skirtFrontFacing } from './skirtFront';
import { DraftError, FIT_EASE, LENGTHS, NoSeam, Silhouette, SkirtDraft, SkirtMeasurements, SkirtStyle, draftSkirt, flareRange, lengthRange } from './skirt';
import { wrapSkirtAllowed } from './wrapSkirt';
import { walkingSlit } from './slit';
import { BIAS_GRAIN, SLIP_HEM, wholePiece } from './slip';
import { isTop } from './corset';
import { volumeOf } from './skirtVolume';
import type { SleeveMeasurements } from './sleeve';
import { SIDE_ZIPS } from './drape';

export type DressMeasurements = BodiceMeasurements & SkirtMeasurements & SleeveMeasurements;

/** Skirts a pulled-on dress can have: narrow enough to cut on the fold, and on the straight grain. */
const PULL_ON_SKIRTS: string[] = ['straight', 'pencil', 'a_line'];

/** Standard dress zips, in cm. */
export const DRESS_ZIPS = [45, 50, 55, 60, 65];
/** How far the zip runs on below the waist, at least, so the dress steps on over the hips. */
export const ZIP_BELOW_WAIST = 12;

/** Where the bodice and skirt meet, named: from just under the bust (empire) down to the hip (low). */
export type WaistSeam = 'empire' | 'raised' | 'natural' | 'dropped' | 'low';
/** A waist seam: a named place, or a dragged height in cm below the natural waist (negative above it). */
interface SeamChoice {
  at?: WaistSeam;
  cm?: number;
}
/** How close to the hip line a low seam can go: the skirt needs a little depth to shape over the hip. */
const LOW_ABOVE_HIP = 6;

/** How far the seam can move: up to under the bust (negative, cm above the waist), down to near the hip. */
const seamRange = (m: { waist_to_hip?: number }, raise: number) => ({ min: -raise, max: Math.max(0, (m.waist_to_hip ?? 0) - LOW_ABOVE_HIP) });

/** The seam's height in cm below the natural waist (negative above), within what the body allows. */
function seamDrop(m: { waist_to_hip?: number }, seam: SeamChoice, raise: number): number {
  const range = seamRange(m, raise);
  const WH = m.waist_to_hip ?? 0;
  const named = { empire: -raise || 0, raised: -raise / 2, natural: 0, dropped: WH / 2, low: range.max }[seam.at ?? 'natural'];
  const v = Math.max(range.min, Math.min(range.max, seam.cm ?? named));
  // Just below the waist a bodice can't shape over the hip yet, and a hair above it is the waist.
  if (v > 0 && v < DROP_MIN) return v < DROP_MIN / 2 ? 0 : DROP_MIN;
  if (v < 0 && v > -1.5) return 0;
  return Math.round(v * 10) / 10 || 0;
}

/**
 * The skirt's measurements taken from a seam `drop` cm below the natural waist (negative above it): its
 * lengths start there, and its "waist" is the body's girth there. So a midi still ends at the mid-calf,
 * and every skirt tool reads its lengths from the seam.
 */
export function fromSeam<T extends SkirtMeasurements & { high_hip?: number; full_bust?: number; underbust?: number }>(m: T, drop: number): T {
  if (!drop) return m;
  const less = (v: number | undefined) => (v === undefined ? undefined : v - drop);
  const under = m.underbust ?? (m.full_bust ? m.waist + 0.5 * (m.full_bust - m.waist) : m.waist);
  // Below the waist, the same body as the bodice's hem is cut to, so the two meet at one girth.
  const girth = drop > 0 ? girthBelowWaist(m, drop) : m.waist + (under - m.waist) * Math.min(1, -drop / 10);
  return {
    ...m,
    waist: girth,
    waist_to_hip: m.waist_to_hip - drop,
    ...(m.front_waist_to_hip !== undefined ? { front_waist_to_hip: less(m.front_waist_to_hip) } : {}),
    ...(m.back_waist_to_hip !== undefined ? { back_waist_to_hip: less(m.back_waist_to_hip) } : {}),
    waist_to_knee: m.waist_to_knee - drop,
    waist_to_floor: m.waist_to_floor - drop,
  };
}

export interface DressDraft {
  bodice: BodiceDraft;
  skirt: SkirtDraft;
  /** The bodice and skirt pieces, ready to print: the bodice's zip mark moved down into the skirt. */
  pieces: Piece[];
  /** The zip, from the neck edge, and how much of it is below the waist. */
  zipCm: number;
  zipBelowWaist: number;
  /** One-shoulder: the zip is in the right side seam, from under the arm, not at the centre back. */
  zipSide?: boolean;
  /** A shirt dress: no zip, the buttons running on below the waist, down the skirt front (in the
   * skirt's own coordinates, down from the waist). `skirt` keeps its front whole; `pieces` has it opened. */
  skirtButtons?: Buttons;
  /** No opening: it goes on over the head, the backs cut on the fold (a look's pullOn, where the dress can). */
  pullOn?: true;
  /** How far the waist seam is below the natural waist in cm: 0 at the waist, negative above it. */
  seamDrop: number;
  /** Round the waist seam as sewn, darts closed, when the seam is moved off the waist: what the seam check
   * compares the bodice and skirt seams with (the finished waist is the natural waist's room). */
  seamCm?: number;
  /** The zip's opening ends above the hips even at the longest standard zip (a hip well over the bust), so
   * the dress goes on over the head, zip open. */
  overHead?: boolean;
  /** How far it can move on this body, the same way. */
  seamRange: { min: number; max: number };
  /** Nape to hem at the centre back. */
  lengthCm: number;
  /** Cut with no waist seam: the front and back each one piece, from the shoulder to the hem. */
  noSeam?: NoSeam;
  /** A bias look cut to a set height clear of the floor: the height its hem is marked at once it has hung, in cm up
   *  from the floor, for the sewing guide. */
  hemOffFloor?: number;
  finishedBust: number;
  finishedWaist: number;
  finishedHip: number;
  warnings: string[];
}

/** The centre of the waist dart on a piece's waist edge, in cm from the centre, if it has one. */
export function waistDartAt(pc: Piece): number | undefined {
  const { pts, tags } = pc.outline.taggedPoints(2);
  for (let i = 1; i < tags.length; i++) {
    if (tags[i] !== 'dart' || tags[i - 1] !== 'waist') continue;
    let k = i;
    while (tags[k] === 'dart') k++;
    return (pts[i].x + pts[k].x) / 2;
  }
  return undefined;
}

/** A skirt piece with its zip moved from the centre back to the right side seam: the back's centre
 * mark taken off, and a ZIP ENDS notch `below` cm down the side seam of the front and back. */
function sideZip(pc: Piece, below: number, crowded: boolean, spare: number[]): Piece {
  const isBack = /back/i.test(pc.name);
  const { pts, tags } = pc.outline.taggedPoints(4);
  let k = tags.indexOf('side');
  if (k < 0) return pc;
  let acc = 0;
  while (tags[k + 1] === 'side' && acc + len(sub(pts[k + 1], pts[k])) < below) {
    acc += len(sub(pts[k + 1], pts[k]));
    k++;
  }
  const l = len(sub(pts[k + 1], pts[k]));
  const dir = unit(sub(pts[k + 1], pts[k]));
  const at: P = add(pts[k], mul(dir, Math.min(l, below - acc)));
  const out = p(dir.y, -dir.x);
  const outward = out.x >= 0 ? out : mul(out, -1);
  // The zip's end is a standard length down, so on a short waist to hip it can land beside the hip notches, where
  // the two would be read as one double notch. Then the zip's notch, matched front and back, stands in for them, taken
  // off the front and the back alike (the back's double notch sits either side of the front's single one).
  const clear = crowded ? withoutNotchesNear(pc, 'side', below, 3, spare) : pc;
  return {
    ...pc,
    notches: [...clear.notches.filter(([q, d]) => !(isBack && Math.abs(q.x) < 1e-6 && d.x < 0)), [at, outward]],
    labels: [
      ...pc.labels.filter((lb) => lb.text !== 'ZIP ENDS'),
      ...(isBack ? [{ at: add(at, p(-4.5, 0.3)), text: 'ZIP ENDS', size: 0.7 }] : []),
    ],
  };
}

/** The skirts a button front runs on down: a straight centre front cut on the fold, with no pleats,
 * godets, flounce or uneven hem in the way, and no back vent (the back is cut on the fold). */
const BUTTON_SKIRTS: Silhouette[] = ['straight', 'a_line', 'gathered', 'trumpet'];
export const buttonsOnSkirt = (s: Partial<SkirtStyle>) =>
  BUTTON_SKIRTS.includes(s.silhouette ?? 'a_line') && volumeOf({ silhouette: 'a_line', length: 'knee', ...s }) === 'none' && (!s.asymHem || s.asymHem === 'none');

export { BUTTONS_STOP_ABOVE_HEM };

/** The skirt's buttons, on from the bodice's at the same spacing, stopping short of the hem. */
function skirtButtonPlaces(bodice: Buttons, bodiceFoot: number, hem: number): Buttons {
  const at = bodice.at;
  const gap = at.length > 1 ? (at[at.length - 1] - at[0]) / (at.length - 1) : 8;
  const first = Math.max(3, gap - (bodiceFoot - at[at.length - 1]));
  const last = hem - BUTTONS_STOP_ABOVE_HEM;
  const out: number[] = [];
  for (let y = first; y <= last + 1e-6; y += gap) out.push(Math.round(y * 10) / 10);
  return { count: out.length, at: out, sizeCm: bodice.sizeCm };
}

/**
 * Whether a dress can be cut with no waist seam: the bodice block is carried on to the hem, so it needs
 * shoulders, no princess or style seams to break at the waist, no drape and no boning.
 */
export const noSeamAllowed = (b: Partial<BodiceStyle>) =>
  !isTop(b.neckline) &&
  b.neckline !== 'cowl' &&
  b.neckline !== 'one_shoulder' &&
  (b.princess ?? 'none') === 'none' &&
  !b.yoke &&
  b.empire === undefined &&
  !b.panel &&
  b.structure !== 'boned';

/** How far below where it is cut a bias hem is taken to hang once the cloth has dropped, in cm: a look cut 13 cm clear
 *  of the floor is hemmed 10 cm clear. A guess at the least a silk satin drops; CLO's own satin dropped the whole
 *  13 cm (2026-11-11), so the guide has the hem marked up from the floor after hanging, whatever the drop was. */
const BIAS_DROP = 3;

/**
 * A sheath or a shift: the bodice block drafted on past the hip to the dress's hem, so there is no
 * waist seam. A sheath keeps its waist darts as fish-eye darts and narrows a little to the hem, with a
 * walking slit at the centre back once it is past the knee; a shift has bust darts only and hangs
 * straight from the bust, easing out a little to the hem. One zip opens the centre back to below the
 * waist. The skirt is drafted too, for its length and the steps it shares, but not cut.
 */
function noSeamDress(m: DressMeasurements, bodiceStyle: Partial<BodiceStyle>, skirtStyle: Partial<SkirtStyle>, cut: NoSeam): DressDraft {
  // A bias slip dress is drafted as a shift, then each piece is cut whole on the bias (see biasCut).
  const kind: 'sheath' | 'shift' = cut === 'bias' ? 'shift' : cut;
  const buttonFront = buttonShiftAllowed(bodiceStyle, { ...skirtStyle, noSeam: cut });
  const plain: Partial<SkirtStyle> = { ...skirtStyle, silhouette: 'straight', pleats: undefined, godets: undefined, flounce: undefined, asymHem: undefined, pockets: undefined, hem: undefined, flareCm: undefined, shape: undefined, ruched: undefined };
  // (A look's own long hem, set in cm clear of the floor: the bias slip's, cut above the ankle so it still clears the
  // floor once the bias has dropped. Measured up from the floor, not as a share of the way to the knee: on a body
  // short below the knee that share came out under 1 cm above a maxi where the example body's came out 6.)
  const belowWaist = plain.lengthCm !== undefined ? lengthRange(m).clamp(plain.lengthCm) : plain.floorClear !== undefined ? lengthRange(m).clamp(m.waist_to_floor - plain.floorClear) : LENGTHS[plain.length ?? 'knee'](m);
  const bodice = draftBodice(m, {
    ...bodiceStyle,
    length: 'hip',
    dropCm: undefined,
    hem: undefined,
    peplum: 'none',
    closure: buttonFront ? 'front_buttons' : 'back_zip',
    // A dress's hem: deeper than a top's, the weight helps it hang.
    // (A bias slip's is its narrow rolled hem and the spare to level it after it has hung.)
    hemAllowance: skirtStyle.hemAllowance ?? (cut === 'bias' ? SLIP_HEM : 4),
    ...(kind === 'shift' ? { darts: 'bust' as const } : {}),
    // A shift's flare: the skirt's own flare setting, else the standard easing out (see DRESS_HEM_TAPER).
    dressHem: { belowWaist, shape: kind, ...(buttonFront ? { kneeBelowWaist: m.waist_to_knee } : {}), ...(cut === 'bias' ? { straightSide: true } : {}), ...(kind === 'shift' && skirtStyle.flareCm !== undefined ? { flare: Math.min(flareRange(m, belowWaist, 'a_line').max, Math.max(0, skirtStyle.flareCm)) } : {}) },
  });
  // The skirt as it would be under this bodice, with no waistband: its length and steps, never cut.
  // A shift's waist can be as wide as its hip, so the skirt is joined no wider than the hip.
  const joinAt = Math.min(bodice.finishedWaist, m.full_hip) / 4;
  const drafted = draftSkirt(m, { ...plain, joinTo: { front: joinAt, back: joinAt, zipCm: 0 } });
  const word = (t: string) => t.replace(/^Bodice/, 'Dress').replace(/^BODICE/, 'DRESS');
  const named = bodice.pieces.map((pc) => (pc.kind ? pc : { ...pc, name: word(pc.name), labels: pc.labels.map((l) => ({ ...l, text: word(l.text) })) }));
  // A ruched sheath: slashed across just below the hip, front and back, and opened for the ruching. The
  // drawings keep the bodice as drafted; the skirt carries where the ruching runs, for the steps.
  const ruche = kind === 'sheath' && skirtStyle.ruched ? rucheFor(m.waist_to_hip, drafted.lengthCm) : undefined;
  const pieces = ruche
    ? named.map((pc) => (pc.kind ? pc : spread(pc, (/back/i.test(pc.name) ? bodice.back : bodice.front).waistCentre.y + ruche.from, ruche.extra)))
    : named;
  // The hem is the dress's own (a shift flares out to it), not the uncut skirt's straight hem (Nov 7 audit).
  const hemmed = bodice.finishedHem !== undefined ? { ...drafted, hemCm: bodice.finishedHem } : drafted;
  const skirt = ruche ? { ...hemmed, ruche: { ...ruche, plain: [] } } : hemmed;
  const cbWaist = bodice.back.waistCentre.y;
  const zipBelow = Math.round((bodice.back.zipEnd.y - cbWaist) * 10) / 10;
  const bf = pieces.find((pc) => !pc.kind && /front/i.test(pc.name));
  const bb = pieces.find((pc) => !pc.kind && /back/i.test(pc.name));
  const ring = bf && bb ? 2 * (widthAt(bf, bodice.front.waistCentre.y + zipBelow + 1) + widthAt(bb, cbWaist + zipBelow + 1)) : Infinity;
  if (cut === 'bias') {
    // No zip: the dress goes on over the head, so nothing below the bust may be smaller than the bust itself.
    let warnings = bodice.finishedWaist < m.full_bust ? [...bodice.warnings, 'This dress has no zip and goes on over your head: choose a looser fit so its waist passes over your bust.'] : bodice.warnings;
    // (Cut whole on the bias a long dress lies corner to corner on the cloth, and past a length it is wider than any
    // cloth sold: said here, so the maker hears it before buying, not at the cutting layout.)
    const across = Math.max(...pieces.filter((pc) => !pc.kind).map(biasWidth));
    if (across > WIDEST_CLOTH) warnings = [...warnings, `Cut whole on the bias, this dress needs cloth ${Math.ceil(across / 5) * 5} cm wide, wider than most cloth is sold. Choose a shorter length or less flare at the hem.`];
    // (The drape sews the halves: below the bust their cloth gives and hangs as bias does.)
    const noCentreSeam = (o: Piece['outline']) => Object.assign(Object.create(Object.getPrototypeOf(o)), o, { tags: o.tags.map((t) => (t === 'centre' ? 'fold' : t)) });
    const halves = pieces.map((pc) => (pc.kind ? pc : { ...pc, outline: noCentreSeam(pc.outline), grain: pc.grain ? ([pc.grain[0], add(pc.grain[0], p(2 * BIAS_GRAIN, 2 * BIAS_GRAIN))] as [P, P]) : pc.grain, meta: { ...pc.meta, bias: true, biasBelow: (/back/i.test(pc.name) ? bodice.back : bodice.front).waistCentre.y - BIAS_ABOVE_WAIST } }));
    return {
      bodice: { ...bodice, pieces: halves, zipCm: 0 },
      skirt,
      pieces: pieces.map((pc) => (pc.kind ? pc : biasCut(pc, bodice.armholeDepth))),
      zipCm: 0,
      zipBelowWaist: 0,
      overHead: true,
      lengthCm: bodice.backLength,
      noSeam: cut,
      ...(plain.floorClear !== undefined && plain.lengthCm === undefined ? { hemOffFloor: Math.max(2, plain.floorClear - BIAS_DROP) } : {}),
      seamDrop: 0,
      seamRange: { min: 0, max: 0 },
      finishedBust: bodice.finishedBust,
      finishedWaist: bodice.finishedWaist,
      finishedHip: bodice.finishedHip ?? skirt.finishedHip,
      warnings,
    };
  }
  return {
    bodice: buttonFront ? { ...bodice, zipCm: 0 } : bodice,
    skirt,
    pieces,
    // A button front opens all the way down, so it has no zip and never goes on over the head.
    zipCm: buttonFront ? 0 : bodice.zipCm,
    zipBelowWaist: buttonFront ? 0 : zipBelow,
    ...(!buttonFront && ring < m.full_hip - HIP_CLEAR ? { overHead: true } : {}),
    lengthCm: bodice.backLength,
    noSeam: kind,
    seamDrop: 0,
    seamRange: { min: 0, max: 0 },
    finishedBust: bodice.finishedBust,
    finishedWaist: bodice.finishedWaist,
    finishedHip: bodice.finishedHip ?? skirt.finishedHip,
    warnings: bodice.warnings,
  };
}

/** How far above the waist a bias slip dress's cloth starts to give and cling in the drawing, in cm: from under the bust. */
const BIAS_ABOVE_WAIST = 8;

/** The widest cloth the layouts are planned on, in cm. */
const WIDEST_CLOTH = 150;

/** The width of cloth a half piece needs once cut whole on the bias: its width across the cloth when it lies at 45
 *  degrees, its seam allowance both sides and the selvedges kept clear. */
function biasWidth(pc: Piece): number {
  const pts = pc.outline.points(12).flatMap((q) => [q, p(-q.x, q.y)]);
  const along = pts.map((q) => (q.x + q.y) / Math.SQRT2);
  return Math.max(...along) - Math.min(...along) + 2 * pc.seamAllowance + 3;
}

/**
 * A shift's half piece made a bias slip's: traced whole across its centre line, with no centre back seam or zip, and
 * its grain turned 45 degrees, so the cloth gives round the body and clings as it hangs. Cut single layer.
 */
function biasCut(pc: Piece, scye: number): Piece {
  const whole = wholePiece(pc);
  const cut = 'Cut 1, single layer, on the bias';
  const { pts, tags } = whole.outline.taggedPoints(12);
  const bottom = Math.min(...pts.filter((_, i) => tags[i] === 'hem').map((q) => q.y));
  const mid = Math.min(bottom - 4 - BIAS_GRAIN, Math.max(scye + 6 + BIAS_GRAIN, (scye + bottom) / 2));
  return {
    ...whole,
    cut,
    grain: [p(-BIAS_GRAIN, mid - BIAS_GRAIN), p(BIAS_GRAIN, mid + BIAS_GRAIN)],
    notches: whole.notches,
    labels: whole.labels.filter((l) => l.text !== 'SLIT ENDS').map((l) => (l.text === pc.cut ? { ...l, text: cut } : l)),
    meta: { ...whole.meta, bias: true, singleLayer: true },
  };
}

/** How much smaller than the hip the closed tube below the zip may be and still pull up over it. */
const HIP_CLEAR = 1.5;

/** The width of a piece along the horizontal line y, from its leftmost crossing to its rightmost. */
function widthAt(pc: Piece, y: number): number {
  const pts = pc.outline.points(24);
  const xs: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
  }
  return xs.length < 2 ? 0 : (Math.max(...xs) - Math.min(...xs)) / (pc.meta.whole ? 2 : 1);
}

/** Round a skirt `below` cm under its seam, both halves: what has to pass over the hips below the zip. */
const ringAt = (pieces: Piece[], below: number) =>
  2 * pieces.filter((pc) => /^Skirt/.test(pc.name) && !pc.kind).reduce((t, pc) => t + widthAt(pc, below), 0);

/** A bodice piece's hem made the waist seam, sewn with a seam allowance rather than turned up. */
function hemToSeam(pc: Piece): Piece {
  if (!pc.outline.tags.includes('hem')) return pc;
  const outline = Object.assign(Object.create(Object.getPrototypeOf(pc.outline)), pc.outline, { tags: pc.outline.tags.map((t) => (t === 'hem' ? 'waist' : t)) });
  const { hem: _hem, ...allowances } = pc.allowances ?? {};
  return { ...pc, outline, allowances };
}

export function draftDress(m: DressMeasurements, bodiceStyle: Partial<BodiceStyle> = {}, skirtStyle: Partial<SkirtStyle> = {}, seam: SeamChoice | WaistSeam = {}): DressDraft {
  if (skirtStyle.noSeam && noSeamAllowed(bodiceStyle)) return noSeamDress(m, bodiceStyle, skirtStyle, skirtStyle.noSeam);
  // A shirt dress buttons down the front when its skirt can carry the buttons on; otherwise it zips.
  const wantButtons = bodiceStyle.closure === 'front_buttons' && buttonsOnSkirt(skirtStyle);
  // A wrap dress crosses over and ties at the waist when its skirt can wrap too; otherwise it zips.
  const wantWrap = bodiceStyle.closure === 'wrap' && wrapSkirtAllowed({ silhouette: 'a_line', ...skirtStyle });
  const at = typeof seam === 'string' ? { at: seam } : seam;
  const closure = wantButtons ? ('front_buttons' as const) : wantWrap ? ('wrap' as const) : ('back_zip' as const);
  // The dress decides a pull-on itself (below): the bodice alone would judge it by its own hem, not the whole dress.
  const base = { ...bodiceStyle, length: 'waist' as const, dropCm: undefined, hem: undefined, closure, peplum: 'none' as const, pullOn: false };
  const natural = draftBodice(m, base);
  // Only a plain front and back are cut across or carried down: panels, a drape and boning keep the seam
  // at the waist. A button front buttons on to a moved seam and a wrap ties at it, so they move with it.
  const plain = natural.pieces.filter((pc) => !pc.kind && /^Bodice/.test(pc.name)).length === 2 && !natural.drape && !natural.top?.boned;
  const raise = plain ? maxRaise(natural) : 0;
  const drop = plain ? seamDrop(m, at, raise) : 0;
  if (skirtStyle.silhouette === 'slip' && drop > m.waist_to_hip / 2 + 0.05) {
    throw new DraftError('A bias slip skirt needs room to mould over the hip: bring the waist seam up to the high hip or above.');
  }
  // Dropped: the bodice runs on to the seam and its hem becomes the waist seam. Raised: the waist-length
  // bodice is cut across above the waist. Either way the skirt is drafted from the seam. The draft keeps
  // the bodice as drawn, hem and all, for the drawings; its printed pieces sew to the skirt.
  // At the empire line, as high as the seam goes, it is drawn in to sit close (snugEmpire): a seam part way up keeps the
  // waist's room, as a babydoll's does. It is drawn in to the body's girth where the seam sits (fromSeam's, which the skirt
  // is drafted from): the underbust when the seam is right under the bust, more where a side bust dart keeps it lower.
  const empire = drop < 0 && -drop >= raise - 0.05;
  const raised = drop < 0 ? raiseBodice(natural, -drop) : natural;
  const bodice = drop > 0 ? draftBodice(m, { ...base, length: 'high_hip', dropCm: drop }) : empire ? snugEmpire(raised, fromSeam(m, drop).waist) : raised;
  const bodicePieces = drop > 0 ? bodice.pieces.map(hemToSeam) : bodice.pieces;
  const sm = fromSeam(m, drop);
  const buttoned = bodice.closure === 'front_buttons' && !!bodice.buttons;
  const wrapped = bodice.closure === 'wrap';
  // Front and back may each be one piece or two panels (princess seams): their waists add up, and the
  // skirt dart goes under the bodice dart or under the princess seam.
  const side = (which: 'front' | 'back') => bodicePieces.filter((pc) => !pc.kind && new RegExp(which, 'i').test(pc.name));
  // A whole piece (one-shoulder, cowl) holds both halves; the skirt is drafted to one.
  const waistOf = (pcs: Piece[]) => pcs.reduce((t, pc) => t + taggedLength(pc.outline, 'waist') / (pc.meta.whole ? 2 : 1), 0);
  const dartOf = (pcs: Piece[]) => {
    // Below the waist the bodice's darts are fish-eyes that close above the seam: nothing to line up.
    if (drop > 0) return undefined;
    const at = pcs
      .map((pc) => waistDartAt(pc) ?? (pc.meta.waistSeamAt as number | undefined))
      .filter((x): x is number => x !== undefined)
      .map(Math.abs);
    return at.length ? Math.min(...at) : undefined;
  };
  const waist = { front: waistOf(side('front')), back: waistOf(side('back')) };
  const dartAt = { front: dartOf(side('front')), back: dartOf(side('back')) };
  const cb = bodice.backLength;
  // A look can ask for a dress that goes on over the head with no zip (DressChoices bodice.pullOn): only where the neck
  // edge clears the head and the waist seam, dropped below the waist, clears the bust and shoulders. Below a dropped
  // seam the skirt is cut from the hip girth with its ease, so it clears the hips too.
  const pullOn =
    !!bodiceStyle.pullOn &&
    closure === 'back_zip' &&
    !bodice.drape &&
    bodiceStyle.back !== 'keyhole' &&
    OVER_HEAD_NECKS.includes(bodiceStyle.neckline ?? '') &&
    natural.neck >= HEAD_PASS_CM &&
    drop > 0 &&
    // Both rings it passes on the way down, the natural waist and the seam, clear the bust and shoulders.
    Math.min(bodice.finishedWaist, 2 * (waist.front + waist.back)) >= m.full_bust + PULL_ON_CM &&
    // A narrow skirt cut on the fold, with no slit or vent at the centre back to keep its seam for.
    PULL_ON_SKIRTS.includes(skirtStyle.silhouette ?? 'a_line') &&
    (skirtStyle.slit ?? (walkingSlit({ silhouette: 'a_line', length: 'knee', ...skirtStyle }) ? 'back' : 'none')) !== 'back';
  // One-shoulder: the zip goes in the right side seam from under the arm instead.
  const sideOpen = bodice.drape?.zip;
  let zipCm = sideOpen
    ? (SIDE_ZIPS.find((z) => z - sideOpen.openingCm >= ZIP_BELOW_WAIST) ?? SIDE_ZIPS[SIDE_ZIPS.length - 1])
    : (DRESS_ZIPS.find((z) => z - cb >= ZIP_BELOW_WAIST + Math.max(0, -drop)) ?? DRESS_ZIPS[DRESS_ZIPS.length - 1]);
  const belowOf = (z: number) => (buttoned || wrapped || pullOn ? 0 : Math.round((z - (sideOpen ? sideOpen.openingCm : cb)) * 10) / 10);
  let below = belowOf(zipCm);

  // The skirt's waist curve is a little longer than its width, so walk it to the bodice's.
  const join = { front: waist.front, back: waist.back, dartAt, zipCm: below };
  // A shirt dress has no centre seam front or back for a slit: only the side can open.
  const slit = wantButtons && (skirtStyle.slit === 'front' || skirtStyle.slit === 'back' || (skirtStyle.slit === undefined && walkingSlit({ silhouette: 'a_line', length: 'knee', ...skirtStyle }))) ? 'none' : skirtStyle.slit;
  // A named length ends where it would at the natural waist, wherever the seam is: a mini scales with the
  // waist to knee, so read from a dropped seam it came out 3 to 5 cm longer than the MINI mark beside the form.
  const named = drop && skirtStyle.lengthCm === undefined && !skirtStyle.shape ? { lengthCm: LENGTHS[skirtStyle.length ?? 'knee'](m) - drop } : {};
  // A boxy bodice can meet the skirt wider than the hip with its ease (a full bust over a slim hip): the skirt
  // then hangs straight down from the seam, its hip taking as much more room as the seam has.
  const fit = skirtStyle.fitting ?? {};
  const hipRoom = sm.full_hip + FIT_EASE[skirtStyle.fit ?? 'regular'].hip + (fit.hipEase ?? 0);
  // Each quarter's hip is at least its seam, the front's too (the bust's room makes it the wider), and a
  // centimetre over, so the side seams still curve out a little and come out the same length.
  const over = bodiceStyle.fit === 'boxy' ? 4 * Math.max(waist.front, waist.back) + 1 - hipRoom : 0;
  const roomy = over > 0 ? { fitting: { ...fit, hipEase: (fit.hipEase ?? 0) + over } } : {};
  // A one-shoulder dress zips down its right side seam, where a slant pocket would be cut, and a shirt dress's skirt
  // front is opened for its buttons: neither keeps a slant pocket.
  const pockets = (sideOpen || buttoned) && skirtStyle.pockets === 'slant' ? { pockets: 'none' as const } : {};
  const skirtOf = (j: typeof join) => draftSkirt(sm, { ...skirtStyle, ...named, ...roomy, ...pockets, joinTo: j, wrap: wrapped || undefined, slit });
  let skirt = skirtOf(join);
  // A pleated skirt split to fit the fabric has two pieces a side: their waists add up. A skirt front
  // cut whole (a bias slip) has both halves of the waist.
  const halfWaist = (pc: Piece) => taggedLength(pc.outline, 'waist') / (pc.meta.whole ? 2 : 1);
  // A slant pocket's facing is part of the front's waist (it fills the corner the opening cuts away): counted in, or the
  // walk below widened the front by the facing's share and the skirt came out 4 cm over the bodice (Nov 10 2026).
  const skirtWaist = (d: SkirtDraft, which: 'front' | 'back') =>
    d.pieces
      .filter((pc) => /^Skirt/.test(String(pc.meta.partOf ?? pc.name)) && new RegExp(which, 'i').test(String(pc.meta.partOf ?? pc.name)))
      .reduce((t, pc) => t + halfWaist(pc), 0);
  // A gathered skirt is gathered into the seam, so its waist is longer by design.
  for (let i = 0; i < 4 && !skirt.gathers; i++) {
    const df = waist.front - skirtWaist(skirt, 'front');
    const db = waist.back - skirtWaist(skirt, 'back');
    if (Math.abs(df) < 0.005 && Math.abs(db) < 0.005) break;
    join.front += df;
    join.back += db;
    skirt = skirtOf(join);
  }
  // Below the zip the dress is a closed tube that has to pull up over the hips: on a hip well over the
  // bust the zip takes the next standard length until it does, and if none does, the dress goes on over
  // the head instead and the steps say so.
  let overHead = false;
  if (below > 0 && !sideOpen && !pullOn) {
    const hipAt = (z: number) => ringAt(skirt.pieces, belowOf(z) + 1) >= m.full_hip - HIP_CLEAR;
    if (!hipAt(zipCm)) {
      const longer = DRESS_ZIPS.find((z) => z > zipCm && hipAt(z));
      if (longer !== undefined) {
        zipCm = longer;
        below = belowOf(zipCm);
        join.zipCm = below;
        skirt = skirtOf(join);
      } else overHead = true;
    }
  }

  // The zip runs on through the waist, so the bodice back loses its zip mark.
  const unzip = (pc: Piece): Piece =>
    /back/i.test(pc.name)
      ? { ...pc, notches: pc.notches.filter(([q, d]) => !(Math.abs(q.x) < 1e-6 && d.x < 0)), labels: pc.labels.filter((l) => l.text !== 'ZIP ENDS') }
      : pc;
  // A shirt dress: the skirt front opened for the buttons and faced, the back cut on the fold.
  // A pocket's opening notches stay where they are; only the hip's give way.
  const spare = skirt.pocket ?? [];
  const crowded = !!sideOpen && skirt.pieces.some((pc) => notchesAlong(pc, 'side').some((v) => Math.abs(v - below) < 2 && !spare.some((x) => Math.abs(x - v) < 0.3)));
  let skirtPieces = sideOpen ? skirt.pieces.map((pc) => sideZip(pc, below, crowded, spare)) : skirt.pieces;
  let skirtButtons: Buttons | undefined;
  if (buttoned) {
    const bf = bodice.pieces.find((pc) => /front/i.test(pc.name) && !pc.kind)!;
    const bodiceFoot = Math.max(...bf.outline.points(4).filter((q) => Math.abs(q.x + EXTENSION_CM) < 1e-6).map((q) => q.y));
    const front = skirtPieces.find((pc) => pc.fold && /^Skirt front/.test(pc.name))!;
    const hemCF = Math.max(...front.outline.points(4).filter((q) => Math.abs(q.x) < 1e-6).map((q) => q.y));
    skirtButtons = skirtButtonPlaces(bodice.buttons!, bodiceFoot, hemCF);
    // Opened like the bodice front, the extension's top is at the waist seam, not a neck.
    const opened = openSkirtFront(front, skirtButtons);
    skirtPieces = [
      ...skirtPieces.map((pc) => (pc === front ? opened : /^Skirt back/.test(pc.name) ? backOnFold(pc) : pc)),
      skirtFrontFacing(opened),
    ];
  }
  // Pulled on over the head, the bodice back and the skirt back are each cut on the fold: no centre back seam.
  const backFold = (pc: Piece) => (/back/i.test(pc.name) && !pc.kind ? backOnFold(pc) : pc);
  return {
    bodice: pullOn ? { ...bodice, pullOn: true, zipCm: 0, pieces: bodice.pieces.map(backFold) } : bodice,
    // The skirt as drafted, its front still whole, for its drawing and steps; the pieces to cut are opened.
    skirt: buttoned ? { ...skirt, zipCm: 0, pieces: skirt.pieces.map((pc) => (/^Skirt back/.test(pc.name) ? backOnFold(pc) : pc)) } : pullOn ? { ...skirt, zipCm: 0, pieces: skirt.pieces.map(backFold) } : skirt,
    pieces: pullOn ? [...bodicePieces.map(unzip).map(backFold), ...skirtPieces.map(backFold)] : [...bodicePieces.map(unzip), ...skirtPieces],
    zipCm: buttoned || wrapped || pullOn ? 0 : zipCm,
    ...(pullOn ? { pullOn: true as const } : {}),
    zipBelowWaist: below,
    ...(skirtButtons ? { skirtButtons } : {}),
    ...(sideOpen ? { zipSide: true } : {}),
    seamDrop: drop,
    ...(drop ? { seamCm: Math.round(2 * (waist.front + waist.back) * 10) / 10 } : {}),
    ...(overHead ? { overHead: true } : {}),
    seamRange: plain ? seamRange(m, raise) : { min: 0, max: 0 },
    lengthCm: Math.round((cb + skirt.lengthCm) * 10) / 10,
    finishedBust: bodice.finishedBust,
    // Raised, the bodice ends above the waist: the waist's room is the block's, under the loose skirt.
    finishedWaist: natural.finishedWaist,
    finishedHip: skirt.finishedHip,
    warnings: bodice.warnings,
  };
}
