// Closures and collars for the bodice. A front button opening adds an extension and a facing to the
// front and puts the back on the fold; collars are drafted to the neckline as sewn, so a collar's neck
// edge is the bodice's neckline to the millimetre.
import { P, Path, add, len, lerp, mul, p, sub, unit } from './geometry';
import { Ring, pathOf, ringOf, roundCorner } from './manipulate';
import { facing } from './finishing';
import { DraftPoint, Piece } from './piece';

export type Closure = 'back_zip' | 'front_buttons' | 'wrap';
export type Collar = 'none' | 'peter_pan' | 'mandarin' | 'mock' | 'funnel' | 'shirt' | 'bow' | 'ruffle' | 'cape' | 'polo';
/** The collars that are a single band standing up from the neck, sewn and finished like a mandarin. */
type BandCollar = 'mandarin' | 'mock' | 'funnel';
export const isBandCollar = (c: Collar | undefined): c is BandCollar => c === 'mandarin' || c === 'mock' || c === 'funnel';
/**
 * Each band's finished height and how far its neck edge rises toward the front, in cm. A mandarin and a
 * mock neck rise, so their top edge is shorter than the neck and hugs it; a funnel's neck edge drops,
 * so its top edge is longer and stands a little away from the neck.
 */
export const BANDS: Record<BandCollar, { height: number; rise: number }> = {
  mandarin: { height: 3.5, rise: 1.2 },
  mock: { height: 6, rise: 1.4 },
  funnel: { height: 7, rise: -1.2 },
};

/** A pussy bow: a bias strip folded to `width` cm along the neck, running on `tie` cm past the centre
 * front into a tie, in two halves meeting at the zip. */
export const BOW = { width: 4, tie: 55, slant: 4 };
/** A ruffle round the neckline: a straight strip folded along its length to `width` cm, cut `ratio` times
 * the neckline and gathered into the neckline seam, under the binding, facing or lining. */
export const RUFFLE = { width: 4, ratio: 2 };
/**
 * An open polo collar (In testing, Cat 2026-11-02, from her SS27 picture): a one-piece collar with a
 * little roll and pointed ends, on a crew neck with a faced slit at the centre front and no buttons,
 * so the slit falls open into a V. `slit` is the slit's depth below the centre front neck, `width` the
 * collar's depth at the centre back, `spring` how far its neck edge curves down (the roll).
 */
export const POLO = { slit: 11, width: 6.5, spring: 2.6, facingIn: 6 };

/** The necklines a cape goes round: those that ring the neck and sit on the shoulders. In testing. */
export const CAPE_NECKS = ['crew', 'scoop', 'boat', 'square'] as const;

/**
 * How long a cape is from the neck seam, out over the shoulder to just above the elbow: the shoulder,
 * then a little over half the arm (the elbow sits about 0.57 of the way down it). Without an arm length,
 * the elbow is taken at the waist, where it hangs.
 */
export function capeDepth(m: { shoulder_length: number; arm_length?: number; nape_to_waist?: number }): number {
  const arm = m.arm_length ?? 1.35 * (m.nape_to_waist ?? 42);
  return Math.round((m.shoulder_length + 0.57 * arm - 2) * 10) / 10;
}
/** The necklines a ruffle goes round: those that ring the neck. */
export const RUFFLE_NECKS = ['crew', 'scoop', 'v', 'square', 'boat'] as const;
/** The collars that finish the neck themselves, with no facing or binding there: the bands and the bow. */
export const finishesNeck = (c: Collar | undefined) => isBandCollar(c) || c === 'shirt' || c === 'bow';

/** Button size and the extension beyond the centre front that carries it, in cm. */
export const BUTTON_CM = 1.5;
export const EXTENSION_CM = 1.5;
/** How far the front facing reaches in from the centre front, and along the shoulder. */
const FACING_IN = 6.5;
const FACING_SHOULDER = 4;

const polyLen = (pts: P[]) => pts.slice(1).reduce((s, q, i) => s + len(sub(q, pts[i])), 0);
const runOf = (r: Ring, tag: string): [number, number] | undefined => {
  const n = r.tags.length;
  for (let i = 0; i < n; i++) {
    if (r.tags[i] !== tag || r.tags[(i - 1 + n) % n] === tag) continue;
    let j = i;
    while (r.tags[(j + 1) % n] === tag && j - i < n) j++;
    return [i, j];
  }
  return undefined;
};

export interface Buttons {
  count: number;
  /** Down the centre front, from the top. */
  at: number[];
  sizeCm: number;
}

/** Where the buttons go: the first just below the neck (or below the collar band), one level with the
 * bust point, the last a little above the waist or hem, about 8 cm apart. */
export function buttonPlaces(top: number, bottom: number, banded: boolean, waistLength: boolean, bust?: number, houseShirt = false, lowest = Infinity): Buttons {
  const first = top + (banded ? 6 : 1.6);
  // (A dress cut in one stops its buttons higher than a shirt does: see shiftLastButton.)
  const last = Math.min(bottom - (waistLength ? 2 : 8), lowest);
  const even = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  let at: number[];
  if (houseShirt && banded && bust !== undefined && bust > top + 10 && bust < last - 4) {
    // The house shirt spaces its buttons evenly all the way down from the collar band's own button, one still level with
    // the bust point: the gap under the collar was up to 4.6 cm more than the rest (Fable cut review, 2026-11-11).
    const above = Math.max(1, Math.round((bust - top) / 8.5));
    const gap = (bust - top) / above;
    at = [...even(top, bust, above).slice(1), ...even(bust, last, Math.max(1, Math.round((last - bust) / gap))).slice(1)];
  } else if (bust !== undefined && bust > first + 4 && bust < last - 4) {
    // One button sits level with the bust point, where a front gapes first; the rest space out from it.
    at = [...even(first, bust, Math.max(1, Math.round((bust - first) / 8))), ...even(bust, last, Math.max(1, Math.round((last - bust) / 8))).slice(1)];
  } else {
    at = even(first, last, Math.max(2, Math.round((last - first) / 8)));
  }
  at = at.map((y) => Math.round(y * 10) / 10);
  return { count: at.length, at, sizeCm: BUTTON_CM };
}

/** The front opened at the centre front: the fold becomes an extension, buttonholes on it. */
export function openFront(pc: Piece, buttons?: Buttons): Piece {
  const r = ringOf(pc.outline);
  const n = r.tags.length;
  const fi = r.tags.indexOf('fold');
  if (fi < 0) return pc;
  // The fold runs from the foot of the centre front up to the neck (the outline's start).
  const foot = r.pts[fi];
  const neck = r.pts[(fi + 1) % n];
  const bottomTag = r.tags[(fi - 1 + n) % n];
  const pts = [...r.pts.slice(0, fi + 1), p(-EXTENSION_CM, foot.y), p(-EXTENSION_CM, neck.y)];
  const tags = [...r.tags.slice(0, fi), 'opening-hem', 'opening', 'opening-neck'];
  const lines = [...pc.lines];
  const labels = pc.labels.map((l) => (l.text === pc.cut ? { ...l, text: 'Cut 2 (1 pair)' } : l));
  // The centre front line, which the buttons sit on.
  lines.push(new Path(p(0, neck.y + 0.5)).line(p(0, foot.y - 0.5)));
  labels.push({ at: p(0.7, (neck.y + foot.y) / 2 + 6), text: 'CENTRE FRONT', size: 0.6, rotate: 90 });
  for (const y of buttons?.at ?? []) lines.push(new Path(p(-0.3, y)).line(p(BUTTON_CM, y)));
  if (buttons?.at.length) labels.push({ at: p(BUTTON_CM + 2.6, buttons.at[0] + 0.25), text: 'BUTTONHOLE', size: 0.5 });
  return {
    ...pc,
    outline: pathOf({ pts, tags }),
    lines,
    labels,
    fold: undefined,
    cut: 'Cut 2 (1 pair)',
    allowances: { ...pc.allowances, opening: 1, 'opening-neck': pc.allowances.neck ?? pc.seamAllowance, 'opening-hem': pc.allowances[bottomTag] ?? pc.seamAllowance },
    meta: { ...pc.meta, buttons: buttons?.at, pointedAtCentre: undefined },
  };
}

/** The back with no zip: cut on the fold at the centre back. */
export function backOnFold(pc: Piece): Piece {
  const r = ringOf(pc.outline);
  if (!r.tags.includes('centre')) return pc;
  const tags = r.tags.map((t) => (t === 'centre' ? 'fold' : t));
  // (A box pleat under a yoke puts the fold that far beyond the centre back: see boxPleated in seams.ts.)
  const cx = -((pc.meta.boxPleat as number | undefined) ?? 0);
  const ys = r.pts.filter((q) => Math.abs(q.x - cx) < 1e-6).map((q) => q.y);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const cut = 'Cut 1 on fold';
  return {
    ...pc,
    outline: pathOf({ pts: r.pts, tags }),
    fold: [p(cx, top + 2), p(cx, bottom - 2)],
    notches: pc.notches.filter(([q, d]) => !(Math.abs(q.x) < 1e-6 && d.x < 0)),
    labels: pc.labels.filter((l) => l.text !== 'ZIP ENDS').map((l) => (l.text === pc.cut ? { ...l, text: cut } : l)),
    cut,
    allowances: { ...pc.allowances, fold: 0 },
  };
}

/**
 * The front facing for a button opening: the extension and the centre front, 6.5 cm in, up round the
 * neckline and 4 cm along the shoulder. Cut from the front as sewn (any neck or shoulder dart closed).
 */
export function frontFacing(opened: Piece): Piece {
  const r = ringOf(opened.outline);
  const n = r.pts.length;
  const sh = runOf(r, 'shoulder')!;
  const hps = r.pts[sh[0]];
  const along = Math.min(FACING_SHOULDER, len(sub(r.pts[sh[1] + 1], hps)) * 0.5);
  const s4 = add(hps, mul(unit(sub(r.pts[sh[1] + 1], hps)), along));
  const iOpen = r.tags.indexOf('opening-hem');
  // The outline from the shoulder back round the neck to the centre front, then the extension.
  const top: P[] = [s4, ...r.pts.slice(0, sh[0] + 1).reverse()];
  const topTags = ['shoulder', ...r.tags.slice(0, sh[0]).reverse()];
  const ext = [r.pts[(iOpen + 2) % n], r.pts[iOpen + 1], r.pts[iOpen]];
  // Back along the bottom edge from the centre front until 6.5 cm in.
  const bottom: P[] = [];
  const bottomTags: string[] = [];
  for (let i = iOpen; i > 0; i--) {
    const a = r.pts[i];
    const b = r.pts[i - 1];
    if (b.x >= FACING_IN) {
      bottom.push(lerp(a, b, (FACING_IN - a.x) / (b.x - a.x || 1)));
      bottomTags.push(r.tags[i - 1]);
      break;
    }
    bottom.push(b);
    bottomTags.push(r.tags[i - 1]);
  }
  const b6 = bottom[bottom.length - 1];
  // The inner edge: straight up, then curving out to meet the shoulder square, so the cutting line's
  // mitre at the shoulder stays a seam allowance from the corner instead of running out in a spike.
  const m = p(FACING_IN, Math.min(b6.y - 2, r.pts[0].y + 4));
  const inner: P[] = [];
  const uSh = unit(sub(r.pts[sh[1] + 1], hps));
  const inward = p(-uSh.y, uSh.x).y > 0 ? p(-uSh.y, uSh.x) : p(uSh.y, -uSh.x);
  const c = add(s4, mul(inward, Math.max(2, Math.min(5, (m.y - s4.y) * 0.5))));
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    inner.push(p((1 - t) ** 2 * m.x + 2 * (1 - t) * t * c.x + t * t * s4.x, (1 - t) ** 2 * m.y + 2 * (1 - t) * t * c.y + t * t * s4.y));
  }
  const pts = [...top, ...ext, ...bottom, m, ...inner.slice(0, -1)];
  // One 'facing' tag per inner-edge point, and one more for the edge that closes the ring back to the shoulder.
  const tags = [...topTags, 'opening-neck', 'opening', 'opening-hem', ...bottomTags, ...Array(inner.length + 1).fill('facing')];
  // The ring ran neck-first from the centre front; here the extension edges follow the neck.
  tags[topTags.length - 1] = topTags[topTags.length - 1];
  const outline = pathOf({ pts, tags: tags.slice(0, pts.length) });
  const cut = 'Cut 2 (1 pair)';
  const mid = p(FACING_IN * 0.45, (r.pts[0].y + b6.y) / 2);
  return {
    name: 'Front facing',
    kind: 'facing',
    outline,
    lines: [],
    grain: [p(FACING_IN * 0.3, mid.y - 6), p(FACING_IN * 0.3, mid.y + 6)],
    notches: [],
    labels: [
      { at: mid, text: 'FRONT FACING', size: 0.8, rotate: 90 },
      { at: add(mid, p(-1.1, 0)), text: cut, size: 0.55, rotate: 90 },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: opened.seamAllowance,
    allowances: { ...opened.allowances, facing: 0 },
    meta: { shoulderAlong: along },
  };
}

/** The back neck facing for a button opening, cut on the fold: as deep as the front facing runs along
 * the shoulder plus the back's 1 cm of shoulder ease, so the two meet at the shoulder seam (on a boat or
 * square neck the shoulder is short, and the front facing stops halfway along it). */
export const backNeckFacing = (backFold: Piece, front?: Piece) =>
  facing(backFold, 'neck', Math.min(5, ((front?.meta.shoulderAlong as number | undefined) ?? FACING_SHOULDER) + 1), 'Back neck facing');

// ---- collars ---------------------------------------------------------------------------------

interface CollarIn {
  /** Half the neckline as sewn: back neck and front neck, centre back to centre front. */
  back: number;
  front: number;
  /** The extension the collar runs on over, for a band on a button front (0 otherwise). */
  ext: number;
  closure: Closure;
  sa: number;
  /** A shirt collar with long points (the house shirt cut). */
  point?: 'long';
}

/** A polyline with the corner at index `k` rounded: points within `reach` of it are eased onto a smooth
 * curve by averaging each with its neighbours, the two ends of the reach and the ends of the line fixed. */
function smoothJoin(pts: P[], k: number, reach: number): P[] {
  const out = pts.map((q) => p(q.x, q.y));
  const near = (i: number) => len(sub(pts[i], pts[k])) < reach;
  for (let pass = 0; pass < 6; pass++) {
    const prev = out.map((q) => p(q.x, q.y));
    for (let i = 1; i < out.length - 1; i++) {
      if (!near(i)) continue;
      out[i] = p((prev[i - 1].x + 2 * prev[i].x + prev[i + 1].x) / 4, (prev[i - 1].y + 2 * prev[i].y + prev[i + 1].y) / 4);
    }
  }
  return out;
}

/** A neck curve x along, y up (negative), stretched until its length is exactly `L`. */
function neckCurve(L: number, y: (t: number) => number): P[] {
  let k = L;
  let pts: P[] = [];
  for (let it = 0; it < 30; it++) {
    pts = Array.from({ length: 41 }, (_, i) => p((k * i) / 40, y(i / 40)));
    const got = polyLen(pts);
    if (Math.abs(got - L) < 1e-4) break;
    k *= L / got;
  }
  return pts;
}
const upNormal = (pts: P[], i: number) => {
  const t = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
  return p(t.y, -t.x);
};
/** The point `s` cm along a polyline, as an index into a resampled copy. */
function pointAt(pts: P[], s: number): P {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = len(sub(pts[i], pts[i - 1]));
    if (acc + l >= s) return lerp(pts[i - 1], pts[i], l ? (s - acc) / l : 0);
    acc += l;
  }
  return pts[pts.length - 1];
}
const notchAt = (pts: P[], s: number): [P, P] => {
  const q = pointAt(pts, s);
  // Read along the edge from just before the point: at the very end there is nothing after it, and the notch had no
  // direction, so it printed as nothing (notch sweep, Dec 6).
  const t = unit(sub(pointAt(pts, s + 0.05), pointAt(pts, Math.max(0, s - 0.05))));
  return [q, p(-t.y, t.x)];
};

/**
 * A band collar standing up from the neck: a mandarin, or a shirt collar's stand. It curves up toward
 * the front so it hugs the neck. On a button front it runs on over the extension, folded at the centre
 * back; with a back zip it is folded at the centre front and its ends go into the zip.
 */
export function band(c: CollarIn, name: string, height: number, rise: number): { piece: Piece; neck: P[]; top: P[]; cfAt: number } {
  const buttons = c.closure === 'front_buttons';
  const L = c.back + c.front + c.ext;
  // Centre back at x = 0. The band laid flat is an arc round the neck, its ends rising from the middle
  // (flat where it is folded), so the top edge comes out shorter than the neck edge and hugs the neck:
  // from the centre back on a button front, from the centre front with a back zip.
  const neck = neckCurve(L, buttons ? (t) => -rise * t * t : (t) => -rise * (1 - t) ** 2);
  const top = neck.map((q, i) => add(q, mul(upNormal(neck, i), height)));
  const m = neck.length - 1;
  // Closed outline: the neck edge to the front, up the front end, back along the top, and down the
  // centre back to the start. On a button front the front end is rounded over the button.
  let pts: P[];
  let tags: string[];
  if (buttons) {
    const k = Math.max(1, Math.round(m * 0.06));
    const curve = roundCorner([neck[m], top[m], top[m - k]], 1, Math.min(1.4, height * 0.45)).slice(1, -1);
    const back = top.slice(0, m - k + 1).reverse();
    pts = [...neck, ...curve, ...back];
    tags = [...neck.slice(1).map(() => 'neck'), ...curve.map(() => 'collar'), ...back.slice(1).map(() => 'collar'), 'collar', 'fold'];
    tags = tags.slice(0, pts.length - 1).concat('fold');
  } else {
    const back = [...top].reverse();
    pts = [...neck, ...back];
    tags = [...neck.slice(1).map(() => 'neck'), 'fold', ...back.slice(1).map(() => 'collar'), 'centre'];
  }
  const outline = pathOf({ pts, tags });
  const cfAt = c.back + c.front;
  const cut = 'Cut 2 on fold';
  const foldAt: [P, P] = buttons ? [p(0, -height + 0.6), p(0, -0.6)] : [add(neck[m], mul(upNormal(neck, m), height - 0.6)), add(neck[m], mul(upNormal(neck, m), 0.6))];
  const mid = lerp(neck[Math.round(m * 0.45)], top[Math.round(m * 0.45)], 0.5);
  const piece: Piece = {
    name,
    kind: 'collar',
    outline,
    lines: [],
    grain: [add(mid, p(-3, 0)), add(mid, p(3, 0))],
    fold: foldAt,
    notches: [notchAt(neck, c.back), ...(buttons ? [notchAt(neck, cfAt)] : [])],
    labels: [
      { at: add(mid, p(0, -0.2)), text: name.toUpperCase(), size: 0.7 },
      { at: add(mid, p(0, 0.75)), text: cut, size: 0.5 },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: c.sa,
    allowances: { neck: 1, collar: 1, centre: c.sa, fold: 0, stand: 1 },
    meta: { collarTo: c.ext ? 'extension' : 'centre front', foldAt: buttons ? 'centre back' : 'centre front' },
  };
  return { piece, neck, top, cfAt };
}

function bandCollar(c: CollarIn, kind: BandCollar = 'mandarin'): Piece[] {
  const { height, rise } = BANDS[kind];
  const b = band(c, 'Collar', height, rise).piece;
  b.meta = { ...b.meta, band: kind };
  b.draft = draftNotes([
    ['1', 'Square a line the length of half the neckline as sewn: back neck, front neck' + (c.ext ? ' and the extension.' : '.')],
    rise > 0
      ? ['2', `Raise the front end ${rise} cm and curve the neck edge up to it, keeping its length.`]
      : ['2', `Drop the front end ${-rise} cm and curve the neck edge down to it, keeping its length, so the top edge comes out longer and stands away from the neck.`],
    ['3', `Square up ${height} cm all along for the top edge, and finish the ends square to the neck edge.`],
  ], b);
  return [b];
}

/** The house shirt cut (Cat, 2026-11-10: the leopard shirt dress, cut "on par with a high end designer"): a big shirt
 * drafted the way a designer house cuts one, with long collar points and a shirttail hem that may run on past the
 * hip (bodiceHem.ts). Set by a look, not by a chip. */
export type ShirtCut = 'house';

/** The long-point shirt collar: its depth at the centre back, and how far its point runs forward of and past the
 * front end. */
const LONG_POINT = { back: 5.5, reach: { x: 4, y: 4.5 } };

/** A shirt collar: a stand like the mandarin, and the collar on it, springing out at its edge. */
function shirtCollar(c: CollarIn): Piece[] {
  const s = band(c, 'Collar stand', 3, 1.5);
  // The stand's top edge as far as the centre front mark: the collar's lower edge is this long.
  const cfIndex = (() => {
    let acc = 0;
    for (let i = 1; i < s.neck.length; i++) {
      acc += len(sub(s.neck[i], s.neck[i - 1]));
      if (acc >= s.cfAt) return i;
    }
    return s.neck.length - 1;
  })();
  const standTop = s.top.slice(0, cfIndex + 1);
  const Lc = polyLen(standTop);
  // Re-tag the stand's top edge as far as the centre front, where the collar sews on.
  const r = ringOf(s.piece.outline);
  const topRun = r.tags.map((t, i) => (t === 'collar' ? i : -1)).filter((i) => i >= 0);
  for (const i of topRun) {
    const q = r.pts[i];
    const q2 = r.pts[(i + 1) % r.pts.length];
    const onTop = standTop.some((x) => len(sub(x, q)) < 1e-6) && standTop.some((x) => len(sub(x, q2)) < 1e-6);
    if (onTop) r.tags[i] = 'stand';
  }
  s.piece.outline = pathOf(r);
  s.piece.draft = draftNotes([
    ['1', 'Square a line half the neckline as sewn plus the extension, raise the front end 1.5 cm and curve the neck edge up to it.'],
    ['2', 'Square up 3 cm for the top edge, and round the front end over the button.'],
    ['3', 'Mark the centre front on the top edge: the collar sews on from the centre back to here.'],
  ], s.piece);

  // The collar: its lower edge curves down (the spring), so the outer edge has room to lie over the stand.
  const spring = 1.8;
  // Deep enough at the back to cover the stand's seam; the point runs forward and down from the front end. The long
  // point (the house shirt cut) is a centimetre deeper at the back with points of about 10 cm, as a designer shirt's.
  const long = c.point === 'long';
  const back = long ? LONG_POINT.back : 4.5;
  const reach = long ? LONG_POINT.reach : { x: 2.2, y: 1.5 };
  const lower = neckCurve(Lc, (t) => spring * t * t);
  const m = lower.length - 1;
  const end = lower[m];
  const point = add(end, p(reach.x, -(back + reach.y)));
  const topEdge: P[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = p(0, -back);
    const ctl = p(Lc * 0.65, -back + spring * 0.6);
    topEdge.push(p((1 - t) ** 2 * a.x + 2 * (1 - t) * t * ctl.x + t * t * point.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * ctl.y + t * t * point.y));
  }
  const pts = [...lower, ...[...topEdge].reverse()];
  const tags = [...lower.slice(1).map(() => 'stand'), 'collar', ...topEdge.slice(1).map(() => 'collar'), 'fold'];
  // pts: lower (m + 1 points), then the top edge from the point back to the centre back.
  const outline = pathOf({ pts, tags: tags.slice(0, pts.length) });
  const cut = 'Cut 2 on fold';
  const mid = p(Lc * 0.45, -back / 2);
  const collar: Piece = {
    name: 'Collar',
    kind: 'collar',
    outline,
    lines: [],
    grain: [p(Lc * 0.2 - 2, -back / 2), p(Lc * 0.2 + 2, -back / 2)],
    fold: [p(0, -back + 0.6), p(0, -0.6)],
    notches: [[pointAt(lower, (Lc * c.back) / s.cfAt), p(0, 1)]],
    labels: [
      { at: add(mid, p(0, -0.3)), text: 'COLLAR', size: 0.8 },
      { at: add(mid, p(0, 0.7)), text: cut, size: 0.5 },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: c.sa,
    allowances: { stand: 1, collar: 1, fold: 0 },
    meta: { foldAt: 'centre back', ...(long ? { longPoint: true } : {}) },
  };
  collar.draft = draftNotes([
    ['4', `Square a line the length of the stand's top edge to the centre front, ${Lc.toFixed(1)} cm, and drop its front end ${spring} cm for the spring.`],
    ['5', `Square up ${back} cm at the centre back. Take the collar point ${reach.x} cm forward and ${reach.y} cm above that, and curve the outer edge to it.`],
  ], collar);
  return [s.piece, collar];
}

/**
 * A Peter Pan collar: the front and back necklines laid together at the shoulders, overlapped 1.5 cm at
 * the shoulder point so the collar rolls a little, and a band 6.5 cm wide drawn round them, rounding to
 * nothing at the centre front.
 */
function peterPanCollar(front: Piece, back: Piece, c: CollarIn): Piece[] {
  const run = (pc: Piece) => {
    const r = ringOf(pc.outline);
    const nk = runOf(r, 'neck')!;
    const sh = runOf(r, 'shoulder')!;
    return { neck: r.pts.slice(nk[0], nk[1] + 2), hps: r.pts[sh[0]], sp: r.pts[sh[1] + 1] };
  };
  const f = run(front);
  const b = run(back);
  const uF = unit(sub(f.sp, f.hps));
  // The back neck turned onto the front: the back shoulder laid along the front's, the back neck on the
  // far side of it, then swung toward the front about the neck point, 1.5 cm at the shoulder point.
  const uB = unit(sub(b.sp, b.hps));
  const lap = 1.5 / len(sub(b.sp, b.hps));
  const toFront = (q: P) => {
    const v = sub(q, b.hps);
    const s = v.x * uB.x + v.y * uB.y;
    const t = -(v.x * -uB.y + v.y * uB.x);
    const along = s * Math.cos(lap) - t * Math.sin(lap);
    const across = s * Math.sin(lap) + t * Math.cos(lap);
    return add(f.hps, add(mul(uF, along), mul(p(-uF.y, uF.x), across)));
  };
  // Neck from centre back to the neck point, then on from the neck point to the centre front.
  const backNeck = b.neck.map(toFront);
  const frontNeck = [...f.neck].reverse();
  // The swing leaves a small angle where the back neck meets the front at the neck point: the join is
  // smoothed over a few centimetres each side, so the collar's edges run on without a step.
  const neck = smoothJoin([...backNeck, ...frontNeck.slice(1)], backNeck.length - 1, 2.5);
  const L = polyLen(neck);
  // Outward: away from the neck hole, which lies toward the chord from centre back to centre front.
  const chordMid = lerp(neck[0], neck[neck.length - 1], 0.5);
  const width = 6.5;
  const R = 5;
  const outer: P[] = [];
  let acc = 0;
  neck.forEach((q, i) => {
    if (i) acc += len(sub(q, neck[i - 1]));
    const t = unit(sub(neck[Math.min(i + 1, neck.length - 1)], neck[Math.max(i - 1, 0)]));
    let nrm = p(-t.y, t.x);
    if ((q.x - chordMid.x) * nrm.x + (q.y - chordMid.y) * nrm.y < 0) nrm = mul(nrm, -1);
    const left = L - acc;
    const w = left < R ? width * Math.sqrt(Math.max(0, 1 - ((R - left) / R) ** 2)) : width;
    outer.push(add(q, mul(nrm, w)));
  });
  const buttons = c.closure === 'front_buttons';
  const pts = [...neck, ...outer.slice(0, -1).reverse()];
  // One tag for each edge: the neck, the outer edge from the front end round to the centre back, then the centre back
  // itself. (One 'collar' short, the centre back edge had no tag and took the full seam allowance: a collar cut on the
  // fold was cut 1.5 cm past its fold line. Era pattern review, Nov 14.)
  const tags = [...neck.slice(1).map(() => 'neck'), ...outer.slice(1).map(() => 'collar'), buttons ? 'fold' : 'centre'];
  const outline = pathOf({ pts, tags: tags.slice(0, pts.length) });
  const cbDir = unit(sub(outer[0], neck[0]));
  const cut = buttons ? 'Cut 2 on fold' : 'Cut 4 (2 pairs)';
  const midI = Math.round(neck.length * 0.5);
  const mid = lerp(neck[midI], outer[midI], 0.5);
  const piece: Piece = {
    name: 'Collar',
    kind: 'collar',
    outline,
    lines: [],
    fold: buttons ? [add(neck[0], mul(cbDir, 0.6)), add(neck[0], mul(cbDir, width - 0.6))] : undefined,
    notches: [[f.hps, mul(unit(sub(chordMid, f.hps)), 1)]],
    labels: [
      { at: mid, text: 'COLLAR', size: 0.7 },
      { at: add(mid, p(0, 0.9)), text: cut, size: 0.5 },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: c.sa,
    allowances: { neck: 1, collar: 1, fold: 0, centre: 1 },
    // (flat: it lies out over the shoulders and chest from the neck seam, not up round the neck; the drape places it so.)
    meta: { collarTo: 'centre front', foldAt: 'centre back', flat: true },
  };
  // Grain parallel to the centre back.
  const g0 = add(lerp(neck[0], outer[0], 0.5), mul(p(-cbDir.y, cbDir.x), 2.5));
  piece.grain = [sub(g0, mul(cbDir, 1.8)), add(g0, mul(cbDir, 1.8))];
  piece.draft = draftNotes([
    ['1', 'Lay the bodice front and back together at the shoulders, neck points touching, with the shoulder points overlapping 1.5 cm.'],
    ['2', 'Trace the neckline from the centre back to the centre front.'],
    ['3', `Mark the collar ${width} cm out from the neckline all round, rounding it off to the neck at the centre front.`],
  ], piece);
  return [piece];
}

/**
 * A pussy bow: a straight bias strip for each half, its neck edge sewn from the zip at the centre back
 * round to the centre front, where it runs on into a tie. Folded along its length, the strip finishes
 * the neck and the two ties are knotted into a soft bow.
 */
function bowCollar(c: CollarIn): Piece[] {
  const neck = c.back + c.front;
  const L = neck + BOW.tie;
  const h = 2 * BOW.width;
  // Neck edge along y = 0 from the centre back; the tie's end cut on a slant.
  const pts = [p(0, 0), p(neck, 0), p(L, 0), p(L - BOW.slant, -h), p(0, -h)];
  const tags = ['neck', 'collar', 'collar', 'collar', 'centre'];
  const cut = 'Cut 2 (1 pair) on the bias';
  const mid = p(neck * 0.5, -h * 0.5);
  const piece: Piece = {
    name: 'Bow',
    kind: 'collar',
    outline: pathOf({ pts, tags }),
    lines: [new Path(p(0.5, -BOW.width)).line(p(L - BOW.slant / 2 - 0.5, -BOW.width))],
    // On the true bias: the strip drapes round the neck and ties softly.
    grain: [add(p(L * 0.75, -h * 0.5), p(-2.4, 2.4)), add(p(L * 0.75, -h * 0.5), p(2.4, -2.4))],
    notches: [notchAt([p(0, 0), p(L, 0)], c.back), notchAt([p(0, 0), p(L, 0)], neck)],
    labels: [
      { at: add(mid, p(0, -1.4)), text: 'BOW', size: 0.7 },
      { at: add(mid, p(0, 1.6)), text: cut, size: 0.5 },
      { at: p(neck + 2.4, -BOW.width - 0.4), text: 'FOLD', size: 0.45 },
      { at: p(neck, -0.6), text: 'CENTRE FRONT', size: 0.45 },
    ],
    cut,
    fabric: 'Self, cut on the bias',
    seamAllowance: c.sa,
    allowances: { neck: 1, collar: 1, centre: c.sa },
    meta: { collarTo: 'centre front', bow: true },
  };
  piece.draft = draftNotes([
    ['1', `Rule the neck edge half the neckline as sewn, back neck and front neck: ${neck.toFixed(1)} cm, and mark the centre front.`],
    ['2', `Carry it on ${BOW.tie} cm past the centre front for the tie, and square up ${h} cm, twice the finished width.`],
    ['3', `Slant the tie's end ${BOW.slant} cm, and mark the fold along the middle. Cut on the true bias.`],
  ], piece);
  return [piece];
}

/**
 * A neck ruffle: one straight strip, folded along its length and gathered into the neckline seam. Its
 * fold end goes on the fabric's fold, so it is cut in one from opening to opening: from the zip round
 * the front and back to the zip, its fold at the centre front; or on a button front from front edge to
 * front edge, its fold at the centre back.
 */
function ruffleCollar(c: CollarIn): Piece {
  const buttons = c.closure === 'front_buttons';
  const neck = c.back + c.front;
  const L = neck * RUFFLE.ratio;
  const h = 2 * RUFFLE.width;
  const pts = [p(0, 0), p(L, 0), p(L, -h), p(0, -h)];
  // Both long edges are sewn into the neckline together, folded: the one edge stands for both.
  const tags = ['neck', 'end', 'ruffle', 'fold'];
  const cut = 'Cut 1 on fold';
  const shoulder = (buttons ? c.back : c.front) * RUFFLE.ratio;
  const piece: Piece = {
    name: 'Neck ruffle',
    kind: 'collar',
    outline: pathOf({ pts, tags }),
    lines: [new Path(p(0.5, -RUFFLE.width)).line(p(L - 0.5, -RUFFLE.width))],
    grain: [p(L * 0.6 - 4, -h * 0.3), p(L * 0.6 + 4, -h * 0.3)],
    // The fold end gets its PLACE ON FOLD bracket: without one the only FOLD on the piece was the lengthwise fold line,
    // and a strip cut with its end off the fold comes out half as long (tester sweep, Nov 17).
    fold: [p(0, -h + 0.6), p(0, -0.6)],
    notches: [notchAt([p(0, 0), p(L, 0)], shoulder), notchAt([p(0, 0), p(L, 0)], neck * RUFFLE.ratio)].map(([q, d]) => [q, d] as [P, P]),
    labels: [
      { at: p(L * 0.3, -h * 0.72), text: 'NECK RUFFLE', size: 0.6 },
      { at: p(L * 0.3, -h * 0.22), text: cut, size: 0.45 },
      { at: p(L * 0.6, -RUFFLE.width - 0.4), text: 'FOLD', size: 0.4 },
      // Over its notch, inside the neck edge: set below the edge, the word was in the allowance and half of it was cut
      // away with it (fit tester, Dec 1).
      { at: p(shoulder, -0.6), text: 'SHOULDER', size: 0.4 },
    ],
    cut,
    fabric: 'Self',
    seamAllowance: c.sa,
    allowances: { neck: 1, ruffle: 1, end: c.sa, fold: 0 },
    // Its fold end is the middle of the ruffle, so it is named for where it sits: the centre front, or the centre back on
    // a button front. Named by the piece alone it read CENTRE BACK on the Ice Peplum, whose booklet puts it at the front.
    meta: { collarTo: buttons ? 'front edges' : 'centre back', ruffle: RUFFLE.ratio, foldLabel: buttons ? 'CENTRE BACK' : 'CENTRE FRONT' },
  };
  piece.draft = draftNotes([
    ['1', `Rule the strip ${RUFFLE.ratio} times half the neckline as sewn, ${neck.toFixed(1)} cm, so it gathers into it: ${L.toFixed(1)} cm.`],
    ['2', `Square up ${h} cm, twice the finished width, and mark the fold along the middle.`],
    ['3', `The other end goes on the fold, at the centre ${buttons ? 'back' : 'front'}.`],
  ], piece);
  return piece;
}

function draftNotes(notes: [string, string][], pc: Piece): Piece['draft'] {
  const pts = pc.outline.points(4);
  const points: DraftPoint[] = notes.map(([n, note], i) => ({ n, at: pts[Math.floor((pts.length * i) / Math.max(notes.length, 1))], note }));
  return { frame: [], points };
}

const onRing = (r: number, R: number, a: number) => p(R * Math.sin(a), -r + R * Math.cos(a));
/** An arc round the ring's centre (0, -r), at radius R, from angle a0 to a1, as cubic Beziers. */
function ringArc(path: Path, r: number, R: number, a0: number, a1: number, tag: string) {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 6)));
  const step = (a1 - a0) / n;
  const k = (4 / 3) * Math.tan(step / 4) * R;
  for (let i = 0; i < n; i++) {
    const b0 = a0 + step * i;
    const b1 = b0 + step;
    const e0 = onRing(r, R, b0);
    const e1 = onRing(r, R, b1);
    path.curve(add(e0, mul(p(Math.cos(b0), -Math.sin(b0)), k)), sub(e1, mul(p(Math.cos(b1), -Math.sin(b1)), k)), e1, tag);
  }
}

/**
 * A cape: one full circle round the neck, sewn into the neckline and falling over the shoulders to just
 * above the elbow. Its neck edge is the neckline as sewn, so the inner radius is the whole neck over 2 pi;
 * the front and back quarters meet at the shoulder seams. It opens where the bodice does: at the zip
 * (the backs cut as a pair, the front on the fold), or down the front of a button front.
 */
function capePieces(c: CollarIn, depth: number, neck?: string, length?: string): Piece[] {
  const buttons = c.closure === 'front_buttons';
  const r = (c.front + c.back) / Math.PI;
  const R = r + depth;
  const hemSa = 1;
  const piece = (name: string, sewn: number, opens: boolean): Piece => {
    const a = sewn / r;
    const outline = new Path(p(0, 0));
    ringArc(outline, r, r, 0, a, 'cape-neck');
    outline.line(onRing(r, R, a), 'shoulder');
    ringArc(outline, r, R, a, 0, 'hem');
    outline.line(p(0, 0), opens ? 'opening' : 'fold');
    outline.closed = true;
    const cut = opens ? 'Cut 2 (1 pair)' : 'Cut 1 on fold';
    const mid = onRing(r, r + depth * 0.45, a / 2);
    const turn = (-(a / 2) * 180) / Math.PI;
    const gx = Math.min(6, onRing(r, r + depth * 0.5, a / 2).x * 0.4);
    const pc: Piece = {
      name,
      kind: 'collar',
      outline,
      lines: [],
      grain: [p(gx, depth * 0.2), p(gx, depth * 0.8)],
      fold: opens ? undefined : [p(0, 1), p(0, depth - 1)],
      notches: [[onRing(r, r, a / 2), unit(sub(p(0, -r), onRing(r, r, a / 2)))]],
      labels: [
        { at: mid, text: name.toUpperCase(), size: Math.min(1.4, depth / 12), rotate: turn },
        { at: add(mid, mul(unit(sub(mid, p(0, -r))), 2.4)), text: cut, size: 0.8, rotate: turn },
      ],
      cut,
      fabric: 'Self',
      seamAllowance: c.sa,
      allowances: { 'cape-neck': 1, hem: hemSa, opening: hemSa, fold: 0 },
      // Front and back shoulders are the same length: nothing is eased.
      // (The neckline it goes round and the length of the top under it: All round hangs it as cloth only on some, see
      // drape/cape.ts.)
      meta: { cape: depth, shoulderEase: 0, ...(neck ? { capeNeck: neck } : {}), ...(length ? { capeLength: length } : {}) },
    };
    pc.draft = draftNotes([
      ['1', `The neck circle: radius ${r.toFixed(1)} cm, so its whole round is the neckline as sewn, ${(2 * (c.front + c.back)).toFixed(1)} cm.`],
      ['2', `Out ${sewn.toFixed(1)} cm round it from the centre ${name.includes('front') ? 'front' : 'back'} to the shoulder seam: the ${name.includes('front') ? 'front' : 'back'} neck as sewn.`],
      ['3', `The hem ${depth.toFixed(1)} cm out from the neck, over the shoulder to just above the elbow.`],
    ], pc);
    return pc;
  };
  return [piece('Cape front', c.front, buttons), piece('Cape back', c.back, !buttons)];
}

/**
 * An open polo collar in two halves, each from the zip at the centre back round to the centre front,
 * where the slit opens. Like a shirt collar without its stand: the neck edge curves down by the spring,
 * so the collar rolls up off the neck and its outer edge lies over the neck seam, and each front end
 * comes to a point that sits out on the chest when the slit falls open.
 */
function poloCollar(c: CollarIn): Piece[] {
  const L = c.back + c.front;
  const { width, spring } = POLO;
  const lower = neckCurve(L, (t) => spring * t * t);
  const m = lower.length - 1;
  const end = lower[m];
  const point = add(end, p(1.8, -(width + 1.2)));
  const outer: P[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = p(0, -width);
    const ctl = p(L * 0.6, -width + spring * 0.55);
    outer.push(p((1 - t) ** 2 * a.x + 2 * (1 - t) * t * ctl.x + t * t * point.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * ctl.y + t * t * point.y));
  }
  const pts = [...lower, ...[...outer].reverse()];
  const tags = [...lower.slice(1).map(() => 'neck'), 'collar', ...outer.slice(1).map(() => 'collar'), 'centre'];
  const outline = pathOf({ pts, tags: tags.slice(0, pts.length) });
  const cut = 'Cut 4 (2 pairs)';
  const mid = p(L * 0.45, -width / 2);
  const piece: Piece = {
    name: 'Collar',
    kind: 'collar',
    outline,
    lines: [],
    grain: [p(1.2, -width + 1.2), p(1.2, -1.2)],
    notches: [notchAt(lower, c.back)],
    labels: [
      { at: add(mid, p(0, -0.3)), text: 'COLLAR', size: 0.8 },
      { at: add(mid, p(0, 0.7)), text: cut, size: 0.5 },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: c.sa,
    allowances: { neck: 1, collar: 1, centre: c.sa },
    meta: { collarTo: 'centre front', polo: true },
  };
  piece.draft = draftNotes([
    ['1', `Square a line half the neckline as sewn, ${L.toFixed(1)} cm, centre back to centre front, and drop its front end ${spring} cm for the roll.`],
    ['2', `Square up ${width} cm at the centre back. Take the point 1.8 cm forward and 1.2 cm above that, and curve the outer edge to it.`],
  ], piece);
  return [piece];
}

/**
 * The open polo's slit, made on the front cut on the fold: a line down the centre front from the neck,
 * and a facing on the fold, 6 cm either side of it and 4 cm below its end, its top edge the neckline.
 */
export function poloSlit(front: Piece): { front: Piece; facing: Piece } {
  const r = ringOf(front.outline);
  const nk = runOf(r, 'neck')!;
  const neck = r.pts.slice(nk[0], nk[1] + 2).sort((a, b) => a.x - b.x);
  const cf = neck[0];
  const W = POLO.facingIn;
  const top: P[] = [];
  for (let i = 0; i < neck.length; i++) {
    if (neck[i].x <= W) top.push(neck[i]);
    else {
      const a = neck[i - 1];
      top.push(lerp(a, neck[i], (W - a.x) / (neck[i].x - a.x || 1)));
      break;
    }
  }
  const end = p(0, cf.y + POLO.slit);
  const foot = cf.y + POLO.slit + 4;
  const tip = top[top.length - 1];
  const pts = [...top, p(tip.x, foot), p(0, foot)];
  const tags = [...top.slice(1).map(() => 'neck'), 'facing', 'facing', 'fold'];
  const cut = 'Cut 1 on fold';
  const mid = p(W * 0.5, (cf.y + foot) / 2);
  const facingPiece: Piece = {
    name: 'Slit facing',
    kind: 'facing',
    outline: pathOf({ pts, tags }),
    lines: [new Path(p(0, cf.y)).line(end)],
    grain: [p(W * 0.75, mid.y - 3), p(W * 0.75, mid.y + 3)],
    fold: [p(0, cf.y + 1), p(0, foot - 1)],
    notches: [[end, p(-1, 0)]],
    labels: [
      { at: mid, text: 'SLIT FACING', size: 0.6, rotate: 90 },
      { at: add(mid, p(1, 0)), text: cut, size: 0.45, rotate: 90 },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: front.seamAllowance,
    allowances: { neck: 1, facing: 0, fold: 0 },
    meta: { slitCm: POLO.slit },
  };
  const slitFront: Piece = {
    ...front,
    lines: [...front.lines, new Path(p(0, cf.y)).line(end)],
    notches: [...front.notches, [end, p(-1, 0)]],
    labels: [...front.labels, { at: add(end, p(1.2, 0.3)), text: 'SLIT ENDS', size: 0.6 }],
    meta: { ...front.meta, slitCm: POLO.slit },
  };
  return { front: slitFront, facing: facingPiece };
}

export function collarPieces(kind: Collar, front: Piece, back: Piece, c: CollarIn & { capeCm?: number; capeNeck?: string; capeLength?: string }): Piece[] {
  if (kind === 'polo') return poloCollar(c);
  if (kind === 'cape') return capePieces(c, c.capeCm ?? 40, c.capeNeck, c.capeLength);
  if (kind === 'peter_pan') return peterPanCollar(front, back, c);
  if (isBandCollar(kind)) return bandCollar(c, kind);
  if (kind === 'shirt') return shirtCollar(c);
  if (kind === 'bow') return bowCollar(c);
  if (kind === 'ruffle') return [ruffleCollar(c)];
  return [];
}

