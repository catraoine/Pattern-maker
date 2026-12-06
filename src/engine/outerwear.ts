// Jackets and coats, drafted on the bodice block. The block is drafted with outerwear ease (it goes on
// over a blouse or a jumper), a slightly wider, lower neck, and to the hip; longer lengths carry the
// side and panel seams on down, flaring a little so a coat walks. The front then gets its opening: an
// extension for single or double-breasted buttons, and a notched lapel with its collar, a stand
// collar or a plain collarless edge. Facings, a full lining and patch pockets are cut from the
// pieces as drafted, and the sleeve is drafted to the armhole with jacket or coat ease.
import { CHEST_SEAM_RANGE, clearOfUnderarm, underarmOf, chestSeam } from './chestSeam';
import { P, Path, add, len, lerp, mul, p, sub, taggedLength, unit } from './geometry';
import type { Piece } from './piece';
import { BUST_EASE_RANGE, BodiceDraft, BodiceFitting, BodiceMeasurements, BodiceStyle, OVERSIZED, blockOf, draftBodice } from './bodice';
import { Ring, pathOf, ringOf } from './manipulate';
import { backOnFold, collarPieces } from './collar';
import { SleeveDraft, SleeveMeasurements, draftSleeve } from './sleeve';
import { DraftError } from './skirt';
import { patchPocket, spanAt, weltPieces } from './pocketPieces';
import { ChestPlace, ChestPocket, FLAP, chestWelt, flapPieces } from './jacketPockets';
import { straightSidePair } from './straightSides';
import { MENS_POINTS, MENS_STANCE } from './menswearTailoring';

export type OuterKind = 'jacket' | 'coat';
export type OuterFit = 'fitted' | 'regular' | 'relaxed' | 'oversized';
export type OuterLength = 'cropped' | 'hip' | 'long' | 'thigh' | 'knee' | 'midi';
export type OuterShaping = 'darts' | 'princess' | 'boxy';
/** Buttons in one or two rows, or a separating zip up the centre front with no overlap. */
export type OuterFront = 'single' | 'double' | 'zip';
/** A notched lapel, a stand collar, no collar, or a hood in two pieces sewn to the neck. In testing: a peak
 * lapel (its points rising), a shawl (lapel and collar curving into one with no notch) and a tall funnel. */
export type OuterCollar = 'notched' | 'peak' | 'shawl' | 'stand' | 'funnel' | 'collarless' | 'hood';
/** How the lapels are cut (In testing): classic, wide, plunging to one button at the waist, or high: short and
 *  narrow, buttoning up near the collarbone like a waistcoat's (Cat's SS27 vest picture, 2026-11-07). */
export type OuterLapel = 'classic' | 'wide' | 'plunge' | 'high';
/** The collars that roll back as lapels from the break point. */
export const lapelled = (c: OuterCollar | undefined) => c === 'notched' || c === 'peak' || c === 'shawl';
/** 'flap' (In testing, Cat's styling options round 1, Nov 7 2026): jetted pockets with a flap (jacketPockets.ts). */
export type OuterPockets = 'none' | 'patch' | 'welt' | 'flap';
/** 'tailored' is the two-piece sleeve, top and under sleeve; 'fitted' the one-piece with an elbow dart;
 *  'raglan' runs up to the neck, the shoulders cut off the body and on to the sleeve; 'none' a jacket without sleeves,
 *  a waistcoat (In testing, from Cat's SS27 vest picture, 2026-11-06), its armholes bagged out with the lining. */
export type OuterSleeve = 'tailored' | 'fitted' | 'straight' | 'raglan' | 'none';
/** Rib knit bands at the hem and the cuffs (a bomber, a fleece), or plain hems. */
export type OuterTrim = 'none' | 'rib';
export type OuterPads = 'none' | 'soft' | 'structured';
export type OuterVent = 'none' | 'centre';
/** Below the hip: straight, A-line (a coat), or flared out from the waist like a basque (In testing). */
export type OuterSleeveWidth = 'standard' | 'wide';

export type OuterFlare = 'straight' | 'a_line' | 'flared';

export type OuterMeasurements = BodiceMeasurements & SleeveMeasurements & { waist_to_knee?: number; waist_to_floor?: number };

/** How much lower a wide sleeve's dropped-shoulder armhole is cut, in cm (see wideSleeve in draftOuter). */
const WIDE_SLEEVE_ARMHOLE = 4;

interface OuterStyle {
  kind: OuterKind;
  fit: OuterFit;
  length: OuterLength;
  shaping: OuterShaping;
  front: OuterFront;
  collar: OuterCollar;
  pockets: OuterPockets;
  /** A welt pocket on the left chest (In testing). Older saves have none. */
  chest?: ChestPocket;
  sleeve: OuterSleeve;
  /** A wide sleeve (In testing): more room round the arm, near straight to a roomy hem. Older saves have none: standard. */
  sleeveWidth?: OuterSleeveWidth;
  /** Below the hip: straight, or flaring out to the hem. */
  flare: OuterFlare;
  /** Shoulder pads, drafted in: the shoulders raised by the pad and the sleeve crown with them. */
  pads: OuterPads;
  /** A vent at the centre back hem. Not on a cropped jacket. */
  vent: OuterVent;
  /** Rib bands at the hem and cuffs. Older choices have none. */
  trim?: OuterTrim;
  /** Drawn on the form: the vent's length up from the hem, in cm, in place of the length's own. */
  ventCm?: number;
  /** Drawn on the form: where the pockets go, their centre across from the centre front and their top
   * edge, in the front's own coordinates (cm, y down from the neck). Kept clear of the buttons and seams. */
  pocketAt?: P;
  /** Drawn on the form: a cutaway front, the hem curving up from the hem to the front edge over this many cm. */
  cutawayCm?: number;
  /** How the lapels are cut (In testing); older saves have none, the classic lapel. */
  lapel?: OuterLapel;
  /** Measured off a photo (In testing), each in place of the named choice's own when set: the hem's drop
   * below the waist, the bust ease, the lapel break (or top button) below the centre front neck, how many
   * buttons and how far apart, and how far the shoulder point sits past (or inside) the wearer's own, in cm. */
  dropCm?: number;
  easeCm?: number;
  breakCm?: number;
  buttons?: number;
  buttonGapCm?: number;
  shoulderCm?: number;
  /** The buttons' size across, and which way the buttonholes run, as a photo shows them (In testing). */
  buttonSizeCm?: number;
  buttonholes?: 'horizontal' | 'vertical';
  /** A seam straight across the chest, front and back, this far below the centre front neck (In testing). */
  yokeCm?: number;
  /** The house vest's cut (Look 02, Fable check Nov 11): the sides straight from the bust to the hem; the lengths
   *  above (drop, break, chest seam, button gap) given for the sample body and scaled to hers; the stand as wide as the
   *  button; the lapel breaking at the chest seam, the top button a set distance under it. */
  houseCut?: boolean;
  seamAllowance: number;
  hemAllowance: number;
  fitting?: BodiceFitting;
}

/** A house cut's least room at the hem over the body, so it hangs straight and still goes over the set's skirt. */
const HOUSE_HIP_ROOM = 16;

/** The sample body a house cut's lengths are given for (EXAMPLE_VALUES): back length and waist to knee, cm. */
const HOUSE_SAMPLE = { back: 41, knee: 58 };

/** The lengths each garment offers. */
export const OUTER_LENGTHS: Record<OuterKind, OuterLength[]> = { jacket: ['cropped', 'hip', 'long'], coat: ['thigh', 'knee', 'midi'] };

/** An oversized jacket or coat's ease as a share of the wearer's own bust (Cat, Nov 7: "the insp vest is
 * oversized"; her picture measures about 1.5 times the body), so it reads as oversized on every size; never less
 * than the fixed ease below. The other fits keep their fixed ease through the tester round. */
const OVERSIZED_SHARE: Record<OuterKind, number> = { jacket: 0.45, coat: 0.5 };
/** The most ease a jacket or coat takes, in cm, and how far a shoulder measured off a photo can move. */
export const OUTER_EASE_MAX = 70;
export const OUTER_SHOULDER = { min: -3, max: 10 };

/** The ease at the bust for a fit, in cm, on a bust this round. */
export function outerEase(kind: OuterKind, fit: OuterFit, bust: number): number {
  const fixed = OUTER_EASE[kind][fit];
  return fit === 'oversized' ? Math.max(fixed, Math.round(OVERSIZED_SHARE[kind] * bust * 2) / 2) : fixed;
}

/** Ease at the bust, in cm. A jacket goes on over a blouse, a coat over a jacket or a jumper. */
export const OUTER_EASE: Record<OuterKind, Record<OuterFit, number>> = {
  jacket: { fitted: 10, regular: 13, relaxed: 17, oversized: 30 },
  coat: { fitted: 13, regular: 17, relaxed: 21, oversized: 34 },
};

/** An oversized jacket or coat's lapel: this much wider, and a single-breasted one breaking this far below
 * the bust point (2 cm on the others), so it falls open. */
const OVERSIZED_LAPEL = { wider: 5, lower: 10 };

/** The neckline sits a little wider and lower than a blouse's, over the clothes beneath. */
const OUTER_NECK = { frontDepth: 2, width: 1, backDepth: 0.5, fullness: 0.45 };

/** The extension beyond the centre front, and the button size, in cm. */
export const OUTER_EXTENSION: Record<OuterKind, Record<OuterFront, number>> = { jacket: { single: 2, double: 6.5, zip: 0 }, coat: { single: 2.5, double: 8, zip: 0 } };
/** The rib bands, finished depth in cm, and how much shorter than the edge they are cut, so they pull in. */
const RIB = { hem: 6, cuff: 5, draw: 0.85 };
/** The hood: from the neck to the top and from the face edge to the centre back, in cm, before it is sized to the neck. */
const HOOD = { jacket: { height: 34, depth: 26 }, coat: { height: 36, depth: 27.5 } };
const OUTER_BUTTON: Record<OuterKind, number> = { jacket: 2, coat: 2.5 };

/** How thick each pad is at the shoulder point, in cm. */
const PAD_CM: Record<OuterKind, Record<OuterPads, number>> = { jacket: { none: 0, soft: 0.6, structured: 1.2 }, coat: { none: 0, soft: 0.8, structured: 1.5 } };
/** How far the vent's underlap reaches past the centre back, in cm. */
const VENT_WIDTH: Record<OuterKind, number> = { jacket: 4, coat: 5 };

/** Flare added to each seam at the hem, per 40 cm below the hip. */
export const FLARE_PER_40: Record<OuterFlare, number> = { straight: 1.2, a_line: 4, flared: 1.2 };

/** A flared jacket or coat (In testing): each side and panel seam is let out by this much at the hem,
 * growing from nothing at the waist, so the body stays cinched and kicks out over the hips. */
const FLARED_HEM: Record<OuterKind, number> = { jacket: 5, coat: 7 };
/** A fitted flared jacket or coat is cinched like a basque: this much less ease at the waist, in cm (8.5 to
 * about 4.5 on a jacket), so the flare reads from a narrow waist. */
const FLARED_CINCH = 4;
/** A long flared jacket runs this much longer, in cm, so its hem clears a drop-yoke skirt's seam (Cat's
 * plaid-blazer suit, 2026-11-01). */
const FLARED_LONGER = 6;
/** How far along the hem, in cm, it curves up to meet a flared seam square. */
const FLARE_HEM_RUN = 8;

const DEFAULT_OUTER: Record<OuterKind, OuterStyle> = {
  jacket: { kind: 'jacket', fit: 'regular', length: 'hip', shaping: 'darts', front: 'single', collar: 'notched', pockets: 'patch', sleeve: 'tailored', flare: 'straight', pads: 'soft', vent: 'centre', seamAllowance: 1.5, hemAllowance: 4 },
  coat: { kind: 'coat', fit: 'regular', length: 'knee', shaping: 'princess', front: 'single', collar: 'notched', pockets: 'welt', sleeve: 'tailored', flare: 'straight', pads: 'soft', vent: 'centre', seamAllowance: 1.5, hemAllowance: 5 },
};

/** The lapel as worn, for the flat: the break point, the roll line and the lapel and collar outlines. */
export interface Lapel {
  breakPt: P;
  roll: [P, P];
  /** The lapel folded back over the front, from the break point round to the gorge. */
  worn: P[];
  /** The collar's points on the front, as worn: the notch end of the gorge and the collar point. */
  notch: P;
  collarPoint: P;
  neckPoint: P;
  gorge: P;
  /** A shawl: its upper collar is cut in one with the facing, so no gorge seam shows on the outside. */
  shawl?: true;
}

export interface OuterDraft {
  kind: OuterKind;
  /** The bodice block it was drafted on: the sleeve is drafted to its armhole. */
  base: BodiceDraft;
  sleeve: SleeveDraft;
  /** Cut without sleeves (a waistcoat): `sleeve` is still drafted to the armhole, for its measurements, but has no pieces. */
  sleeveless?: true;
  /** Every piece, in print order: the shell, the collar, the facings and pockets, then the lining. */
  pieces: Piece[];
  /** With a chest seam: the front and back before they were cut across it (the cloth drapes as sewn), and the seam's
   *  height on each. */
  chestSeam?: { whole: [Piece, Piece]; front: number; back: number };
  /** The front and back as sewn, closed at the centre front and down to the hem: for the flat and the ease map. */
  block: [Piece, Piece];
  ext: number;
  /** A classic double-breasted front's pair of show buttons above the ones that fasten, set wider apart. */
  buttons: { at: number[]; sizeCm: number; columns: number[]; holes?: 'horizontal' | 'vertical'; show?: { y: number; columns: number[] } };
  /** Buttoned left over right, as menswear is; right over left when missing. */
  lapsLeft?: boolean;
  /** The lapel rolls from near the waist (the menswear two-button stance), so the steps fuse the whole front and tape
   *  the roll line: without them the long lapel creased across the chest and fell open (CLO, Nov 22). */
  tapedRoll?: boolean;
  lapel?: Lapel;
  /** Where the pockets sit on the front, as drafted: a patch pocket's outline, or a welt's opening. */
  pocket?: { x: number; y: number; w: number; h: number; kind: 'patch' | 'welt' | 'flap' };
  /** The chest welt pocket on the left front, where it was placed (In testing). */
  chest?: ChestPlace;
  /** The pad thickness drafted into the shoulders, in cm (0 for none). */
  pads: number;
  /** The centre back vent: where it starts below the neck and how far the underlap reaches. */
  vent?: { top: number; width: number; length: number };
  /** Rib bands at the hem and the cuffs, their finished depths. */
  rib?: { hem: number; cuff: number };
  /** A hood, its height from the neck and its depth from the face edge to the centre back. */
  hood?: { height: number; depth: number };
  /** A cutaway front: how far up the front edge the hem curves away, and how far in along the hem from the front edge, in cm. */
  cutaway?: { up: number; along: number };
  finishedBust: number;
  finishedWaist: number;
  finishedHem: number;
  /** How far the hem sits below the waist, and the centre back from the neck to the hem. */
  drop: number;
  lengthCm: number;
  warnings: string[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const polyLen = (pts: P[]) => pts.slice(1).reduce((s, q, i) => s + len(sub(q, pts[i])), 0);

/** How far below the waist the hem sits for each length. */
/** A hem measured off a photo, cm below the waist, kept to the garment's range: a jacket from the cropped length
 * to 15 cm past its long one, a coat from the jacket's long length to 10 cm above the floor. */
export function measuredOuterDrop(m: OuterMeasurements, kind: OuterKind, cm: number): number {
  const lo = kind === 'jacket' ? outerDrop(m, 'cropped') : outerDrop(m, 'long');
  const hi = kind === 'jacket' ? outerDrop(m, 'long') + 15 : Math.max(outerDrop(m, 'midi'), (m.waist_to_floor ?? outerDrop(m, 'midi') + 20) - 10);
  return Math.min(hi, Math.max(lo, cm));
}

export function outerDrop(m: OuterMeasurements, length: OuterLength): number {
  const WH = m.waist_to_hip ?? 20;
  const knee = m.waist_to_knee ?? WH + 38;
  const floor = m.waist_to_floor ?? knee + 45;
  switch (length) {
    case 'cropped':
      return WH / 2;
    case 'hip':
      return WH;
    case 'long':
      return WH + 10;
    case 'thigh':
      return WH + 0.5 * (knee - WH);
    case 'knee':
      return knee + 3;
    default:
      return knee + 0.45 * (floor - knee);
  }
}

/** Indices of the first run of edges tagged `tag`: [first edge, last edge]. */
function runOf(r: Ring, tag: string): [number, number] | undefined {
  const n = r.tags.length;
  for (let i = 0; i < n; i++) {
    if (r.tags[i] !== tag || r.tags[(i - 1 + n) % n] === tag) continue;
    let j = i;
    while (r.tags[(j + 1) % n] === tag && j - i < n) j++;
    return [i, j];
  }
  return undefined;
}

/**
 * A flared jacket or coat (In testing): below `y0` (the waist) each side and panel seam is bent outward,
 * away from the middle of the piece, its direction turning a little more with every step down to
 * `turn` radians at the hem. Bending keeps every seam's length, so seams sewn together still match.
 * The hem is spread between the seams' new ends and rises toward each one over its last few
 * centimetres, as a circle skirt's does, so it still meets the seam square.
 */
function flareFromWaist(pc: Piece, y0: number, turn: number): Piece {
  if (turn <= 0.005) return pc;
  const r0 = ringOf(pc.outline, 12);
  // The hem and the seams below the waist in short steps, so they bend and meet cleanly.
  const pts0: P[] = [];
  const tags0: string[] = [];
  r0.pts.forEach((q, k) => {
    const nx = r0.pts[(k + 1) % r0.pts.length];
    const fine = r0.tags[k] === 'hem' || ((r0.tags[k] === 'side' || r0.tags[k] === 'princess') && Math.max(q.y, nx.y) > y0);
    const steps = fine ? Math.max(1, Math.ceil(len(sub(nx, q)) / 0.5)) : 1;
    for (let t = 0; t < steps; t++) {
      pts0.push(lerp(q, nx, t / steps));
      tags0.push(r0.tags[k]);
    }
  });
  const r: Ring = { ...r0, pts: pts0, tags: tags0 };
  const n = r.pts.length;
  const pts = [...r.pts];
  // Which way is out for a seam: away from the middle of the piece's hem. The middle of the whole piece won't do: a
  // coat's centre front reaches out to the shoulder, so on a full hip its panel seam can sit left of that middle at
  // the hem and would be bent in across the panel.
  const atHem = r.pts.filter((_, k) => r.tags[k] === 'hem' || r.tags[(k - 1 + n) % n] === 'hem');
  const xs = (atHem.length > 1 ? atHem : r.pts).map((q) => q.x);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const yH = Math.max(...r.pts.map((q) => q.y));
  const moved = new Map<number, P>(); // a seam's bottom end, old index -> new point
  // Every run of a side or panel seam: a side dart can split the side seam in two.
  const runs: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const tag = r.tags[i];
    if ((tag !== 'side' && tag !== 'princess') || r.tags[(i - 1 + n) % n] === tag) continue;
    let j = i;
    while (r.tags[(j + 1) % n] === tag && j - i < n) j++;
    runs.push([i, j % n]);
  }
  for (const run of runs) {
    const idx: number[] = [];
    for (let k = run[0]; ; k = (k + 1) % n) {
      idx.push(k);
      if (k === (run[1] + 1) % n) break;
    }
    if (r.pts[idx[0]].y > r.pts[idx[idx.length - 1]].y) idx.reverse();
    const bottom = r.pts[idx[idx.length - 1]];
    if (bottom.y - y0 < 4) continue;
    const out = Math.sign(bottom.x - mid) || 1;
    let prev = r.pts[idx[0]];
    let prevNew = prev;
    for (const k of idx) {
      const q = r.pts[k];
      if (q.y <= y0) {
        prev = q;
        prevNew = q;
        continue;
      }
      const t = Math.min(1, (Math.max(q.y, prev.y) - y0) / (yH - y0));
      // Turned toward the outside: on the right of the piece, clockwise in y-down space is +x.
      const th = out * turn * Math.pow(t, 0.6);
      const d = sub(q, prev);
      const rot = p(d.x * Math.cos(th) + d.y * Math.sin(th), -d.x * Math.sin(th) + d.y * Math.cos(th));
      const nq = add(prevNew, rot);
      prev = q;
      prevNew = nq;
      pts[k] = nq;
    }
    moved.set(idx[idx.length - 1], prevNew);
  }
  if (!moved.size) return pc;
  // The hem between its two ends: spread across, then lifted toward each flared end, whose seam is
  // taken back up its own line to meet it.
  const hem = runOf(r, 'hem');
  if (!hem) return { ...pc, outline: pathOf({ ...r, pts }) };
  const hi: number[] = [];
  for (let k = hem[0]; ; k = (k + 1) % n) {
    hi.push(k);
    if (k === (hem[1] + 1) % n) break;
  }
  const e0 = hi[0];
  const e1 = hi[hi.length - 1];
  const slope = Math.tan(turn);
  const total = hi.reduce((acc, k, i) => (i ? acc + len(sub(r.pts[k], r.pts[hi[i - 1]])) : 0), 0) || 1;
  // The same on every piece, so seams sewn together are taken up alike.
  const R = Math.min(FLARE_HEM_RUN, total / 3);
  // A flared end is taken back up its own seam by the same length on every piece, the seam's last
  // points that fall within it dropped.
  const drop = new Set<number>();
  const raise = (e: number): P => {
    if (!moved.has(e)) return p(0, 0);
    const step = r.tags[(e - 1 + n) % n] !== 'hem' ? -1 : 1;
    let want = (slope * FLARE_HEM_RUN) / 2;
    let k = e;
    for (let guard = 0; guard < n; guard++) {
      const nk = (k + step + n) % n;
      const seg = len(sub(pts[nk], pts[k]));
      if (seg >= want) return sub(lerp(pts[k], pts[nk], want / seg), pts[e]);
      want -= seg;
      drop.add(nk);
      k = nk;
    }
    return p(0, 0);
  };
  const v0 = raise(e0);
  const v1 = raise(e1);
  const c0 = add(pts[e0], v0);
  const c1 = add(pts[e1], v1);
  // Each end carries the hem near it along with it, so the hem keeps its shape where it meets a seam;
  // the spread is taken up in the middle.
  const d0 = add(sub(pts[e0], r.pts[e0]), p(v0.x, 0));
  const d1 = add(sub(pts[e1], r.pts[e1]), p(v1.x, 0));
  const span = total - 2 * R;
  const lay = (A0: number, A1: number): P[] => {
    const out = [...pts];
    const dip = (dist: number, A: number) => (dist < R ? (A * (R - dist) ** 2) / (2 * R) : 0);
    let along = 0;
    hi.forEach((k, i) => {
      if (i) along += len(sub(r.pts[k], r.pts[hi[i - 1]]));
      if (k === e0 || k === e1) return;
      const u = span > 1 ? Math.min(1, Math.max(0, (along - R) / span)) : along / total;
      const t = u * u * (3 - 2 * u);
      out[k] = add(add(r.pts[k], add(mul(d0, 1 - t), mul(d1, t))), p(0, -dip(along, A0) - dip(total - along, A1)));
    });
    out[e0] = c0;
    out[e1] = c1;
    return out;
  };
  // The corner each flared seam makes with the hem: brought back to what it was before the flare.
  // The laid corner is measured to the neighbours that stay (the seam points taken up into the hem are
  // dropped below), the corner before the flare to its own neighbours.
  const near = (e: number, step: number, skip: boolean) => {
    let k = (e + step + n) % n;
    for (let guard = 0; skip && drop.has(k) && guard < n; guard++) k = (k + step + n) % n;
    return k;
  };
  const angleAt = (q: P[], e: number, skip = true) => {
    const a1 = sub(q[near(e, -1, skip)], q[e]);
    const a2 = sub(q[near(e, 1, skip)], q[e]);
    return Math.atan2(Math.abs(a1.x * a2.y - a1.y * a2.x), a1.x * a2.x + a1.y * a2.y);
  };
  const want0 = angleAt(r.pts, e0, false);
  const want1 = angleAt(r.pts, e1, false);
  // Each end's lift found by halving between none and four times the turn (the corner grows with it).
  let A0 = moved.has(e0) ? slope : 0;
  let A1 = moved.has(e1) ? slope : 0;
  const solve = (end: number, want: number, get: (A: number) => P[]): number => {
    let lo = 0;
    let hi = 4 * slope + 0.05;
    const f = (A: number) => angleAt(get(A), end) - want;
    const flo = f(lo);
    if (Math.sign(flo) === Math.sign(f(hi))) return Math.abs(flo) < Math.abs(f(hi)) ? lo : hi;
    for (let it = 0; it < 30; it++) {
      const m = (lo + hi) / 2;
      if (Math.sign(f(m)) === Math.sign(flo)) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  for (let it = 0; it < 3; it++) {
    if (moved.has(e0)) A0 = solve(e0, want0, (A) => lay(A, A1));
    if (moved.has(e1)) A1 = solve(e1, want1, (A) => lay(A0, A));
  }
  const laid = lay(A0, A1);
  for (const k of hi) pts[k] = laid[k];
  const keep = pts.map((_, k) => k).filter((k) => !drop.has(k));
  return { ...pc, outline: pathOf({ ...r, pts: keep.map((k) => pts[k]), tags: keep.map((k) => r.tags[k]) }) };
}

/**
 * The piece carried on below its hem by `extra` cm: the centre line and fold straight down, the side
 * and panel seams out by `flare` at the new hem, so the seams either side flare alike.
 */
function extendPiece(pc: Piece, extra: number, flare: number): Piece {
  if (extra <= 0.05) return pc;
  const r = ringOf(pc.outline, 12);
  const hem = runOf(r, 'hem');
  if (!hem) return pc;
  const n = r.pts.length;
  const [i, j] = hem;
  const a = r.pts[i];
  const b = r.pts[(j + 1) % n];
  const before = r.tags[(i - 1 + n) % n];
  const after = r.tags[(j + 1) % n];
  const straight = (t: string) => t === 'fold' || t === 'centre' || t === 'opening';
  const out = (q: P, other: P, t: string) => add(q, p(straight(t) ? 0 : Math.sign(q.x - other.x) * flare, extra));
  let a2 = out(a, b, before);
  let b2 = out(b, a, after);
  // A flared seam meets the hem square, the hem curving up a little toward it over its last few centimetres.
  const square = (c2: P, c: P, other: P): { end: P; run: P[] } => {
    if (Math.abs(c2.x - c.x) < 1e-6) return { end: c2, run: [] };
    const sd = unit(sub(c2, c));
    const h = unit(sub(other, c2));
    const reach = 3.5; // the same on every piece, however narrow, so the seams either side match
    // Taken up the seam by the same amount on every piece, so the seams either side stay the same length.
    const end = sub(c2, mul(sd, (reach / 2) * Math.abs(sd.x)));
    let perp = p(-sd.y, sd.x);
    if (perp.x * h.x + perp.y * h.y < 0) perp = mul(perp, -1);
    const k = add(end, mul(perp, reach / 2));
    const to = add(c2, mul(h, reach));
    return { end, run: Array.from({ length: 8 }, (_, t) => quad(end, k, to, (t + 1) / 8)) };
  };
  const sa = square(a2, a, b2);
  const sb = square(b2, b, a2);
  a2 = sa.end;
  b2 = sb.end;
  const hemRun = [...sa.run, ...[...sb.run].reverse()];
  // A straight centre edge carries on down in one line: its old corner goes.
  const dropA = straight(before);
  const dropB = straight(after);
  const bi = (j + 1) % n;
  const pts: P[] = [];
  const tags: string[] = [];
  for (let k = 0; k < n; k++) {
    if (k > i && k <= j) continue;
    if (k === bi) continue;
    if (k === i) {
      if (!dropA) {
        pts.push(a);
        tags.push(before);
      }
      pts.push(a2, ...hemRun, b2);
      tags.push(...hemRun.map(() => 'hem'), 'hem', after);
      if (!dropB) {
        pts.push(b);
        tags.push(after);
      }
    } else {
      pts.push(r.pts[k]);
      tags.push(r.tags[k]);
    }
  }
  const moved = (q: P) => (q.y >= Math.min(a.y, b.y) - 0.5 ? add(q, p(0, extra)) : q);
  return {
    ...pc,
    outline: pathOf({ pts, tags }),
    fold: pc.fold ? [pc.fold[0], add(pc.fold[1], p(0, extra))] : undefined,
    grain: pc.grain ? [pc.grain[0], add(pc.grain[1], p(0, extra))] : undefined,
    labels: pc.labels.map((l) => ({ ...l, at: moved(l.at) })),
  };
}

/** The part of a ring on one side of the line x = g(y), the cut edge tagged `tag` and following the line. */
function clipRing(r: Ring, g: (y: number) => number, keepLeft: boolean, tag: string, boundary: P[]): Ring {
  const inside = (q: P) => (keepLeft ? q.x <= g(q.y) + 1e-9 : q.x >= g(q.y) - 1e-9);
  const n = r.pts.length;
  const first = r.pts.findIndex(inside);
  if (first < 0) return { pts: [], tags: [] };
  const cross = (a: P, b: P) => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;
      if (inside(lerp(a, b, m)) === inside(a)) lo = m;
      else hi = m;
    }
    return lerp(a, b, (lo + hi) / 2);
  };
  const pts: P[] = [];
  const tags: string[] = [];
  let exit: P | undefined;
  for (let s = 0; s < n; s++) {
    const k = (first + s) % n;
    const a = r.pts[k];
    const b = r.pts[(k + 1) % n];
    const ia = inside(a);
    const ib = inside(b);
    if (ia) {
      pts.push(a);
      tags.push(r.tags[k]);
    }
    if (ia && !ib) {
      exit = cross(a, b);
      pts.push(exit);
      tags.push(tag);
    } else if (!ia && ib) {
      const entry = cross(a, b);
      if (exit) {
        const [y0, y1] = [exit.y, entry.y];
        const between = boundary.filter((q) => (q.y - y0) * (q.y - y1) < 0 && Math.abs(q.y - y0) > 0.05 && Math.abs(q.y - y1) > 0.05);
        between.sort((u, v) => (y1 > y0 ? u.y - v.y : v.y - u.y));
        for (const q of between) {
          pts.push(q);
          tags.push(tag);
        }
      }
      pts.push(entry);
      tags.push(r.tags[k]);
    }
  }
  return { pts, tags };
}

const quad = (a: P, c: P, b: P, k: number) => add(add(mul(a, (1 - k) ** 2), mul(c, 2 * k * (1 - k))), mul(b, k * k));
const cubic = (a: P, c1: P, c2: P, b: P, k: number) =>
  add(add(mul(a, (1 - k) ** 3), mul(c1, 3 * k * (1 - k) ** 2)), add(mul(c2, 3 * k * k * (1 - k)), mul(b, k ** 3)));

/** The line the facing and the lining meet along: from the shoulder, curving down to `x` from the centre front, then straight to the hem. */
function facingLine(s4: P, x: number, join: number, bottom: number): { g: (y: number) => number; pts: P[] } {
  const c = p(x, s4.y + (join - s4.y) * 0.25);
  const curve = Array.from({ length: 25 }, (_, i) => quad(s4, c, p(x, join), i / 24));
  const pts = [...curve];
  for (let y = Math.ceil(join); y < bottom + 5; y += 1) pts.push(p(x, y));
  const g = (y: number) => {
    if (y <= s4.y) return s4.x + (s4.y - y) * 5;
    if (y >= join) return x;
    for (let i = 1; i < curve.length; i++) {
      const a = curve[i - 1];
      const b = curve[i];
      if ((y - a.y) * (y - b.y) <= 0 && Math.abs(b.y - a.y) > 1e-9) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
    }
    return x;
  };
  return { g, pts };
}

/** A piece cut from another: the same markings that fall inside it. */
function cutFrom(pc: Piece, r: Ring, name: string, over: Partial<Piece>): Piece {
  const xs = r.pts.map((q) => q.x);
  const ys = r.pts.map((q) => q.y);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const within = (q: P) => q.x >= box[0] - 0.01 && q.x <= box[2] + 0.01 && q.y >= box[1] - 0.01 && q.y <= box[3] + 0.01;
  const mid = p((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
  const cut = over.cut ?? pc.cut;
  return {
    ...pc,
    name,
    outline: pathOf(r),
    lines: [],
    notches: pc.notches.filter(([q]) => within(q)),
    balance: undefined,
    draft: undefined,
    fold: undefined,
    alternate: undefined,
    grain: [p(mid.x, mid.y - 8), p(mid.x, mid.y + 8)],
    labels: [
      { at: add(mid, p(0, -2)), text: name.toUpperCase(), size: 0.9, rotate: box[2] - box[0] < 12 ? 90 : 0 },
      { at: add(mid, p(box[2] - box[0] < 12 ? -1.2 : 0, box[2] - box[0] < 12 ? -2 : -0.6)), text: cut, size: 0.55, rotate: box[2] - box[0] < 12 ? 90 : 0 },
    ],
    cut,
    meta: {},
    ...over,
  };
}

interface FrontOpening {
  piece: Piece;
  lapel?: Lapel;
  /** The front facing's inner edge; no points when the facing is the whole centre panel of a princess front. */
  facing: { g: (y: number) => number; pts: P[] };
  /** The front neck seam's length, centre front (or the gorge) to the neck point. */
  frontNeck: number;
}

/** The cutaway's reach up the front edge, in cm: as drawn, kept 3 cm below the last button and 4 cm
 * clear of the side of the front. None when not drawn. */
function cutawayOf(s: Pick<OuterStyle, 'cutawayCm'>, foot: number, buttons: OuterDraft['buttons']): number | undefined {
  if (!s.cutawayCm || s.cutawayCm < 2) return undefined;
  const last = Math.max(...buttons.at);
  const r = Math.min(s.cutawayCm, foot - last - 3 - OUTER_BUTTON.coat / 2);
  return r >= 2 ? r1(r) : undefined;
}

/**
 * The front's corner at the hem and the front edge cut away in a curve: from `r` cm in along the hem
 * (from the front edge) to `r` cm up the front edge, the way a morning coat's front curves back. The
 * curve leaves the hem and the front edge along their own lines, so both stay smooth.
 */
function cutAway(ring: Ring, ext: number, foot: number, r: number): Ring & { along: number } {
  const n = ring.pts.length;
  const corner = ring.pts.findIndex((q) => Math.abs(q.x + ext) < 1e-6 && Math.abs(q.y - foot) < 1e-6);
  if (corner < 0) return { ...ring, along: 0 };
  // The hem's far end from the front edge: where it meets the side or princess seam. The curve leaves
  // the hem well short of it, so that seam keeps its length.
  let e = corner;
  while (Math.abs(ring.pts[(e - 1 + n) % n].y - foot) < 0.6 && e !== (corner + 1) % n) e = (e - 1 + n) % n;
  const from = p(Math.min(-ext + Math.min(r * 1.4, ext + 14), ring.pts[e].x - 3), foot);
  const to = p(-ext, foot - r);
  // Back along the hem from the corner, past the points the curve takes off; on up the front edge likewise.
  let a = corner;
  while (Math.abs(ring.pts[(a - 1 + n) % n].y - foot) < 0.6 && ring.pts[(a - 1 + n) % n].x < from.x) a = (a - 1 + n) % n;
  let b = corner;
  while (Math.abs(ring.pts[(b + 1) % n].x + ext) < 1e-6 && ring.pts[(b + 1) % n].y > to.y) b = (b + 1) % n;
  const before = (a - 1 + n) % n;
  const curve = Array.from({ length: 15 }, (_, i) => quad(from, p(-ext, foot), to, (i + 1) / 16));
  const pts: P[] = [];
  const tags: string[] = [];
  for (let k = (b + 1) % n; ; k = (k + 1) % n) {
    pts.push(ring.pts[k]);
    tags.push(ring.tags[k]);
    if (k === before) break;
  }
  // The hem runs on to where the curve leaves it, then the curve (hemmed like the hem) up to the front edge.
  pts.push(from, ...curve, to);
  tags.push('opening-hem', ...curve.map(() => 'opening-hem'), 'opening');
  // Starting where the front did.
  const s0 = Math.max(0, pts.indexOf(ring.pts[0]));
  return { pts: [...pts.slice(s0), ...pts.slice(0, s0)], tags: [...tags.slice(s0), ...tags.slice(0, s0)], along: from.x + ext };
}

/** The front opened at the centre front: the extension, the buttonholes, and the lapel or the collar's neck. */
function openFront(pc: Piece, s: OuterStyle, ext: number, buttons: OuterDraft['buttons'], breakY: number): FrontOpening {
  const r = ringOf(pc.outline, 24);
  const n = r.pts.length;
  const fi = r.tags.indexOf('fold');
  const foot = r.pts[fi];
  const neckCF = r.pts[(fi + 1) % n];
  // A raglan body has no shoulder: its raglan line stands in, from the neck end to the armhole notch.
  const sh = runOf(r, 'shoulder') ?? runOf(r, 'raglan')!;
  const hps = r.pts[sh[0]];
  const sp = r.pts[sh[1] + 1];
  const uSh = unit(sub(sp, hps));
  const bottomTag = r.tags[(fi - 1 + n) % n];
  const lines: Path[] = [new Path(p(0, neckCF.y + 0.5)).line(p(0, foot.y - 0.5))];
  const labels = pc.labels.map((l) => (l.text === pc.cut ? { ...l, text: 'Cut 2 (1 pair)' } : l));
  labels.push({ at: p(0.7, (neckCF.y + foot.y) / 2 + 8), text: 'CENTRE FRONT', size: 0.6, rotate: 90 });
  // Buttonholes on the right front, keyhole end toward the edge, at the outer column; a zip front has none.
  const hx = buttons.columns[0];
  // (Or down the centre front, from just above the button, where a photo shows them running that way.)
  for (const y of buttons.at) lines.push(buttons.holes === 'vertical' ? new Path(p(hx, y - 0.3)).line(p(hx, y + buttons.sizeCm)) : new Path(p(hx - 0.3, y)).line(p(hx - 0.3 + buttons.sizeCm + 0.3, y)));
  if (buttons.columns.length > 1)
    for (const y of buttons.at) {
      const bx = buttons.columns[1];
      lines.push(new Path(p(bx - 0.5, y)).line(p(bx + 0.5, y)), new Path(p(bx, y - 0.5)).line(p(bx, y + 0.5)));
    }
  // (The pair for show, marked for the button on each front's own side: no buttonhole.)
  if (buttons.show) {
    const bx = buttons.show.columns[1];
    const y = buttons.show.y;
    lines.push(new Path(p(bx - 0.5, y)).line(p(bx + 0.5, y)), new Path(p(bx, y - 0.5)).line(p(bx, y + 0.5)));
  }
  if (buttons.at.length) labels.push({ at: p(hx + buttons.sizeCm / 2, buttons.at[0] - 0.6), text: 'BUTTONHOLE', size: 0.5 });
  if (s.front === 'zip') labels.push({ at: p(1.6, neckCF.y + 6), text: 'ZIP', size: 0.6, rotate: 90 });
  const facingX = s.front === 'double' ? (buttons.columns[1] ?? 0) + 4.5 : s.front === 'zip' ? 6.5 : 7.5;
  // With princess seams the front is a narrow centre panel: the facing is the whole panel, cut to the
  // princess seam, and the lining is cut from the side front only.
  const toSeam = pc.outline.tags.includes('princess');
  const s4 = add(hps, mul(uSh, Math.min(4, len(sub(sp, hps)) * 0.4)));
  let pts: P[];
  let tags: string[];
  let lapel: Lapel | undefined;
  let frontNeck: number;
  let join: number;
  if (lapelled(s.collar)) {
    // The roll line runs from the break point to 2 cm beyond the neck point along the shoulder line.
    const B = p(-ext, breakY);
    const R = sub(hps, mul(uSh, 2));
    const u = unit(sub(R, B));
    const Lr = len(sub(R, B));
    const nrm = p(-u.y, u.x); // toward the body
    const at = (sAlong: number, t: number) => add(B, add(mul(u, sAlong), mul(nrm, t)));
    // A wide lapel (In testing) is 3 cm broader (half that on a double front, already broad); a plunging one a little broader to carry its longer roll.
    const high = highLapel(s);
    const lowLapel = high && s.front === 'single' && s.collar === 'notched';
    // (The house vest's own: a wider collar, from Cat's Look 02 picture, Nov 12.)
    const HL = s.houseCut ? { ...HIGH_LAPEL, ...HOUSE_LAPEL } : HIGH_LAPEL;
    // (A single high lapel is 8 cm across at its point, however big the vest, and opens the V wide, as in Cat's picture.)
    const W = high && s.front === 'single' && s.collar === 'notched' ? HL.width :
      (s.front === 'double' ? (s.kind === 'coat' ? 8.5 : 7.5) : s.kind === 'coat' ? 8.5 : 7.5) +
      // (Not a high lapel's: it stays a third of the front across, as the picture's does, however big the vest.)
      (s.fit === 'oversized' && !high ? OVERSIZED_LAPEL.wider : 0) +
      (s.lapel === 'wide' ? (s.front === 'double' ? LAPEL_WIDER / 2 : LAPEL_WIDER) : plunges(s) ? 1.5 : 0);
    const peak = s.collar === 'peak';
    const shawl = s.collar === 'shawl';
    // The gorge meets the roll line well below the neck point, rising a little to the notch. A peak's
    // point sweeps up past the notch; a shawl has no notch, its lapel rounding straight into the collar.
    // (A high lapel's roll is short, so its gorge sits a little over a third of the way down it rather than 10 cm below
    // the neck: the collar a third of the line from the neck to the break, the lapel two thirds, as measured off Cat's
    // SS27 vest picture. Its collar rolls low at the front to meet it, see notchedCollar, or it stands up and twists.)
    // (A double-breasted lapel's gorge starts high, 4.5 cm below the top of the roll line, and slopes down and out to a notch
    // 5.5 cm from the roll and 4.5 cm lower; its peak rises past the notch to 2.2 cm beyond the lapel's width, about 6 cm
    // below the shoulder seam. Measured off the two classic double-breasted jackets Cat sent as her guide, Nov 10: cut
    // with a short level gorge 8 to 10 cm down, the lapel's top edge ran flat across the chest at the shoulder seam and its
    // point stuck out sideways; and it is 1.5 cm narrower than it was, which reached nearly to the armhole.)
    const db = s.front === 'double' && !high && !shawl;
    const G = high ? Lr * HIGH_LAPEL.gorge : db ? DB_LAPEL.gorge : 10;
    const Q = at(Lr - G, 0);
    const K = shawl ? at(Lr - G + 0.8, -W + 0.6) : db ? at(Lr - G - DB_LAPEL.slope, -DB_LAPEL.notch) : at(Lr - G + 0.6, lowLapel ? HIGH_LAPEL.notch : -4.3);
    const Lp = peak ? (db ? at(Lr - DB_LAPEL.peak, -W - DB_LAPEL.beyond) : at(Lr - 6.2, -W - 1.2)) : shawl ? at(Lr - G - 0.2, -W) : at(Lr - (db ? G + DB_LAPEL.slope + 1 : s.front === 'double' ? 6.5 : G + 0.4 + (lowLapel ? HIGH_LAPEL.pointDrop : 0)), -W);
    // (A high lapel's edge runs dead straight from its point to the break, as a crisp waistcoat's does in Cat's picture,
    // rather than bellying out.)
    // (A double-breasted lapel runs near straight from its point down to the break, bellying out only a little: cut with
    // a single lapel's full belly, it reached its width a few cm above the break and, turned back, its edge lay almost
    // flat across the chest rather than rising from the top button to the shoulder, Cat Nov 9.)
    const lapelEdge = high && s.front === 'single' && s.collar === 'notched'
      ? Array.from({ length: 21 }, (_, i) => lerp(Lp, B, i / 20)).reverse()
      : s.front === 'double' && !shawl
        ? Array.from({ length: 21 }, (_, i) => {
            const t = i / 20;
            const q = lerp(Lp, B, t);
            return add(q, mul(nrm, -4 * t * (1 - t)));
          }).reverse()
        : Array.from({ length: 21 }, (_, i) => cubic(Lp, at(Lr * 0.5, -W - 0.7), at(Lr * 0.18, -W * 0.7), B, i / 20)).reverse();
    // The neck seam curves up from the gorge to arrive square to the shoulder, so it runs on smoothly
    // into the back neck once the shoulders are sewn.
    let up = p(uSh.y, -uSh.x);
    if (up.y > 0) up = mul(up, -1);
    // Close steps at the neck point, so the direction it arrives in is the curve's own.
    const neckC = sub(hps, mul(up, len(sub(hps, Q)) * 0.45));
    const neckSeam = [...Array.from({ length: 12 }, (_, i) => i / 12), 0.96, 0.99, 0.998].map((t) => quad(Q, neckC, hps, t));
    pts = [...r.pts.slice(sh[0], fi + 1), p(-ext, foot.y), ...lapelEdge, K, ...neckSeam];
    tags = [...r.tags.slice(sh[0], fi), 'opening-hem', 'opening', ...lapelEdge.slice(1).map(() => 'lapel'), 'lapel', 'gorge', ...neckSeam.map(() => 'neck')];
    lines.push(new Path(B).line(lerp(B, R, 0.93)));
    labels.push({ at: add(at(Lr * 0.55, 0.9), p(0, 0)), text: 'ROLL LINE', size: 0.5, rotate: (Math.atan2(u.y, u.x) * 180) / Math.PI });
    const reflect = (q: P) => {
      const v = sub(q, B);
      const along = v.x * u.x + v.y * u.y;
      const across = v.x * nrm.x + v.y * nrm.y;
      return at(along, -across);
    };
    // The collar point, turned up from the lapel's top edge to leave a notch of about 50 degrees; a peak's
    // collar meets its lapel at a narrow notch, and a shawl's runs on from it with none.
    const dl = unit(sub(Lp, K));
    const ang = ((peak ? 15 : shawl ? 88 : lowLapel ? HL.collarAngle : 50) * Math.PI) / 180;
    const Cp = add(K, mul(add(mul(dl, Math.cos(ang)), mul(u, Math.sin(ang))), shawl ? 0.6 : peak ? 3.4 : lowLapel ? HL.collarLength : s.kind === 'coat' ? 4.6 : 4));
    lapel = { breakPt: B, roll: [B, R], worn: [...lapelEdge, K, Q].map(reflect), notch: reflect(K), collarPoint: reflect(Cp), neckPoint: hps, gorge: Q, ...(shawl ? { shawl: true as const } : {}) };
    frontNeck = polyLen([...neckSeam, hps]);
    join = breakY + 4;
    // For the collar: where the gorge runs and where the collar point sits, on the flat front.
    pc = { ...pc, meta: { ...pc.meta, gorge: [Q, K], collarPoint: Cp, neckPoint: hps, roll: [B, R], neckSeam: [...neckSeam, hps] } };
  } else {
    frontNeck = taggedLength(pc.outline, 'neck');
    pts = [...r.pts.slice(0, fi + 1), p(-ext, foot.y), p(-ext, neckCF.y)];
    tags = [...r.tags.slice(0, fi), 'opening-hem', 'opening', 'neck'];
    join = neckCF.y + 7;
  }
  const facing = toSeam ? { g: () => Infinity, pts: [] as P[] } : facingLine(s4, facingX, Math.max(join, s4.y + 10), foot.y);
  if (!toSeam) {
    const faceLine = new Path(facing.pts[0]);
    for (const q of facing.pts.slice(1)) if (q.y < foot.y - 0.5) faceLine.line(q);
    lines.push(faceLine);
    labels.push({ at: p(facingX + 0.8, foot.y - 14), text: 'FACING LINE', size: 0.5, rotate: 90 });
  }
  return {
    piece: {
      ...pc,
      outline: pathOf({ pts, tags }),
      lines: [...pc.lines, ...lines],
      labels,
      fold: undefined,
      cut: 'Cut 2 (1 pair)',
      allowances: { ...pc.allowances, opening: 1, lapel: 1, gorge: 1, 'opening-neck': 1, 'opening-hem': pc.allowances[bottomTag] ?? s.hemAllowance },
      meta: { ...pc.meta, buttons: buttons.at },
    },
    lapel,
    facing,
    frontNeck,
  };
}

/** The upper and under collar for a notched lapel, drafted to the neck seam and the gorge. */
function notchedCollar(front: Piece, backNeck: number, frontNeck: number, s: OuterStyle): Piece {
  const [Q, K] = front.meta.gorge as [P, P];
  const N = front.meta.neckPoint as P;
  const Cp = front.meta.collarPoint as P;
  const stand = s.kind === 'coat' ? 3.5 : 3;
  const fall = s.kind === 'coat' ? 5 : 4.2;
  const spring = 2.5;
  const L = backNeck + frontNeck;
  // The neck edge: straight across the back neck, springing down along the front neck.
  const neck = Array.from({ length: 41 }, (_, i) => {
    const x = (L * i) / 40;
    const k = Math.max(0, (x - backNeck * 0.6) / (L - backNeck * 0.6));
    return p(x, spring * k * k);
  });
  // Stretch to the exact length.
  const got = polyLen(neck);
  const neckPts = neck.map((q) => p((q.x * L) / got, q.y));
  const E = neckPts[neckPts.length - 1];
  const tE = unit(sub(E, neckPts[neckPts.length - 2]));
  const up = p(tE.y, -tE.x);
  // The gorge and collar point carried over from the front: square to the neck seam as it is there.
  const d1 = unit(sub(Q, N));
  let nF = p(-d1.y, d1.x);
  const bodyward = sub(p(N.x + 5, N.y + 10), N);
  if (nF.x * bodyward.x + nF.y * bodyward.y > 0) nF = mul(nF, -1);
  const map = (q: P) => {
    const v = sub(q, Q);
    return add(E, add(mul(tE, v.x * d1.x + v.y * d1.y), mul(up, v.x * nF.x + v.y * nF.y)));
  };
  const Kc = map(K);
  const Cc = map(Cp);
  const top = p(0, -(stand + fall));
  const outer = Array.from({ length: 21 }, (_, i) => cubic(Cc, lerp(Cc, top, 0.35), p(L * 0.45, top.y), top, i / 20));
  const pts = [...neckPts, Kc, ...outer];
  const tags = [...neckPts.slice(1).map(() => 'neck'), 'gorge', 'collar', ...outer.slice(1).map(() => 'collar'), 'fold'];
  const cut = 'Cut 2 on fold';
  const mid = p(L * 0.45, -(stand + fall) / 2 + 0.4);
  // The roll line. A single-breasted high lapel's collar rolls low at the front, its stand coming down to about two
  // thirds of its height at the back near the gorge, so its roll runs on into the lapel's: kept rising with the neck's
  // spring there, it stood nearly 5 cm straight up the sides of the neck like a wall and twisted where it met the lapel
  // (Cat, SS27 vest, 2026-11-07). (Lower still, or on a peak or double front, the laid collar tears at its fall; those keep
  // their height, the roll carried on nearer the gorge, which their short high gorge needs to lie without tearing.)
  const low = highLapel(s) && s.front === 'single' && s.collar === 'notched';
  const xEnd = L * (low ? 0.88 : highLapel(s) ? 0.95 : 0.8);
  const kEnd = Math.max(0, (xEnd - backNeck * 0.6) / (L - backNeck * 0.6));
  const rollEnd = low ? p(xEnd, spring * kEnd * kEnd - stand * 0.6) : p(xEnd, -stand + spring * 0.3);
  return {
    name: 'Collar',
    kind: 'collar',
    outline: pathOf({ pts, tags }),
    lines: [new Path(p(0, -stand)).line(rollEnd)],
    grain: [p(1.5, -stand - fall + 1), p(1.5, -1)],
    fold: [p(0, -(stand + fall) + 0.6), p(0, -0.6)],
    notches: [[neckPts[Math.round((40 * backNeck) / L)], p(0, 1)]],
    balance: [],
    labels: [
      { at: add(mid, p(0, -0.3)), text: 'COLLAR', size: 0.8 },
      { at: add(mid, p(0, 0.7)), text: cut, size: 0.5 },
      { at: p(L * 0.35, -stand - 0.4), text: 'ROLL LINE', size: 0.45 },
    ],
    cut,
    fabric: 'Upper and under collar in self + interfacing',
    seamAllowance: s.seamAllowance,
    allowances: { neck: 1, gorge: 1, collar: 1, fold: 0 },
    // (Pressed flat when worn: a low-rolled collar's fall, left to the sim, lies lumpy and pulled.)
    // (A high lapel's long collar end is drafted on the front, beside its lapel as cut: how to carry a point of the
    // collar back to the front's pattern, and the roll line the lapel turns back over, so the drawing can lay that end
    // where it falls when worn, over the lapel and on past it onto the chest.)
    // (For the drape: how the collar's front end was carried over from the front, so it can be laid back on the lapel
    // as worn. A collar point q sits on the front at Q + d1 (q - E).tE + nF (q - E).up; the front neck starts at x hpsX.)
    meta: { foldAt: 'centre back', fromFront: { E, tE, up, Q, d1, nF, hpsX: backNeck }, ...(low ? { pressed: true, onFront: { neckC: neckPts, neckF: front.meta.neckSeam, Q, d1, nF, roll: front.meta.roll } } : {}) },
    draft: {
      frame: [],
      points: [
        { n: '1', at: p(0, 0), note: `Square a line the back neck plus the front neck seam long, ${r1(L)} cm, and drop its front end ${spring} cm for the spring, so the fall has room to roll over.` },
        { n: '2', at: top, note: `Square up ${stand} cm for the stand and ${fall} cm for the fall at the centre back.` },
        { n: '3', at: Kc, note: 'Carry the gorge line on from the front neck, the same length as the lapel\'s, to the notch.' },
        { n: '4', at: Cc, note: 'Mark the collar point to leave the notch open, and curve the outer edge back to the centre back, square to it.' },
      ],
    },
  };
}

/** How far from its edge the lining is sewn to the hem allowance: nearer than its 1.5 cm, so the spare stands as a jump hem. */
export const LINING_JUMP_SEW = 1;

/** The back lining: the back on the fold, with a pleat at the centre back for ease across the shoulders. */
function backLining(pc: Piece, pleat: number): Piece {
  const r = ringOf(pc.outline, 24);
  const fi = r.tags.indexOf('fold');
  if (fi < 0) return { ...pc, name: 'Back lining', kind: 'lining', fabric: 'Lining' };
  const n = r.pts.length;
  const moved = r.pts.map((q) => add(q, p(pleat, 0)));
  const a = moved[fi];
  const b = moved[(fi + 1) % n];
  const pts = [...moved.slice(0, fi + 1), p(0, a.y), p(0, b.y), ...moved.slice(fi + 1)];
  const tags = [...r.tags.slice(0, fi), r.tags[(fi - 1 + n) % n], 'fold', r.tags[(fi + 1) % n] === 'neck' ? 'neck' : r.tags[(fi + 1) % n], ...r.tags.slice(fi + 1)];
  const top = Math.min(a.y, b.y);
  const bottom = Math.max(a.y, b.y);
  const cut = 'Cut 1 on fold';
  // The outline moved over by the pleat, so the back's notches move with it to stay on the lining's edges.
  const shifted: Piece = { ...pc, notches: pc.notches.map(([q, d]): [P, P] => [add(q, p(pleat, 0)), d]) };
  return cutFrom(shifted, { pts, tags }, 'Back lining', {
    kind: 'lining',
    fabric: 'Lining',
    cut,
    fold: [p(0, top + 2), p(0, bottom - 2)],
    lines: [new Path(p(pleat, top + 0.5)).line(p(pleat, top + 8))],
    labels: [
      { at: p(pleat + 8, top + 18), text: 'BACK LINING', size: 1.1 },
      { at: p(pleat + 8, top + 19.6), text: cut, size: 0.7 },
      { at: p(pleat + 0.9, top + 12), text: 'PLEAT: TACK 8 CM AT THE NECK', size: 0.45, rotate: 90 },
    ],
    allowances: { ...pc.allowances, fold: 0, hem: 1.5 },
  });
}

/**
 * The back with a centre back vent: no longer on the fold, but a centre back seam down to the vent,
 * and below it an underlap `w` wide past the centre back, its top cut at 45 degrees. Both backs are cut
 * alike: on the left back the underlap lies under the vent, on the right it folds back along the
 * centre back as the vent's facing.
 */
function ventBack(pc: Piece, top: number, w: number): Piece {
  const r = ringOf(pc.outline, 24);
  const n = r.pts.length;
  const fi = r.tags.indexOf('fold');
  if (fi < 0) return pc;
  const a = r.pts[fi];
  const b = r.pts[(fi + 1) % n];
  const foot = Math.max(a.y, b.y);
  // Down the centre back: the seam to the vent, the underlap's slant and its edge, then the hem across it.
  const down = [p(0, top), p(-w, top + w), p(-w, foot)];
  const downTags = ['centre', 'vent', 'vent', 'hem'];
  const fromTop = a.y < b.y;
  const pts = [...r.pts.slice(0, fi + 1)];
  const tags = [...r.tags.slice(0, fi)];
  if (fromTop) {
    pts.push(...down);
    tags.push(...downTags);
  } else {
    pts.push(...[...down].reverse());
    tags.push(...[...downTags].reverse());
  }
  pts.push(...r.pts.slice(fi + 1));
  tags.push(...r.tags.slice(fi + 1));
  const cut = 'Cut 2 (1 pair)';
  return {
    ...pc,
    outline: pathOf({ pts, tags }),
    fold: undefined,
    cut,
    lines: [...pc.lines, new Path(p(0, top)).line(p(0, foot - 0.3))],
    labels: [
      ...pc.labels.map((l) => (l.text === pc.cut ? { ...l, text: cut } : l)),
      { at: p(-w / 2, top + w + 6), text: 'VENT', size: 0.55, rotate: 90 },
      { at: p(0.7, top + w + 6), text: 'RIGHT BACK: FOLD BACK', size: 0.42, rotate: 90 },
    ],
    notches: [...pc.notches, [p(0, top), p(-1, 0)]],
    allowances: { ...pc.allowances, centre: pc.seamAllowance, vent: 1 },
    meta: { ...pc.meta, vent: { top, width: w } },
  };
}

/**
 * The back lining for a vented back: a centre back seam with the pleat above the vent; the left back
 * lining follows the underlap, and the right one (the second cutting line) is cut away to the vent
 * facing's edge.
 */
function ventLining(pc: Piece, top: number, w: number, pleat: number): Piece {
  const r = ringOf(pc.outline, 24);
  const moved = r.pts.map((q) => (Math.abs(q.x) < 1e-6 && q.y < top - 0.05 ? p(-pleat, q.y) : q));
  // Bring the pleat back in to nothing just above the vent.
  const iTop = moved.findIndex((q) => Math.abs(q.x) < 1e-6 && Math.abs(q.y - top) < 1e-6);
  const pts = [...moved];
  const tags = [...r.tags];
  if (iTop >= 0) {
    const prev = pts[(iTop - 1 + pts.length) % pts.length];
    const above = p(-pleat, top - 4);
    if (prev.x < 0 && prev.y < top) {
      pts.splice(iTop, 0, above);
      tags.splice(iTop, 0, 'centre');
    } else {
      pts.splice(iTop + 1, 0, above);
      tags.splice(iTop + 1, 0, 'centre');
    }
  }
  const foot = Math.max(...r.pts.map((q) => q.y));
  const ring = { pts, tags };
  const cut = 'Cut 2 (1 pair)';
  const lining = cutFrom(pc, ring, 'Back lining', {
    kind: 'lining',
    fabric: 'Lining',
    cut,
    lines: [new Path(p(0, Math.min(...pts.map((q) => q.y)) + 0.5)).line(p(0, top - 4))],
    grain: [p(5, top * 0.35), p(5, top - 3)],
    labels: [
      { at: p(9, top - 20), text: 'BACK LINING', size: 1.1 },
      { at: p(9, top - 18.4), text: cut, size: 0.7 },
      { at: p(0.9, top - 30), text: 'PLEAT LINE', size: 0.45, rotate: 90 },
      { at: p(w + 1.2, top + w + 4), text: 'CUT AWAY FOR THE RIGHT BACK', size: 0.42, rotate: 90 },
    ],
    allowances: { ...pc.allowances, centre: pc.seamAllowance, vent: 1, hem: 1.5 },
  });
  // The right back lining stops at the vent facing's edge, w in from the centre back.
  const alt = pts.map((q) => q);
  const vi = alt.findIndex((q) => Math.abs(q.x + w) < 1e-6 && Math.abs(q.y - (top + w)) < 1e-6);
  const fi2 = alt.findIndex((q) => Math.abs(q.x + w) < 1e-6 && Math.abs(q.y - foot) < 1e-6);
  if (vi >= 0 && fi2 >= 0) {
    alt[vi] = p(w, top + w);
    alt[fi2] = p(w, foot);
  }
  return { ...lining, alternate: { outline: pathOf({ pts: alt, tags }), label: 'RIGHT BACK LINING' } };
}

/** A classic double-breasted lapel, in cm: its gorge below the top of the roll line, how far the gorge drops along the roll
 *  to its notch and how far out from the roll the notch sits, and its peak's point: below the top of the roll, and beyond
 *  the lapel's width. */
const DB_LAPEL = { gorge: 4.5, slope: 4.5, notch: 5.5, peak: 6.5, beyond: 2.2 };
/** A wide lapel is this much broader, in cm. */
const LAPEL_WIDER = 3;
/** A plunging lapel rolls to one button at the waist; it needs a single-breasted lapelled front. */
const plunges = (s: Pick<OuterStyle, 'lapel' | 'collar' | 'front'>) => s.lapel === 'plunge' && lapelled(s.collar) && s.front === 'single';
/** A high lapel breaks this far below the neck at the centre front, its gorge this share of the way down its roll: short, the front
 *  buttoned up over the bust with three buttons well apart, as a tailored waistcoat is (measured off Cat's SS27 vest
 *  picture against the wearer: the break a head's length below the neck, the buttons about 14 cm apart). */
// (The collar is the big piece: from the notch, a small tight nick 2 cm in from the roll line, its outer edge runs 9.5 cm
// out to a point aiming down and out, 25 degrees below the lapel's line, and the 6 cm lapel tucks in under it, its point
// level with the notch, as Cat drew it over her SS27 vest picture and asked "a touch bigger for more drama", 2026-11-07.)
const HIGH_LAPEL = { breakBelowNeck: 17, gorge: 0.37, width: 6, notch: -2, collarAngle: -25, collarLength: 6.2, pointDrop: 0, buttons: 3, gap: 14, buttonSize: 3 };
/** The house vest's collar (Look 02), wider than a high lapel's: its points sit about 13 cm out from the centre front on
 *  the example body, where they sat 8.4, as measured against Cat's picture at the same shoulder width (Cat, Nov 12: "check
 *  the top and bottom lapel ratio against the inspo"; the heights already matched, the width did not). Wider still, about
 *  14 cm, the collar is drawn strained in All round. */
const HOUSE_LAPEL = { width: 7, collarAngle: 0, collarLength: 10 };
/** On the house vest the lapel breaks this far above the chest seam, cm, as in Cat's picture, so the seam, the lapel's
 *  turn and the top buttonhole are not all at one spot (Nov 12). */
const HOUSE_BREAK_ABOVE_SEAM = 2;
/** And its welt pockets sit this much lower than a jacket's, cm, three quarters of the way down as in the picture. */
const HOUSE_POCKETS_LOWER = 5;
const highLapel = (s: Pick<OuterStyle, 'lapel' | 'collar'>) => s.lapel === 'high' && lapelled(s.collar);
/** The menswear form's two-button stance (menswearTailoring.ts): a single-breasted jacket with a classic or wide lapel,
 *  where no photo or look has set its own break or buttons. */
const mensStance = (s: OuterStyle) =>
  !!s.fitting?.flatFront && s.kind === 'jacket' && s.front === 'single' && lapelled(s.collar) && !highLapel(s) && !plunges(s) && !s.houseCut && s.breakCm === undefined && s.buttons === undefined && s.buttonGapCm === undefined;

/** Buttons down the front: from the break point (or just below the neck) to above the hem, about 10 cm apart. */
function buttonsFor(s: OuterStyle, ext: number, first: number, last: number): OuterDraft['buttons'] {
  // (A high lapel, single-breasted, has its own few big buttons well apart unless the photo measured them.)
  const high = highLapel(s) && s.front === 'single';
  const size = s.buttonSizeCm !== undefined && Number.isFinite(s.buttonSizeCm) ? Math.min(4, Math.max(1, s.buttonSizeCm)) : high ? HIGH_LAPEL.buttonSize : OUTER_BUTTON[s.kind];
  if (s.front === 'zip') return { at: [], sizeCm: size, columns: [0] };
  const minCount = s.front === 'double' ? 2 : 1;
  const mens = mensStance(s);
  const nButtons = s.buttons ?? (high ? HIGH_LAPEL.buttons : mens ? MENS_STANCE.buttons : undefined);
  const nGap = s.buttonGapCm ?? (high ? HIGH_LAPEL.gap : mens ? MENS_STANCE.gap : undefined);
  const given = nButtons !== undefined && Number.isFinite(nButtons) ? Math.round(Math.min(8, Math.max(minCount, nButtons))) : undefined;
  const givenGap = nGap !== undefined && Number.isFinite(nGap) ? Math.min(20, Math.max(5, nGap)) : undefined;
  const gap = givenGap ?? (s.kind === 'coat' ? 11 : 10);
  const inset = size / 2 + 1.5;
  // A classic double-breasted lapel (6x2): two rows that fasten, from the break down, and above them a pair for show,
  // 2 cm further out each side, as on a classic double-breasted jacket (Cat Nov 10).
  if (s.front === 'double' && lapelled(s.collar) && given === undefined && givenGap === undefined && !high && !plunges(s))
    return { at: [r1(first), r1(Math.min(last, first + gap))], sizeCm: size, columns: [-(ext - inset), ext - inset], show: { y: r1(first - gap), columns: [-(ext - inset + 2), ext - inset + 2] }, ...(s.buttonholes === 'vertical' ? { holes: 'vertical' as const } : {}) };
  const count = given ?? (plunges(s) ? 1 : Math.max(minCount, Math.round((last - first) / gap)) + 1);
  // A measured gap spaces the buttons from the top one down, stopping short of the hem; otherwise they fill the front.
  const span = givenGap !== undefined && count > 1 ? Math.min(last - first, gap * (count - 1)) : last - first;
  const at = Array.from({ length: count }, (_, i) => r1(first + (count > 1 ? (span * i) / (count - 1) : 0)));
  const columns = s.front === 'double' ? [-(ext - inset), ext - inset] : [0];
  return { at, sizeCm: size, columns, ...(s.buttonholes === 'vertical' ? { holes: 'vertical' as const } : {}) };
}

/**
 * A hood in two pieces, one each side, seamed down the centre back and over the head and sewn to the neck:
 * the face edge straight, the crown rounding back from it, the centre back curving in toward the nape,
 * and the neck edge as long as half the neckline it joins (the hood's front edges meet at the centre front).
 */
function hoodPiece(neckHalf: number, kind: OuterKind, sa: number): Piece {
  const { height: H } = HOOD[kind];
  let D = HOOD[kind].depth;
  const build = (depth: number) => {
    // The neck meets the centre back at the nape at an open angle, not square: the two halves bend away from each
    // other there once sewn, and All round's hood hangs from this shape (the pattern walk still lists it).
    const outline = new Path(p(0, H))
      .line(p(0, 1.5), 'face')
      .curve(p(depth * 0.4, -2.2), p(depth * 0.98, -0.4), p(depth, 9), 'centre')
      .curve(p(depth * 1.01, H * 0.5), p(depth * 0.86, H - 6.5), p(depth * 0.84, H - 3.2), 'centre')
      .curve(p(depth * 0.62, H + 1.6), p(depth * 0.22, H + 1.1), p(0, H), 'neck');
    outline.closed = true;
    return outline;
  };
  // Sized so the neck edge is as long as the neckline it joins.
  for (let i = 0; i < 3; i++) D *= neckHalf / taggedLength(build(D), 'neck');
  const outline = build(D);
  const cut = 'Cut 2 (1 pair)';
  // A notch on the edge itself: the point of the named edge nearest to `x` across the hood.
  const { pts, tags } = outline.taggedPoints(48);
  const onEdge = (tag: string, x: number): P => pts.filter((_, i) => tags[i] === tag).sort((u, v) => Math.abs(u.x - x) - Math.abs(v.x - x))[0];
  return {
    name: 'Hood',
    outline,
    lines: [],
    grain: [p(D * 0.45, 6), p(D * 0.45, H - 6)],
    notches: [
      [onEdge('centre', D * 0.6), p(0, -1)],
      [onEdge('neck', D * 0.4), p(0, 1)],
    ],
    labels: [
      { at: p(D * 0.5, H * 0.4), text: 'HOOD', size: 1.4 },
      { at: p(D * 0.5, H * 0.4 + 3.5), text: cut, size: 0.9 },
      { at: p(D * 0.5, H * 0.4 + 6), text: 'CUT 2 MORE IN LINING', size: 0.7 },
      { at: p(D * 0.35, H - 1.2), text: 'NECK', size: 0.6 },
      { at: p(1.6, H * 0.5), text: 'FACE EDGE', size: 0.6, rotate: 90 },
    ],
    cut,
    seamAllowance: sa,
    allowances: { face: 2 },
    meta: { hood: true, height: H, depth: r1(D) },
  };
}

/** A rib band: a strip of ribbing cut to `draw` of the edge it joins, folded double to the finished depth. */
function ribBand(name: string, edgeCm: number, depth: number, sa: number, cut: string, onFold: boolean): Piece {
  const L = r1((edgeCm * RIB.draw) / (onFold ? 2 : 1));
  const W = 2 * depth;
  const outline = new Path(p(0, 0)).line(p(L, 0), 'band').line(p(L, W), 'end').line(p(0, W), 'band').line(p(0, 0), onFold ? 'fold' : 'end');
  outline.closed = true;
  return {
    name,
    kind: 'band',
    fabric: 'Rib knit',
    outline,
    lines: [],
    grain: [p(2, W * 0.3), p(Math.max(6, L - 2), W * 0.3)],
    fold: onFold ? [p(0, 1), p(0, W - 1)] : undefined,
    notches: [[p(L / 2, 0), p(0, -1)]],
    balance: [{ pts: [p(0, W / 2), p(L, W / 2)], label: 'FOLD LINE' }],
    labels: [
      { at: p(L * 0.5, W * 0.32), text: name.toUpperCase(), size: 0.9 },
      { at: p(L * 0.5, W * 0.32 + 1.6), text: `${cut}, rib knit, stretched to fit`, size: 0.6 },
    ],
    cut,
    seamAllowance: sa,
    allowances: { fold: 0 },
    meta: { finishedWidth: depth, lengthCm: L, rib: true },
  };
}

/** Draft a jacket or a coat. */
export function draftOuter(m: OuterMeasurements, style: Partial<OuterStyle> & { kind: OuterKind }): OuterDraft {
  let s: OuterStyle = { ...DEFAULT_OUTER[style.kind], ...style };
  if (!(m.full_hip && m.waist_to_hip)) throw new DraftError(`Add your full hip and waist to hip measurements to make a ${s.kind}.`);
  if (s.houseCut) {
    // (Given for the sample body, 41 cm back and 58 cm waist to knee: the hem by her waist to knee, the rest by her back.)
    const back = (m.nape_to_waist ?? HOUSE_SAMPLE.back) / HOUSE_SAMPLE.back;
    const knee = (m.waist_to_knee ?? HOUSE_SAMPLE.knee) / HOUSE_SAMPLE.knee;
    const by = (v: number | undefined, k: number) => (v !== undefined && Number.isFinite(v) ? Math.round(v * k * 10) / 10 : v);
    s = { ...s, dropCm: by(s.dropCm, knee), breakCm: by(s.breakCm, back), buttonGapCm: by(s.buttonGapCm, back) };
  }
  if (s.kind === 'coat' && !m.waist_to_knee) throw new DraftError('Add your waist to knee measurement to make a coat.');
  // The arms are for the sleeves only: a vest (no sleeves) is drafted without them (fit-test walk, Nov 15).
  if (s.sleeve !== 'none' && !(m.arm_length && m.upper_arm)) throw new DraftError(`Add your arm length and upper arm measurements for the ${s.kind}'s sleeves.`);
  // A shoulder measured off a photo: the shoulder point moved out (or in) along the shoulder, so the armhole, and
  // the sleeve drafted to it, follow. Kept within what still sits on the body.
  if (s.shoulderCm && Number.isFinite(s.shoulderCm) && m.shoulder_length) {
    const by = Math.min(OUTER_SHOULDER.max, Math.max(OUTER_SHOULDER.min, s.shoulderCm));
    m = { ...m, shoulder_length: m.shoulder_length + by, ...(m.shoulder_width ? { shoulder_width: m.shoulder_width + 2 * by } : {}) };
    // Without a sleeve the armhole drops straight from the longer shoulder, as a boxy waistcoat's does, instead of
    // hooking back in under it to her own across back and front, which left the shoulder a flap that folded down
    // (Cat: "make sure the shoulder is long for that boxy shape", 2026-11-07).
    if (style.sleeve === 'none' && by > 0) m = { ...m, across_back: m.across_back + 2 * by, across_front: m.across_front + 2 * by };
  }
  const length = OUTER_LENGTHS[s.kind].includes(s.length) ? s.length : DEFAULT_OUTER[s.kind].length;
  // A fitted jacket needs its waist darts; only a roomier one can go boxy.
  // A raglan sleeve is cut off a one-piece front and back, so princess seams give way to darts.
  // An oversized one (In testing) is cut big and straight from the oversized top's block: no darts or seams
  // shaping it, its shoulders dropped past the body's (a raglan keeps its own), no pads, a plain sleeve,
  // and a wider lapel rolling lower, so it hangs open like a cape.
  const big = s.fit === 'oversized';
  if (big) s = { ...s, shaping: 'boxy', pads: 'none', sleeve: s.sleeve === 'raglan' || s.sleeve === 'none' ? s.sleeve : 'straight' };
  // Without sleeves (a waistcoat, In testing) there is no sleeve crown for a pad to hold out, so it has none, and
  // an oversized one keeps a set-in shoulder: a dropped shoulder with no sleeve buckles at the seam when sewn on
  // the form (All round quality, Nov 7). A photo moves its shoulder out instead (shoulderCm).
  const bare = s.sleeve === 'none';
  if (bare) s = { ...s, pads: 'none' };
  const shaping = s.shaping === 'boxy' && s.fit === 'fitted' ? 'darts' : s.shaping === 'princess' && s.sleeve === 'raglan' ? 'darts' : s.shaping;
  // Shoulder pads drafted in: each shoulder squared up so its point rises by the pad, which lengthens
  // the armhole; the sleeve is drafted to that armhole, so its crown rises with it.
  const pad = PAD_CM[s.kind][s.pads] ?? 0;
  // A zip front or a raglan sleeve has no lapel to roll: a notched collar becomes a stand collar.
  const collarKind: OuterCollar = lapelled(s.collar) && (s.front === 'zip' || s.sleeve === 'raglan') ? 'stand' : s.collar;
  s = { ...s, collar: collarKind };
  const rib = s.trim === 'rib';
  // The ease at the bust: measured off a photo, or the fit's own (an oversized one as a share of her bust).
  const ease = s.easeCm !== undefined && Number.isFinite(s.easeCm) ? Math.min(OUTER_EASE_MAX, Math.max(6, s.easeCm)) : outerEase(s.kind, s.fit, m.full_bust);
  const easeRange = big ? OVERSIZED.range : BUST_EASE_RANGE;
  // A wide sleeve (In testing). A set-in one widens by flattening its crown, but a dropped shoulder's crown is already
  // flat, so its width is all the armhole's length: there the armhole is cut lower to carry it.
  const wideSleeve = s.sleeveWidth === 'wide' && (s.sleeve === 'straight' || s.sleeve === 'raglan');
  const bodiceStyle: Partial<BodiceStyle> = {
    fit: s.fit,
    ...(wideSleeve && big && s.sleeve === 'straight' ? { armholeLower: WIDE_SLEEVE_ARMHOLE } : {}),
    neckline: 'crew',
    neck: OUTER_NECK,
    length: length === 'cropped' ? 'high_hip' : 'hip',
    darts: big ? 'none' : shaping === 'boxy' ? 'bust' : 'bust_waist',
    princess: shaping === 'princess' ? 'armhole' : 'none',
    outer: true,
    bustEase: Math.min(easeRange.max, ease),
    seamAllowance: s.seamAllowance,
    neckArmholeAllowance: 1,
    hemAllowance: s.hemAllowance,
    // Ease past what the block's own range allows (a very oversized cut) is let out as a toile correction would be.
    fitting: {
      ...s.fitting,
      ...(ease > easeRange.max ? { bustEase: (s.fitting?.bustEase ?? 0) + ease - easeRange.max } : {}),
      ...(s.flare === 'flared' && s.fit === 'fitted' && !rib ? { waistEase: (s.fitting?.waistEase ?? 0) - FLARED_CINCH } : {}),
      // (Straight sides: the hem the bust's width, or the hip plus room enough to go over a skirt.)
      ...(s.houseCut ? { straightRoom: HOUSE_HIP_ROOM } : {}),
    },
    shoulderPad: pad,
    closure: 'back_zip',
    collar: 'none',
    ...(s.sleeve === 'raglan' ? { sleeveCut: 'raglan' as const, sleeve: 'long' as const } : big && !bare ? { sleeveCut: 'drop' as const, sleeve: 'long' as const } : {}),
  };
  const base = draftBodice(m, bodiceStyle);
  const measuredDrop = s.dropCm !== undefined && Number.isFinite(s.dropCm) ? measuredOuterDrop(m, s.kind, s.dropCm) : undefined;
  const drop = Math.max(base.drop, measuredDrop ?? outerDrop(m, length) + (s.flare === 'flared' && length === 'long' && !rib ? FLARED_LONGER : 0));
  // A rib hem band stands in for the last of the length, where the shell is long enough to give it up.
  const extra = Math.max(0, drop - base.drop - (rib ? RIB.hem : 0));
  const flare = (FLARE_PER_40[s.flare] * extra) / 40;
  // A jacket without sleeves is a vest, on its pieces too (garments.ts outerWord). Only the names change.
  const KIND = s.kind === 'coat' ? 'Coat' : s.sleeve === 'none' ? 'Vest' : 'Jacket';
  const rename = (pc: Piece): Piece => ({
    ...pc,
    name: pc.name.replace(/^Bodice/, KIND),
    labels: pc.labels.map((l) => ({ ...l, text: l.text.replace(/^BODICE/, KIND.toUpperCase()) })),
  });
  // Flared (In testing): out from the waist, front pieces from the front's side waist, back from the back's.
  const flareG = s.flare === 'flared' && !rib ? FLARED_HEM[s.kind] : 0;
  const flareY = (pc: Piece) => (/back/i.test(pc.name) ? base.back.waistSide.y : base.front.waistSide.y);
  // One run from waist to hem for every piece, so seams sewn together flare alike.
  const flareL = base.front.hemSide.y + extra - base.front.waistSide.y;
  const prep = (pc: Piece) => {
    const long = extendPiece(/back/i.test(pc.name) ? backOnFold(pc) : pc, extra, flare);
    // Turned enough that each seam ends about FLARED_HEM out at the hem.
    return rename(flareG ? flareFromWaist(long, flareY(pc), Math.min(0.25, (1.6 * flareG) / Math.max(10, flareL))) : long);
  };
  let shell = base.pieces.map(prep);
  const [bf0, bb0] = blockOf(base);
  let block: [Piece, Piece] = [prep(bf0), prep(bb0)];
  // The SS27 vest's sides run in one straight line, underarm to hem (straightSides.ts).
  const shellFront = shell.findIndex((pc) => /front$/i.test(pc.name));
  const shellBack = shell.findIndex((pc) => /back$/i.test(pc.name));
  if (s.houseCut && shell.length === 2 && shellFront >= 0 && shellBack >= 0) {
    const [f, b] = straightSidePair(shell[shellFront], shell[shellBack]);
    shell = shell.map((pc, i) => (i === shellFront ? f : i === shellBack ? b : pc));
    block = straightSidePair(block[0], block[1]);
  }

  // (A house cut's stand is the button's own width, the tailor's rule: 2 cm left 5 mm past a 3 cm button.)
  const ext = s.houseCut && s.front === 'single' && s.buttonSizeCm ? Math.max(OUTER_EXTENSION[s.kind][s.front], s.buttonSizeCm) : OUTER_EXTENSION[s.kind][s.front];
  const foot = Math.max(...block[0].outline.points(4).filter((q) => Math.abs(q.x) < 1e-6).map((q) => q.y));
  const neckY = block[0].outline.start.y;
  const apexY = base.front.apex.y;
  const waistY = base.front.waistCentre.y;
  const measuredBreak = s.breakCm !== undefined && Number.isFinite(s.breakCm) && s.front !== 'zip' ? neckY + Math.min(waistY - neckY + 4, Math.max(lapelled(s.collar) ? 10 : 1.5, s.breakCm)) : undefined;
  // (Under a chest seam the first button sits just below it, as in Cat's SS27 vest picture; the seam is kept clear of the
  // underarm as chestSeam does, so the button follows it.)
  const seamY0 = s.yokeCm !== undefined && Number.isFinite(s.yokeCm) ? neckY + Math.min(CHEST_SEAM_RANGE.max, Math.max(CHEST_SEAM_RANGE.min, s.yokeCm)) : undefined;
  // (A house cut's seam runs a centimetre above the underarm on everyone, where Cat placed it on the sample body: by a
  // fixed or a scaled distance from the neck it dropped below the underarm on long backs, Nov 11.)
  const seamY = seamY0 === undefined ? undefined : s.houseCut ? clearOfUnderarm(block[0], underarmOf(block[0])) : clearOfUnderarm(block[0], seamY0);
  const houseBreak = s.houseCut && seamY !== undefined && lapelled(s.collar) && s.front === 'single';
  const breakY = houseBreak
    ? seamY! - HOUSE_BREAK_ABOVE_SEAM
    : measuredBreak !== undefined
    ? measuredBreak
    : plunges(s)
    ? waistY - 1.5
    : highLapel(s)
      ? neckY + HIGH_LAPEL.breakBelowNeck
    : lapelled(s.collar)
      ? s.front === 'double'
        ? // (A double-breasted lapel breaks at the upper button that fastens, 4 cm above the waist, as a classic 6x2
          // does, rising from there to its peak at the shoulder: breaking above the bust, it was short and lay almost flat
          // across the chest, Cat Nov 10.)
          waistY - 4
        : mensStance(s)
          ? waistY - MENS_STANCE.aboveWaist
          : apexY + (big ? OVERSIZED_LAPEL.lower : 2)
      : neckY + (s.collar === 'stand' || s.collar === 'funnel' ? 2 : 1.8);
  const lastY = s.kind === 'coat' ? Math.min(foot - 15, waistY + (m.waist_to_hip ?? 20) + 12) : foot - (length === 'cropped' ? 3.5 : 9);
  // A cutaway front curves back from below the last button, so the buttons stop above it.
  const cutTop = s.cutawayCm ? foot - Math.min(s.cutawayCm, foot - breakY - 18) - 4 - OUTER_BUTTON[s.kind] / 2 : Infinity;
  // (A house cut's top button sits the same distance under the seam on everyone: its own half width and 1.3 cm.)
  const firstButton = houseBreak
    ? seamY! + (s.buttonSizeCm ?? OUTER_BUTTON[s.kind]) / 2 + 1.3
    : seamY !== undefined && seamY + 2 > breakY && seamY < breakY + 8 ? seamY + 2 : breakY;
  const buttons = buttonsFor(s, ext, firstButton, Math.max(firstButton + 12, Math.min(lastY, cutTop)));

  const fronts: Piece[] = [];
  const facings: Piece[] = [];
  const linings: Piece[] = [];
  let opening: FrontOpening | undefined;
  for (const pc of shell) {
    if (!/front/i.test(pc.name)) continue;
    if (pc.fold) {
      opening = openFront(pc, s, ext, buttons, breakY);
      const r = cutawayOf(s, foot, buttons);
      if (r) {
        const cut = cutAway(ringOf(opening.piece.outline, 24), ext, foot, r);
        opening = { ...opening, piece: { ...opening.piece, outline: pathOf(cut), meta: { ...opening.piece.meta, cutaway: { up: r, along: r1(cut.along) } } } };
      }
      fronts.push(opening.piece);
    } else fronts.push(pc);
  }
  if (!opening) throw new DraftError('The front could not be opened for buttons.');
  let backs = shell.filter((pc) => /back/i.test(pc.name));

  // The front facing, and the front lining: the opened front either side of the facing line.
  const fr = ringOf(opening.piece.outline, 12);
  const toSeam = opening.facing.pts.length === 0;
  const facingRing = toSeam ? fr : clipRing(fr, opening.facing.g, true, 'lining', opening.facing.pts);
  const facingPiece = cutFrom(opening.piece, facingRing, 'Front facing', {
    kind: 'facing',
    fabric: 'Self + interfacing',
    cut: 'Cut 2 (1 pair)',
    allowances: { ...opening.piece.allowances, lining: s.seamAllowance },
  });
  facings.push(facingPiece);
  const backNeck = taggedLength(backs.find((pc) => pc.fold)?.outline ?? backs[0].outline, 'neck');
  const sa = s.seamAllowance;
  // The centre back vent, longer on a longer garment: from 12 cm on a hip jacket to 45 cm on a long coat.
  let vent: OuterDraft['vent'];
  if (s.vent === 'centre' && length !== 'cropped' && !rib) {
    const width = VENT_WIDTH[s.kind];
    backs = backs.map((pc) => {
      if (!pc.fold) return pc;
      const backFoot = Math.max(...pc.outline.points(4).map((q) => q.y));
      const most = Math.min(45, Math.max(12, (backFoot - waistY) * 0.8));
      const top = r1(backFoot - Math.min(most, Math.max(12, s.ventCm ?? Math.min(45, Math.max(12, (backFoot - waistY) * 0.6)))));
      vent = { top, width, length: r1(backFoot - top) };
      return ventBack(pc, top, width);
    });
  }
  const collar =
    lapelled(s.collar)
      ? [notchedCollar(opening.piece, backNeck, opening.frontNeck, s)]
      : s.collar === 'stand' || s.collar === 'funnel'
        ? collarPieces(s.collar === 'funnel' ? 'funnel' : 'mandarin', block[0], block[1], { back: backNeck, front: opening.frontNeck, ext, closure: 'front_buttons', sa })
        : s.collar === 'hood'
          ? [hoodPiece(backNeck + opening.frontNeck, s.kind, sa)]
          : [];
  // A collarless back neck is finished with a facing; under a collar the lining runs up to the neck.
  for (const pc of fronts) {
    if (pc === opening.piece) {
      // The centre panel of a princess front is all facing: nothing left to line.
      if (toSeam) continue;
      const lr = clipRing(fr, opening.facing.g, false, 'lining', opening.facing.pts);
      linings.push(cutFrom(pc, lr, 'Front lining', { kind: 'lining', fabric: 'Lining', cut: 'Cut 2 (1 pair)', allowances: { ...pc.allowances, lining: sa, hem: 1.5 } }));
    } else linings.push(cutFrom(pc, ringOf(pc.outline, 12), `${pc.name.replace(KIND, '').trim()} lining`.replace(/^./, (c) => c.toUpperCase()), { kind: 'lining', fabric: 'Lining', allowances: { ...pc.allowances, hem: 1.5 } }));
  }
  for (const pc of backs) {
    if (pc.meta.vent && vent) linings.push(ventLining(pc, vent.top, vent.width, 1.5));
    else if (pc.fold) linings.push(backLining(pc, 1.5));
    else linings.push(cutFrom(pc, ringOf(pc.outline, 12), `${pc.name.replace(KIND, '').trim()} lining`.replace(/^./, (c) => c.toUpperCase()), { kind: 'lining', fabric: 'Lining', allowances: { ...pc.allowances, hem: 1.5 } }));
  }

  const sleeveStyle = {
    length: 'long' as const,
    shape: s.sleeve === 'raglan' || s.sleeve === 'none' ? ('straight' as const) : s.sleeve,
    fit: s.fit,
    outer: s.kind,
    // A man's jacket sleeve stops at the wrist bone, so the shirt cuff shows.
    ...(s.fitting?.flatFront && s.kind === 'jacket' ? { shorter: MENS_POINTS.sleeveShorter } : {}),
    unpadded: pad === 0,
    // Wide only on a straight or raglan sleeve: a tailored or elbow-dart sleeve tapers to the wrist, which is the point of it.
    ...(wideSleeve ? { wide: true } : {}),
    seamAllowance: sa,
    armholeAllowance: 1,
    hemAllowance: rib ? 1 : 4,
  };
  // A vest drafts a sleeve it never cuts (the draft's shape needs one); without measured arms it is drafted to stand-in
  // arms, since nothing the vest prints comes from it (testerPieces.test.ts checks the pieces don't change with them).
  const armsFor = s.sleeve === 'none' && !(m.arm_length && m.upper_arm) ? { ...m, arm_length: m.arm_length ?? Math.round((m.nape_to_waist ?? 41) * 1.45), upper_arm: m.upper_arm ?? Math.round(m.full_bust * 0.31) } : m;
  let sleeve = draftSleeve(base, armsFor, sleeveStyle);
  // Rib cuffs: the sleeve stops a cuff's depth short, and ends in a band the sleeve blouses over a little.
  if (rib) {
    const shorter = draftSleeve(base, armsFor, { ...sleeveStyle, lengthCm: Math.max(sleeve.length.min, sleeve.lengthCm - RIB.cuff) });
    const round = r1(shorter.hemCm * RIB.draw);
    sleeve = { ...shorter, hemCm: round, gathers: { hem: r1(shorter.hemCm - round) }, cuff: { kind: 'elastic', depth: RIB.cuff, round } };
  }
  const sleevePieces = sleeve.pieces.map((pc) => ({ ...pc, labels: pc.labels }));
  const sleeveLining = sleeve.pieces.map((pc) => ({
    ...pc,
    name: `${pc.name} lining`,
    kind: 'lining' as const,
    fabric: 'Lining',
    labels: pc.labels.map((l) => (/SLEEVE$/.test(l.text) ? { ...l, text: `${l.text} LINING` } : l)),
    allowances: { ...pc.allowances, hem: 1.5 },
    meta: { ...pc.meta },
  }));

  // Pockets just below the waist, on the widest front piece at that level (the side front, with
  // princess seams), clear of the buttons and the seams.
  let pocketPieces: Piece[] = [];
  let pocket: OuterDraft['pocket'];
  if (s.pockets !== 'none') {
    // A flap pocket sits where a welt would, its opening two narrow jets.
    const flapped = s.pockets === 'flap';
    const welt = s.pockets === 'welt' || flapped;
    let w = welt ? (s.kind === 'coat' ? 16 : 14) + (flapped ? 1 : 0) : s.kind === 'coat' ? 18 : 15;
    // A patch pocket on a short jacket is shallower, so its top sits no higher than 2 cm above the waist.
    const h = flapped ? 2 * FLAP.jet : welt ? (s.kind === 'coat' ? 3 : 2.5) : s.kind === 'coat' ? 19 : length === 'cropped' ? 12 : Math.max(12, Math.min(16, foot - 4 - (waistY - 2)));
    const lowest = flapped ? foot - FLAP.depth[s.kind] - 6 : welt ? foot - 8 : foot - h - 4;
    const y = s.pocketAt
      ? Math.max(waistY - 4, Math.min(lowest, s.pocketAt.y))
      : welt
        ? Math.min(waistY + (m.waist_to_hip ?? 20) * (s.kind === 'coat' ? 0.5 : 0.4) + (s.houseCut ? HOUSE_POCKETS_LOWER : 0), lowest)
        : Math.min(waistY + (m.waist_to_hip ?? 20) * 0.35, foot - h - 4);
    const carrier = fronts.reduce((best, pc) => {
      const [lo, hi] = spanAt(pc, y + h / 2);
      const [blo, bhi] = spanAt(best, y + h / 2);
      return hi - Math.max(lo, ext + 2) > bhi - Math.max(blo, ext + 2) ? pc : best;
    });
    const [lo, hi] = spanAt(carrier, y + h / 2);
    const from = Math.max(lo + 1.5, ext + 2);
    // The pocket fits its panel: a welt on the side front of a princess-seamed coat is narrowed, never
    // less than 11 cm, so it stays 2 cm clear of the side seam. (Fable fit check of the SS27 looks, 2026-10-29.)
    w = r1(Math.max(Math.min(w, 11), Math.min(w, hi - from - 2)));
    const x = Math.max(from, Math.min(hi - w - 2, s.pocketAt ? s.pocketAt.x - w / 2 : (from + hi) / 2 - w / 2));
    pocket = { x, y, w, h, kind: flapped ? 'flap' : welt ? 'welt' : 'patch' };
    // (The bag ends above the hem's turn-up, never shorter than 10 cm: on a long vest with its pockets low, the full bag
    // hung into the turn-up on half the bodies and to the hem's fold on a few. Fable check of Look 02, Nov 11.)
    const bagDepth = Math.max(10, Math.min(s.kind === 'coat' ? 22 : 17, r1(foot - s.hemAllowance - 1.5 - (y + h))));
    pocketPieces = flapped ? flapPieces(w, s.kind, bagDepth, sa) : welt ? weltPieces(w, h, bagDepth, sa) : [patchPocket(w, h, sa)];
    const i = fronts.indexOf(carrier);
    // A flap's outline is marked below its opening, where it hangs.
    const D = FLAP.depth[s.kind];
    const flapLine = flapped ? [new Path(p(x, y + h / 2)).line(p(x, y + h / 2 + D)).line(p(x + w, y + h / 2 + D)).line(p(x + w, y + h / 2))] : [];
    fronts[i] = {
      ...carrier,
      lines: [...carrier.lines, new Path(p(x, y)).line(p(x, y + h)).line(p(x + w, y + h)).line(p(x + w, y)).line(p(x, y)), ...flapLine],
      labels: [...carrier.labels, { at: p(x + w / 2, welt ? y - 0.8 : y + 1.2), text: flapped ? 'FLAP POCKET' : welt ? 'WELT POCKET' : 'POCKET', size: 0.5 }],
    };
  }
  // A chest welt pocket on the left front, clear of the lapel.
  let chest: ChestPlace | undefined;
  if (s.chest === 'welt') {
    const c = chestWelt(fronts, { kind: s.kind, ext, lapel: opening.lapel?.worn, sa });
    if (c) {
      fronts.splice(0, fronts.length, ...c.fronts);
      pocketPieces = [...pocketPieces, ...c.pieces];
      chest = c.place;
    }
  }

  const backPiece = backs.find((pc) => pc.fold) ?? backs[0];
  const shellHem = r1(2 * shell.reduce((t, pc) => t + taggedLength(pc.outline, 'hem'), 0));
  // The rib bands: one hem band cut on the fold, and a cuff for each sleeve.
  const bands = rib ? [ribBand('Hem band', shellHem, RIB.hem, sa, 'Cut 1 on fold', true), ...(bare ? [] : [ribBand('Cuff band', sleeve.hemCm / RIB.draw, RIB.cuff, sa, 'Cut 2', false)])] : [];
  // A seam across the chest (In testing): the front and back each cut in two along it.
  const yoke = seamY !== undefined && fronts.length === 1 && backs.length === 1 ? chestSeam(fronts[0], backs[0], seamY) : undefined;
  const shellParts = yoke ? yoke.pieces : [...fronts, ...backs];
  // The lining's lower edges are bagged to the hem (and sleeve hems) LINING_JUMP_SEW from their edge, not turned up:
  // the vest lining read "HEM · 1.5 CM ALLOWANCE" and a tester might hem it (pretend tester DM walk, Nov 19).
  const bagged = (pc: Piece): Piece => ({ ...pc, meta: { ...pc.meta, hemLabel: rib ? 'JOINS THE BAND' : 'JOINS THE HEM ALLOWANCE', hemSewCm: LINING_JUMP_SEW } });
  const pieces = [...shellParts, ...(bare ? [] : sleevePieces), ...collar, ...bands, ...facings, ...pocketPieces, ...linings.map(bagged), ...(bare ? [] : sleeveLining.map(bagged))];
  const finishedHem = rib ? r1(shellHem * RIB.draw) : shellHem;
  const cbTop = backPiece.outline.points(4).filter((q) => Math.abs(q.x) < 1e-6).reduce((mn, q) => Math.min(mn, q.y), Infinity);
  const cbFoot = backPiece.outline.points(4).filter((q) => Math.abs(q.x) < 1e-6).reduce((mx, q) => Math.max(mx, q.y), -Infinity);
  return {
    kind: s.kind,
    base,
    sleeve,
    ...(bare ? { sleeveless: true as const } : {}),
    pieces,
    ...(yoke ? { chestSeam: { whole: [fronts[0], backs[0]] as [Piece, Piece], front: yoke.front, back: yoke.back } } : {}),
    block,
    ext,
    buttons,
    ...(s.fitting?.flatFront ? { lapsLeft: true } : {}),
    ...(mensStance(s) ? { tapedRoll: true } : {}),
    lapel: opening.lapel,
    ...(opening.piece.meta.cutaway ? { cutaway: opening.piece.meta.cutaway as { up: number; along: number } } : {}),
    pocket,
    ...(chest ? { chest } : {}),
    pads: pad,
    vent,
    ...(rib ? { rib: { hem: RIB.hem, cuff: RIB.cuff } } : {}),
    ...(s.collar === 'hood' ? { hood: { height: collar[0].meta.height as number, depth: collar[0].meta.depth as number } } : {}),
    finishedBust: base.finishedBust,
    finishedWaist: base.finishedWaist,
    finishedHem,
    drop: r1(drop),
    lengthCm: r1(cbFoot - cbTop),
    // (Sleeveless, a waistcoat: the armhole is its edge, cut to the vest, with no sleeve it must be long enough to take,
    // so the block's armhole-length nudge, which showed on the Look 02 vest for every body, doesn't apply. Nov 11.)
    warnings: [...(bare ? base.warnings.filter((w) => !/^armhole .* could not reach/.test(w)) : base.warnings), ...sleeve.warnings],
  };
}
