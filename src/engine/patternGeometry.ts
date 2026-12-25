// The pattern cutter's walk of a pattern's lines and notches, beside the seam check (qc.ts): no stitching or cutting line
// crosses itself, every notch is cut into the edge and prints as a slit in the allowance, and the balance notches on two
// edges that sew together meet. First written for the nightly geometry check (patternSweep.ts); since Dec 15 Print runs
// it on every person's own pattern too (Cat: check each person's final pattern before it prints, Dec 11).
import { P, len, sub } from './geometry';
import { Piece, cutLine } from './piece';
import { allNotches, insidePolygon, notchSlit } from './marks';
import type { Check } from './qc';

const r1 = (v: number) => Math.round(v * 10) / 10;

function segmentsCross(a: P, b: P, c: P, d: P): boolean {
  const o = (p: P, q: P, s: P) => (q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x);
  return o(c, d, a) * o(c, d, b) < -1e-9 && o(a, b, c) * o(a, b, d) < -1e-9;
}

/** Where a closed line crosses itself, or undefined when it doesn't. */
export function selfCrossing(pts: P[]): P | undefined {
  const q = len(sub(pts[0], pts[pts.length - 1])) < 1e-6 ? pts.slice(0, -1) : pts;
  const n = q.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(q[i], q[(i + 1) % n], q[j], q[(j + 1) % n])) return q[i];
    }
  return undefined;
}

/** A tagged edge of a piece as one line: its points in order from its top end, the distance along it of each (a dart
 *  that breaks the edge closed, so it adds nothing), and its length. */
interface Edge {
  pts: P[];
  along: number[];
  length: number;
}

/** Edges that a seam runs down from, and edges it runs down to. */
const TOP = ['waist', 'armhole', 'crotch', 'neck', 'shoulder', 'yoke', 'empire', 'princess'];
const BOTTOM = ['hem', 'sleeve-hem', 'flounce', 'tier', 'cuff'];

/** The runs of a piece's stitching line carrying `tag`, each from its end at the top of the seam (the waist or armhole
 *  end, else the higher end). A dart in the run is part of it, closed. */
function edgesOf(pc: Piece, tag: string): Edge[] {
  let { pts, tags } = pc.outline.taggedPoints(48);
  if (len(sub(pts[0], pts[pts.length - 1])) < 1e-6) pts = pts.slice(0, -1);
  const n = pts.length;
  const tagAt = (i: number) => tags[((i % n) + n) % n] ?? tags[tags.length - 1];
  const on = (i: number) => tagAt(i) === tag;
  // Start just after a segment that isn't on the seam, so a run that wraps round the outline's start is one run.
  const first = [...Array(n).keys()].find((i) => !on(i) && tagAt(i) !== 'dart');
  if (first === undefined) return [];
  const runs: { segs: number[]; before: string; after: string }[] = [];
  let cur: number[] | undefined;
  for (let k = 1; k <= n; k++) {
    const i = (first + k) % n;
    const t = tagAt(i);
    if (on(i) || (cur && t === 'dart')) {
      if (!cur) runs.push({ segs: (cur = []), before: tagAt(i - 1), after: '' });
      cur.push(i);
    } else if (cur) {
      // A dart at the end of a run isn't part of the seam.
      while (cur.length && tagAt(cur[cur.length - 1]) === 'dart') cur.pop();
      runs[runs.length - 1].after = tagAt(cur[cur.length - 1] + 1);
      cur = undefined;
    }
  }
  return runs.map(({ segs, before, after }) => {
    const down = TOP.includes(before) || BOTTOM.includes(after) ? true : TOP.includes(after) || BOTTOM.includes(before) ? false : pts[segs[0]].y <= pts[(segs[segs.length - 1] + 1) % n].y;
    const order = down ? segs : [...segs].reverse();
    const P0 = pts[down ? segs[0] : (segs[segs.length - 1] + 1) % n];
    const out: Edge = { pts: [P0], along: [0], length: 0 };
    for (const i of order) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const next = down ? b : a;
      const d = tagAt(i) === 'dart' ? 0 : len(sub(b, a));
      out.length += d;
      out.pts.push(next);
      out.along.push(out.length);
    }
    return out;
  });
}

/** How far along an edge a point sits, when it is on it (within 2 mm). */
function nearest(e: Edge, q: P): { d: number; at: number } | undefined {
  let best: { d: number; at: number } | undefined;
  for (let i = 0; i < e.pts.length - 1; i++) {
    const a = e.pts[i];
    const b = e.pts[i + 1];
    const ab = sub(b, a);
    const l2 = ab.x * ab.x + ab.y * ab.y;
    const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / l2));
    const d = len(sub(q, { x: a.x + ab.x * t, y: a.y + ab.y * t }));
    if (!best || d < best.d) best = { d, at: e.along[i] + Math.sqrt(l2) * t };
  }
  return best;
}

function alongEdge(e: Edge, q: P): number | undefined {
  const best = nearest(e, q);
  return best && best.d <= 0.2 ? best.at : undefined;
}

/** The notches on a piece's edges carrying `tag`, as balance marks: a single notch, or the middle of a double one (two
 *  notches within 1.5 cm), each at its distance along the edge from the top. */
function marksOn(pc: Piece, tag: string): { at: number; count: number }[] {
  const out: { at: number; count: number }[] = [];
  // A notch with a tick drawn in from it marks where the stitching stops (a vent's top), not a balance mark.
  const balance = pc.notches.filter(([q]) => !pc.lines.some((l) => len(sub(l.start, q)) < 0.05));
  let base = 0;
  for (const e of edgesOf(pc, tag)) {
    const at = balance
      .map(([q]) => alongEdge(e, q))
      .filter((v): v is number => v !== undefined)
      .sort((a, b) => a - b);
    for (const v of at) {
      const last = out[out.length - 1];
      if (last && Math.abs(base + v - last.at - 1) < 0.25 && last.count === 1) out[out.length - 1] = { at: (last.at + base + v) / 2, count: 2 };
      else out.push({ at: base + v, count: 1 });
    }
    base += e.length;
  }
  return out;
}

/** How far a notch can sit from the stitching line and still be cut into it: a notch is a 5 mm to 1 cm snip, and a
 *  double notch set either side of a point on a tight curve sits a few mm inside the curve. */
const NOTCH_OFF = 0.5;

/** Seams sewn front to back, edge to edge, with their balance notches matched. */
const NOTCHED = ['side', 'inseam', 'underarm', 'overarm'];
/** How far apart two notches that are meant to meet can be: 3 mm. */
const NOTCH_TOLERANCE = 0.3;

const isFront = (pc: Piece) => /front/i.test(pc.name);
const isBack = (pc: Piece) => /back/i.test(pc.name);

/** The balance marks on one edge with none at the same place on the edge it sews to. When one edge is shorter (part of
 *  the seam is on another piece, as a slant pocket's side front), the two are lined up at their lower ends. */
function unmatched(what: string, sides: [string, string], pcs: [Piece, Piece], tag: string | [string, string]): string[] {
  const [ta, tb] = typeof tag === 'string' ? [tag, tag] : tag;
  const total = (pc: Piece, t: string) => edgesOf(pc, t).reduce((s, e) => s + e.length, 0);
  const la = total(pcs[0], ta);
  const lb = total(pcs[1], tb);
  const fromBottom = Math.abs(la - lb) > NOTCH_TOLERANCE;
  const a = marksOn(pcs[0], ta).map((m) => ({ ...m, at: fromBottom ? la - m.at : m.at }));
  const b = marksOn(pcs[1], tb).map((m) => ({ ...m, at: fromBottom ? lb - m.at : m.at }));
  const word = fromBottom ? 'up from the bottom of' : 'down';
  const out: string[] = [];
  const near = (m: { at: number; count: number }, xs: { at: number; count: number }[]) => xs.some((x) => Math.abs(x.at - m.at) <= NOTCH_TOLERANCE);
  // Lined up at the lower ends, the longer edge's marks above the top of the shorter one are on the other piece.
  // A mark right at the top of the shorter edge meets the corner where the other piece joins (the foot of a slant
  // pocket's mouth): the corner is its partner, so a mark there on the longer edge is not a mark left alone (cold
  // tester walks, Dec 23).
  const reach = Math.min(la, lb) + NOTCH_TOLERANCE;
  const atCorner = (m: { at: number }, len: number) => fromBottom && len > Math.min(la, lb) && Math.abs(m.at - Math.min(la, lb)) <= NOTCH_TOLERANCE;
  for (const [mine, other, side, otherSide, len] of [[a, b, sides[0], sides[1], la], [b, a, sides[1], sides[0], lb]] as const)
    for (const m of mine)
      if (!near(m, other) && (!fromBottom || m.at <= reach) && !atCorner(m, len)) out.push(`${what}: ${m.count === 2 ? 'a double notch' : 'a notch'} ${r1(m.at)} cm ${word} the ${side} with none at that place on the ${otherSide}${other.length ? ` (it has ${other.map((x) => `${r1(x.at)} cm`).join(', ')})` : ''}`);
  return out;
}

/** Balance notches on the front's side of a seam with none at that place on the back's, or the other way round. */
export function notchProblems(pieces: Piece[]): string[] {
  const out: string[] = [];
  const own = pieces.filter((pc) => !pc.kind);
  const groupOf = (pc: Piece) => pc.name.replace(/\s*(front|back)\b.*$/i, '');
  for (const front of own.filter(isFront)) {
    const back = own.find((pc) => isBack(pc) && groupOf(pc) === groupOf(front) && !pc.meta.yoke === !front.meta.yoke);
    // Pieces cut whole carry both sides of the body, so their notches pair side by side.
    if (!back || front.meta.whole || back.meta.whole) continue;
    for (const tag of NOTCHED) {
      if (!edgesOf(front, tag).length || !edgesOf(back, tag).length) continue;
      out.push(...unmatched(`${front.name} / ${back.name} ${tag}`, ['front', 'back'], [front, back], tag));
    }
  }
  // A sleeve's two seam edges sew to each other.
  for (const sl of pieces.filter((pc) => /sleeve/i.test(pc.name) && !pc.kind)) {
    if (edgesOf(sl, 'sleeve-front').length && edgesOf(sl, 'sleeve-back').length) out.push(...unmatched(`${sl.name} seam`, ['front edge', 'back edge'], [sl, sl], ['sleeve-front', 'sleeve-back']));
  }
  return out;
}

/** What's wrong with each piece on its own: lines that cross themselves, and notches off the edge, printing as nothing
 *  or printing inside the piece. */
export function pieceProblems(pieces: Piece[]): string[] {
  const out: string[] = [];
  for (const pc of pieces) {
    const outline = pc.outline.points();
    const cut = cutLine(pc);
    if (![...outline, ...cut].every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))) {
      out.push(`${pc.name}: a point that isn't a number`);
      continue;
    }
    const s = selfCrossing(outline);
    if (s) out.push(`${pc.name}: the stitching line crosses itself near (${r1(s.x)}, ${r1(s.y)})`);
    const c = selfCrossing(cut);
    if (c && !s) out.push(`${pc.name}: the cutting line crosses itself near (${r1(c.x)}, ${r1(c.y)})`);
    // Every notch is cut into the edge of the piece, so it sits on the stitching line.
    const whole: Edge = { pts: outline, along: outline.map(() => 0), length: 0 };
    for (const [q] of pc.notches) {
      const d = nearest(whole, q)?.d ?? Infinity;
      if (d > NOTCH_OFF) out.push(`${pc.name}: a notch at (${r1(q.x)}, ${r1(q.y)}) is ${r1(d)} cm off the edge of the piece`);
    }
    // And every notch prints as a slit you can see, cut in from the cutting line through the allowance: the Chocolate
    // Barrel's knee and zip notches pointed into the piece, so they printed inside it where nobody cuts, and a belt loop
    // strip's notches (no allowance) printed as nothing (tester, Dec 6). On an edge with no allowance the snip goes in.
    for (const [q, dir] of allNotches(pc)) {
      const [a, b] = notchSlit(pc, q, dir);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (!(len(sub(a, b)) > 0.1)) out.push(`${pc.name}: a notch at (${r1(q.x)}, ${r1(q.y)}) prints as nothing`);
      else if (len(sub(a, q)) > 0.05 && insidePolygon(mid, outline)) out.push(`${pc.name}: a notch at (${r1(q.x)}, ${r1(q.y)}) prints inside the piece, not in its allowance`);
    }
  }
  return out;
}

/** Everything the walk finds, piece by piece and then across the seams' notches; empty when the lines are sound. */
const geometryProblems = (pieces: Piece[]): string[] => [...pieceProblems(pieces), ...notchProblems(pieces)];

/** The walk's faults as rows of the seam check that Print shows and the booklet lists. Only what it finds gets a row: a
 *  sound pattern's lines need none, and its list stays as it was. A place is named by its piece and seam, without the
 *  drafting grid's numbers, which mean nothing on paper. */
export function geometryChecks(pieces: Piece[]): Check[] {
  return geometryProblems(pieces).map((problem) => {
    const i = problem.indexOf(': ');
    return { group: 'Lines', label: problem.slice(0, i), detail: problem.slice(i + 2).replace(/ (near|at) \(-?[\d.]+, -?[\d.]+\)/g, ''), ok: false };
  });
}
