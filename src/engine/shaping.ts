// The bodice's shaping as styled: the bust dart moved from the side seam, or princess seams from the
// shoulder or the armhole. Works on the drafted block's pieces (see manipulate.ts).
import { P, Path, add, len, lerp, mul, p, sub, taggedLength, unit } from './geometry';
import { insidePolygon } from './marks';
import { ARMHOLE_AT, DartPlace, PrincessLine, Ring, clampAt, marksAlong, moveBustDart, pathOf, polyLen, ringOf, trueSeams } from './manipulate';
import { DraftPoint, Piece } from './piece';

const WORDS: Record<DartPlace, string> = {
  side: 'side seam',
  french: 'lower side seam',
  shoulder: 'shoulder',
  neck: 'neckline',
  armhole: 'armhole',
  waist: 'waist',
};

const threePoint = (ln: Path) => ln.points();
/** The side bust dart's line: a dart whose opening runs down the piece. */
const isSideDart = (ln: Path) => {
  const q = threePoint(ln);
  return q.length === 3 && Math.abs(q[2].y - q[0].y) > Math.abs(q[2].x - q[0].x);
};
const isWaistDart = (ln: Path) => {
  const q = threePoint(ln);
  return q.length === 3 && Math.abs(q[2].x - q[0].x) >= Math.abs(q[2].y - q[0].y);
};
const fishEyeOf = (pc: Piece) => pc.lines.map((l) => l.points()).find((q) => q.length === 5 && len(sub(q[0], q[4])) < 1e-6);

/** A notch moved with the piece, its way out turned the same way: a tiny step along it is moved too, so both stay on
 *  the same side of the slash (the armhole notch sits at a vertex the move turns; a whole cm out from it did not, and
 *  the way out came back bent along the edge, which the DXF then read as a notch a few mm off). */
const moveNotch = (move: (q: P) => P) => ([q, d]: [P, P]): [P, P] => {
  const a = move(q);
  const step = 0.01;
  const v = mul(sub(move(add(q, mul(d, step))), a), 1 / step);
  return [a, Math.abs(len(v) - len(d)) < 1e-3 ? v : d];
};

/** The front with its bust dart moved from the side seam to `to`. `seam` opens it on a style seam
 * instead (a yoke), `along` cm from the seam's start, the way a shoulder dart opens on the shoulder. */
export function moveFrontDart(front: Piece, apex: P, to: DartPlace, waistSide?: P, at?: number, seam?: { tag: string; along: number; words: string }): Piece {
  const m = moveBustDart(front.outline, apex, to, { armholeNotch: front.notches[0]?.[0], waistSide, at, ...(seam ? { edge: seam.tag, along: seam.along } : {}) });
  if (!m || !m.dart) return front;
  const merged = to === 'waist' && !!front.lines.find(isWaistDart);
  const lines = front.lines.filter((ln) => !isSideDart(ln) && !(merged && isWaistDart(ln)));
  lines.unshift(new Path(m.dart.near).line(m.dart.tip).line(m.dart.far));
  const upward = to === 'shoulder' || to === 'neck' || to === 'armhole';
  const width = len(sub(m.dart.far, m.dart.near));
  const points: DraftPoint[] = (front.draft?.points ?? [])
    .filter((pt) => pt.n !== 'B' && !(merged && pt.n === 'D'))
    .map((pt) => ({ ...pt, at: m.move(pt.at) }));
  points.push({
    n: 'M',
    at: m.dart.tip,
    note: `Bust dart moved to the ${seam?.words ?? WORDS[to]}: slash from the ${seam?.words ?? WORDS[to]} to the bust point, close the side dart, and the new dart opens ${width.toFixed(1)} cm.${merged ? ' It joins the waist dart into one.' : ''} It ends ${len(sub(m.dart.tip, apex)).toFixed(1)} cm short of the bust point.`,
  });
  const alternate = front.alternate && !upward ? moveBustDart(front.alternate.outline, apex, to, { waistSide }) : undefined;
  return {
    ...front,
    outline: pathOf(m.ring),
    lines,
    notches: front.notches.map(moveNotch(m.move)),
    grain: front.grain ? [p(apex.x * 0.5, front.grain[0].y), p(apex.x * 0.5, front.grain[1].y)] : undefined,
    balance: upward ? undefined : front.balance,
    // Clear of a dart from the shoulder or neck, which runs through where the name sits on the block.
    labels: upward ? front.labels.map((l) => ({ ...l, at: add(l.at, p(0, 8)) })) : front.labels,
    alternate: front.alternate ? (alternate ? { ...front.alternate, outline: pathOf(alternate.ring) } : front.alternate) : undefined,
    draft: front.draft ? { frame: front.draft.frame, points } : undefined,
    // The dart on the garment as sewn (the block's coordinates), for the flat drawing; none when it
    // joins the waist dart, which is drawn already.
    meta: { ...front.meta, bustDart: to, sewnDart: merged ? undefined : [m.closedAt, add(apex, mul(unit(sub(m.closedAt, apex)), len(sub(m.dart.tip, apex))))] },
  };
}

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
function insertAt(r: Ring, i: number, t: number): number {
  const q0 = r.pts[i];
  const q1 = r.pts[(i + 1) % r.pts.length];
  if (t < 1e-3) return i;
  if (t > 1 - 1e-3) return i + 1;
  r.pts.splice(i + 1, 0, lerp(q0, q1, t));
  r.tags.splice(i + 1, 0, r.tags[i]);
  return i + 1;
}
/** A point s cm along the run [a, b]. */
function insertAlong(r: Ring, [a, b]: [number, number], s: number): number {
  let acc = 0;
  for (let i = a; i <= b; i++) {
    const l = len(sub(r.pts[(i + 1) % r.pts.length], r.pts[i]));
    if (acc + l >= s || i === b) return insertAt(r, i, l ? Math.min(1, (s - acc) / l) : 0);
    acc += l;
  }
  return b;
}
const runLen = (r: Ring, [a, b]: [number, number]) => {
  let s = 0;
  for (let i = a; i <= b; i++) s += len(sub(r.pts[(i + 1) % r.pts.length], r.pts[i]));
  return s;
};
function insertAtX(r: Ring, tag: string, x0: number): number | undefined {
  const run = runOf(r, tag);
  if (!run) return undefined;
  for (let i = run[0]; i <= run[1]; i++) {
    const q0 = r.pts[i];
    const q1 = r.pts[(i + 1) % r.pts.length];
    if ((q0.x - x0) * (q1.x - x0) > 0 || q0.x === q1.x) continue;
    return insertAt(r, i, (x0 - q0.x) / (q1.x - q0.x));
  }
  return undefined;
}
/** The edges of the run tagged `tag`, each from its point to the next. */
const edgesOf = (r: Ring, tag: string): [number, P, P][] => {
  const run = runOf(r, tag);
  if (!run) return [];
  const out: [number, P, P][] = [];
  for (let i = run[0]; i <= run[1]; i++) out.push([i % r.pts.length, r.pts[i % r.pts.length], r.pts[(i + 1) % r.pts.length]]);
  return out;
};
/** Where the line from a through b crosses the run tagged `tag` (the crossing nearest a, ahead of it). */
function onLine(r: Ring, tag: string, a: P, b: P): P | undefined {
  const d = sub(b, a);
  let best: { q: P; t: number } | undefined;
  for (const [, q0, q1] of edgesOf(r, tag)) {
    const e = sub(q1, q0);
    const den = e.x * d.y - e.y * d.x;
    if (Math.abs(den) < 1e-12) continue;
    const w = sub(a, q0);
    const u = (w.x * d.y - w.y * d.x) / den;
    const t = (w.x * e.y - w.y * e.x) / den;
    if (u < 0 || u > 1 || t < 0) continue;
    if (!best || t < best.t) best = { q: lerp(q0, q1, u), t };
  }
  return best?.q;
}
/** Where an open fish-eye's two sides cross the hem, centre's then side's; undefined if either misses it. */
function openEnds(r: Ring, [, left, bottom, right]: P[]): [P, P] | undefined {
  const c = onLine(r, 'hem', left, bottom);
  const s = onLine(r, 'hem', right, bottom);
  return c && s ? [c, s] : undefined;
}
/** A seam's end on the hem (point i) moved `by` cm toward `from`, and the hem on one side of it (`before` it, toward
 *  the side seam, or `after` it, toward the centre) eased to follow, the more the nearer it is. */
function raiseEnd(r: Ring, i: number, from: P, by: number, side: 'before' | 'after'): void {
  const run = runOf(r, 'hem')!;
  const v = mul(unit(sub(from, r.pts[i])), by);
  const idx: number[] = [];
  const n = r.pts.length;
  if (side === 'before') for (let k = run[0]; k <= i; k++) idx.push(k % n);
  else for (let k = run[1] + 1; k >= i; k--) idx.push(k % n);
  // Weighted by the way along from the far end, which stays put.
  const at = [0];
  for (let k = 1; k < idx.length; k++) at.push(at[k - 1] + len(sub(r.pts[idx[k]], r.pts[idx[k - 1]])));
  const total = at[at.length - 1] || 1;
  idx.forEach((k, j) => (r.pts[k] = add(r.pts[k], mul(v, at[j] / total))));
}
/** A point on the run tagged `tag` put into the ring, on the edge it lies on; its index. */
function insertPoint(r: Ring, tag: string, q: P): number {
  let best = { i: -1, u: 0, d: Infinity };
  for (const [i, q0, q1] of edgesOf(r, tag)) {
    const e = sub(q1, q0);
    const A = e.x * e.x + e.y * e.y;
    const u = A < 1e-12 ? 0 : Math.max(0, Math.min(1, ((q.x - q0.x) * e.x + (q.y - q0.y) * e.y) / A));
    const d = len(sub(lerp(q0, q1, u), q));
    if (d < best.d) best = { i, u, d };
  }
  return insertAt(r, best.i, best.u);
}
function dartAfter(r: Ring, after: string): [number, number, number] | undefined {
  const n = r.tags.length;
  for (let i = 0; i < n; i++)
    if (r.tags[i] === 'dart' && r.tags[(i - 1 + n) % n] === after && r.tags[(i + 1) % n] === 'dart') return [i, i + 1, i + 2];
  return undefined;
}

interface Split {
  ring: Ring;
  /** Where the line leaves the top edge: one point, or the two ends of a closed dart (front). */
  i1: number;
  i2: number;
  /** The pivot the seams pass through (bust point, or the back dart's point). */
  pivot: P;
  move: (q: P) => P;
  /** The top of the line on the block as drafted (before the bust dart was moved into it). */
  top: P;
  /** How far either side of the pivot the side panel's seam is blended, in cm, in place of the blend that matches the
   *  centre's length to the hundredth (see SIDE_FRONT_BLEND). */
  sideBlend?: number;
}

/** The most a princess side panel is eased into its centre panel over the bust, in cm: up to a centimetre eases in
 *  smoothly over a full bust; more would gather. */
const PRINCESS_EASE_MAX = 1;

const withoutOpen = ({ dartOpenAtHem: _, ...rest }: Piece['meta']) => rest; // the flag is the block's, not the panel's
/** How far above and below the bust point a side front's princess seam curves, in cm, where a look asks for a soft
 *  bust (BodiceStyle.softBust). Blended only as far as its length matched the centre's, the seam ran straight from the
 *  shoulder, turned in 2.5 cm at the bust point and ran straight on: a corner that held the shaping at one point and
 *  pulled across the chest (fit testers, round 1, Dec 6). */
const SIDE_FRONT_BLEND = 8;

/** Cut a piece along a princess line into its centre and side panels. */
export function panels(pc: Piece, s: Split, names: [string, string], cuts: [string, string], meta: Record<string, unknown>): { centre: Piece; side: Piece; line: P[] } {
  const r = s.ring;
  let iNear: number;
  let iFar: number;
  let lowC: P[];
  let lowS: P[];
  const extra: number[] = [];
  const wd = dartAfter(r, 'waist');
  const eye = fishEyeOf(pc);
  if (wd && wd[0] > s.i2) {
    [iFar, , iNear] = wd;
    lowC = [r.pts[iNear]];
    lowS = [r.pts[iFar]];
  } else if (eye && pc.meta.dartOpenAtHem && openEnds(r, eye.map(s.move))) {
    // A dart left part open at a peplum seam (see peplumDarts.ts), its point past the hem: each seam follows its own
    // side of the dart and ends where that side crosses the hem, the two ends apart as at a waist seam. The side's end
    // is put in first: it comes first along the hem, so putting the centre's in after it leaves its place in the ring.
    const [, left, bottom, right] = eye.map(s.move);
    const [endC, endS] = openEnds(r, [left, left, bottom, right])!;
    iFar = insertPoint(r, 'hem', endS);
    iNear = insertPoint(r, 'hem', endC);
    // The dart trued at the seam, as any dart is: its two sides the same length from the point. On a front the waist
    // slopes down to the side where the bust dart was, so the side's seam ran longer to the waist; with the dart closed
    // below the waist that came back on the way down, but left open its seam came out up to 6 mm longer (eased in over
    // the bust). The longer one's end comes up its own side of the dart instead, the panel's hem eased up to it.
    const over = polyLen([r.pts[s.i2], s.pivot, right, endS]) - polyLen([r.pts[s.i1], s.pivot, left, endC]);
    if (over > 0.02) raiseEnd(r, iFar, right, over, 'before');
    else if (over < -0.02) raiseEnd(r, iNear, left, -over, 'after');
    lowC = [left, r.pts[iNear]];
    lowS = [right, r.pts[iFar]];
    extra.push(2);
  } else if (eye) {
    // A dart carried below the waist: the seams follow its two sides, then run on together to the hem.
    const [, left, bottom, right] = eye.map(s.move);
    const at = insertAtX(r, 'hem', bottom.x)!;
    iNear = iFar = at;
    lowC = [left, bottom, r.pts[at]];
    lowS = [right, bottom, r.pts[at]];
    extra.push(2, 3);
  } else {
    const at = insertAtX(r, 'waist', s.pivot.x) ?? insertAtX(r, 'hem', s.pivot.x)!;
    iNear = iFar = at;
    lowC = [r.pts[at]];
    lowS = [r.pts[at]];
  }
  const seams = trueSeams([r.pts[s.i1], s.pivot, ...lowC], [r.pts[s.i2], s.pivot, ...lowS], 1, extra, s.sideBlend);
  const cs = seams.centre;
  const ss = seams.side;

  const cPts = [...r.pts.slice(0, s.i1 + 1), ...cs.slice(1, -1), ...r.pts.slice(iNear)];
  const cTags = [...r.tags.slice(0, s.i1), ...cs.slice(1).map(() => 'princess'), ...r.tags.slice(iNear)];
  const rs = [...ss].reverse();
  const sPts = [...r.pts.slice(s.i2, iFar + 1), ...rs.slice(1, -1)];
  const sTags = [...r.tags.slice(s.i2, iFar), ...rs.slice(1).map(() => 'princess')];

  // Notches above and below the bust (or blade), at the same distance down both seams.
  const L = polyLen(cs);
  const top = len(sub(cs[0], s.pivot));
  const at = [top * 0.5, top + (L - top) * 0.45];
  const outward = (pts: P[]) => ([q, d]: [P, P]): [P, P] => (insidePolygon(add(q, mul(d, 0.3)), pts) ? [q, mul(d, -1)] : [q, d]);
  // On a full bust the side's seam can come out a few millimetres longer than the centre's however its blend is set
  // (the dart opened into the line leaves its two sides unequal). A pattern cutter keeps that as ease over the bust: the
  // notch below the bust moves down by it on the side, so the seams meet above and below and the side is eased in
  // between (Cat's pick, tester sweep Nov 16: on a quarter of measured bodies it showed as a seam to CHECK).
  const ease = polyLen(ss) - L;
  const eased = ease > 0.05 && ease <= PRINCESS_EASE_MAX;
  const cNotches = marksAlong(cs, at).map(outward(cPts));
  const sNotches = marksAlong(ss, eased ? [at[0], at[1] + ease] : at).map(outward(sPts));
  const own = (pts: P[]) => (q: P) => pts.some((x) => len(sub(x, q)) < 0.8) || insidePolygon(q, pts);
  const old = pc.notches.map(moveNotch(s.move));
  const cOwn = own(cPts);
  const ys = (pts: P[]) => pts.map((q) => q.y);
  const lowY = Math.max(...ys(cPts));
  const midC = p(Math.max(1.5, s.pivot.x * 0.42), (s.pivot.y + lowY) / 2);
  const sideX = Math.max(...sPts.map((q) => q.x));
  const lowS2 = lowS[lowS.length - 1];
  const midS = p((lowS[0].x + sideX) / 2, (s.pivot.y + lowS2.y) / 2);
  const points = (keep: (q: P) => boolean) => (pc.draft?.points ?? []).map((pt) => ({ ...pt, at: s.move(pt.at) })).filter((pt) => keep(pt.at));
  const label = (at2: P, name: string, cut: string) => [
    { at: at2, text: name.replace(/^Bodice /, '').toUpperCase(), size: 1.0, rotate: 90 },
    { at: add(at2, p(-1.4, 0)), text: cut, size: 0.7, rotate: 90 },
  ];
  const grainY = pc.grain ? [pc.grain[0].y, pc.grain[1].y] : [s.pivot.y, lowY - 4];
  const centre: Piece = {
    ...pc,
    name: names[0],
    outline: pathOf({ pts: cPts, tags: cTags }),
    lines: [],
    notches: [...old.filter(([q]) => cOwn(q) && !own(sPts)(q)), ...cNotches],
    grain: [p(midC.x - 1.8, Math.max(grainY[0], s.pivot.y - 2)), p(midC.x - 1.8, grainY[1])],
    balance: undefined,
    labels: [...label(midC, names[0], cuts[0]), ...pc.labels.filter((l) => l.text === 'ZIP ENDS')],
    cut: cuts[0],
    alternate: undefined,
    draft: pc.draft ? { frame: pc.draft.frame, points: points(cOwn) } : undefined,
    meta: { ...withoutOpen(pc.meta), ...meta, waistSeamAt: (lowC[0].x + lowS[0].x) / 2 },
  };
  const sOwn = own(sPts);
  const side: Piece = {
    ...pc,
    name: names[1],
    outline: pathOf({ pts: sPts, tags: sTags }),
    lines: [],
    fold: undefined,
    notches: [...old.filter(([q]) => sOwn(q)), ...sNotches],
    grain: [p(midS.x + 1.8, Math.max(grainY[0], s.pivot.y)), p(midS.x + 1.8, Math.min(grainY[1], lowS2.y - 3))],
    balance: undefined,
    labels: label(midS, names[1], cuts[1]),
    cut: cuts[1],
    alternate: undefined,
    draft: pc.draft ? { frame: pc.draft.frame, points: points((q) => sOwn(q) && !cOwn(q)) } : undefined,
    meta: { ...meta, ...(eased ? { princessEase: ease } : {}) },
  };
  delete side.meta.pointedAtCentre;
  // The seam on the garment as sewn: from the top, through the pivot, down the closed waist dart (or, left open at a
  // peplum seam, to halfway between its two ends there).
  const apart = iNear !== iFar && lowC.length === 2;
  const line = [s.top, s.pivot, ...(apart ? [lerp(lowC[1], lowS[1], 0.5)] : lowC.length > 1 ? lowC.slice(1) : [lerp(lowC[0], lowS[0], 0.5)])];
  return { centre, side, line };
}

/** Princess seams: the front and back each cut into a centre and a side panel. */
export function princessPieces(
  front: Piece,
  back: Piece,
  apex: P,
  line: Exclude<PrincessLine, 'none'>,
  at?: number,
  flat = false,
  fairFurther: boolean | 'waist' = false,
  softBust = false,
): { pieces: Piece[]; lines: { front: P[]; back: P[] } } | undefined {
  // Front: the bust dart moved into the line, opened right to the bust point; `at` is where along the
  // shoulder or armhole it was drawn, and the back's line starts the same way along its own edge. A flat
  // front (the menswear form) has no bust dart, so its line is cut like the back's, through the waist dart.
  let f: ReturnType<typeof panels>;
  if (flat) {
    const r = ringOf(front.outline);
    const run = runOf(r, line)!;
    const total = runLen(r, run);
    // The shoulder from the neck end, the armhole from the shoulder down, as on the back.
    const neckFirst = line === 'shoulder' && Math.abs(r.pts[run[0]].x) < Math.abs(r.pts[(run[1] + 1) % r.pts.length].x);
    // Undrawn on the armhole, the line starts 2 cm below the armhole notch, as the back's does and as a bust dart's is
    // moved: at a set share of the armhole a big chest's notch could fall just past the line, off its own panel's edge
    // (the nightly menswear pass, Nov 21: 0.6 cm off the side front on a 116 cm chest).
    const notch = front.notches[0]?.[0];
    const d = line === 'shoulder' ? total * (at ?? 0.5) : at === undefined && notch ? Math.min(alongTo(r, run, notch) + 2, total * 0.6) : total * clampAt(at ?? 0.45, ARMHOLE_AT.min, ARMHOLE_AT.max);
    const iQ = insertAlong(r, run, neckFirst || line !== 'shoulder' ? d : total - d);
    f = panels(front, { ring: r, i1: iQ, i2: iQ, pivot: dartTipOf(front, r), move: (q) => q, top: r.pts[iQ] }, ['Bodice centre front', 'Bodice side front'], ['Cut 1 on fold', 'Cut 2 (1 pair)'], {});
  } else {
    const m = moveBustDart(front.outline, apex, line, { princess: true, armholeNotch: front.notches[0]?.[0], belowNotch: 2, at, fairFurther });
    if (!m) return undefined;
    f = panels(front, { ring: m.ring, i1: m.i1, i2: m.i1 + 1, pivot: apex, move: m.move, top: m.closedAt, ...(softBust ? { sideBlend: SIDE_FRONT_BLEND } : {}) }, ['Bodice centre front', 'Bodice side front'], ['Cut 1 on fold', 'Cut 2 (1 pair)'], {});
  }

  // Back: the line runs from the shoulder or armhole through the waist dart's point.
  const r = ringOf(back.outline);
  let iQ: number;
  if (line === 'shoulder') {
    const run = runOf(r, 'shoulder')!;
    const total = runLen(r, run);
    if (at === undefined && !flat) iQ = insertAlong(r, run, total * 0.5);
    else {
      // Drawn off the middle: each back panel's shoulder is its front panel's and half the back's ease,
      // so the two shoulder seams still sew together, measured from the neck end of the shoulder.
      const fc = taggedLength(f.centre.outline, 'shoulder');
      const fs = taggedLength(f.side.outline, 'shoulder');
      const d = Math.min(total - 1, Math.max(1, fc + (total - fc - fs) / 2));
      const neckFirst = Math.abs(r.pts[run[0]].x) < Math.abs(r.pts[(run[1] + 1) % r.pts.length].x);
      iQ = insertAlong(r, run, neckFirst ? d : total - d);
    }
  } else {
    const run = runOf(r, 'armhole')!;
    const notch = back.notches.length >= 2 ? lerp(back.notches[0][0], back.notches[1][0], 0.5) : r.pts[run[0] + 2];
    const atS = alongTo(r, run, notch);
    iQ = insertAlong(r, run, at !== undefined ? runLen(r, run) * clampAt(at, ARMHOLE_AT.min, ARMHOLE_AT.max) : Math.min(atS + 2, runLen(r, run) * 0.6));
  }
  const b = panels(back, { ring: r, i1: iQ, i2: iQ, pivot: dartTipOf(back, r), move: (q) => q, top: r.pts[iQ] }, ['Bodice centre back', 'Bodice side back'], ['Cut 2 (1 pair)', 'Cut 2 (1 pair)'], line === 'shoulder' ? { shoulderEase: 0.5 } : {});
  return { pieces: [f.centre, f.side, b.centre, b.side], lines: { front: f.line, back: b.line } };
}

/** How far along an edge's run its point nearest to q is (cm, from the run's start). */
function alongTo(r: Ring, run: [number, number], q: P): number {
  let s = 0;
  let best = Infinity;
  let at = 0;
  for (let i = run[0]; i <= run[1] + 1; i++) {
    if (i > run[0]) s += len(sub(r.pts[i], r.pts[i - 1]));
    if (len(sub(r.pts[i], q)) < best) {
      best = len(sub(r.pts[i], q));
      at = s;
    }
  }
  return at;
}

/** Where a princess line without a bust dart turns down: the waist dart's point, or where it would be. */
function dartTipOf(pc: Piece, r: Ring): P {
  const dl = pc.lines.map((l) => l.points()).find((q) => q.length === 3);
  if (dl) return dl[1];
  const eye = fishEyeOf(pc);
  if (eye) return eye[0];
  const sideRun = runOf(r, 'side')!;
  const waistSide = r.pts[(sideRun[1] + 1) % r.pts.length];
  return p(waistSide.x * 0.48, r.pts[sideRun[0]].y + 2.5);
}

