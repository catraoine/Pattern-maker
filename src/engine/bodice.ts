// Fitted bodice block (front and back, to the waist), drafted flat from measurements (Aldrich-style).
// Ported from the Python prototype in the drafting thread (pattern/bodice.py).
//
// Driven by the person's own lengths rather than a size table:
// - back: nape, back length, shoulder width and slope, across back, armhole depth;
// - front: shoulder to waist over the bust, bust depth and apex separation place the bust point,
//   and the extra front length over the bust becomes a side bust dart;
// - waist suppression is shared between the side seams and one waist dart per piece.
import { wrapFront, wrapStyle, wrapTies } from './wrap';
import { P, Path, add, len, lerp, mul, p, sub, taggedLength, unit } from './geometry';
import { finishDart } from './darts';
import { shiftWaistDart } from './shiftWaist';
import { slipRise } from './slipRise';
import { hipToHem, levelSideHem, squareHem } from './dressHem';
import { shiftLastButton } from './buttonShift';
import { aLineFlare, aLineShare, straighter } from './aLineSide';
import { SHIFT_HIP_FORWARD } from './evenHip';
import { fullCupFront } from './fullCupLength';
import { Piece, withAlternate } from './piece';
import { DraftError, Side, cm } from './skirt';
import type { DartPlace, PrincessLine } from './manipulate';
import { moveFrontDart, princessPieces } from './shaping';
import { blendWaist } from './waistBlend';
import { eyeDepth, openDarts } from './peplumDarts';
import { BackNeck, KEYHOLE, backDepthFor, backNeckOf } from './backNeck';
import { Buttons, CAPE_NECKS, Closure, Collar, EXTENSION_CM, ShirtCut, RUFFLE_NECKS, capeDepth, backNeckFacing, poloSlit, backOnFold, buttonPlaces, collarPieces, frontFacing, isBandCollar, openFront } from './collar';
import { DrapeInfo, Peplum, PeplumHem, PeplumInfo, PeplumSize, drapeBodice, drapeStyle, isDraped } from './drape';
import { Shirring, isShirred, shirredBack } from './shirred';
import { BONED_EASE, Structure, TopDetails, bonedPanels, cutTop, isBoned, isTop, topStyle } from './corset';
import type { HemShape } from './hem';
import { bodiceHemShape, shapeBodiceHems } from './bodiceHem';
import { unevenFront, unevenStyle } from './uneven';
import { Panel, StyleSeam, Yoke, seamStyle, styleSeams } from './seams';
import { DROP, KIMONO, KimonoLength, KimonoSize, RaglanYoke, SleeveCut, dropPiece, kimonoPair, kimonoReach, kimonoSize, raglanSplit, sideRoom, sleeveCutOf } from './sleeveCut';
import type { SleeveLength, SleeveMeasurements, SleeveShape } from './sleeve';

export interface BodiceMeasurements {
  full_bust: number;
  high_bust?: number;
  waist: number;
  neck: number;
  shoulder_width: number;
  shoulder_length: number;
  across_back: number;
  across_front: number;
  nape_to_waist: number;
  front_hps_to_waist: number;
  bust_depth: number;
  apex_separation: number;
  armscye?: number;
  /** Shoulder slope, Armstrong's way: from the centre front (or back) waist diagonally up to the
   * shoulder point. Sets the shoulder angle for square or sloping shoulders; standard angles without. */
  front_shoulder_slope?: number;
  back_shoulder_slope?: number;
  /** Only needed for tops that go below the waist. */
  full_hip?: number;
  waist_to_hip?: number;
  high_hip?: number;
}

/** Boxy (a dress fit, Cat 2026-10-30): a straight body from the bust down, bust darts kept, and a square
 * shoulder line from the cut itself, with no pad and nothing stiff (see BOXY). */
/** Oversized (a top's fit, Cat 2026-10-31, for the Parma Shirt): the big shirt, straight from the bust with no darts,
 * twice a relaxed top's ease and a deep armhole, worn with a dropped shoulder (see OVERSIZED). */
export type BodiceFit = 'fitted' | 'regular' | 'relaxed' | 'boxy' | 'oversized';
/** The draped necklines (one-shoulder, cowl) are drafted as whole pieces in drape.ts; the top necklines
 * (strapless, sweetheart, cami) are cut below the shoulders in corset.ts. */
export type Neckline = 'crew' | 'scoop' | 'v' | 'plunge' | 'square' | 'boat' | 'one_shoulder' | 'cowl' | 'strapless' | 'sweetheart' | 'cami' | 'halter';
/** Long runs on past the hip to cover the seat, as a big shirt does (see LONG_BELOW_HIP). */
/** Cropped (In testing): a waist-length bodice cut off under the bust, as a dress's empire seam cuts it. */
export type BodiceLength = 'cropped' | 'waist' | 'high_hip' | 'hip' | 'long';
export interface DressHem {
  belowWaist: number;
  shape: 'sheath' | 'shift';
  /** A shift's own flare at each side seam, in cm at the hem, in place of DRESS_HEM_TAPER's. */
  flare?: number;
  /** The side seam runs straight from the hip to the hem: a bias slip's, which the bias-cut drawing (biasFair.ts)
   *  settles as a straight seam, so the bent seam of a shift (hipToHem) pulled its front and back apart in 3D. */
  straightSide?: boolean;
  /** A button-front shift's knee, in cm below the waist: its buttons stop at or above it (see shiftLastButton). */
  kneeBelowWaist?: number;
}
/** How far a dress cut with no waist seam narrows (sheath) or widens (shift) from the hip to the hem, a quarter. */
const DRESS_HEM_TAPER: Record<DressHem['shape'], number> = { sheath: -1.5, shift: 2 };
/** A sheath's walking slit at the centre back, from the hem up, once the hem is past the knee. */
const SHEATH_SLIT_CM = 18;
/** A dress with no waist seam zips this far below the waist, so it steps on over the hips. */
const DRESS_ZIP_BELOW = 18;
/** Shaping: bust and waist darts, bust darts only, or none (the bust dart left as ease at the hem). */
export type BodiceDarts = 'bust_waist' | 'bust' | 'none';

/** A neckline drawn by hand, in cm: how far it drops below the block's neck at the centre front and
 * centre back, how far it widens along the shoulder, and how full its curve is (0 is a straight V,
 * 1 nearly square). */
export interface DrawnNeck {
  frontDepth: number;
  width: number;
  backDepth: number;
  fullness: number;
  /** A slip's strap, sleeveless: the shoulder cut in at the armhole until the strap left beside the neck is this
   * wide, in cm, so a narrow neckline still has a narrow strap, sitting over the middle of the shoulder. With it the
   * neckline may go lower, to 2 cm above the bust point (In testing, Cat 2026-11-11, SS27 Look 07). */
  strap?: number;
  /** How many cm past the usual stop (2 cm above the bust point) a strap neckline may go: a slip's deeper scoop, drawn
   *  for a small bust (2 reaches the bust point's level). A fuller bust lifts it back (`riseWithBust`). Older saves have none. */
  pastStop?: number;
  /** A look's own scoop, lifted with a fuller bust by the slip's rise (see `riseWithBust`), wherever its depth and the
   *  bust point leave it. A neck the maker draws herself has none, so it is cut where she drew it. */
  rises?: boolean;
}

/** A front neckline drawn differently on the two sides (see uneven.ts), cut across a whole front: its
 * lowest point, `depth` cm below the block's centre front neck and `x` cm across from the centre front
 * (positive toward the wearer's left), and how full each side's curve is, from 0 (straight, like a V)
 * to 1 (nearly square). The width along the shoulder and the back neck are the neckline's own. */
export interface UnevenNeck {
  depth: number;
  x: number;
  left: number;
  right: number;
}

export interface BodiceStyle {
  fit: BodiceFit;
  neckline: Neckline;
  /** A plunge's depth (see PlungeDepth). Standard when missing. */
  plungeDepth?: PlungeDepth;
  length: BodiceLength;
  darts: BodiceDarts;
  seamAllowance: number;
  neckArmholeAllowance: number;
  hemAllowance: number;
  /** Corrections from fitting a toile, on top of the measurements. */
  fitting?: BodiceFitting;
  /** Where the bust dart opens (the block's is in the side seam), or princess seams instead of darts. */
  bustDart?: DartPlace;
  princess?: PrincessLine;
  /** Where a princess seam or moved bust dart starts along its edge (shoulder, neck or armhole), drawn
   * on the form: 0 at the neck end of the shoulder (the top of the armhole) to 1 at the other end. */
  lineAt?: number;
  /** A cowl's drape, in cm below the block's centre front neck, drawn on the form. */
  cowlDepth?: number;
  /** One-shoulder: which shoulder is covered, as worn; the wearer's left unless given. */
  shoulder?: 'left' | 'right';
  /** A centre back zip (the default) or buttons down the centre front; and a collar. */
  closure?: Closure;
  /** A low scoop or V at the back, or a keyhole that closes with a button and loop above the zip (see backNeck.ts). */
  back?: BackNeck;
  collar?: Collar;
  /** How the sleeve meets the body (see sleeveCut.ts), with the sleeve it is cut for: a dropped
   * shoulder, a raglan or a kimono reshapes the bodice too. Set-in when missing. */
  sleeveCut?: SleeveCut;
  /** The house shirt cut (see collar.ts): a long-point shirt collar and a shirttail hem that may run on past the
   * hip. Older saves have none. */
  shirtCut?: ShirtCut;
  /** A shift's back with one small fish-eye dart each side, so it follows the hollow of the back instead of hanging
   * from the shoulder blades like a tube (see SHIFT_BACK). Set by a look; shifts without it hang straight. */
  shiftBack?: 'shaped';
  /** A slip's scoop and armhole come up on a fuller bust (see slipRise.ts), set by a look. Older saves have none. */
  riseWithBust?: boolean;
  /** A shift taken in a little at the waist by four fish-eye darts, front and back (see shiftWaist.ts). Older saves
   * have none and hang straight. */
  shiftWaist?: 'shaped';
  /** A house look's own armhole, cut this many cm lower than the measurements draft it: a slip's, dropping down the
   *  side (the Ivory Bias Slip, Cat 2026-11-11). Set on a look only, not on the style page; a toile's own armhole
   *  correction adds to it. */
  armholeLower?: number;
  /** A look's neckline cut this many cm lower at the centre front than the neckline's own depth: three round 1
   *  sewers found the Blush Shift's crew neck too close at the throat (Dec 2026). */
  neckLower?: number;
  /** Side seams that fall straight from the bust to the waist, with no waist shaping, on a soft body that is
   * tucked or left to hang (the Lilac Lace Blouse; Cat, 2026-11-11: "Could we do all?"). Set by a look. */
  sides?: 'straight';
  /** No opening: the top goes on over the head, and the back is cut on the fold with no zip. Only where it can:
   * a plunge neckline, and no part of the top below it narrower than the bust plus a little (else it keeps its
   * zip). Set by a look. */
  pullOn?: boolean;
  /** A fine drawstring at the hem of a top below the waist (Cat, 2026-11-11: "I would like the fine drawstring"): a
   * narrow channel sewn inside, just above the hem, with a cord that comes out at the left side seam, so the top
   * can be drawn in to blouse or left to hang. Set by a look. */
  hemTie?: 'drawstring';
  /** The back closed with small buttons and rouleau loops in place of the zip (see sheerTop.ts). Set by a look. */
  backLoops?: true;
  sleeve?: SleeveLength;
  sleeveShape?: SleeveShape;
  /** A dragged hem: cm below the waist (0 for the waist), in place of the named length. */
  dropCm?: number;
  /** A dress cut with no waist seam: the side seam carried on past the hip to a hem this many cm below
   * the waist. A sheath is shaped at the waist by fish-eye darts and narrows a little to the hem; a
   * shift has no waist shaping and eases out a little. */
  dressHem?: DressHem;
  /** A hem drawn curved, dipped or longer at the back (see bodiceHem.ts), on a bodice below the waist.
   * A waist-length bodice keeps a level waist. */
  hem?: HemShape;
  /** A dragged fit: ease at the bust in cm, in place of the fit's own. The waist and hip follow. */
  bustEase?: number;
  /** Room across the chest and the shoulder blades, in cm for the whole width, on a look with set-in sleeves: the
   *  block's across front and across back are the body's own, which binds when the arms reach forward (fit testers,
   *  round 1). Looks only; older saves have none. */
  acrossEase?: { front: number; back: number };
  /** A princess seam curved gently over the bust on the side front (see shaping.ts SIDE_FRONT_BLEND). Looks only. */
  softBust?: boolean;
  /** A drawn neckline, in place of the named one. */
  neck?: DrawnNeck;
  /** A front neckline drawn differently on the two sides: the front is then cut whole. */
  unevenNeck?: UnevenNeck;
  /** Shoulder pads drafted in (a jacket or coat): each shoulder point raised by this many cm, the
   * underarm left where it is, so the armhole grows by about as much. */
  shoulderPad?: number;
  /** A peplum sewn to the waist seam of a waist-length bodice. Older saves have none. */
  peplum?: Peplum;
  /** The peplum's hem: level, or longer at the back (In testing). Older saves are level. */
  peplumHem?: PeplumHem;
  /** The peplum's size: standard, or big (In testing). Older saves are standard. */
  peplumSize?: PeplumSize;
  /** A look's own peplum depth, as times the usual depth, in place of a big peplum's 1.4. Looks only; older saves have none. */
  peplumDeep?: number;
  /** Boned like a corset (always with a strapless neckline, by choice with a cami); soft otherwise. */
  structure?: Structure;
  /** Set for a jacket or coat: its side seam runs out below the arm as a darted block's does, princess seams or not, so
   *  the underarm stays put and the armhole the sleeve is drafted to keeps its size over the ease (see sideAt). */
  outer?: boolean;
  /** Style seams drawn on the form (see seams.ts), one kind at a time: a front and/or back yoke (cm
   * below the neck point at the centre), an empire seam (cm below the bust point), or side panels
   * (where the seam leaves the armhole, 0 to 1). */
  yoke?: Yoke;
  empire?: number;
  panel?: Panel;
}

/**
 * Corrections made after trying on a toile. Lengths in cm, shoulder angles in degrees (more is more
 * sloping). Ease is added to the fit's own; the armhole is lowered (negative raises it); a neck gape
 * pinned out at the neckline is pivoted into the bust dart.
 */
export interface BodiceFitting {
  bustEase?: number;
  waistEase?: number;
  /** Below the waist: more room at the hem, for a heavy fabric. */
  hipEase?: number;
  /** Below the waist, straight sides (the Look 02 vest, Fable check Nov 11): the hem as wide as the finished bust, or
   *  the body there plus this much room if that is wider, in place of the fit's own hip ease. */
  straightRoom?: number;
  armhole?: number;
  frontSlope?: number;
  backSlope?: number;
  neckGape?: number;
  /** The neck drafted this many cm bigger round (negative is closer), for a collar that buttons at the throat. */
  neck?: number;
  backLength?: number;
  bustPoint?: number;
  acrossBack?: number;
  /** One shoulder lower than the other: a second shoulder and armhole line for that side. */
  lowShoulder?: { side: Side; cm: number };
  /** Drafted on the menswear form: no bust dart, whatever the style asks, and the little extra front length
   * a flat chest takes is left at the centre front. Waist darts stay with the style. */
  flatFront?: boolean;
}

/** Defaults from styling/styling-options.json (top: neckline params, in cm): how far the front
 * neck drops below the block's and how far the neck widens along the shoulder. The back neck drops
 * a little for the open necklines so it sits flat. */
export const NECKLINES: Record<Neckline, { frontDepth: number; width: number; backDepth: number }> = {
  crew: { frontDepth: 1, width: 0, backDepth: 0 },
  scoop: { frontDepth: 10, width: 3, backDepth: 1.5 },
  v: { frontDepth: 14, width: 2, backDepth: 1 },
  // A plunge (In testing): a V cut down past the bust to PLUNGE.aboveWaist above the waist, on narrow
  // straps, the neck point moved out along the shoulder until PLUNGE.strap of it is left.
  plunge: { frontDepth: 60, width: 12, backDepth: 2 },
  square: { frontDepth: 10, width: 4, backDepth: 1.5 },
  boat: { frontDepth: 2, width: 7, backDepth: 1.5 },
  // The draped necklines start from the block's neck point moved 3 cm along the shoulder: the
  // one-shoulder's strap, and the cowl's top edge (see drape.ts). The front neck itself is replaced.
  one_shoulder: { frontDepth: 1, width: 3, backDepth: 0 },
  cowl: { frontDepth: 1, width: 3, backDepth: 1.5 },
  // Cut below the shoulders, along their own top edge (see corset.ts): the block's neck stays as drafted.
  strapless: { frontDepth: 0, width: 0, backDepth: 0 },
  sweetheart: { frontDepth: 0, width: 0, backDepth: 0 },
  cami: { frontDepth: 0, width: 0, backDepth: 0 },
  halter: { frontDepth: 0, width: 0, backDepth: 0 },
};

/** The plunge: its point this far above the front waist, and its straps this wide at the shoulder, in cm.
 * Its edges pass at least `cover` cm inside the bust points, pulled in over the bust where a straight
 * V would sit wider (Cat, 2026-11-01: it has to cover).
 * Sleeveless, the strap sits over the middle of the shoulder with the armhole cut in to meet it, as a
 * slip is cut, so it stays on; with a sleeve it is what the shoulder leaves past the neck. */
export const PLUNGE = { aboveWaist: 7, strap: 2.5, cover: 5, toWaist: 2, waistWidth: 3 };

/** How far a plunge runs down: standard stops PLUNGE.aboveWaist above the waist, its straps out at the shoulder; 'waist'
 * (In testing, from Cat's SS27 lace blouse picture, 2026-11-06) runs on to PLUNGE.toWaist above the waist seam, leaving
 * just enough to sew the point, and starts from a neck widened only PLUNGE.waistWidth, as her blouse's V does: a long
 * narrow V between covered shoulders, not the standard plunge's open shoulders. */
export type PlungeDepth = 'standard' | 'waist';

/** Hip ease (cm) for tops that reach below the waist, from the same fit options. */
const BODICE_HIP_EASE: Record<BodiceFit, number> = { fitted: 4, regular: 7, relaxed: 11, boxy: 10, oversized: 26 };

/**
 * The body's girth `drop` cm below the waist: out to the high hip halfway down to the hip in a straight run,
 * then filling out to the full hip on a curve that is nearly at the hip a few centimetres above it, as a
 * seat is. The bodice's hem below the waist and the dress's skirt both draft from it, so a dropped or low
 * waist seam is cut to one body. (A straight run from the high hip to the hip left a low seam 3 to 7 cm
 * under the body on curvy figures. Fable fit check, 2026-10-27.)
 */
export function girthBelowWaist(m: { waist: number; full_hip: number; waist_to_hip: number; high_hip?: number }, drop: number): number {
  const W = m.waist;
  const H = m.full_hip;
  const WH = m.waist_to_hip;
  const HH = m.high_hip ?? W + 0.65 * (H - W);
  if (drop <= 0) return W;
  if (drop <= WH / 2) return W + ((HH - W) * drop) / (WH / 2);
  const t = Math.min(1, (drop - WH / 2) / (WH / 2));
  return HH + (H - HH) * Math.sin((Math.PI / 2) * t);
}

/** Lengths that need the hip measurements. */
export const needsHip = (l: BodiceLength) => l === 'high_hip' || l === 'hip' || l === 'long';

// Ease in cm. Regular is a blouse's 7 cm at the bust, between a fitted dress bodice and a loose top;
// the old 9 cm read as roomy on every tester body. Oversized has no darts, so it needs its own block.
export const BODICE_FIT_EASE: Record<BodiceFit, { bust: number; waist: number }> = {
  fitted: { bust: 4, waist: 2.5 },
  regular: { bust: 7, waist: 5 },
  relaxed: { bust: 11, waist: 10 },
  boxy: { bust: 12, waist: 12 },
  oversized: { bust: 26, waist: 26 },
};

/**
 * The boxy cut: the waist no narrower than the bust less `waist` cm, so the side seam falls nearly straight,
 * and the hem below the waist no narrower than the bust, so it never tapers in. The square shoulder is cut,
 * not padded: each shoulder point squared up `square` cm (the underarm left where it is) and the shoulder
 * carried on `extend` cm past the body's own, so the cloth sits level and just off the shoulder tip.
 */
export const BOXY = { waist: 4, square: 1.5, extend: 1.5 };

/**
 * The oversized cut: the waist and hem no narrower than the bust, so it hangs straight as a big shirt does, no
 * darts (the bust's shaping left as ease), and the armhole grown for at most `armholeEase` cm of the ease: the
 * wide body makes a long armhole without a much deeper underarm, but a dragged fit past it would only drop the
 * underarm. A dragged fit stays oversized within `range`.
 */
export const OVERSIZED = { armholeEase: 26, range: { min: 20, max: 36 } };

/**
 * Sleeveless, cut clean: a sleeve needs a deep, roomy armhole to go into, a bare arm does not. The armhole is
 * the arm's own plus `ease` cm and a quarter of the bust ease (a sleeved one has 4 cm and half), so the underarm
 * sits about `raise` cm higher and close under the arm; without an armhole measurement the depth is raised by
 * `raise`. The shoulder stops `cutIn` cm short of the shoulder point, so the strap sits on the shoulder and the
 * armhole shows none of it. A top cut below the shoulders, a draped neckline and the oversized cut keep their own.
 */
const SLEEVELESS = { ease: 2.5, easeShare: 0.25, raise: 2, cutIn: 1.2 };
/** The narrowest a slip's strap is cut, in cm (see DrawnNeck.strap). */
const STRAP_MIN = 2.5;
/** How far outside a slip strap's end the armhole passes at the across back and across front, in cm. */
const STRAP_ACROSS = { back: 1.5, front: 0.8 };
/** Sleeveless and cut clean (see SLEEVELESS). */
const cleanSleeveless = (s: BodiceStyle) => s.sleeve === 'none' && s.fit !== 'oversized' && !isTop(s.neckline) && !isDraped(s);

/** Cut straight from the bust: a boxy or an oversized body. */
const straightCut = (f: BodiceFit) => f === 'boxy' || f === 'oversized';

/** How far past the hip a long top runs, in cm: over the seat, like a shirt's tail. */
export const LONG_BELOW_HIP = 14;
/** The house shirt cut as a dress goes with the leg, not the hip's depth: its centre front may reach this share of the
 *  waist to knee (about 43 cm on an average body; 0.637 until Nov 29, when 39 cm read as a shirt and Cat chose about 4 cm more, after trying the look's full 47 against the sewn toile). Capped by the hip's depth alone it ended 33 to 44 cm below the waist, and
 *  its scooped sides at or above the crotch on a short waist to hip (Fable cut review, 2026-11-11). */
const HOUSE_SHIRT_TO_KNEE = 0.7;
/** And never so short that its scooped sides (7.5 cm above the centre front) ride up to the crotch: the centre front
 *  clears the crotch level by this much. A top's wearer gives no crotch depth, so it is judged as the trouser block's
 *  random bodies have it: the deeper of the hip's depth plus 5.5 and 0.43 of the waist to knee, a little more on a full hip. */
const HOUSE_SHIRT_CLEAR = 12.5;
export const crotchGuess = (m: { waist_to_hip?: number; waist_to_knee: number; full_hip?: number }) =>
  Math.min(Math.max((m.waist_to_hip ?? 0) + 5.5, 0.43 * m.waist_to_knee + Math.max(0, (m.full_hip ?? 90) - 90) * 0.05), m.waist_to_knee - 14);
/** The house shirt hangs straight from the bust: its hem is let out only for a hip within this much of it. */
const HOUSE_SHIRT_HIP_EASE = 16;

/** A shaped shift's back dart: up to this wide each side, and never so wide that the dress is left with less than
 *  this much room round the waist. It skims; the front still hangs clean from the bust.
 *  Under `least` there is no dart at all: a tester whose waist is close to her bust had a 3 mm dart drawn on her back
 *  with no step to sew it, because the steps only speak of darts wider than that (shift fit form, Dec 1). */
const SHIFT_BACK = { dart: 1.5, room: 12, least: 1 };
const shiftBackDart = (halfWaist: number, waist: number) => {
  const dart = Math.min(SHIFT_BACK.dart, halfWaist - (waist + SHIFT_BACK.room) / 2);
  return dart >= SHIFT_BACK.least ? dart : 0;
};

/** Drawn necklines flatter than this come to a point at the centre front, like a V. */
export const POINTED_NECK = 0.2;

/** How far a dragged fit can go: snug but wearable, to roomy without needing an oversized block. */
export const BUST_EASE_RANGE = { min: 3, max: 22 };

/** Ease at the bust and waist: the fit's own, or a dragged bust ease with the waist moving by as much.
 * A boned bodice has its own: close at the bust and smaller than the body at the waist. */
export function bodiceEase(s: { fit: BodiceFit; bustEase?: number; neckline?: Neckline; structure?: Structure }) {
  if (isBoned(s)) return BONED_EASE;
  const base = BODICE_FIT_EASE[s.fit];
  if (s.bustEase === undefined) return base;
  const range = s.fit === 'oversized' ? OVERSIZED.range : BUST_EASE_RANGE;
  const bust = Math.min(range.max, Math.max(range.min, s.bustEase));
  return { bust, waist: Math.max(1, base.waist + bust - base.bust) };
}

/** A drawstring hem: the channel's lower edge this far above the hem, the channel this wide, and the cord this much
 * longer than the hem, to tie. */
export const DRAWSTRING = { above: 2, channel: 1.2, tails: 60, eyelet: 1 };

/** A dragged hem sits on the waist or at least this far below it, so fish-eye darts fit above it. */
export const DROP_MIN = 6;

/** How low a dragged hem can go: a little past the full hip, or past the long length on a long top (picking
 * Long lets the hem down that far, so the shorter tops' drawings keep their size). */
export const dropRange = (m: { waist_to_hip?: number; waist_to_knee?: number; full_hip?: number }, length?: BodiceLength, shirtCut?: ShirtCut) => {
  const max = (m.waist_to_hip ?? DROP_MIN) + 4 + (length === 'long' ? LONG_BELOW_HIP : 0);
  if (shirtCut !== 'house' || length !== 'long' || !m.waist_to_knee) return { min: DROP_MIN, max };
  return { min: DROP_MIN, max: Math.max(max, HOUSE_SHIRT_TO_KNEE * m.waist_to_knee, crotchGuess({ ...m, waist_to_knee: m.waist_to_knee }) + HOUSE_SHIRT_CLEAR) };
};

/** How far below the waist the hem sits, in cm: a dragged drop, or the named length's. */
export function hemDrop(m: { waist_to_hip?: number; waist_to_knee?: number; full_hip?: number }, s: { length: BodiceLength; dropCm?: number; shirtCut?: ShirtCut }): number {
  const WH = m.waist_to_hip ?? 0;
  if (s.dropCm !== undefined) return s.dropCm < DROP_MIN / 2 ? 0 : Math.min(dropRange(m, s.length, s.shirtCut).max, Math.max(DROP_MIN, s.dropCm));
  return s.length === 'long' ? WH + LONG_BELOW_HIP : s.length === 'hip' ? WH : s.length === 'high_hip' ? WH / 2 : 0;
}

const DEFAULT_BODICE_STYLE: BodiceStyle = {
  fit: 'fitted',
  neckline: 'crew',
  length: 'waist',
  darts: 'bust_waist',
  seamAllowance: 1.5,
  neckArmholeAllowance: 1,
  hemAllowance: 2.5,
};

export interface BodiceDraft {
  pieces: Piece[];
  /** The side bust dart's width at the side seam. */
  bustDart: number;
  /** Bust shaping too much for the side dart (more than SIDE_DART_MAX), moved into the front waist dart:
   * how much wider the side dart would have been. */
  bustToWaist?: number;
  waistDarts: { front: number; back: number };
  sideSuppression: number;
  armholeDepth: number;
  armhole: number;
  armholeTarget?: number;
  /** Cloth pinned out of the front armhole into a small cup's bust dart (cm, see MIN_BUST_DART): the armhole is that
   *  much shorter than its target, on purpose. */
  armholePin?: number;
  shoulder: { front: number; back: number };
  /** Shoulder angles in degrees below level, measured or standard. */
  shoulderSlope: { front: number; back: number };
  sideSeam: { frontLessDart: number; back: number };
  finishedBust: number;
  finishedWaist: number;
  /** Finished hip (or high hip) for tops below the waist. */
  finishedHem?: number;
  /** A dress with no waist seam: round the hip, the hem then going on below it. */
  finishedHip?: number;
  /** Centre back length from the neck edge to the hem. */
  backLength: number;
  zipCm: number;
  /** The zip runs through the waist to the hem, shortened there if it is longer: the waist is too narrow to pull on
   *  over the bust with the back closed below a zip that stops at the waist. */
  zipThrough?: boolean;
  /** No opening: it goes on over the head, the back cut on the fold (BodiceStyle.pullOn, where it can). */
  pullOn?: true;
  /** A drawstring in a channel just above the hem (BodiceStyle.hemTie): the cord's length. */
  hemTie?: { cordCm: number };
  /** A narrow trim over a plunge's shoulder panel seams and along its V (Yoke.trim): the length to buy. */
  panelTrim?: { cm: number };
  /** The front cut wider below a plunge's shoulder panels and gathered into their seams (Yoke.frontGather): cm each side. */
  panelGather?: number;
  /** The back opening closes with buttons and rouleau loops, edge to edge, in place of the zip (see sheerTop.ts). */
  backLoops?: boolean;
  /** Front landmarks for drawing the bodice as worn: waist and hem, at the side and centre front. */
  front: { apex: P; waistSide: P; waistCentre: P; hemSide: P; hemCentre: P };
  /** The same for the back, plus the centre back neck and where the zip ends. */
  back: { waistSide: P; waistCentre: P; hemSide: P; hemCentre: P; neckCentre: P; zipEnd: P };
  /** Where the block's own neck sits before any neckline is cut, on each piece, so a drawn neckline
   * can be measured from it: the centre neck height and the neck point's distance from the centre. */
  neckBlock: { front: { neckY: number; neckX: number }; back: { neckY: number; neckX: number } };
  /** How deep a plain back neck may be drawn on this piece, in cm (see `backNeckMost`). */
  backNeckMost: number;
  /** How far the hem sits below the waist (0 at the waist). */
  drop: number;
  /** A cropped top: how far above the waist it is cut off (under the bust), in cm. */
  raiseCm?: number;
  /** A shaped hem as drafted, its sides matched and kept in range: offsets from the level hem. */
  hem?: HemShape;
  neck: number;
  warnings: string[];
  /** The lower shoulder's side and its pieces as drafted, for the seam check. */
  lowShoulder?: { side: Side; cm: number; pieces: Piece[] };
  /** The front and back as drafted, with the side bust dart, when the printed pieces are styled
   * (a moved dart, princess seams). The garment sews up to this shape, so sleeves, facings and the
   * flat drawing are worked from it. */
  block?: Piece[];
  /** Lines to draw on the sewn garment in place of the block's bust dart (a moved dart), or of all
   * its darts (princess seams), in the block's coordinates. */
  styleLines?: { skip: 'side' | 'all' | 'none'; front: { pts: P[]; kind: 'dart' | 'seam' | 'stitch' }[]; back: { pts: P[]; kind: 'dart' | 'seam' | 'stitch' }[] };
  /** A yoke, an empire seam or side panels, as sewn, in the block's coordinates. */
  styleSeams?: StyleSeam[];
  closure: Closure;
  collar: Collar;
  /** Where the buttons go on a button front. */
  buttons?: Buttons;
  /** Buttoned left over right, as menswear is; right over left when missing. */
  lapsLeft?: boolean;
  /** A one-shoulder, cowl or uneven neckline: the front (and a one-shoulder's back) cut as whole pieces. */
  drape?: DrapeInfo;
  /** A peplum at the waist seam, its pieces after the bodice's. */
  peplum?: PeplumInfo;
  /** A strapless, sweetheart or cami top edge, its straps, and a boned bodice's bones and waist stay. */
  top?: TopDetails;
  /** A shirred back (see shirred.ts): how much wider it is cut, its rows, and its edges as cut. */
  shirred?: Shirring;
  /** A wrap front: its front edge (own half on x > 0), where it crosses the centre front, and the ties. */
  wrap?: { edge: P[]; cross: P; tieAt: P; ties: ReturnType<typeof wrapTies> };
  /** A sleeve that isn't set in (see sleeveCut.ts): a raglan's shoulders, cut off the front and back
   * to go on the sleeve; a kimono sleeve's length and width, cut on. */
  sleeveCut?: Exclude<SleeveCut, 'set_in'>;
  raglan?: { front: RaglanYoke; back: RaglanYoke };
  kimono?: KimonoSize & { length: KimonoLength };
}

/** The front and back as drafted: the shape the bodice sews up to, whatever its seams. */
export const blockOf = (d: BodiceDraft): [Piece, Piece] => {
  const b = d.block ?? d.pieces;
  return [b[0], b[1]];
};

/** Princess seams or a moved bust dart, made on the drafted block. */
function shape(d: BodiceDraft, s: BodiceStyle): BodiceDraft {
  const princess = s.princess && s.princess !== 'none' ? s.princess : undefined;
  // A top longer than the waist has no waist seam to take the bust dart.
  const to = s.bustDart && s.bustDart !== 'side' && !(s.bustDart === 'waist' && needsHip(s.length)) ? s.bustDart : undefined;
  // A flat front (the menswear form) has no bust dart to move, but its princess seams are cut all the same,
  // as style lines through the waist darts.
  const flat = !!s.fitting?.flatFront && !!princess;
  if ((!princess && !to) || s.darts === 'none' || (d.bustDart <= 0.3 && !flat)) return d;
  const [front, back] = d.pieces;
  const upper = princess || to === 'shoulder' || to === 'neck' || to === 'armhole';
  if (d.lowShoulder && upper) {
    return { ...d, warnings: [...d.warnings, `with one shoulder lower, the ${princess ? 'princess seams are' : 'bust dart is'} left as drafted, from the side seam`] };
  }
  if (princess) {
    if (s.darts !== 'bust_waist') return d;
    // (A top's or dress's side seam, which no longer flares under the arm, may need its fair curve run further: see
    // manipulate.ts fairSide.)
    // (A top sewn to a peplum at the waist has its side seam made fair right to the waist, where it ends: 'waist'.)
    const pp = princessPieces(front, back, d.front.apex, princess, s.lineAt, flat, s.outer ? false : d.drop === 0 && s.peplum && s.peplum !== 'none' && !s.dressHem ? 'waist' : true, s.softBust);
    if (!pp) return d;
    // A dart left open at a peplum seam: the seam round the body is the panels' hems as cut (trued in shaping.ts).
    const openHem = front.meta.dartOpenAtHem || back.meta.dartOpenAtHem;
    return {
      ...d,
      ...(openHem ? { finishedHem: r(2 * pp.pieces.reduce((t, pc) => t + taggedLength(pc.outline, 'hem'), 0), 1) } : {}),
      block: [front, back],
      // A peplum top's seams run on below the waist to the peplum seam, and are blended through it (see waistBlend.ts).
      pieces: d.drop > 0 && s.peplum && s.peplum !== 'none' ? pp.pieces.map((pc) => blendWaist(pc, ['side', 'princess'])) : pp.pieces,
      styleLines: { skip: 'all', front: [{ pts: pp.lines.front, kind: 'seam' }], back: [{ pts: pp.lines.back, kind: 'seam' }] },
    };
  }
  const moved = moveFrontDart(front, d.front.apex, to!, d.front.waistSide, s.lineAt);
  const sewn = moved.meta.sewnDart as P[] | undefined;
  return { ...d, block: [front, back], pieces: [moved, back], styleLines: { skip: 'side', front: sewn ? [{ pts: sewn, kind: 'dart' }] : [], back: [] } };
}

const BACK_SLOPE = (18 * Math.PI) / 180;
const MIN_SLOPE = (6 * Math.PI) / 180;
const MAX_SLOPE = (36 * Math.PI) / 180;
const FRONT_SLOPE = (22 * Math.PI) / 180;
const deg = (a: number) => Math.round(((a * 180) / Math.PI) * 10) / 10;

/**
 * The shoulder angle that puts the shoulder point `reach` cm from the centre waist, for a shoulder of
 * `length` from the neck point `from`. Kept between 8 and 32 degrees (very square to very sloping);
 * undefined when the measurement can't be met inside that, so the standard angle is used.
 */
function slopeFor(from: P, length: number, waist: P, reach: number): number | undefined {
  const dist = (a: number) => len(sub(add(from, p(length * Math.cos(a), length * Math.sin(a))), waist));
  let lo = (8 * Math.PI) / 180;
  let hi = (32 * Math.PI) / 180;
  // The shoulder point swings down toward the waist as the angle grows, so the distance falls.
  if (reach > dist(lo) + 0.5 || reach < dist(hi) - 0.5) return undefined;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (dist(mid) > reach) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
const FRONT_DART_MAX = 6.5;
const BACK_DART_MAX = 4.5;
/** The widest side bust dart, in cm at the side seam. A bigger one sews to a point over a full bust and
 * pulls the side seam into a wing; the rest of the bust shaping goes into the waist dart. */
export const SIDE_DART_MAX = 6;
/** How far the front side seam may run out between the underarm and bust level. More than this over the
 * few cm between them bubbles out under the arm, so a full bust moves the underarm out instead, as a
 * full bust adjustment does. */
const FLARE_MAX = 3;
/** The same with princess seams, which shape the bust themselves (see sideAt). A little is kept so a small bust's
 *  side seam is the block's. */
const PRINCESS_FLARE_MAX = 1;
/** How much longer the back armhole is than the front's, in cm: room for the shoulder blade and the
 * arm reaching forward, as most blocks have it. The side seam is moved forward under the arm to give it. */
const ARMHOLE_BALANCE = 0.7;
/** The smallest side bust dart, in cm at the side seam (Rodica's paid pattern review, Nov 9 2026: a fitted bodice's
 * bust dart is typically 1.5 to 2 inches; ours came out under 1 cm wherever the full and high bust were close, and the
 * cloth the dart should have taken stood loose round the armhole, the gape a tester saw above the armpit). */
const MIN_BUST_DART = 3.8;
/** At most this much (cm, at the armhole edge) is pinned out of the front armhole toward the smallest dart. */
const ARMHOLE_PIN = 1;
const SIDE_FORWARD_MAX = 3.5;

const r = (v: number, dp = 2) => Math.round(v * 10 ** dp) / 10 ** dp;

/** Unit vector at right angles to u, turned toward the body (down and toward centre). */
const perp = (u: P): P => p(-u.y, u.x);

/** Unit vector square to a seam running down `d`, heading away from the centre. */
const squareTo = (d: P): P => unit(p(d.y, -d.x));

/**
 * A waist line through (0, y0) and (xs, ys), squared off at both ends: square to the centre line,
 * and square to the side seam (running down `side`) so it carries on smoothly across the seam once
 * sewn. The corrections fade out within a few cm of each end, so darts in between are not moved.
 */
export function squaredWaist(y0: number, xs: number, ys: number, side: P) {
  const k = (ys - y0) / xs;
  const sideSlope = -side.x / side.y;
  const L = Math.min(4, xs * 0.25);
  return (x: number) => {
    const v = x / L;
    const u = (x - (xs - L)) / L;
    const atCentre = v < 1 ? -k * L * (v - 2 * v ** 2 + v ** 3) : 0;
    const atSide = u > 0 ? (sideSlope - k) * L * (u ** 3 - u ** 2) : 0;
    return y0 + k * x + atCentre + atSide;
  };
}

/** Add a waist run to `path` from its end to x = toX, four points a centimetre. `turn` places the run
 * where a part of the piece swung about a point puts it, the run then starting from x = fromX. `ends` are a dart's
 * trued leg ends the run starts or finishes at (before turning): truing lengthens a leg a few mm past the waist line,
 * so the run is blended to meet it rather than stepping back to the line, which would fold the cutting line there. */
function waistRun(path: Path, y: (x: number) => number, toX: number, turn: (q: P) => P = (q) => q, fromX = path.end.x, ends: { from?: P; to?: P } = {}) {
  const n = Math.max(1, Math.ceil(Math.abs(toX - fromX) * 4));
  const dy0 = ends.from ? ends.from.y - y(fromX) : 0;
  const dy1 = ends.to ? ends.to.y - y(toX) : 0;
  // Points close to each end keep the direction the curve leaves and arrives in.
  const ts = [0.0005, 0.004, ...Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), 0.996, 0.9995, 1].filter((t) => n > 1 || t < 0.99 || t === 1);
  for (const t of ts) {
    const x = fromX + (toX - fromX) * t;
    // Eased in and out, so the centre front or back still leaves square.
    const s = t * t * (3 - 2 * t);
    path.line(turn(p(x, y(x) + dy0 * (1 - s) + dy1 * s)), 'waist');
  }
}

/** Draft the block, choosing the armhole depth that makes the armhole the person's armhole
 * measurement plus ease (falls back to a size-table depth without it). */
export function draftBodice(m: BodiceMeasurements, style: Partial<BodiceStyle> = {}): BodiceDraft {
  // A draped or uneven neckline allows no moved dart, princess seams, collar or button front (see
  // drape.ts and uneven.ts). A yoke, an empire seam or side panels take the bust dart from the side
  // seam (see seams.ts).
  const s = wrapStyle(unevenStyle(seamStyle(drapeStyle({ ...DEFAULT_BODICE_STYLE, ...style }))));
  // A peplum (drape.ts) goes on any waist-length bodice, a boned one too.
  const redraft = (st: BodiceStyle) => draftBlock(m, st);
  const once = (st: BodiceStyle): BodiceDraft => {
    if (isTop(st.neckline)) {
      // Cut below the shoulders: the block drafted as usual, then cut along the top edge and shaped.
      const t = topStyle(st);
      const cut = cutTop(draftBlock(m, t), t, st.fitting?.lowShoulder);
      return drapeBodice(isBoned(t) ? bonedPanels(cut, t) : isShirred(t) ? shirredBack(shape(cut, t)) : shape(cut, t), t, m, redraft);
    }
    return drapeBodice(unevenFront(finish(cutSleeves(styleSeams(shape(draftBlock(m, st), st), st), st, m as BodiceMeasurements & SleeveMeasurements), st, m), st), st, m, redraft);
  };
  const d = once(s);
  // A V or boat neck pulls on only if its edge goes over the head; a smaller one is drafted again with its zip.
  return d.pullOn && OVER_HEAD_NECKS.includes(s.neckline) && d.neck < HEAD_PASS_CM ? once({ ...s, pullOn: false }) : d;
}

/**
 * A dropped shoulder, raglan or kimono sleeve, cut on the bodice before its opening and collar. A dropped
 * shoulder and a kimono reshape the printed pieces and the bodice as sewn alike; a raglan cuts the
 * shoulders off the printed pieces only, the bodice as sewn keeping its armhole for the sleeve to be
 * drafted to before the shoulders go onto it. The underarm is lowered the same on front and back, as
 * far as the side seam allows above any side dart.
 */
function cutSleeves(d: BodiceDraft, s: BodiceStyle, m: Partial<SleeveMeasurements> & { armscye?: number }): BodiceDraft {
  const cut = sleeveCutOf(s);
  if (cut === 'set_in' || d.lowShoulder) return d;
  const [front, back] = d.pieces;
  const [bf, bb] = blockOf(d);
  const blocked = d.block ? [bf, bb] : undefined;
  const room = Math.min(...[front, back, bf, bb].map(sideRoom)) - 1;
  if (cut === 'drop') {
    // Redrawn from the shoulder carried out down to the lowered underarm, the armhole loses more on a big body (whose
    // underarm sits far out past its shoulder point) than on a small one: on a 145 cm bust it came out shorter than
    // the arm's own armhole. So the underarm goes lower until the seam goes round the arm with DROP.room to spare.
    const [af, ab] = blocked ?? [front, back];
    const round = (down: number) => taggedLength(dropPiece(af, down).outline, 'armhole') + taggedLength(dropPiece(ab, down).outline, 'armhole');
    let lower = Math.max(0, Math.min(DROP.down, room));
    // An armhole cut lower on purpose (a wide coat sleeve's) keeps that: lowering the underarm adds about twice it round.
    const want = m.armscye !== undefined ? m.armscye + DROP.room + 2 * (s.armholeLower ?? 0) : undefined;
    if (want !== undefined && room > lower && round(lower) < want) {
      // (No lower than the side seam allows: there it stops at the room it has.)
      let lo = lower;
      let hi = room;
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (round(mid) < want) lo = mid;
        else hi = mid;
      }
      lower = hi;
    }
    const pieces = [dropPiece(front, lower), dropPiece(back, lower), ...d.pieces.slice(2)];
    const block = blocked?.map((pc) => dropPiece(pc, lower));
    const [nf, nb] = block ?? pieces;
    return {
      ...d,
      pieces,
      block,
      sleeveCut: 'drop',
      armhole: r(taggedLength(nf.outline, 'armhole') + taggedLength(nb.outline, 'armhole'), 1),
      shoulder: { front: r(taggedLength(nf.outline, 'shoulder')), back: r(taggedLength(nb.outline, 'shoulder')) },
      sideSeam: { ...d.sideSeam, back: r(taggedLength(nb.outline, 'side')) },
    };
  }
  if (cut === 'kimono') {
    if (!m.arm_length || !m.upper_arm || !s.sleeve || s.sleeve === 'none' || s.sleeve === 'long') return d;
    const length = s.sleeve;
    const under = Math.max(0, Math.min(KIMONO.under, room));
    const sized = kimonoSize(length, { arm_length: m.arm_length, upper_arm: m.upper_arm, wrist: m.wrist });
    const size = { ...sized, lengthCm: r(Math.max(sized.lengthCm, ...[front, back, bf, bb].map((pc) => kimonoReach(pc, under))), 1) };
    const [kf, kb] = kimonoPair(front, back, size, under);
    const block = blocked ? kimonoPair(bf, bb, size, under) : undefined;
    return { ...d, pieces: [kf, kb, ...d.pieces.slice(2)], block, sleeveCut: 'kimono', kimono: { ...size, length } };
  }
  const f = raglanSplit(front);
  const b = raglanSplit(back);
  if (!f || !b) return d;
  // The bodice as sewn keeps its armhole: the sleeve is drafted to it before the shoulders go on.
  return { ...d, pieces: [f.body, b.body, ...d.pieces.slice(2)], block: [bf, bb], sleeveCut: 'raglan', raglan: { front: f.yoke, back: b.yoke } };
}

/** A button front (the back then on the fold) and a collar, both made on the bodice as sewn. */
function finish(d: BodiceDraft, s: BodiceStyle, m: BodiceMeasurements & { arm_length?: number }): BodiceDraft {
  const closure = s.closure ?? 'back_zip';
  // A pussy bow ties at the centre front, so it goes on a crew or V neck with the zip at the back.
  const bow = s.collar === 'bow' && closure === 'back_zip' && (s.neckline === 'crew' || s.neckline === 'v');
  // A ruffle goes into the seam of any neckline that rings the neck.
  const ruffle = s.collar === 'ruffle' && (RUFFLE_NECKS as readonly string[]).includes(s.neckline);
  const cape = s.collar === 'cape' && (CAPE_NECKS as readonly string[]).includes(s.neckline);
  const collar = s.neck ? 'none' : bow ? 'bow' : ruffle ? 'ruffle' : cape ? 'cape' : s.collar === 'ruffle' || s.collar === 'cape' ? 'none' : s.collar === 'bow' || (s.collar === 'shirt' && closure !== 'front_buttons') || (s.collar === 'polo' && closure !== 'back_zip') ? 'none' : s.collar && s.collar !== 'none' && s.neckline === 'crew' ? s.collar : s.collar === 'peter_pan' && s.neckline === 'scoop' ? 'peter_pan' : 'none';
  const [bf, bb] = blockOf(d);
  let pieces = d.pieces;
  let buttons: Buttons | undefined;
  let block = d.block;
  if (closure === 'front_buttons') {
    const cfNeck = bf.outline.start;
    const foot = Math.max(...bf.outline.points(4).filter((q) => Math.abs(q.x) < 1e-6).map((q) => q.y));
    const lowest = s.dressHem?.kneeBelowWaist !== undefined ? shiftLastButton(foot, d.front.waistCentre.y, s.dressHem.kneeBelowWaist) : undefined;
    buttons = buttonPlaces(cfNeck.y, foot, isBandCollar(collar) || collar === 'shirt', !needsHip(s.length), d.front.apex.y, s.shirtCut === 'house', lowest);
    pieces = pieces.map((pc) => (pc.fold && /front/i.test(pc.name) ? openFront(pc, buttons) : /back/i.test(pc.name) ? backOnFold(pc) : pc));
    const openBlock = openFront(bf);
    const foldBlock = backOnFold(bb);
    // The bodice as sewn is buttoned shut: the block itself, centre front to centre front.
    block = [bf, bb];
    const ff = frontFacing(openBlock);
    // A collar on a stand finishes the back neck itself, as on any good shirt: no facing behind it (Cat's toile read,
    // 2026-11-13). The front facings then end at the shoulder seams.
    const stand = isBandCollar(collar) || collar === 'shirt';
    pieces = [...pieces, ff, ...(stand ? [] : [backNeckFacing(foldBlock, ff)].filter((pc): pc is Piece => !!pc))];
  }
  // A top that pulls on has no zip: the back on the fold. (Buttons or a wrap are the opening where there is one.)
  const pullOn = !!d.pullOn && closure === 'back_zip';
  if (pullOn) pieces = pieces.map((pc) => (/back/i.test(pc.name) ? backOnFold(pc) : pc));
  let wrap: BodiceDraft['wrap'];
  if (closure === 'wrap') {
    // Each front crosses over the other and ties: no zip, the back on the fold, no collar.
    const w = wrapFront(d.pieces[0], d.front.apex);
    pieces = pieces.map((pc) => (pc === d.pieces[0] ? w.piece : /back/i.test(pc.name) ? backOnFold(pc) : pc));
    wrap = { edge: w.edge, cross: w.cross, tieAt: w.tieAt, ties: wrapTies(d.finishedWaist, s.neckArmholeAllowance) };
    return { ...d, pullOn: undefined, pieces, block: [bf, bb], closure, collar: 'none', zipCm: 0, wrap, neck: Math.round((2 * taggedLength(bb.outline, 'neck') + 2 * taggedLength(w.piece.outline, 'neck')) * 10) / 10 };
  }
  if (collar === 'polo') {
    // The open polo: a slit down the centre front, faced, so it falls open under the collar.
    const front = pieces.find((pc) => pc.fold && /front/i.test(pc.name));
    if (front) {
      const slit = poloSlit(front);
      pieces = [...pieces.map((pc) => (pc === front ? slit.front : pc)), slit.facing];
    }
  }
  if (collar !== 'none') {
    const ext = closure === 'front_buttons' && collar !== 'peter_pan' && collar !== 'ruffle' && collar !== 'cape' ? EXTENSION_CM : 0;
    pieces = [...pieces, ...collarPieces(collar, bf, bb, { back: taggedLength(bb.outline, 'neck'), front: taggedLength(bf.outline, 'neck'), ext, closure, sa: s.seamAllowance, capeCm: capeDepth(m), capeNeck: s.neck || s.unevenNeck ? 'drawn' : s.neckline, capeLength: s.length, ...(s.shirtCut === 'house' ? { point: 'long' as const } : {}) })];
  }
  // Menswear buttons the other way: the left front laps over the right.
  return { ...d, pullOn: pullOn || undefined, ...(pullOn ? { zipCm: 0 } : {}), pieces, block, closure, collar, buttons, ...(buttons && s.fitting?.flatFront ? { lapsLeft: true } : {}) };
}

// A shift on a very full cup is drafted with a longer front, taken up in a bigger bust dart (see fullCupLength.ts).
function draftBlock(m: BodiceMeasurements, style: BodiceStyle): BodiceDraft {
  const longer = (more: number) => (more ? { ...m, front_hps_to_waist: m.front_hps_to_waist + more } : m);
  const more = fullCupFront(m, { ...DEFAULT_BODICE_STYLE, ...style }, (by) => draftBlockAt(longer(by), style).bustDart);
  return draftBlockAt(longer(more), style);
}

function draftBlockAt(m: BodiceMeasurements, style: BodiceStyle): BodiceDraft {
  const given = { ...DEFAULT_BODICE_STYLE, ...style };
  // A boxy cut squares the shoulder the way a pad would, but in the cut: the underarm stays put.
  const s = given.fit === 'boxy' ? { ...given, shoulderPad: (given.shoulderPad ?? 0) + BOXY.square } : given;
  if (hemDrop({ waist_to_hip: m.waist_to_hip ?? 20 }, s) > 0 && !(m.full_hip && m.waist_to_hip)) {
    throw new DraftError('Add your full hip and waist to hip measurements to make a top that goes below the waist.');
  }
  const ease = bodiceEase(s);
  const hb = m.high_bust ?? m.full_bust - 4;
  const clean = cleanSleeveless(s);
  const table = 21 + (hb - 82) * 0.1 + ease.bust / 10 - (clean ? SLEEVELESS.raise : 0);
  const fit = s.fitting ?? {};
  // The armhole is found for the measurements as drafted, then lowered or raised as the toile asked.
  const lower = (fit.armhole ?? 0) + (s.armholeLower ?? 0) - (s.riseWithBust ? slipRise(m.full_bust) : 0);
  const withSides = (scye: number): BodiceDraft => {
    const { inner, ...result } = draft(m, s, scye + lower);
    if (inner.pin) result.armholePin = r(inner.pin);
    const low = fit.lowShoulder;
    if (!low || !(low.cm > 0)) return result;
    // The lower shoulder: the same draft with both shoulder points dropped and the armhole lowered as
    // much, so the armhole keeps its shape and size. Below the bust nothing changes (the same bust
    // dart, the same side seam), and the back underarm sits where the side seams come out equal.
    const keep = { bustDart: inner.bustDart, lower: inner.lower, forward: inner.forward, pin: inner.pin, turn: inner.turn };
    const first = draft(m, s, scye + lower + low.cm, { drop: low.cm, keep });
    const alt = draft(m, s, scye + lower + low.cm, { drop: low.cm, keep, backSide: keep.lower - keep.bustDart + first.inner.upper });
    const label = `${low.side.toUpperCase()} SHOULDER`;
    result.pieces = result.pieces.map((pc, i) => withAlternate(pc, alt.pieces[i].outline, label));
    result.lowShoulder = { ...low, pieces: alt.pieces };
    return result;
  };
  if (!m.armscye) return withSides(table);

  const target = clean ? m.armscye + SLEEVELESS.ease + SLEEVELESS.easeShare * ease.bust : m.armscye + 4 + 0.5 * (s.fit === 'oversized' ? Math.min(ease.bust, OVERSIZED.armholeEase) : ease.bust);
  // Up to 6 cm above the table's depth (was 5): with the size tables' neck (Nov 10 2026) a few big frames' shorter
  // shoulders ran the armhole long enough to need it.
  let lo = table - 6;
  let hi = table + 3;
  // The armhole pin (a small cup's, see MIN_BUST_DART) is cloth the armhole is meant to lose, so the armhole is found
  // that much shorter rather than lowered to win it back.
  const pinned = (d: { armhole: number; inner: { pin: number } }) => d.armhole + d.inner.pin;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    // Found without any shoulder pad: a pad raises the shoulder, not the underarm. Found with the block's flare too:
    // princess seams' underarm, moved out rather than flared (sideAt), lengthens the armhole, and found with it the
    // underarm came up 1 cm on a fuller bust (the head pattern cutter's check of the Ice Peplum fix, Nov 16). The armhole
    // keeps its depth and grows that little instead, as a full bust adjustment's does.
    if (pinned(draft(m, { ...s, shoulderPad: 0 }, mid, { flareMax: FLARE_MAX })) < target) lo = mid;
    else hi = mid;
  }
  const result = withSides((lo + hi) / 2);
  const pin = result.armholePin ?? 0;
  // A slightly roomy armhole is harmless (it happens on big frames with a lot of ease); a tight one is not.
  // A boxy shoulder squared and carried on past the body's grows the armhole above the underarm, by design.
  // An oversized body with more ease than the armhole takes a share of (the house shirt's 36 cm) is wider across, and
  // its armhole longer with it, by design too.
  const grown = s.fit === 'boxy' ? 2 * (BOXY.square + BOXY.extend) : s.fit === 'oversized' ? 0.5 * Math.max(0, ease.bust - OVERSIZED.armholeEase) : 0;
  if (!lower && (result.armhole + pin < target - 1 || result.armhole + pin > target + 3 + grown)) {
    result.warnings.push(`armhole ${result.armhole} cm could not reach ${target.toFixed(1)} cm within a sensible depth`);
  }
  result.armholeTarget = r(target, 1);
  return result;
}

const ZIPS = [20, 22, 25, 30, 35, 40, 45, 50, 55, 60];
/** The longest standard invisible zip that fits the centre back opening. */
/** A top pulls on over a zip that stops at the waist only if the waist below it is this much more than the bust. */
export const PULL_ON_CM = 2;
/** Necklines that can go on over the head with no opening when a look asks (BodiceStyle.pullOn), besides a plunge. */
export const OVER_HEAD_NECKS: string[] = ['v', 'boat'];
/** A neck edge this long, or longer, goes over an adult head in a woven cloth (an adult head is about 55 to 58 cm round). */
export const HEAD_PASS_CM = 60;
/** Zips for a top that opens right through to its hem: the tops' own, and a dress's longer ones for a long top. */
const THROUGH_ZIPS = [...ZIPS, 65, 70, 75];
const zipFor = (opening: number) => [...ZIPS].reverse().find((z) => z <= opening) ?? ZIPS[0];

/** Side seam below the waist: out from the waist and straight down at the hem, like a skirt's hip curve. */
function hipCurve(path: Path, from: P, to: P, tag: string, leaving?: P, straight = 0): Path {
  const dy = to.y - from.y;
  // Coming in toward a narrower hip, it leaves the waist the way the seam above arrives, so it doesn't turn a corner.
  const first = leaving && to.x < from.x ? add(from, mul(leaving, dy * 0.3 / Math.max(leaving.y, 0.3))) : p(from.x + (to.x - from.x) * 0.5, from.y + dy * 0.3);
  // (`straight`: the share of the way to one straight line, for a shift cut as an A-line; see aLineSide.ts.)
  const [c1, c2] = straighter(from, first, p(to.x, to.y - dy * 0.4), to, straight);
  return path.curve(c1, c2, to, tag);
}
const hipCurveLength = (from: P, to: P, leaving?: P, straight = 0) => hipCurve(new Path(from), from, to, '', leaving, straight).length();

/** A waist dart carried on below the waist (a fish-eye dart), for tops longer than the waist. */
const fishEye = (top: P, left: P, right: P, bottom: P) => new Path(top).line(left).line(bottom).line(right).line(top);

/** The neckline's depths and width as drafted: the house ones, a look's crew cut a little lower at the front where it
 *  asks (neckLower). Only a crew takes it, so picking another neckline on the look gives that neckline's own depth. */
export const loweredNeck = (s: Pick<BodiceStyle, 'neckline' | 'neckLower'>) =>
  s.neckLower && s.neckline === 'crew' ? { ...NECKLINES.crew, frontDepth: NECKLINES.crew.frontDepth + s.neckLower } : NECKLINES[s.neckline];

/** The front neckline from centre front up to the high point of the shoulder. */
function frontNeck(path: Path, hps: P, uShoulder: P, shape: Neckline | 'drawn', fullness = 0.5, cover?: P): Path {
  const cf = path.start;
  // A plunge is pulled in over the bust: straight from the point to the cover point, then square to the shoulder.
  if (shape === 'plunge' && cover && cover.y > hps.y + 2 && cover.y < cf.y - 2) {
    const straight = lerp(cf, hps, (cover.y - cf.y) / (hps.y - cf.y)).x;
    if (cover.x < straight) {
      const drop = cf.y - hps.y;
      const c = p(cover.x, cover.y);
      return path.line(c, 'neck').curve(lerp(c, hps, 0.3), add(hps, mul(perp(uShoulder), drop * 0.15)), hps, 'neck');
    }
  }
  const drop = cf.y - hps.y;
  const toward = (k: number) => add(hps, mul(perp(uShoulder), drop * k));
  // A drawn neckline keeps the fullness it was drawn with, trued square to the centre front and to
  // the shoulder. One drawn to a point is drafted as a V.
  if (shape === 'drawn') {
    if (fullness >= POINTED_NECK) return path.curve(p(hps.x * (0.45 + 0.5 * fullness), cf.y), toward(0.2 + 0.5 * fullness), hps, 'neck');
    shape = 'v';
  }
  // Every neckline arrives square to the shoulder, so it runs on smoothly into the back neck once the
  // shoulders are sewn. The V and the square stay straight until close to the shoulder.
  switch (shape) {
    case 'v':
    case 'plunge':
      // Straight from the point (one edge, so the cutting line mitres onto the fold), curving at the top.
      return path.line(lerp(cf, hps, 0.5), 'neck').curve(lerp(cf, hps, 0.75), toward(0.15), hps, 'neck');
    case 'square': {
      const corner = p(hps.x, cf.y);
      return path.line(corner, 'neck').curve(lerp(corner, hps, 0.45), toward(0.25), hps, 'neck');
    }
    case 'scoop':
      return path.curve(p(hps.x * 0.7, cf.y), toward(0.6), hps, 'neck');
    case 'boat':
      return path.curve(p(hps.x * 0.6, cf.y), toward(0.5), hps, 'neck');
    default:
      return path.curve(p(hps.x * 0.55, cf.y), toward(0.45), hps, 'neck');
  }
}

/** For the second line on a lower shoulder: how far both shoulder points drop (cm), the bust dart and
 * the side seam below the bust to keep from the first line, and the back side seam length to match. */
interface SideLine {
  drop?: number;
  /** The front side seam's flare under the arm, in place of the style's (see sideAt). */
  flareMax?: number;
  keep?: { bustDart: number; lower: number; forward: number; pin: number; turn: number };
  backSide?: number;
}

/** The least the front length runs on below the bust point, in cm (a real body has 10 or more; below 3 the drawing fails). */
export const MIN_BUST_TO_WAIST = 4;

/** Draft at armhole depth `scye`. */
/** How deep a plain back neck may go, in cm: it leaves room for a zip, but a dress cut in one on the bias has none, so
 *  its back goes as deep as its look asks (the Ivory Slip asked 18 cm and got 12). The form's drawn line stops there too. */
const backNeckMost = (s: BodiceStyle) => (s.dressHem?.straightSide ? 20 : 12);

function draft(m: BodiceMeasurements, s: BodiceStyle, scye: number, side: SideLine = {}): BodiceDraft & { inner: { bustDart: number; lower: number; upper: number; forward: number; pin: number; turn: number } } {
  const dropShoulder = side.drop ?? 0;
  const fit = s.fitting ?? {};
  const { waist: W, shoulder_length: SL, shoulder_width: SW } = m;
  const N = m.neck + (fit.neck ?? 0);
  // The ease goes round the bigger of the bust and the high bust: on a broad upper body (high bust over the bust) it was
  // added to the bust alone, leaving less room across the upper chest than the fit means (tester report, row 158, Nov 24).
  // Its cup terms below (B - HB) are floored already, so a high bust over the bust drafts like an even one there.
  const B = Math.max(m.full_bust, m.high_bust ?? 0);
  const AF = m.across_front + (s.acrossEase?.front ?? 0);
  const AS = m.apex_separation;
  // Lengths the toile corrected.
  const AB = m.across_back + (fit.acrossBack ?? 0) + (s.acrossEase?.back ?? 0);
  const NW = m.nape_to_waist + (fit.backLength ?? 0);
  const BD = m.bust_depth + (fit.bustPoint ?? 0);
  let FL = m.front_hps_to_waist;
  const HB = m.high_bust ?? B - 4;
  const be = bodiceEase(s).bust + (fit.bustEase ?? 0);
  // Boxy: the waist no narrower than the bust less a little, so the side falls nearly straight. Oversized: no
  // narrower than the bust at all.
  const we = Math.max(bodiceEase(s).waist + (fit.waistEase ?? 0), s.fit === 'boxy' ? B + be - W - BOXY.waist : s.fit === 'oversized' || s.sides === 'straight' ? B + be - W : -Infinity);
  const warnings: string[] = [];
  // Shoulder angles the toile corrected, and a shoulder point dropped `by` cm along a shoulder `length` long.
  const corrected = (a: number, by: number | undefined) => Math.min(MAX_SLOPE, Math.max(MIN_SLOPE, a + ((by ?? 0) * Math.PI) / 180));
  const dropped = (a: number, length: number) => {
    const by = dropShoulder - (s.shoulderPad ?? 0);
    return by ? Math.asin(Math.max(0.03, Math.min(0.95, Math.sin(a) + by / length))) : a;
  };
  const nl = s.neck ?? loweredNeck(s);
  const neckShape = s.neck ? 'drawn' : s.neckline;
  const pointed = s.neck ? s.neck.fullness < POINTED_NECK : s.neckline === 'v' || s.neckline === 'plunge';
  const shiftDress = s.dressHem?.shape === 'shift';
  // An oversized body takes no darts: its ease covers the bust.
  const waistDarts = s.darts === 'bust_waist' && !shiftDress && s.fit !== 'oversized';
  const bustDarts = s.darts !== 'none' && !fit.flatFront && s.fit !== 'oversized';
  const drop = s.dressHem ? (m.waist_to_hip ?? DROP_MIN) : hemDrop(m, s);
  const below = drop > 0;
  // A shaped hem, and how high it comes: the fish-eye darts end clear of it.
  const hemShape = s.dressHem ? undefined : bodiceHemShape(s.hem, m, drop, s.shirtCut === 'house');
  const shallowest = drop + Math.min(0, ...(hemShape ? [...hemShape.front, ...hemShape.back] : []));

  // Bust projection (full minus high bust) goes to the front piece.
  const shift = Math.min(4, Math.max(0.5, (B - HB) / 4));
  const backW = (B + be) / 4 - shift;
  const frontW = (B + be) / 4 + shift;
  const backWq = (W + we) / 4 - 0.5; // same front/back waist split as the skirt, so a dress waist matches
  const frontWq = (W + we) / 4 + 0.5;

  // Below the waist the hem is cut to the body where it falls plus ease, split front and back the same
  // way: the high hip halfway down to the hip, the full hip at the hip, in between along the way.
  let hemFull = 0;
  if (below) {
    // (The house shirt's side seams kicked out below the waist to a hem of the hip plus all its 36 cm of bust ease.)
    const he = s.shirtCut === 'house' ? HOUSE_SHIRT_HIP_EASE + (fit.hipEase ?? 0) : Math.max(2, BODICE_HIP_EASE[s.fit] + bodiceEase(s).bust - BODICE_FIT_EASE[s.fit].bust) + (fit.hipEase ?? 0);
    const girth = girthBelowWaist({ waist: W, full_hip: m.full_hip!, waist_to_hip: m.waist_to_hip!, high_hip: m.high_hip }, drop);
    hemFull = fit.straightRoom !== undefined ? Math.max(B + be, girth + fit.straightRoom) : girth + he;
  }

  // ---- back ---------------------------------------------------------------
  const nw = N / 5 - 0.2; // back neck width
  const hpsB0 = p(nw, -2);
  // Shoulders are drawn at standard slopes from the shoulder length. Working the slope out from
  // shoulder width instead is badly conditioned: a 1 cm measuring error swings the slope by 10
  // degrees. Shoulder width is used as a cross-check.
  const blen = SL + 1; // 1 cm eased into the front shoulder
  let backSlope = BACK_SLOPE;
  if (m.back_shoulder_slope) {
    const a = slopeFor(hpsB0, blen, p(0, NW), m.back_shoulder_slope);
    if (a === undefined) warnings.push(`back shoulder slope ${m.back_shoulder_slope} cm doesn't fit the back length and shoulder; drafted at the standard ${deg(BACK_SLOPE)} degrees, please re-measure`);
    else backSlope = a;
  }
  backSlope = corrected(backSlope, fit.backSlope);
  // A wider neckline moves the neck point out along both shoulders, leaving at least 5 cm of shoulder.
  // It moves along the shoulder as fitted, and a lower shoulder drops from there, so its line keeps
  // the same neck and the same shoulder length.
  // A plunge leaves just its strap of shoulder, however long the shoulder: sleeveless, the strap sits
  // over the middle of the shoulder and the armhole is cut in to meet it; with a sleeve, at the tip.
  // A plunge to the waist keeps the shoulders: its V starts from a neck opened only a little (PlungeDepth).
  const plunging = s.neckline === 'plunge' && !s.neck && s.plungeDepth !== 'waist';
  const neckWidth = s.neckline === 'plunge' && !s.neck && s.plungeDepth === 'waist' ? PLUNGE.waistWidth : nl.width;
  // Otherwise a clean sleeveless shoulder stops short of the shoulder point (a boxy one runs past it instead).
  // A slip's strap: the neck widens as drawn, and the armhole is cut in until the strap between them is as asked.
  const strap = !plunging && cleanSleeveless(s) && s.fit !== 'boxy' && s.neck?.strap !== undefined ? Math.max(STRAP_MIN, Math.min(s.neck.strap, SL - SLEEVELESS.cutIn)) : undefined;
  const strapWiden = strap !== undefined ? Math.max(0, Math.min(neckWidth, SL - strap - SLEEVELESS.cutIn)) : 0;
  const cutIn = strap !== undefined ? SL - strapWiden - strap : plunging && (!s.sleeve || s.sleeve === 'none') ? Math.max(0, (SL - PLUNGE.strap) / 2) : cleanSleeveless(s) && s.fit !== 'boxy' ? SLEEVELESS.cutIn : 0;
  const widen = strap !== undefined ? strapWiden : plunging ? Math.max(0, SL - PLUNGE.strap) - cutIn : Math.max(0, Math.min(neckWidth, SL - 5));
  // A boxy shoulder runs on past the body's shoulder point.
  const ext = (s.fit === 'boxy' ? BOXY.extend : 0) - cutIn;
  const hpsB = add(hpsB0, mul(p(Math.cos(backSlope), Math.sin(backSlope)), widen));
  // A plunge's strap is too narrow to ease anything into: its back strap is cut the front's width, the shoulder's usual
  // ease cut away at the armhole (the gold slip's straps came out 2.5 cm front, 3.5 cm back; CLO, Nov 10 2026).
  const backExt = ext - ((plunging && cutIn) || strap !== undefined ? blen - SL : 0);
  backSlope = dropped(backSlope, blen - widen + backExt);
  const spB = add(hpsB, mul(p(Math.cos(backSlope), Math.sin(backSlope)), blen - widen + backExt));
  if (!cutIn && Math.abs(spB.x - ext - SW / 2) > 2.5) {
    warnings.push(
      `shoulder width ${SW} cm and shoulder length ${SL} cm don't agree (the pattern's shoulders are ${r(2 * spB.x, 1)} cm wide); please re-measure both`,
    );
  }
  const uB = unit(sub(spB, hpsB));
  // A deep back neck still leaves room for a zip (see backNeckMost); a scoop or V back is cut lower on purpose.
  const backStyle = backNeckOf(s);
  const bd = backStyle === 'scoop' || backStyle === 'v' ? backDepthFor(backStyle, NW) : Math.min(backNeckMost(s), Math.max(0, nl.backDepth));
  const key = backStyle === 'keyhole' ? KEYHOLE.length : 0;

  // (A slip's strap: the armhole runs in a hollow curve from the strap's end to the underarm, so the across back, and
  // the across front below, come in to just outside the strap's end rather than standing out past it.)
  const abPt = p(strap !== undefined ? Math.min(AB / 2, spB.x + STRAP_ACROSS.back) : AB / 2, scye / 2 + 1);
  const wb = NW;

  const suppB = backW - backWq;
  const suppF = frontW - frontWq;
  // Up to 2.5 cm comes off each side seam and one dart per piece takes the rest. Where that would
  // make a dart too wide to sew flat, the side seams take more (front and back alike, so they match).
  // Without waist darts the side seams take their share and the rest is left as ease.
  const low = Math.min(suppB, suppF);
  const easySide = low > 0 ? Math.min(2.5, 0.4 * low) : low;
  // A shift hangs straight from the bust: no waist shaping at all. But where the hip is much bigger than the bust its
  // side seam is one straight line from the underarm to the hip (aLineSide.ts), so the waist is let out to lie on it.
  const aLineOut = (hemFull / 2 - backW - frontW) / 2;
  const aLine = shiftDress && s.dressHem && !s.dressHem.straightSide ? aLineShare(aLineOut) : 0;
  const underarmToWaist = wb - (scye - dropShoulder);
  // (The bust's extra width is all on the front, so the back's seam has further to go out to the hip than the front's:
  // the waist is let out a little more on the back and less on the front, by `aLineBack`, so each lies on its own line.)
  const aLineBack = (aLine * (frontW - backW - 1) * underarmToWaist) / (2 * (underarmToWaist + drop));
  const sideSupp = shiftDress ? (-aLine * aLineOut * underarmToWaist) / (underarmToWaist + drop) : waistDarts ? Math.max(easySide, suppF - FRONT_DART_MAX, suppB - BACK_DART_MAX) : easySide;
  const shapedWaist = shiftDress && !s.dressHem?.straightSide && s.shiftWaist === 'shaped' ? shiftWaistDart(2 * (backW + frontW - 2 * sideSupp), W) : 0;
  const dartB = waistDarts ? Math.max(0, suppB - sideSupp) : shapedWaist > 0.3 ? shapedWaist : shiftDress && s.shiftBack === 'shaped' ? shiftBackDart(backW + frontW, W) : 0;
  const dartF = waistDarts ? Math.max(0, suppF - sideSupp) : shapedWaist > 0.3 ? shapedWaist : 0;
  const swB0 = p(backW - sideSupp + aLineBack, wb);
  // A hem below the waist is never cut narrower than the bodice at the waist, so it doesn't pull in.
  if (below) hemFull = Math.max(hemFull, 2 * (backW + frontW - 2 * sideSupp - dartB - dartF));
  // A boxy or oversized hem is no narrower than the bust: it hangs straight down, or eases out over a fuller hip.
  if (below && (straightCut(s.fit) || s.sides === 'straight')) hemFull = Math.max(hemFull, B + be);
  // A top longer than the longest zip, on a body whose hip is under its bust, would still be a closed ring below the
  // zip: there the hem is let out until the bust passes it.
  if (below && !s.dressHem && wb + drop + (hemShape?.back[0] ?? 0) - bd - key > THROUGH_ZIPS[THROUGH_ZIPS.length - 1] + 0.5) hemFull = Math.max(hemFull, B + 2 * PULL_ON_CM);
  // ---- front --------------------------------------------------------------
  const nwF = nw - 0.2;
  const hpsF0 = p(nwF, -2);
  const cfNeck0 = p(0, hpsF0.y + nw + 1);

  if (FL < NW + 1) {
    warnings.push(
      `front length ${FL} cm is not longer than back length ${NW} cm; drafted with ${NW + 1} cm, please re-measure`,
    );
    FL = NW + 1;
  }
  // The bust point must sit clear above the waist: closer than this, the front's darts and side seam have no length to
  // run in and the drawing breaks (a top drawn with points at infinity froze the app, Nov 10). Only a mistyped
  // measurement, or a toile correction on top of one, gets here, so say what to check rather than draw something wrong.
  if (FL - BD < MIN_BUST_TO_WAIST)
    // The front length as typed: one no longer than the back is drafted 1 cm longer than it (above), and quoting that
    // turned a typed 12 in into 12⅜ in (pretend tester DV walk, Nov 21), so it says why instead.
    throw new DraftError(`Your bust point comes out ${FL - BD <= 0 ? 'at or below your waist' : 'right at your waist'}, so this top can't be drafted. Please check your bust depth (neck to bust point, ${cm(BD)}) and your front length (neck to waist, ${cm(m.front_hps_to_waist)}${FL !== m.front_hps_to_waist ? `, which should be longer than your back length, ${cm(NW)}` : ''}).`);
  const dx = AS / 2 - nwF;
  const apex = p(AS / 2, hpsF0.y + Math.sqrt(Math.max(BD ** 2 - dx ** 2, 1)));
  const wf = apex.y + Math.max(FL - BD, 0);

  let frontSlope = FRONT_SLOPE;
  if (m.front_shoulder_slope) {
    const a = slopeFor(hpsF0, SL, p(0, wf), m.front_shoulder_slope);
    if (a === undefined) warnings.push(`front shoulder slope ${m.front_shoulder_slope} cm doesn't fit the front length and shoulder; drafted at the standard ${deg(FRONT_SLOPE)} degrees, please re-measure`);
    else frontSlope = a;
  }
  frontSlope = corrected(frontSlope, fit.frontSlope);
  // The neck gape pivots about the shoulder as fitted; a lower shoulder then drops from there.
  const fittedSlope = frontSlope;
  frontSlope = dropped(frontSlope, SL - widen + ext);
  // Deep necklines stop 5 cm above the bust point; a plunge runs on past it, nearly to the waist.
  const plunge = s.neckline === 'plunge' && !s.neck;
  const cfNeck = p(0, Math.max(cfNeck0.y, Math.min(cfNeck0.y + nl.frontDepth, plunge ? wf - (s.plungeDepth === 'waist' ? PLUNGE.toWaist : PLUNGE.aboveWaist) : apex.y - (strap !== undefined ? 2 - (s.neck?.pastStop ?? 0) : 5)) - (s.riseWithBust && s.neck?.rises ? slipRise(m.full_bust) : 0)));

  // A neck gape pinned out at the toile is closed the way a pattern cutter does it: slash from the
  // middle of the neckline to the bust point, and pivot the shoulder, armhole and upper side seam
  // about the bust point until the gape closes. The bust dart opens by as much. Without a bust dart
  // there is nowhere for it to go, so it is left.
  const neckMid = lerp(cfNeck, add(hpsF0, mul(p(Math.cos(fittedSlope), Math.sin(fittedSlope)), widen)), 0.5);
  const gape = fit.neckGape && bustDarts ? fit.neckGape : 0;
  const turnF = gape ? -gape / len(sub(neckMid, apex)) : 0;
  const turnV = (v: P) => p(v.x * Math.cos(turnF) - v.y * Math.sin(turnF), v.x * Math.sin(turnF) + v.y * Math.cos(turnF));
  const pivot = (q: P) => add(apex, turnV(sub(q, apex)));

  const hpsF0t = pivot(hpsF0);
  const hpsFit = add(hpsF0, mul(p(Math.cos(fittedSlope), Math.sin(fittedSlope)), widen));
  const spF = pivot(add(hpsFit, mul(p(Math.cos(frontSlope), Math.sin(frontSlope)), SL - widen + ext)));
  const hpsF = pivot(hpsFit);
  const uF = unit(sub(spF, hpsF));

  const afPt = pivot(p(strap !== undefined ? Math.min(AF / 2, hpsFit.x + (SL - widen + ext) * Math.cos(frontSlope) + STRAP_ACROSS.front) : AF / 2, (hpsFit.y + (SL - widen) * Math.sin(frontSlope) + scye) / 2 + 1.5));

  // A small cup's bust dart is made up to MIN_BUST_DART the way a pattern cutter takes in a gaping armhole: up to
  // ARMHOLE_PIN is pinned out of the armhole at the across front and pivoted into the side dart, the lower armhole and
  // the side seam above the bust turning up about the bust point (so the armhole is that much shorter and lies on the
  // body). The rest of the shortfall comes as length at the side, as a fuller cup's does.
  const shortfall = bustDarts && !side.keep ? Math.max(0, MIN_BUST_DART - (B - HB) / 2) : 0;
  // The lower shoulder's second line keeps the first line's pin and turn, as it keeps its dart, so nothing below the
  // armhole moves.
  const pin = side.keep ? side.keep.pin : Math.min(ARMHOLE_PIN, (shortfall * len(sub(afPt, apex))) / Math.max(5, frontW - apex.x));
  const turnA = side.keep ? side.keep.turn : pin ? -pin / len(sub(afPt, apex)) : 0;
  const turnArm = (v: P) => p(v.x * Math.cos(turnA) - v.y * Math.sin(turnA), v.x * Math.sin(turnA) + v.y * Math.cos(turnA));
  const pivotSide = (q: P) => add(apex, turnArm(sub(pivot(q), apex)));

  // ---- side seam under the arm -------------------------------------------
  // The armhole is sized from the high bust (the body's frame). Bust volume beyond that is added
  // below the armhole, with the side seam widening out to full width at bust level, the way a
  // full bust adjustment does it. Otherwise a full bust makes the armhole far too wide. A very full
  // bust moves the underarm out too, so the side seam never swings out more than FLARE_MAX in the few
  // cm down to bust level: the rest of the width comes from the bust point outward, the whole side of
  // the piece moved out as a full bust adjustment spreads it.
  // A lower shoulder's armhole is lowered with it, but the bust level stays where the body has it.
  const underY = scye - dropShoulder;
  const bustY = Math.max(apex.y, underY + 3);
  // The whole side seam then moves `fw` forward, the back wider by as much as the front is narrower
  // from the underarm to the waist (and hem), so the seam keeps its line and length and the bust and
  // waist their size. A dress skirt is drafted to the bodice's front and back waists, so it follows.
  // Princess seams take the bust's fullness over the bust point, where it is, so the side seam needs no flare: with
  // one, the side front's side seam bowed out below the arm and hooked in at the underarm, worse the fuller the bust
  // (a fit tester with 10 cm between full and high bust on the Ice Peplum, Nov 16). The underarm moves out instead, as a
  // full bust adjustment spreads the side out whole. Not a jacket's or coat's: see `outer`.
  const flareMax = side.flareMax ?? (s.princess && s.princess !== 'none' && !s.outer ? PRINCESS_FLARE_MAX : FLARE_MAX);
  const sideAt = (fw: number, pinned = true, flare = flareMax) => {
    const bustX = frontW - fw;
    const frameX = Math.max((HB + be) / 4 + 0.5, AF / 2 + 3) - fw;
    return { bustX, underF: (pinned ? pivotSide : pivot)(p(Math.min(bustX, Math.max(frameX, bustX - flare)), scye)), underB: p(backW + fw, underY), swB: p(swB0.x + fw, wb) };
  };
  const down = turnArm(turnV(p(0, 1)));
  // The two armholes: across back (or front) and round the underarm, meeting the side seam square.
  const backArmhole = (path: Path, sideB: P, waistB: P) =>
    path.curve(add(spB, mul(perp(uB), 2.5)), sub(abPt, p(0, 3)), abPt, 'armhole').curve(add(abPt, p(0, (sideB.y - abPt.y) * 0.55)), sub(sideB, mul(squareTo(unit(sub(waistB, sideB))), (sideB.x - abPt.x) * 0.6)), sideB, 'armhole');
  const frontArmhole = (path: Path, sideF: P, sideDown: P) =>
    path.curve(add(spF, mul(perp(uF), 2.5)), sub(afPt, p(0, 3)), afPt, 'armhole').curve(add(afPt, p(0, (scye - afPt.y) * 0.5)), sub(sideF, mul(squareTo(sideDown), (sideF.x - afPt.x) * 0.75)), sideF, 'armhole');
  // Moved forward until the back armhole is ARMHOLE_BALANCE longer than the front's (never backward), weighed before
  // the armhole pin, so the pin shortens the front armhole rather than moving the seam back to let it out again.
  // Weighed with the block's flare, so princess seams' underarm moved out (see flareMax) leaves the waist where the block
  // has it: weighed with it, the seam came 1 cm forward on a fuller bust and the waist and peplum with it (Nov 16).
  const balance = (fw: number) => {
    const at = sideAt(fw, false, side.flareMax ?? FLARE_MAX);
    return backArmhole(new Path(spB), at.underB, at.swB).length() - frontArmhole(new Path(spF), at.underF, turnV(p(0, 1))).length() - ARMHOLE_BALANCE;
  };
  let forward = side.keep?.forward ?? 0;
  if (!side.keep && balance(0) < 0) {
    let lo = 0;
    let hi = SIDE_FORWARD_MAX;
    if (balance(hi) < 0) lo = hi;
    else
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (balance(mid) < 0) lo = mid;
        else hi = mid;
      }
    forward = (lo + hi) / 2;
  }
  const { bustX, underF: sideF, underB: sideB0, swB: swBAt } = sideAt(forward);
  // A shift's side seam comes back to the body's side by the hip: forward under the arm, where the armholes are
  // balanced, but sharing the hip evenly front and back (see evenHip.ts). Where the seam is one straight line to the
  // hip (aLineSide.ts) the waist moves to stay on it.
  // Not a bias-cut slip: drafted as a shift, but its sides fall straight from the arm (dress.ts), and the even hip
  // left the back too narrow for the drape on a pear-shaped body (All round fell back, bug hunt Dec 10). The slip keeps
  // its approved cut until its own fit check.
  const hipForward = shiftDress && !s.dressHem?.straightSide ? SHIFT_HIP_FORWARD : forward;
  const lineBack = (aLine * (forward - hipForward) * underarmToWaist) / (underarmToWaist + drop);
  const swB = p(swBAt.x - lineBack, swBAt.y);
  // The front's side waist, moved forward with the seam.
  const waistXF = frontW - sideSupp - aLineBack - forward + lineBack;

  // Straight sides (a house cut, the SS27 vest): the hem's width is shared out as the waist's is, each side seam going
  // straight down, rather than evenly front and back; split evenly, a big bust's wider front bowed in below the waist
  // and the back kicked out to make it up (Cat chose to straighten the vest's sides, Nov 13).
  const straightSides = fit.straightRoom !== undefined;
  const straightOut = (hemFull / 2 - swB.x - waistXF) / 2;
  // A peplum seam a little below the waist: the front and back side seams leave the waist alike, each by half of what the
  // hem needs. Split by quarters, as a longer top's hem is, the few centimetres down to the seam put all the hem's growth
  // on the back and none on the front, so the front side seam hooked in toward the hem (3.2 cm at a 136 cm hip on the Ice
  // Peplum) while the back's ran out, and the seam swung forward (tester pattern review, Nov 13).
  const evenSides = below && !!s.peplum && s.peplum !== 'none' && !s.dressHem;
  // A princess peplum top leaves part of each waist dart open at the peplum seam and runs its side seams straight down,
  // rather than closing the darts just under the waist and turning the side seams in (see peplumDarts.ts). Only where
  // shape() cuts the princess panels, which end their seams on the open dart's legs; a darted top keeps its fish-eyes.
  // (With bust darts, a top below the waist always has one of at least MIN_BUST_DART, so shape() cuts them; a shaped
  // hem comes up at the darts, and its own depth there isn't the seam's.)
  const open = evenSides && !hemShape && !!s.princess && s.princess !== 'none' && s.darts === 'bust_waist' && !fit.lowShoulder && s.fit !== 'oversized' ? openDarts(straightOut, dartB, dartF) : undefined;
  const sideOut = open ? open.out : straightOut;

  // ---- back, below the across back -----------------------------------------
  // A lower shoulder's back underarm moves straight up or down, keeping its width, to where the side
  // seams come out equal, so the armhole keeps its size as the front's does.
  const sideB = side.backSide ? p(sideB0.x, swB.y - Math.sqrt(Math.max(side.backSide ** 2 - (sideB0.x - swB.x) ** 2, 0))) : sideB0;

  // A scoop back is rounded out, full across the bottom; a V back runs nearly straight to the neck point.
  const back = new Path(p(0, bd))
    .curve(
      backStyle === 'v' ? lerp(p(0, bd), hpsB, 0.35) : p(hpsB.x * (backStyle === 'scoop' ? 0.8 : 0.6), bd),
      add(hpsB, mul(perp(uB), backStyle === 'v' ? 2 : backStyle === 'scoop' ? 0.45 * bd : 1 + bd * 0.4)),
      hpsB,
      'neck',
    )
    .line(spB, 'shoulder');
  // The armhole meets the side seam square, so the underarm curve runs on smoothly into the front's.
  backArmhole(back, sideB, swB).line(swB, 'side');
  const backLines: Path[] = [];
  // The back dart sits about halfway across the body's back waist, in line with the shoulder blade and the seat. A
  // shift's back piece is cut much wider than the body there, so its dart is placed from the waist a fitted back would
  // have; placed from the roomy back it sat out past the blade (13 cm from the centre back at a 109 hip; Cat, Nov 14).
  const dartXB = (shiftDress ? Math.min(swB.x, backWq + dartB) : swB.x) * 0.48;
  const dartTipB = p(dartXB, scye - dropShoulder + 2.5);
  let hipB = swB;
  let hemB = swB;
  // The hem's level at the centre back: the side seam's foot, but for a flared dress, whose seam ends a little higher.
  let backHem: number | undefined;
  if (!below) {
    // Waist darts are pressed toward the centre, trued, and the waist seam is peaked over them.
    const waistB = squaredWaist(wb, swB.x, wb, unit(sub(swB, sideB)));
    if (dartB > 0.3) {
      const d = finishDart(p(dartXB, scye - dropShoulder + 2.5), p(dartXB - dartB / 2, waistB(dartXB - dartB / 2)), p(dartXB + dartB / 2, waistB(dartXB + dartB / 2)), p(-1, 0));
      waistRun(back, waistB, d.far.x, undefined, undefined, { to: d.far });
      back.line(d.peak, 'dart').line(d.near, 'dart');
      backLines.push(new Path(d.near).line(d.tip).line(d.far));
      waistRun(back, waistB, 0, undefined, undefined, { from: d.near });
    } else waistRun(back, waistB, 0);
  } else {
    hipB = p(straightSides || evenSides ? swB.x + sideOut : hemFull / 4 - 0.5 + hipForward, wb + drop);
    hemB = hipB;
    hipCurve(back, swB, hipB, 'side', undefined, aLine);
    if (dartB > 0.3) {
      const depth = open?.back ? eyeDepth(drop, dartB, open.back) : Math.max(2, Math.min(12, shallowest - 3));
      backLines.push(fishEye(p(dartXB, scye - dropShoulder + 2.5), p(dartXB - dartB / 2, wb), p(dartXB + dartB / 2, wb), p(dartXB, wb + depth)));
    }
    // A dress with no waist seam carries the side seam on from the hip, straight to its hem.
    if (s.dressHem) {
      backHem = wb + Math.max(drop + 2, s.dressHem.belowWaist);
      // The foot of a flared seam is raised a little, so the seam is no longer than the drop at the centre and the
      // hem hangs level (dressHem.ts).
      const flare = s.dressHem.shape === 'shift' && s.dressHem.flare !== undefined ? s.dressHem.flare : DRESS_HEM_TAPER[s.dressHem.shape];
      hemB = levelSideHem(hipB, p(hipB.x + aLineFlare(flare, swB, hipB, backHem, aLine), backHem), !!s.dressHem.straightSide, aLine, swB);
      if (s.dressHem.straightSide) back.line(hemB, 'side');
      else hipToHem(back, hipB, hemB, 'side', aLine, swB);
      // Square off the tapered (or flared) side seam, then level to the centre back.
      back.curve(squareHem(hipB, hemB, backHem), p(hemB.x * 0.35, backHem), p(0, backHem), 'hem');
    } else back.line(p(0, hemB.y), 'hem');
  }
  if (key) {
    // The keyhole: the centre back left open below the neck, curving out to a teardrop 2.5 cm wide each side.
    back.line(p(0, bd + key), 'centre').curve(p(KEYHOLE.width * 1.3, bd + key - 1.5), p(KEYHOLE.width * 1.1, bd + 2), p(0, bd), 'keyhole');
  } else back.line(p(0, bd), 'centre');
  back.closed = true;
  backHem ??= hemB.y;
  // A sheath past the knee opens at the centre back hem, so you can walk in it.
  const slitCm = s.dressHem?.shape === 'sheath' && s.dressHem.belowWaist - drop > 25 ? SHEATH_SLIT_CM : 0;

  // The zip runs down the centre back from the neck edge, ending at the waist (just above a
  // waist-length hem) so the top goes on over the head and shoulders; a dress's runs on below the
  // waist so it steps on over the hips.
  // A top whose waist is narrower than the bust can't be pulled on over a zip that stops at the waist: below it the
  // waist would be a closed ring the bust and shoulders don't pass (Fable fit check, 2026-11-11: the fitted peplum top
  // on every body, the regular blouse on half). There the zip runs on through the waist to the hem, where the top opens
  // right out: the next standard zip up, shortened to the hem, or the longest there is on a top longer than that.
  const waistRing = 2 * (backW + frontW - 2 * sideSupp - dartB - dartF);
  const cbRun = backHem + (hemShape?.back[0] ?? 0) - bd - key;
  // (A hem round a hip smaller than the bust is as closed a ring as the waist.)
  const tight = !s.dressHem && Math.min(waistRing, below ? hemFull : Infinity) < m.full_bust + PULL_ON_CM;
  // (A long top takes a dress zip, up to 75 cm: with tops' own longest, 60 cm, a hip-length or long top on a body whose
  // hip is under its bust stayed closed below the zip. Cat, 2026-11-11: "move forward with top fix".)
  const zipThrough = tight && cbRun <= THROUGH_ZIPS[THROUGH_ZIPS.length - 1] + 0.5;
  const zipCm = zipThrough ? (THROUGH_ZIPS.find((z) => z >= cbRun - 0.5) ?? THROUGH_ZIPS[THROUGH_ZIPS.length - 1]) : tight ? THROUGH_ZIPS[THROUGH_ZIPS.length - 1] : zipFor(wb - bd - key + (s.dressHem ? DRESS_ZIP_BELOW : below ? 0 : -2));
  const zipEnd = p(0, bd + key + (zipThrough ? cbRun : zipCm));
  // A top that goes on over the head with no opening: a plunge is a neck wide enough for the head, and nothing below
  // it is a ring the bust and shoulders don't pass. A V or boat neck can be too: draftBodice checks its edge clears the head.
  const pullOn = !!s.pullOn && !tight && !s.dressHem && !key && (s.neckline === 'plunge' || OVER_HEAD_NECKS.includes(s.neckline)) && !s.neck;
  const backCut = 'Cut 2 (1 pair)';
  const backDraft = {
    frame: [
      [p(0, 0), p(backW, 0)],
      [p(backW, 0), p(backW, backHem)],
      [p(0, backHem), p(backW, backHem)],
    ],
    points: [
      { n: '0', at: p(0, 0), note: 'Nape. Square down for the centre back and across for the top of the frame.' },
      { n: '1', at: p(0, scye), note: `0 to 1, armhole depth: ${cm(scye)}${m.armscye ? `, found so the armhole measures your armhole plus ease` : ''}. Square across for the underarm line.` },
      { n: '2', at: p(0, wb), note: `0 to 2, nape to waist: ${cm(NW)}. Square across for the waist line.${below ? ` The hem is ${cm(drop)} below.` : ''}` },
      { n: '3', at: hpsB0, note: `Back neck width: a fifth of the neck less 0.2 cm, ${cm(nw)} across and 2 cm up. ${widen ? `The neckline then widens ${cm(widen)} along the shoulder.` : ''}`.trim() },
      { n: '4', at: spB, note: `Shoulder: your shoulder length plus 1 cm to ease into the front, ${cm(blen)}, at ${deg(backSlope)} degrees${m.back_shoulder_slope && backSlope !== BACK_SLOPE && !fit.backSlope && !dropShoulder ? `, so the shoulder point is your back shoulder slope, ${cm(m.back_shoulder_slope)}, from the centre back waist` : ''}.` },
      { n: '5', at: abPt, note: strap !== undefined && abPt.x < AB / 2 - 0.05 ? `The armhole of a strap: ${cm(abPt.x)} from the centre back here, ${cm(STRAP_ACROSS.back)} outside the strap's end, 1 cm below halfway down the armhole.` : `Half the across back: ${cm(AB / 2)}, 1 cm below halfway down the armhole.` },
      { n: '6', at: sideB, note: `A quarter of the bust with ease, less ${cm(shift)} moved to the front for the bust: ${cm(backW)}${forward > 0.05 ? `, then ${cm(forward)} more: the whole side seam is moved forward so the back armhole is a little longer than the front` : ''}.` },
      {
        n: '7',
        at: swB,
        note: `Side waist: a quarter of the waist with ease less 0.5 cm is ${cm(backWq)}; the side seam ${sideSupp - aLineBack < 0 ? `goes out ${cm(-(sideSupp - aLineBack))} toward the hip` : `comes in ${cm(sideSupp - aLineBack)}`}${dartB > 0.3 ? ` and the dart takes ${cm(dartB)}` : ''}${forward > 0.05 ? `, then out ${cm(forward)} with the side seam moved forward` : ''}.`,
      },
      ...(dartB > 0.3 ? [{ n: 'D', at: dartTipB, note: `Waist dart: ${cm(dartB)} wide, ending 2.5 cm below the underarm line.` }] : []),
    ],
  };
  const backPiece: Piece = {
    name: 'Bodice back',
    draft: backDraft,
    outline: back,
    lines: backLines,
    grain: [p(backW * 0.2, scye - 4), p(backW * 0.2, backHem - 3)],
    balance: [{ pts: [p(0, sideB.y), sideB], label: 'UNDERARM LINE' }],
    notches: [
      [add(abPt, p(0, -0.5)), p(1, 0)], // double notch = back
      [add(abPt, p(0, 0.5)), p(1, 0)],
      ...(zipThrough || pullOn ? [] : [[zipEnd, p(-1, 0)] as [P, P]]),
      ...(slitCm ? [[p(0, backHem - slitCm), p(-1, 0)] as [P, P]] : []),
    ],
    labels: [
      { at: p(backW * 0.42, scye - 7), text: 'BODICE BACK', size: 1.4 },
      { at: p(backW * 0.42, scye - 5), text: backCut, size: 0.9 },
      ...(zipThrough || pullOn ? [] : [{ at: add(zipEnd, p(3.2, 0.3)), text: 'ZIP ENDS', size: 0.7 }]),
      ...(slitCm ? [{ at: p(3.2, backHem - slitCm + 0.3), text: 'SLIT ENDS', size: 0.7 }] : []),
    ],
    cut: backCut,
    seamAllowance: s.seamAllowance,
    allowances: { neck: s.neckArmholeAllowance, armhole: s.neckArmholeAllowance, hem: s.hemAllowance, ...(key ? { keyhole: KEYHOLE.allowance } : {}) },
    meta: { ...(open?.back ? { dartOpenAtHem: true } : {}), ...(slitCm ? { slitCm } : {}), ...(backStyle !== 'plain' ? { backNeck: backStyle } : {}), ...(backStyle === 'v' ? { pointedAtCentre: ['neck'] } : {}), ...((plunging && cutIn) || strap !== undefined ? { shoulderEase: 0 } : {}) },
  };

  // ---- front, below the across front -----------------------------------------
  const sideBust0 = p(bustX, bustY);
  const sideBust = pivotSide(sideBust0);
  // Below the underarm the side seam starts straight down, square to the armhole like the back's,
  // then swings out to full bust width, so the underarm curve blends across the side seam.
  const chord = len(sub(sideBust, sideF));
  const bustward = unit(sub(p(waistXF, wf), sideBust));
  const upperCurve = new Path(sideF).curve(add(sideF, mul(down, chord * 0.45)), sub(sideBust, mul(bustward, chord * 0.35)), sideBust, 'side');
  const upper = chord > 0.05 ? upperCurve.length() : 0;

  // Side bust dart: the extra front length over the bust, but at least what the cup size
  // (full minus high bust) calls for. A bigger dart lowers the side waist, which is what a
  // side-dart block looks like with the dart open. Without darts it is left as length at the
  // centre front, which hangs as ease over the bust.
  const backSide = len(sub(swB, sideB));
  const straightDown = upper + len(sub(p(waistXF, wf), sideBust));
  // A pivoted neck gape raises the side at bust level; all of that goes into the dart. The armhole pin is part of
  // making up MIN_BUST_DART, so it is not added again.
  const bustDart = side.keep ? side.keep.bustDart : !bustDarts ? 0 : Math.max(straightDown - backSide, Math.max((B - HB) / 2, MIN_BUST_DART) + Math.max(0, sideBust0.y - pivot(sideBust0).y), 0);
  const lower = side.keep ? side.keep.lower : backSide + bustDart - upper; // side seam left below bust level, dart included
  if (bustDarts && lower < bustDart + 4) warnings.push('side seam too short below the bust for the bust dart');
  const across = waistXF - sideBust.x;
  let swF = p(waistXF, sideBust.y + Math.sqrt(Math.max(lower ** 2 - across ** 2, 0)));

  const front = frontNeck(new Path(cfNeck), hpsF, uF, neckShape, s.neck?.fullness, plunge ? pivot(p(Math.max(1, apex.x - PLUNGE.cover), apex.y)) : undefined)
    .line(spF, 'shoulder');
  frontArmhole(front, sideF, upper ? down : unit(sub(swF, sideF)));

  const frontLines: Path[] = [];
  const towardApex = (from: P, shortBy: number) => add(from, mul(unit(sub(apex, from)), len(sub(apex, from)) - shortBy));
  // Side bust dart, pressed down, with the side seam peaked over it.
  if (upper) {
    front.segs.push(...upperCurve.segs);
    front.tags.push(...upperCurve.tags);
  }
  let bustTip = apex;
  // A side dart wider than SIDE_DART_MAX is part closed: the piece below it (the lower side seam and
  // the waist out from the waist dart) swings up about the bust point, the way a dart is moved, and
  // the waist dart opens by as much. Two smaller darts share the shaping, so the bust is rounded
  // rather than pointed and the side seam lies flat. Only with a waist dart to take it, at the waist.
  let swing = (q: P) => q;
  let unswing = (q: P) => q;
  let sideDart = bustDart;
  let swung = false;
  if (bustDart > 0.3) {
    const uSide = unit(sub(swF, sideBust));
    const s1 = add(sideBust, mul(uSide, Math.min(2, Math.max(0.5, lower - bustDart - 5))));
    let s2 = add(s1, mul(uSide, bustDart));
    if (bustDart > SIDE_DART_MAX && waistDarts && dartF > 0.3 && !below) {
      const turn = (a: number) => (q: P) => add(apex, p((q.x - apex.x) * Math.cos(a) - (q.y - apex.y) * Math.sin(a), (q.x - apex.x) * Math.sin(a) + (q.y - apex.y) * Math.cos(a)));
      // Turned up (against the clock as drafted) until the side dart is SIDE_DART_MAX wide.
      let lo = 0;
      let hi = Math.atan2(len(sub(s2, s1)), len(sub(s1, apex)));
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (len(sub(turn(-mid)(s2), s1)) > SIDE_DART_MAX) lo = mid;
        else hi = mid;
      }
      swing = turn(-(lo + hi) / 2);
      unswing = turn((lo + hi) / 2);
      s2 = swing(s2);
      swF = swing(swF);
      sideDart = len(sub(s2, s1));
      swung = true;
    }
    const d = finishDart(towardApex(lerp(s1, s2, 0.5), 2.5), s2, s1, unit(sub(swF, s2)));
    front.line(d.far, 'side').line(d.peak, 'dart').line(d.near, 'dart');
    frontLines.push(new Path(d.far).line(d.tip).line(d.near));
    bustTip = d.tip;
    // Truing lengthens the legs slightly; finish the side seam at the back's length so they still match.
    swF = add(d.near, mul(unit(sub(swF, d.near)), backSide - upper - len(sub(d.far, sideBust))));
  }
  const sideIn = unit(sub(swF, front.end));
  front.line(swF, 'side');
  // The waist slopes down to the side while the bust dart is open; the waist dart sits on it. A part
  // closed side dart: the waist drafted as it was, then swung up with the piece below the dart.
  const swU = unswing(swF);
  const sideInU = sub(unswing(add(apex, sideIn)), apex);
  const waistY = below ? (x: number) => wf + ((swF.y - wf) * x) / swF.x : squaredWaist(wf, swU.x, swU.y, sideInU);
  const nearX = apex.x - dartF / 2;
  const farX = apex.x + dartF / 2;
  let cfHem = wf;
  let hipF = swF;
  let hemF = swF;
  let waistDartF = dartF;
  if (!below) {
    if (dartF > 0.3) {
      const near = p(nearX, waistY(nearX));
      const d = finishDart(p(apex.x, apex.y + 2.5), near, swing(p(farX, waistY(farX))), unit(sub(p(nearX - 0.5, waistY(nearX - 0.5)), near)));
      waistRun(front, waistY, unswing(d.far).x, swing, swU.x, { to: unswing(d.far) });
      if (swung) {
        if (len(sub(front.end, d.far)) > 1e-6) front.line(d.far, 'waist');
        waistDartF = len(sub(d.far, d.near));
      }
      front.line(d.peak, 'dart').line(d.near, 'dart');
      frontLines.push(new Path(d.near).line(d.tip).line(d.far));
      waistRun(front, waistY, 0, undefined, undefined, { from: d.near });
    } else waistRun(front, waistY, 0);
  } else {
    // Drop the front side seam below the waist by whatever makes it the back's length.
    const target = hipCurveLength(swB, hipB, undefined, aLine);
    const hx = straightSides || evenSides ? waistXF + sideOut : hemFull / 4 + 0.5 - hipForward;
    let lo = 0;
    let hi = target;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (hipCurveLength(swF, p(hx, swF.y + mid), sideIn, aLine) < target) lo = mid;
      else hi = mid;
    }
    const dy = (lo + hi) / 2;
    hipF = p(hx, swF.y + dy);
    // Below the waist a big bust dart's fish-eye takes the waist in, so the hem's side can sit inside the waist's: the
    // seam ran on in toward it from a corner at the waist, which the Ice Peplum's tester printed as a step (Nov 12).
    hipCurve(front, swF, hipF, 'side', sideIn, aLine);
    if (dartF > 0.3) {
      const depth = open?.front ? eyeDepth(dy, dartF, open.front) : Math.max(2, Math.min(12, shallowest - 3));
      frontLines.push(
        fishEye(p(apex.x, apex.y + 2.5), p(nearX, waistY(nearX)), p(farX, waistY(farX)), p(apex.x, waistY(apex.x) + depth)),
      );
    }
    // A dress with no waist seam: on from the hip as the back's is, so the side seams match.
    hemF = hipF;
    if (s.dressHem) {
      hemF = p(hipF.x + (hemB.x - hipB.x), hipF.y + (hemB.y - hipB.y));
      if (s.dressHem.straightSide) front.line(hemF, 'side');
      else hipToHem(front, hipF, hemF, 'side', aLine, swF);
    }
    // The hem runs parallel to the waist, so the front keeps the length the bust needs.
    // (Measured from the hem's own level, not from a flared seam's raised foot.)
    const sideLevel = hemF.y + (backHem ?? hemB.y) - hemB.y;
    cfHem = wf + dy + (sideLevel - hipF.y);
    // Square to the side seam and to the centre front, even where the front hangs longer at the centre. (No lower than
    // the hem's level at the side, nor than the centre front where that is the higher of the two.)
    const k = hemF.x * 0.35;
    front.curve(s.dressHem ? squareHem(hipF, hemF, Math.min(sideLevel, cfHem)) : sub(hemF, p(k, 0)), p(k, cfHem), p(0, cfHem), 'hem');
  }
  front.line(cfNeck, 'fold');
  front.closed = true;
  // Bust point marker
  frontLines.push(new Path(sub(apex, p(0.5, 0))).line(add(apex, p(0.5, 0))));
  frontLines.push(new Path(sub(apex, p(0, 0.5))).line(add(apex, p(0, 0.5))));

  const frontCut = 'Cut 1 on fold';
  const frontDraft = {
    frame: [
      [p(0, hpsF0.y), p(frontW, hpsF0.y)],
      [p(frontW, hpsF0.y), p(frontW, cfHem)],
      [p(0, wf), p(frontW, wf)],
    ],
    points: [
      { n: '0', at: hpsF0t, note: `Front neck width: the back's less 0.2 cm, ${cm(nwF)}. Square down for the centre front.` },
      {
        n: '1',
        at: cfNeck,
        note: `Centre front neck: ${cm(cfNeck0.y - hpsF0.y)} below the neck point${cfNeck.y > cfNeck0.y + 0.05 ? `, lowered ${cm(cfNeck.y - cfNeck0.y)} for the neckline` : ''}.`,
      },
      { n: '2', at: spF, note: `Shoulder: your shoulder length, ${cm(SL)}, at ${deg(frontSlope + turnF)} degrees${m.front_shoulder_slope && frontSlope !== FRONT_SLOPE && !fit.frontSlope && !turnF && !dropShoulder ? `, so the shoulder point is your front shoulder slope, ${cm(m.front_shoulder_slope)}, from the centre front waist` : ''}.` },
      { n: '3', at: apex, note: `Bust point: half the apex separation, ${cm(AS / 2)}, across, and the bust depth, ${cm(BD)}, from the neck point.` },
      { n: '4', at: afPt, note: strap !== undefined ? `The armhole of a strap: ${cm(STRAP_ACROSS.front)} outside the strap's end here.` : `Half the across front: ${cm(AF / 2)}.` },
      { n: '5', at: sideF, note: `Underarm: sized from the high bust, so the armhole fits the frame of the body.` },
      { n: '6', at: sideBust, note: `A quarter of the bust with ease, plus ${cm(shift)} for the bust: ${cm(frontW)}${forward > 0.05 ? `, less ${cm(forward)} with the side seam moved forward` : ''}. The side seam swings out to here.` },
      { n: '7', at: p(0, wf), note: `Centre front waist: your front shoulder to waist, ${cm(FL)}, measured down over the bust point.` },
      {
        n: '8',
        at: swF,
        note: `Side waist: a quarter of the waist with ease plus 0.5 cm is ${cm(frontWq)}; the side seam ${sideSupp + aLineBack < 0 ? `goes out ${cm(-(sideSupp + aLineBack))} toward the hip` : `comes in ${cm(sideSupp + aLineBack)}`}${forward > 0.05 ? `, and ${cm(forward)} more with the side seam moved forward,` : ''} and is made the back's length.`,
      },
      ...(bustDart > 0.3 ? [{ n: 'B', at: bustTip, note: `Bust dart: ${cm(sideDart)}, the extra length the front needs over the bust, pointing at the bust point and ending 2.5 cm short of it.${swung ? ` The bust needs ${cm(bustDart)}, too wide for one dart to sew smooth: the piece below it swings up about the bust point and the rest opens in the waist dart.` : ''}` }] : []),
      ...(dartF > 0.3 ? [{ n: 'D', at: p(apex.x, apex.y + 2.5), note: `Waist dart: ${cm(waistDartF)} wide, under the bust point and ending 2.5 cm below it${swung ? `, ${cm(waistDartF - dartF)} of it bust shaping from the side dart` : ''}.` }] : []),
    ],
  };
  const frontPiece: Piece = {
    name: 'Bodice front',
    draft: frontDraft,
    outline: front,
    lines: frontLines,
    grain: [p(frontW * 0.62, scye + 1), p(frontW * 0.62, Math.min(cfHem, hipF.y) - 4)],
    fold: [p(0, cfNeck.y + 2), p(0, cfHem - 2)],
    balance: [{ pts: [p(0, scye), sideF], label: 'UNDERARM LINE' }],
    notches: [[afPt, p(1, 0)]],
    labels: [
      { at: p(frontW * 0.32, scye - 4.5), text: 'BODICE FRONT', size: 1.4 },
      { at: p(frontW * 0.32, scye - 2.5), text: frontCut, size: 0.9 },
    ],
    cut: frontCut,
    seamAllowance: s.seamAllowance,
    allowances: { neck: s.neckArmholeAllowance, armhole: s.neckArmholeAllowance, fold: 0, hem: s.hemAllowance },
    // A V neck comes to a point at the centre front on purpose. A plunge to the waist is a narrow V the drape leaves to
    // settle (see the stay-tape pass in drape/garment.ts).
    meta: { ...(open?.front ? { dartOpenAtHem: true } : {}), ...(pointed ? { pointedAtCentre: ['neck'] } : {}), ...(plunge && s.plungeDepth === 'waist' ? { narrowPlunge: true } : {}), ...(plunge ? { plungeTape: true } : {}) },
  };

  // A dress's hem turns up onto a flaring or narrowing skirt, so its allowance is the mirror of the seams above it
  // (hemTurn.ts): offset straight down, the Blush Shift's kept flaring and fluted the bottom of the dress (tester, Dec 2).
  if (s.dressHem) {
    frontPiece.hemTurnsUp = true;
    backPiece.hemTurnsUp = true;
  }

  // ---- shaped hem ---------------------------------------------------------
  // Drawn on the form: the hem reshaped round the body, its ends moved along the side seams and the
  // centre lines, so front and back still meet at the side at the same height.
  const last = (offs?: number[]) => (offs ? offs[offs.length - 1] : 0);
  const hemAt = { front: hemShape?.front[0] ?? 0, back: hemShape?.back[0] ?? 0, side: last(hemShape?.front) };
  if (hemShape) {
    shapeBodiceHems(frontPiece, backPiece, hemShape);
    const note = (side: 'front' | 'back') => {
      const rise = hemAt[side] - hemAt.side;
      return `Hem shaped as drawn: ${Math.abs(rise) < 0.5 ? 'level with the side seam' : `${cm(Math.abs(rise))} ${rise > 0 ? 'lower' : 'higher'}`} at the centre ${side} than at the side seam, curving smoothly between and square across the centre. Its ends move along the seams, so the side seams still match.`;
    };
    frontDraft.points.push({ n: 'H', at: p(0, cfHem + hemAt.front), note: note('front') });
    backDraft.points.push({ n: 'H', at: p(0, backHem + hemAt.back), note: note('back') });
  }

  // A drawstring hem: where the channel goes, marked on both pieces. (Not on a shaped hem: its curve would pucker.)
  const drawstring = s.hemTie === 'drawstring' && below && !s.dressHem && !hemShape && !s.peplum;
  if (drawstring) {
    const up = DRAWSTRING.above + DRAWSTRING.channel / 2;
    // The cord comes out at the centre front (Cat, Nov 11: "Front"), through an eyelet each side of the centre.
    frontPiece.balance = [...(frontPiece.balance ?? []), { pts: [p(0, cfHem - up), p(hemF.x, hemF.y - up)], label: 'DRAWSTRING CHANNEL' }, { pts: [p(DRAWSTRING.eyelet, cfHem - up - 0.5), p(DRAWSTRING.eyelet, cfHem - up + 0.5)], label: 'EYELET' }];
    backPiece.balance = [...(backPiece.balance ?? []), { pts: [p(0, backHem - up), p(hemB.x, hemB.y - up)], label: 'DRAWSTRING CHANNEL' }];
  }

  // ---- checks -------------------------------------------------------------
  return {
    pieces: [frontPiece, backPiece],
    bustDart: r(sideDart),
    ...(swung ? { bustToWaist: r(bustDart - sideDart) } : {}),
    waistDarts: { front: r(waistDartF), back: r(dartB) },
    sideSuppression: r(sideSupp),
    armholeDepth: r(scye, 1),
    armhole: r(taggedLength(back, 'armhole') + taggedLength(front, 'armhole'), 1),
    shoulder: { front: r(len(sub(spF, hpsF))), back: r(len(sub(spB, hpsB))) },
    shoulderSlope: { front: deg(frontSlope + turnF), back: deg(backSlope) },
    sideSeam: { frontLessDart: r(taggedLength(front, 'side')), back: r(taggedLength(back, 'side')) },
    finishedBust: r(2 * (backW + frontW), 1),
    // Round the body: the waist seam with darts closed (it slopes, so it is longer than the pieces are wide).
    finishedWaist: r(below ? 2 * (swB.x - dartB + swF.x - dartF) : 2 * (taggedLength(front, 'waist') + taggedLength(back, 'waist')), 1),
    // Less any waist dart left open at a peplum seam (measured again on the panels as cut, in shape()).
    finishedHem: below ? r(2 * (hemB.x + hemF.x - (open?.back ?? 0) - (open?.front ?? 0)), 1) : undefined,
    ...(s.dressHem ? { finishedHip: r(2 * (hipB.x + hipF.x), 1) } : {}),
    backLength: r(backHem + hemAt.back - bd, 1),
    zipCm,
    ...(zipThrough ? { zipThrough } : {}),
    ...(pullOn ? { pullOn: true as const } : {}),
    ...(drawstring ? { hemTie: { cordCm: Math.ceil((2 * (hemB.x + hemF.x) + DRAWSTRING.tails) / 5) * 5 } } : {}),
    ...(s.backLoops && zipCm > 0 ? { backLoops: true } : {}),
    front: { apex, waistSide: swF, waistCentre: p(0, wf), hemSide: add(hemF, p(0, hemAt.side)), hemCentre: p(0, cfHem + hemAt.front) },
    back: { waistSide: swB, waistCentre: p(0, wb), hemSide: add(hemB, p(0, hemAt.side)), hemCentre: p(0, backHem + hemAt.back), neckCentre: p(0, bd), zipEnd },
    neckBlock: { front: { neckY: cfNeck0.y, neckX: nwF }, back: { neckY: 0, neckX: nw } },
    backNeckMost: backNeckMost(s),
    drop: r(drop, 1),
    hem: hemShape,
    neck: r(2 * (taggedLength(back, 'neck') + taggedLength(front, 'neck')), 1),
    closure: 'back_zip',
    collar: 'none',
    warnings,
    inner: { bustDart, lower, upper, forward, pin, turn: turnA },
  };
}
