// Lay out pieces and export them at true scale: SVG and tiled PDF for home printing.
import { P, add, lerp, mul, p, sub, unit } from './geometry';
import { allNotches, drillHoles, edgeLabels, insidePolygon, notchSlit } from './marks';
import { MARK_TEXT, Piece, bounds, cutLine } from './piece';
import { DART_TAB_SIZE, DART_TAB_WORDS, dartTabWords } from './dartTab';
import { breakUnder } from './markBreaks';
import { PROFILE_RES, nestOutlines, profile } from './layplan';

const GAP = 4; // cm between pieces
const MARGIN = 3; // cm around the sheet

type LineStyle = 'cut' | 'stitch' | 'stitchSolid' | 'mark' | 'notch' | 'fine';

/** Typefaces: the Contour Line label face (tracked capitals) and the body face. */
export type Face = 'label' | 'body' | 'bodyMedium';

/** Drafting order, for showing a pattern being drawn: the stitching line, darts, grain and fold
 * marks, seam allowance, then notches and labels. */
export type DraftStep = 'outline' | 'darts' | 'grain' | 'allowance' | 'labels';
type Order = { piece?: number; step?: DraftStep };

export type Prim =
  | ({ kind: 'poly'; pts: P[]; style: LineStyle; closed: boolean } & Order)
  | ({
      kind: 'text';
      at: P;
      text: string;
      size: number;
      rotate: number;
      anchor: 'middle' | 'start';
      face?: Face;
      /** Extra space between letters, as a fraction of the size. */
      tracking?: number;
      grey?: number;
      /** The words as an inch file prints them, where rewriting `text` length by length would not add up (a finished
       *  mark's ease, rounded on its own, beside its body and finished size). */
      inch?: string;
    } & Order);

export interface Sheet {
  prims: Prim[];
  width: number; // cm
  height: number; // cm
}

/** Who and what the pattern is for, printed in each piece's information block. */
interface SheetInfo {
  pattern: string;
  /** A short name for the title card, e.g. the collection look's ("Mini Shirt Dress"). */
  name?: string;
  madeFor?: string;
  date?: string;
  /** A numbered drop's copy, e.g. "Drop 01 · No. 0127/600": in the title block and on every main piece. */
  edition?: string;
  /** An Archive cut's credit line, under the title. */
  credit?: string;
  /** The pattern code a fit tester types into the report form (patternCode.ts). */
  code?: string;
}

// Line weights follow the industry hierarchy: the cutting line is heaviest, the stitching line a
// fine dash, construction and balance lines finest of all.
export const STYLES: Record<LineStyle, { width: number; dash?: number[]; grey: number }> = {
  cut: { width: 0.05, grey: 0 },
  stitch: { width: 0.02, dash: [0.4, 0.25], grey: 0.35 },
  stitchSolid: { width: 0.03, grey: 0 },
  mark: { width: 0.025, grey: 0.1 },
  notch: { width: 0.05, grey: 0 },
  fine: { width: 0.015, dash: [0.8, 0.2, 0.12, 0.2], grey: 0.45 },
};

const FONT_FAMILY: Record<Face, string> = {
  label: "'Chakra Petch', Helvetica, Arial, sans-serif",
  body: "'Instrument Sans', Helvetica, Arial, sans-serif",
  bodyMedium: "'Instrument Sans', Helvetica, Arial, sans-serif",
};

function arrowHeads(a: P, b: P, head = 1.2): P[][] {
  const u = unit(sub(b, a));
  const n = p(-u.y, u.x);
  const side = (base: P, dir: number) => [
    add(add(base, mul(u, -head * dir)), mul(n, head * 0.45)),
    base,
    add(add(base, mul(u, -head * dir)), mul(n, -head * 0.45)),
  ];
  return [side(b, 1), side(a, -1)];
}

/**
 * Moves a grain arrow, its heads and its word to the nearest spot on the piece where neither the arrow nor its word
 * lies on the words that stay put (the name block, the piece's own labels, a fold's word) or on `keepOff` (the fold
 * bracket, the joining diamonds), and its word is off `wordOff` too (the page footers). Failing any spot, the arrow
 * is tried shorter, down to 4 cm. Nothing moves when it is already clear; false when it stays on a word.
 */
function moveGrain(g: { line: Extract<Prim, { kind: 'poly' }>; heads: Extract<Prim, { kind: 'poly' }>[]; word: Lab }, labs: Lab[], keepOff: Box[], wordOff: Box[], stitch: P[], replaced: (from: Box, to: Box) => void, names: Box[] = []): boolean {
  const [a, b] = g.line.pts;
  // `names`: seam names that found no place clear of the arrow once the labels were settled; the arrow keeps off them too.
  const fixed = [...labs.filter((l) => l !== g.word && l.rank <= 2).map((l) => l.box), ...names];
  const clear = (bx: Box, word: Box) => within(bx, stitch) && within(word, stitch) && ![...fixed, ...keepOff].some((o) => overlaps(o, bx) || overlaps(o, word)) && !wordOff.some((o) => overlaps(o, word));
  const arrowBox = (q: P, r: P) => lineBox(q, r, 0.8);
  // A trouser's arrow is its crease line, and stays where the crease is.
  if (labs.some((l) => /CREASE/.test(l.prim.text))) return true;
  if (!fixed.some((o) => overlaps(o, arrowBox(a, b)) || overlaps(o, g.word.box))) return true;
  const u = unit(sub(b, a));
  const n = p(-u.y, u.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const mid = lerp(a, b, 0.5);
  const xs = stitch.map((q) => dot(sub(q, mid), u));
  const ys = stitch.map((q) => dot(sub(q, mid), n));
  for (const keep of [1, 0.75, 0.5].filter((k) => k === 1 || len * k >= 4)) {
    const half = (len * keep) / 2;
    let best: P | undefined;
    for (let du = Math.min(...xs); du <= Math.max(...xs); du += 0.5)
      for (let dn = Math.min(...ys); dn <= Math.max(...ys); dn += 0.25) {
        const d = add(mul(u, du), mul(n, dn));
        if (best && Math.hypot(d.x, d.y) >= Math.hypot(best.x, best.y)) continue;
        const c = add(mid, d);
        const word = shifted(g.word.box, sub(c, mid));
        if (clear(arrowBox(add(c, mul(u, -half)), add(c, mul(u, half))), word)) best = d;
      }
    if (!best) continue;
    const c = add(mid, best);
    const [a2, b2] = [add(c, mul(u, -half)), add(c, mul(u, half))];
    const from = arrowBox(a, b);
    g.line.pts = [a2, b2];
    arrowHeads(a2, b2).forEach((h, k) => (g.heads[k].pts = h));
    g.word.prim.at = add(g.word.prim.at, best);
    g.word.box = shifted(g.word.box, best);
    g.word.along = [a2, b2];
    replaced(from, arrowBox(a2, b2));
    return true;
  }
  return false;
}

/** A drill hole: a small circle with a cross through it. */
function drill(at: P, r = 0.25): P[][] {
  const ring = Array.from({ length: 13 }, (_, i) => add(at, p(r * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6))));
  return [ring, [add(at, p(-r * 1.6, 0)), add(at, p(r * 1.6, 0))], [add(at, p(0, -r * 1.6)), add(at, p(0, r * 1.6))]];
}

/** The point of a polyline nearest to q. */
function nearest(q: P, pts: P[]): P {
  let best = pts[0];
  let bd = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ab = sub(b, a);
    const l2 = ab.x * ab.x + ab.y * ab.y;
    const k = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / l2)) : 0;
    const c = add(a, mul(ab, k));
    const d = Math.hypot(c.x - q.x, c.y - q.y);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/** The runs of a closed polyline that leave another by more than half a millimetre (and somewhere
 * by more than 2 mm), longest first, each with the points either side so it joins on. */
export function leaving(pts: P[], from: P[]): P[][] {
  const n = pts.length;
  const gap = pts.map((q) => {
    const c = nearest(q, from);
    return Math.hypot(c.x - q.x, c.y - q.y);
  });
  const off = gap.map((g) => g > 0.05);
  if (off.every(Boolean)) return [pts];
  const runs: P[][] = [];
  for (let i = 0; i < n; i++) {
    if (!off[i] || off[(i - 1 + n) % n]) continue;
    let j = i;
    while (off[(j + 1) % n] && j - i < n) j++;
    const run: P[] = [];
    let most = 0;
    for (let k = i - 1; k <= j + 1; k++) {
      run.push(pts[((k % n) + n) % n]);
      most = Math.max(most, gap[((k % n) + n) % n]);
    }
    // Under 2 mm apart (a curve meeting a new angle) is no line to cut.
    if (most > 0.2) runs.push(run);
  }
  const length = (r: P[]) => r.reduce((t, q, k) => (k ? t + Math.hypot(q.x - r[k - 1].x, q.y - r[k - 1].y) : 0), 0);
  return runs.sort((u, v) => length(v) - length(u));
}

// cm, the title card beside the test square: narrow enough to sit whole on page 3, the way the code card sits on page 1
// and the square on page 2. At 28 cm it ran across the join of pages 2 and 3 and printed cut in two, "Black Pleate|ated
// Skirt" (pretend tester DI walk, Nov 19).
const TITLE_W = 15.5;

/** Turn a vector by `deg` degrees clockwise (the way SVG and the labels rotate). */
const turn = (v: P, deg: number): P => {
  const a = (deg * Math.PI) / 180;
  return p(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a));
};

interface LayoutOptions {
  /** Draw the draft itself: the frame and the numbered construction points. */
  atelier?: boolean;
  /** The paper it prints on: on A0 the pieces are packed onto the fewest big sheets (Cat, Nov 12). */
  paper?: Paper;
  /** For the screen, not for printing: every piece the way up it is drafted (as Move points shows it), side by side.
   *  The printed sheet turns some end to end to save paper, so the Pattern view showed the skirt waist down and Move
   *  points showed it waist up (clarity review A7, Nov 22). The screen lays them out again to fit its window. */
  upright?: boolean;
}

// ---- Text extents, estimated for keeping labels clear of each other. The labels are drawn at 0.857
// of their size, with capitals about 0.6 em wide and tracking added to every letter; measured on the
// printed sheets. A little generous, so a fit is a real fit. ----
const CHAR_EM: Record<string, number> = { ' ': 0.25, '·': 0.35, '.': 0.25, ',': 0.25, ':': 0.25, '/': 0.45, '(': 0.38, ')': 0.38, '-': 0.4, '+': 0.6 };

/** The width of a label in cm. */
export function textWidth(t: string, size: number, tracking = 0): number {
  let em = 0;
  for (const c of t) em += CHAR_EM[c] ?? (/[a-z]/.test(c) ? 0.55 : /[0-9]/.test(c) ? 0.7 : 0.6);
  return (em + tracking * t.length) * size * 0.9;
}

/** A label's footprint: a rectangle centred at c, u along the reading direction, n down the text. */
interface Box {
  c: P;
  u: P;
  n: P;
  hw: number;
  hh: number;
}

const dot = (a: P, b: P) => a.x * b.x + a.y * b.y;

/** The box of a label whose baseline middle is at `at`, with a little room round it. */
function textBox(at: P, text: string, size: number, rotate: number, tracking = 0, pad = 0.15): Box {
  const u = turn(p(1, 0), rotate);
  const n = turn(p(0, 1), rotate);
  return { c: add(at, mul(n, -size * 0.32)), u, n, hw: textWidth(text, size, tracking) / 2 + pad, hh: size * 0.38 + pad };
}

/** A text's footprint on the sheet, as its four corners: what the page's own marks (the joining diamonds' words) keep off. */
export function textCorners(pr: Extract<Prim, { kind: 'text' }>): P[] {
  const b = textBox(pr.at, pr.text, pr.size, pr.rotate, pr.tracking ?? 0, 0);
  const [a, c, d, e] = corners(pr.anchor === 'start' ? { ...b, c: add(b.c, mul(b.u, b.hw)) } : b);
  // In order round the word.
  return [a, c, e, d];
}

/** A box along a line (a grain arrow), `across` wide. */
function lineBox(a: P, b: P, across: number): Box {
  const u = unit(sub(b, a));
  return { c: lerp(a, b, 0.5), u, n: p(-u.y, u.x), hw: Math.hypot(b.x - a.x, b.y - a.y) / 2, hh: across / 2 };
}

const shifted = (b: Box, d: P): Box => ({ ...b, c: add(b.c, d) });
const corners = (b: Box): P[] => [1, -1].flatMap((su) => [1, -1].map((sn) => add(b.c, add(mul(b.u, su * b.hw), mul(b.n, sn * b.hh)))));

/** How far b reaches into a along an axis: positive when their extents on it overlap. */
function reach(a: Box, b: Box, axis: P): number {
  const ext = (bx: Box) => bx.hw * Math.abs(dot(bx.u, axis)) + bx.hh * Math.abs(dot(bx.n, axis));
  return ext(a) + ext(b) - Math.abs(dot(sub(b.c, a.c), axis));
}

const overlaps = (a: Box, b: Box) => [a.u, a.n, b.u, b.n].every((ax) => reach(a, b, ax) > 0);
const within = (b: Box, poly: P[]) => corners(b).every((q) => insidePolygon(q, poly));

/** Whether the segment a-b reaches into the box. */
function crosses(b: Box, a: P, c: P): boolean {
  // In the box's own frame: along the text and down it, from its centre.
  const local = (q: P) => p(dot(sub(q, b.c), b.u), dot(sub(q, b.c), b.n));
  const A = local(a);
  const C = local(c);
  // Clip the segment to the box (Liang-Barsky): any of it left means it reaches in.
  let t0 = 0;
  let t1 = 1;
  const d = sub(C, A);
  for (const [pk, qk] of [
    [-d.x, A.x + b.hw],
    [d.x, b.hw - A.x],
    [-d.y, A.y + b.hh],
    [d.y, b.hh - A.y],
  ]) {
    if (pk === 0) {
      if (qk < 0) return false;
      continue;
    }
    const r = qk / pk;
    if (pk < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

/** Whether a polyline reaches into the box. */
const crossesLine = (b: Box, pts: P[]) => pts.some((q, i) => i > 0 && crosses(b, pts[i - 1], q));

type TextPrim = Extract<Prim, { kind: 'text' }>;

/** A label's box as drawn, by its anchor, with `pad` round it. */
function drawnBox(pr: TextPrim, size: number, pad: number): Box {
  const b = textBox(pr.at, pr.text, size, pr.rotate, pr.tracking ?? 0, pad);
  return pr.anchor === 'start' ? { ...b, c: add(b.c, mul(b.u, b.hw - pad)) } : b;
}

/** A projector page's pieces with their small words grown toward `least` (a label's size, in cm), each only as far as
 *  it crosses no line and no other word that it didn't cross already: a projector's light softens letters a few
 *  millimetres high on the weave (FK walk; Cat picked bolder, Dec 7). Grown blindly, a seam's name ran off a short
 *  shoulder across the cutting line and into its neighbours. */
export function grownWords(sheet: Sheet, least: number): Sheet {
  const lines = sheet.prims
    .filter((pr): pr is Extract<Prim, { kind: 'poly' }> => pr.kind === 'poly')
    .map((pr) => {
      const pts = pr.closed ? [...pr.pts, pr.pts[0]] : pr.pts;
      const xs = pts.map((q) => q.x);
      const ys = pts.map((q) => q.y);
      return { pts, lo: p(Math.min(...xs), Math.min(...ys)), hi: p(Math.max(...xs), Math.max(...ys)) };
    });
  // (Only the lines whose bounds come near a box can cross it.)
  const crossing = (b: Box, l: (typeof lines)[number]) => {
    const r = b.hw + b.hh;
    return b.c.x + r > l.lo.x && b.c.x - r < l.hi.x && b.c.y + r > l.lo.y && b.c.y - r < l.hi.y && crossesLine(b, l.pts);
  };
  const prims = [...sheet.prims];
  const boxOf = (i: number) => drawnBox(prims[i] as TextPrim, (prims[i] as TextPrim).size, 0.05);
  const words = prims.map((pr, i) => (pr.kind === 'text' ? i : -1)).filter((i) => i >= 0);
  for (const i of words) {
    const pr = prims[i] as TextPrim;
    if (pr.piece === undefined || pr.size >= least) continue;
    const was = boxOf(i);
    const crossedLines = new Set(lines.filter((l) => crossing(was, l)));
    const others = words.filter((j) => j !== i);
    const crossedWords = new Set(others.filter((j) => overlaps(was, boxOf(j))));
    // As it grows, a word may also step off its line a little, or slide along it: a seam's name sits just inside its
    // stitching line, often on a curve, and grown where it was it would run over the line.
    const n = turn(p(0, 1), pr.rotate);
    const u = turn(p(1, 0), pr.rotate);
    grow: for (let size = least; size > pr.size; size -= 0.02) {
      const dh = (size - pr.size) * 0.76;
      for (const [k, slide] of [0, 1, -1, 2, -2, 3, -3].flatMap((k) => [0, 1, -1, 2, -2].map((sl) => [k, sl]))) {
        const at = add(pr.at, add(mul(n, k * dh), mul(u, slide)));
        const b = drawnBox({ ...pr, at }, size, 0.05);
        // (Never stepping over a line on the way: the word belongs on its own side of it.)
        const path = k || slide ? lineBox(was.c, b.c, 0.001) : undefined;
        const clear =
          lines.every((l) => crossedLines.has(l) || (!crossing(b, l) && !(path && crossing(path, l)))) && others.every((j) => crossedWords.has(j) || !overlaps(b, boxOf(j)));
        if (clear) {
          prims[i] = { ...pr, at, size };
          break grow;
        }
      }
    }
  }
  return { ...sheet, prims };
}

/** A label on a piece and how freely it moves out of another's way: the name block (rank 0) stays,
 * grain and fold labels (1) slide along their line, the piece's own marks (2), seam names (3) and
 * balance lines (4) give way in that order. */
interface Lab {
  prim: TextPrim;
  box: Box;
  rank: number;
  /** The line the label sits beside (a grain arrow, a fold): it stays within that line's reach. */
  along?: [P, P];
  /** Furniture only labels of this rank or more give way to: the footer rows (a grain or fold label pushed out of one
   *  landed on a diamond). */
  minRank?: number;
  /** Furniture a label keeps off only when it can (a page's cut line, the grain arrow): a label moving off anything
   *  else may land on it, or a seam name near a page join found nowhere to go and stayed on its diamond. */
  soft?: boolean;
  /** Never moved onto the places `settle` is given as `never` (a finished mark's words, kept off the grain arrow). */
  offArrow?: boolean;
  /** The edge a seam name names: moved to make room, it stays within `SEAM_NAME_REACH` of it. */
  edge?: P[];
}

/** How far from its own edge a seam name may be moved, in cm. Further, it read as naming the wrong line: the Ice Peplum
 *  side front's "PEPLUM SEAM" was pushed up above the waist bullseye, a few cm from the seam it names (EN walk, Nov 28). */
const SEAM_NAME_REACH = 3.5;

const LABEL_GAP = 0.3;

/** How far a point is from the segment a to b. */
function segmentDistance(q: P, a: P, b: P): number {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 ? Math.min(1, Math.max(0, dot(sub(q, a), ab) / l2)) : 0;
  return Math.hypot(q.x - a.x - ab.x * t, q.y - a.y - ab.y * t);
}

function moveLab(l: Lab, d: P) {
  l.prim.at = add(l.prim.at, d);
  l.box = shifted(l.box, d);
}

/** Whether a label beside a line would still be beside it, and a seam name still beside its edge. */
function besides(l: Lab, box: Box): boolean {
  if (l.edge && !l.edge.some((a, i) => i > 0 && segmentDistance(box.c, l.edge![i - 1], a) <= SEAM_NAME_REACH)) return false;
  if (!l.along) return true;
  const [a, b] = l.along;
  const u = unit(sub(b, a));
  const t = dot(sub(box.c, a), u);
  return t >= -0.2 && t <= Math.hypot(b.x - a.x, b.y - a.y) + 0.2;
}

/**
 * Nudge the labels of one piece apart. A label that strays outside the stitching line is first
 * brought back in along its reading direction; then, for each pair that collide, the one that gives
 * way moves the shortest valid distance along or across its text, a grain or fold label preferring to
 * slide along its line. Nothing moves onto a higher-ranked label, onto a line drawn across the piece
 * (`marks`), or off the piece.
 */
/** `marks`: lines a label isn't moved onto, unless it already sat on one. `never`: places a label marked `offArrow` is never
 *  moved onto. */
function settle(labs: Lab[], poly: P[], marks: P[][] = [], never: Box[] = []) {
  for (const l of labs) {
    if (l.rank === 0 || within(l.box, poly)) continue;
    outer: for (let d = 0.5; d <= 4; d += 0.5)
      for (const s of [-1, 1]) {
        const m = mul(l.box.u, s * d);
        if (within(shifted(l.box, m), poly) && besides(l, shifted(l.box, m))) {
          moveLab(l, m);
          break outer;
        }
      }
  }
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (let i = 0; i < labs.length; i++)
      for (let j = i + 1; j < labs.length; j++) {
        const a = labs[i];
        const b = labs[j];
        if (!overlaps(a.box, b.box)) continue;
        const [stay, mv] = b.rank >= a.rank ? [a, b] : [b, a];
        if (mv.rank === 0 || (stay.minRank && mv.rank < stay.minRank)) continue;
        const others = labs.filter((o) => o !== mv && o !== stay);
        // Just clear of the other label along each axis, or farther when something else is there.
        const options = [mv.box.u, mv.box.n].flatMap((ax) => {
          const need = reach(stay.box, mv.box, ax) + LABEL_GAP;
          // A seam name, held beside its edge, may slide further along it to find room.
          const further = mv.edge && ax === mv.box.u ? [4, 6, 8, 10, 13, 16] : [];
          return [0, 0.5, 1, 1.5, 2, 3, ...further].flatMap((more) => [mul(ax, need + more), mul(ax, -need - more)]);
        });
        const dist = (m: P) => Math.hypot(m.x, m.y);
        const inside = (m: P) => within(shifted(mv.box, m), poly) && besides(mv, shifted(mv.box, m));
        // Nor onto a line drawn across the piece, unless it already sat on one.
        const onLine = marks.some((ln) => crossesLine(mv.box, ln));
        const clear = (m: P) => {
          const bx = shifted(mv.box, m);
          return !overlaps(bx, stay.box) && !others.some((o) => o.rank <= mv.rank && !(o.minRank && mv.rank < o.minRank) && !(o.soft && !stay.soft) && overlaps(o.box, bx)) && (onLine || !marks.some((ln) => crossesLine(bx, ln))) && !(mv.offArrow && never.some((o) => overlaps(bx, o)));
        };
        const valid = options.filter((m) => inside(m) && clear(m)).sort((x, y) => dist(x) - dist(y));
        // A grain or fold label slides along its line rather than away from it, when it can.
        const slide = mv.along ? valid.find((m) => Math.abs(dot(unit(m), mv.box.u)) > 0.9) : undefined;
        const choice = slide ?? valid[0];
        if (choice) {
          moveLab(mv, choice);
          moved = true;
        }
      }
    if (!moved) break;
  }
  // A piece's own word or a line's name still on another word after that, with every near spot taken by a joining
  // diamond or the piece's edge, goes to the nearest clear spot further off, on the same side of the lines drawn on the
  // piece: the Eighties slouch top's BICEP LINE was left on the sleeve's FRONT, and the Power blazer's ROLL LINE on its
  // collar's name (bug hunt, Dec 22). Seam names are not moved this far: one left with no room is left off (below).
  for (const mv of labs) {
    if (mv.rank !== 2 && mv.rank !== 4) continue;
    const stay = labs.find((o) => o !== mv && o.prim.text && o.rank <= mv.rank && o.rank !== 3 && overlaps(o.box, mv.box));
    if (!stay) continue;
    const onLine = marks.some((ln) => crossesLine(mv.box, ln));
    const clear = (m: P) => {
      const bx = shifted(mv.box, m);
      // Nor over a line on the way there, so it stays on its own side of the bicep or roll line.
      const path = lineBox(mv.box.c, bx.c, 0.01);
      return within(bx, poly) && besides(mv, bx) && !labs.some((o) => o !== mv && !(o.minRank && mv.rank < o.minRank) && overlaps(o.box, bx)) && (onLine || !marks.some((ln) => crossesLine(bx, ln))) && !marks.some((ln) => crossesLine(path, ln)) && !(mv.offArrow && never.some((o) => overlaps(bx, o)));
    };
    let best: P | undefined;
    for (let du = -8; du <= 8; du += 0.5)
      for (let dn = -3; dn <= 3; dn += 0.25) {
        const m = add(mul(mv.box.u, du), mul(mv.box.n, dn));
        if ((!best || Math.hypot(m.x, m.y) < Math.hypot(best.x, best.y)) && clear(m)) best = m;
      }
    if (best) moveLab(mv, best);
  }
}

/**
 * Pairs of labels on the same piece whose footprints overlap, by the estimate the labels are placed
 * with: the check a layout is held to.
 */
export function labelCollisions(sheet: Sheet): [string, string][] {
  const out: [string, string][] = [];
  const byPiece = new Map<number, TextPrim[]>();
  for (const pr of sheet.prims) {
    if (pr.kind !== 'text' || pr.piece === undefined) continue;
    byPiece.set(pr.piece, [...(byPiece.get(pr.piece) ?? []), pr]);
  }
  for (const prims of byPiece.values()) {
    const boxes = prims.map((pr) => textBox(pr.at, pr.text, pr.size, pr.rotate, pr.tracking ?? 0, 0));
    for (let i = 0; i < prims.length; i++)
      for (let j = i + 1; j < prims.length; j++) if (overlaps(boxes[i], boxes[j])) out.push([prims[i].text, prims[j].text]);
  }
  return out;
}

/** The piece labels that a joining diamond on A4 or Letter pages would print over: the check a layout is held to. */
export function diamondCollisions(sheet: Sheet, words = false): { piece: number; text: string }[] {
  const out: { piece: number; text: string }[] = [];
  for (const pr of sheet.prims) {
    if (pr.kind !== 'text' || pr.piece === undefined) continue;
    const box = textBox(pr.at, pr.text, pr.size, pr.rotate, pr.tracking ?? 0, 0);
    // The diamond itself, without the room kept round it.
    const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => add(box.c, add(mul(box.u, a * box.hw), mul(box.n, b * box.hh)))));
    // `words`: the diamond with its OVER or UNDER words beside it.
    if (joinDiamonds(corners).some((d) => overlaps(box, words ? { ...d, hw: d.hw - 0.4, hh: d.hh - 0.4 } : { ...d, hw: 0.4, hh: 0.4 }))) out.push({ piece: pr.piece, text: pr.text });
  }
  return out;
}

/** The piece labels printed in a page's footer row (A4 or Letter), where the footer covers them. */
export function footerCollisions(sheet: Sheet): { piece: number; text: string }[] {
  const out: { piece: number; text: string }[] = [];
  for (const pr of sheet.prims) {
    if (pr.kind !== 'text' || pr.piece === undefined) continue;
    const box = textBox(pr.at, pr.text, pr.size, pr.rotate, pr.tracking ?? 0, 0);
    const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => add(box.c, add(mul(box.u, a * box.hw), mul(box.n, b * box.hh)))));
    if (footerRows(corners).some((f) => overlaps(box, f))) out.push({ piece: pr.piece, text: pr.text });
  }
  return out;
}

/** The piece labels printed across a page's cut line (A4 or Letter), cut in two when the page is trimmed. */
export function cutCollisions(sheet: Sheet): { piece: number; text: string }[] {
  const out: { piece: number; text: string }[] = [];
  for (const pr of sheet.prims) {
    if (pr.kind !== 'text' || pr.piece === undefined) continue;
    const box = textBox(pr.at, pr.text, pr.size, pr.rotate, pr.tracking ?? 0, 0);
    const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => add(box.c, add(mul(box.u, a * box.hw), mul(box.n, b * box.hh)))));
    if (cutLines(corners).some((f) => overlaps(box, f))) out.push({ piece: pr.piece, text: pr.text });
  }
  return out;
}

/** The piece labels printed on their piece's grain arrow. */
export function grainCollisions(sheet: Sheet): { piece: number; text: string }[] {
  // The arrow is the line with a head at each end (the piece's other lines are drawn in the same step).
  const polys = sheet.prims.filter((pr) => pr.kind === 'poly' && pr.step === 'grain').map((pr) => pr as Extract<Prim, { kind: 'poly' }>);
  const tip = (q: P) => polys.some((h) => h.pts.length === 3 && Math.hypot(h.pts[1].x - q.x, h.pts[1].y - q.y) < 1e-6);
  const arrows = polys.filter((pr) => pr.pts.length === 2 && tip(pr.pts[0]) && tip(pr.pts[1]));
  const out: { piece: number; text: string }[] = [];
  for (const pr of sheet.prims) {
    if (pr.kind !== 'text' || pr.piece === undefined) continue;
    const box = textBox(pr.at, pr.text, pr.size, pr.rotate, pr.tracking ?? 0, 0);
    if (arrows.some((a) => a.piece === pr.piece && overlaps(box, lineBox(a.pts[0], a.pts[1], 0.8)))) out.push({ piece: pr.piece, text: pr.text });
  }
  return out;
}

/** Shorter words for an information line that will not fit its piece. */
const ABBREVIATIONS: [RegExp, string][] = [
  [/ \(1 PAIR\)/, ''],
  [/ \(2 PAIRS\)/, ''],
  [/SELF FABRIC/, 'SELF'],
  [/INTERFACING/, 'INTERF.'],
  [/LINING OR POCKETING/, 'LINING'],
  [/, INTERFACED/, ''],
];

/** Fabric notes reworded for the piece as cut. */
const FABRIC_NOTES: [RegExp, string][] = [
  // The collar is cut on the fold with one straight grain, so both layers are on it.
  [/^Upper collar in self, under collar in self on the bias \+ interfacing$/i, 'Upper and under collar in self + interfacing'],
];

/**
 * The information line broken at its separators to fit `free` cm: a piece's number and cutting
 * together, the fabric on a line of its own, then shorter words, and the fabric dropped altogether
 * before the number and cutting are squeezed.
 */
export function wrapInfo(line: string, size: number, tracking: number, free: number): string[] {
  const fits = (t: string) => textWidth(t, size, tracking) <= free;
  if (fits(line)) return [line];
  const abbreviate = (t: string) => ABBREVIATIONS.reduce((s, [re, to]) => s.replace(re, to), t);
  const pack = (parts: string[]) => {
    const out: string[] = [];
    for (const part of parts) {
      const last = out[out.length - 1];
      if (last !== undefined && fits(`${last} · ${part}`)) out[out.length - 1] = `${last} · ${part}`;
      else out.push(part);
    }
    return out;
  };
  let parts = line.split(' · ');
  let lines = pack(parts);
  if (lines.every(fits)) return lines;
  parts = parts.map(abbreviate);
  lines = pack(parts);
  if (lines.every(fits)) return lines;
  // The fabric is the last part, after the number and the cutting.
  if (parts.length > 2) {
    lines = pack(parts.slice(0, 2));
    if (lines.every(fits)) return lines;
  }
  return lines;
}

/**
 * The information line as one row of at most `avail` cm, for a band too shallow to stack it: whole,
 * then in shorter words, then without the fabric, and at the least the cutting alone.
 */
export function fitRow(line: string, size: number, tracking: number, avail: number): string {
  const parts = line.split(' · ');
  const abbreviate = (t: string) => ABBREVIATIONS.reduce((s, [re, to]) => s.replace(re, to), t);
  const tries = [line, abbreviate(line), parts.slice(0, 2).join(' · '), abbreviate(parts.slice(0, 2).join(' · ')), parts[1] ?? parts[0], abbreviate(parts[1] ?? parts[0])];
  return tries.find((t) => textWidth(t, size, tracking) <= avail) ?? tries[tries.length - 1];
}

/** A line of plain words broken at its spaces into lines of at most `free` cm. */
function wrapWords(line: string, size: number, tracking: number, free: number): string[] {
  const out: string[] = [];
  // A number stays on the line with its unit ("127 cm", "30 × 20 cm"): each printed line is turned into inches on its
  // own, so "127" left at a line's end and "cm." at the next's start stayed in cm in an inch file (DI walk, Nov 19).
  const GLUE = '\u00a0';
  // In capitals too: the peplum's "7.6" / "CM BELOW THE WAIST" stayed in cm in an inch file (DR walk, Nov 20).
  const glued = line.replace(/ × /g, `${GLUE}×${GLUE}`).replace(/(\d) (?=(cm|mm|m|in|yd)\b)/gi, `$1${GLUE}`);
  for (const word of glued.split(' ').map((w) => w.split(GLUE).join(' '))) {
    const last = out[out.length - 1];
    if (last !== undefined && textWidth(`${last} ${word}`, size, tracking) <= free) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** The largest run of a span [lo, hi] left after cutting out `holes`, nearest to `at`. */
function freeRun(lo: number, hi: number, holes: [number, number][], at: number): [number, number] {
  let runs: [number, number][] = [[lo, hi]];
  for (const [a, b] of holes)
    runs = runs.flatMap(([x, y]): [number, number][] => (b <= x || a >= y ? [[x, y]] : [...(a > x ? [[x, a] as [number, number]] : []), ...(b < y ? [[b, y] as [number, number]] : [])]));
  runs = runs.filter(([x, y]) => y > x);
  if (!runs.length) return [lo, hi];
  const contains = runs.find(([x, y]) => at >= x && at <= y);
  return contains ?? runs.reduce((best, r) => (r[1] - r[0] > best[1] - best[0] ? r : best));
}

interface Packed {
  /** Where each piece's bounding box goes, its top-left corner. */
  at: P[];
  /** Which pieces lie turned end to end (180 degrees about their box's centre); the box is the same. */
  turned: boolean[];
  width: number;
  height: number;
}

/** A piece's points turned end to end within its box. */
export const turnedInBox = (q: P, [x0, y0, x1, y1]: [number, number, number, number]): P => p(x0 + x1 - q.x, y0 + y1 - q.y);

/** The title block's footprint, from the sheet's margin: the test square and the card beside it. */
// The tester email says the pattern code is at the top of page 1 and the test square on page 2 (46 testers had it,
// Nov 17; Cat: no correction email), so the sheet opens with a small card holding the code, inside the first page on
// A4 and Letter, then the square, wholly inside the second page, then a narrower title card. The three take the same
// 56 cm as the square and the 46 cm card did before, so every piece prints exactly where it did and on as many pages.
const CODE_W = 15.5; // cm: x 3 to 18.5, inside page 1 (A4 prints to 19, Letter to 19.59)
/** How far down the sheet page 1's code card reaches, in cm: the big page name on that page goes below it. */
export const CODE_CARD_BOTTOM = MARGIN + 10;
const SQUARE_AT = 17; // cm from the margin: x 20 to 30, inside page 2 (A4 from 18, Letter from 18.59) and clear of page 1
/** The test square's left edge on the sheet, cm; the print check measures it on page A2. */
export const TEST_SQUARE_X = MARGIN + SQUARE_AT;
const TITLE_AT = 35.4; // cm from the margin: x 38.4 to 53.9, inside page 3 (A4 37 to 54, Letter 38.18 to 55.77)
// The block keeps the 56 cm it always took, so every piece prints exactly where it did and on as many pages.
const TITLE_BLOCK = { w: 56, h: 10 };
/** Where the title block ends across the sheet, in cm: the big page names on the pages it crosses go below it. */
export const TITLE_BLOCK_RIGHT = MARGIN + TITLE_BLOCK.w;

/** The vertical span of an outline in each column across it, from its box's top left. */
interface ColumnSpans {
  x0: number;
  y0: number;
  step: number;
  top: number[];
  bottom: number[];
}

/** An outline's columns, in its own coordinates, for counting the pages it inks. */
export function columnSpans(outline: P[]): ColumnSpans {
  const prof = profile(outline);
  return { x0: Math.min(...outline.map((q) => q.x)), y0: Math.min(...outline.map((q) => q.y)), step: PROFILE_RES, top: prof.top, bottom: prof.bottom };
}

/**
 * The A4 pages a packing takes, counting the tiles the title block and the pieces touch: each
 * piece by its outline's columns when given (`spans`, from its box's top left), else by its box.
 */
export function packedPages(k: Packed, sizes: { w: number; h: number }[], spans?: ColumnSpans[], [pw, ph]: [number, number] = PAPER_CM.a4): number {
  const stepX = pw - 2 * PAGE_MARGIN - OVERLAP;
  const stepY = ph - 2 * PAGE_MARGIN - OVERLAP;
  const w = k.width + 2 * MARGIN;
  const h = k.height + 2 * MARGIN;
  const cols = Math.max(1, Math.ceil((w - OVERLAP) / stepX));
  const rows = Math.max(1, Math.ceil((h - OVERLAP) / stepY));
  const boxes = [{ x: MARGIN, y: MARGIN, ...TITLE_BLOCK }, ...sizes.map((s, i) => ({ x: k.at[i].x + MARGIN, y: k.at[i].y + MARGIN, w: s.w, h: s.h }))];
  const touches = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) => b.x < x + stepX + OVERLAP && b.x + b.w > x && b.y < y + stepY + OVERLAP && b.y + b.h > y;
  // Whether a piece's outline reaches the tile: some column of it crosses the tile's width with its
  // span crossing the tile's height.
  const inks = (i: number, x: number, y: number) => {
    const sp = spans?.[i];
    if (!sp) return true;
    const ox = boxes[i + 1].x + sp.x0;
    const oy = boxes[i + 1].y + sp.y0;
    const c0 = Math.max(0, Math.floor((x - ox) / sp.step));
    const c1 = Math.min(sp.top.length - 1, Math.ceil((x + stepX + OVERLAP - ox) / sp.step));
    for (let c = c0; c <= c1; c++) if (oy + sp.top[c] < y + stepY + OVERLAP && oy + sp.bottom[c] > y) return true;
    return false;
  };
  let n = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = c * stepX;
      const y = r * stepY;
      if (boxes.some((b, i) => touches(b, x, y) && (i === 0 || inks(i - 1, x, y)))) n++;
    }
  return n;
}

/**
 * The pieces nested by their cutting lines, the way that takes the fewest A4 pages on a sheet not
 * much longer than it is wide: a range of sheet widths is tried, each filling whole columns of
 * pages, with the pieces taken tallest, biggest or widest first, dropped as low as they go or
 * filling the left first. Each piece may also lie turned end to end, which keeps its grain line
 * vertical on the sheet (a quarter turn would not, and the sheet is for cutting). Each returned
 * position is where the piece's bounding box goes.
 */
export function pack(outlines: P[][], boxes: [number, number, number, number][], paper: Paper = 'a4'): Packed {
  if (!outlines.length) return { at: [], turned: [], width: 0, height: 0 };
  const sizes = boxes.map(([x0, y0, x1, y1]) => ({ w: x1 - x0, h: y1 - y0, x: x0, y: y0 }));
  const turned = outlines.map((o, i) => o.map((q) => turnedInBox(q, boxes[i])));
  // Each outline's columns within its box, both ways round, for counting the pages it inks.
  const spansOf = (os: P[][]) => os.map((o, i) => columnSpans(o.map((q) => p(q.x - sizes[i].x, q.y - sizes[i].y))));
  const spans = { plain: spansOf(outlines), turned: spansOf(turned) };
  const widest = Math.max(...sizes.map((s) => s.w));
  const all = sizes.reduce((t, s) => t + s.w + GAP, -GAP);
  const stepX = PAPER_CM.a4[0] - 2 * PAGE_MARGIN - OVERLAP;
  const oblong = (k: Packed) => Math.abs(Math.log((k.width + 2 * MARGIN) / (k.height + 2 * MARGIN)));
  const targets = new Set<number>();
  for (let k = 1; k * stepX + OVERLAP - 2 * MARGIN < all + stepX; k++) targets.add(Math.max(widest, k * stepX + OVERLAP - 2 * MARGIN - 0.01));
  for (let i = 0; i <= 12; i++) targets.add(widest + ((all - widest) * i) / 12);
  // On A0, widths that fill whole big sheets too, standing or lying.
  const big = paper === 'a0' ? [PAPER_CM.a0, [PAPER_CM.a0[1], PAPER_CM.a0[0]] as [number, number]] : [];
  for (const [bw] of big) for (let k = 1; k * (bw - 2 * PAGE_MARGIN - OVERLAP) < all + bw; k++) targets.add(Math.max(widest, k * (bw - 2 * PAGE_MARGIN - OVERLAP) + OVERLAP - 2 * MARGIN - 0.01));
  const orders = {
    height: sizes.map((_, i) => i).sort((a, b) => sizes[b].h - sizes[a].h || sizes[b].w - sizes[a].w),
    area: sizes.map((_, i) => i).sort((a, b) => sizes[b].w * sizes[b].h - sizes[a].w * sizes[a].h),
    width: sizes.map((_, i) => i).sort((a, b) => sizes[b].w - sizes[a].w || sizes[b].h - sizes[a].h),
  };
  let best: Packed | undefined;
  let bestPages = Infinity;
  let bestSheets = Infinity;
  for (const target of targets)
    for (const order of Object.values(orders))
    for (const policy of ['low', 'left', 'snug'] as const) {
      const nest = nestOutlines(outlines, Math.max(target, TITLE_BLOCK.w) + GAP, GAP, order, TITLE_BLOCK, policy, turned);
      // From the outline's translation to where its box's top-left corner lands.
      const k: Packed = { at: nest.at.map((d, i) => p(d.x + sizes[i].x, d.y + sizes[i].y)), turned: nest.turned, width: nest.width, height: nest.height };
      // Fewest pages, a sheet longer than twice its width counting as a page more, since it tapes
      // together awkwardly; among equals the squarer sheet.
      const sp = k.turned.map((tn, i) => (tn ? spans.turned[i] : spans.plain[i]));
      // On A0 the fewest big sheets come first: a third sheet for a cuff's last few cm is paper and money wasted at
      // the copy shop (Cat's leopard shirt dress, Nov 12). Then the fewest A4 pages, for printing it at home.
      const sheets = big.length ? Math.min(...big.map((b) => packedPages(k, sizes, sp, b))) : 0;
      const n = packedPages(k, sizes, sp) + (oblong(k) > Math.log(2) ? 1 : 0);
      if (sheets < bestSheets || (sheets === bestSheets && (n < bestPages || (n === bestPages && best && oblong(k) < oblong(best))))) {
        best = k;
        bestPages = n;
        bestSheets = sheets;
      }
    }
  return best!;
}

/** Pieces in one row, none turned: for the screen, which lays them out again to fit its window. */
function sideBySide(boxes: [number, number, number, number][]): Packed {
  let x = 0;
  const at = boxes.map(([x0, , x1]) => {
    const here = p(x, 0);
    x += x1 - x0 + GAP;
    return here;
  });
  return { at, turned: boxes.map(() => false), width: Math.max(0, x - GAP), height: Math.max(0, ...boxes.map(([, y0, , y1]) => y1 - y0)) };
}

export function layout(pieces: Piece[], title: string, notes: string[], info?: SheetInfo, opts: LayoutOptions = {}): Sheet {
  const prims: Prim[] = [];
  let order: Order = {};
  const poly = (pts: P[], style: LineStyle, closed = false) => prims.push({ kind: 'poly', pts, style, closed, ...order });
  const text = (
    at: P,
    t: string,
    size: number,
    rotate = 0,
    anchor: 'middle' | 'start' = 'middle',
    opts: { face?: Face; tracking?: number; grey?: number; inch?: string } = {},
  ): TextPrim => {
    const pr: TextPrim = { kind: 'text', at, text: t, size, rotate, anchor, ...opts, ...order };
    prims.push(pr);
    return pr;
  };

  // Title block: the code card, the 10 cm test square and the title card across the top. The pieces are nested
  // by their cutting lines beside and below it, the way they are drawn.
  const boxes = pieces.map((pc) => bounds(pc));
  const packed = opts.upright ? sideBySide(boxes) : pack(pieces.map((pc) => cutLine(pc)), boxes, opts.paper);
  pieces.forEach((pc, piece) => {
    const [x0, y0] = boxes[piece];
    const at = add(packed.at[piece], p(MARGIN, MARGIN));
    const off = sub(at, p(x0, y0));
    // Onto the sheet. A piece the packer turned end to end is drawn the way up it is drafted, words and all, and then
    // turned half round about its box's middle, so its words read the right way up on the piece, not the sheet: cut out
    // and held waist up, the Chocolate Barrel's back read upside down when its words were kept upright on the sheet (fit
    // tester, Dec 1; Cat picked "words turn with the piece").
    const turned = packed.turned[piece];
    const t = (q: P) => add(q, off);
    // (A label's baseline point: where it is drafted, now that a turned piece is turned after its words are set.)
    const tl = (q: P, ..._sizeAndTurn: number[]) => t(q);
    const [bx0, by0, bx1, by1] = boxes[piece];
    const C = add(p((bx0 + bx1) / 2, (by0 + by1) / 2), off);
    const half = (q: P) => sub(mul(C, 2), q);
    const stitch = pc.outline.points().map(t);
    // The page marks the words keep off lie where the turned piece will be, so they are found there and brought round.
    const laid = turned ? stitch.map(half) : stitch;
    const bring = (b: Box): Box => (turned ? { ...b, c: half(b.c) } : b);
    const labs: Lab[] = [];
    const lab = (prim: TextPrim, rank: number, tracking = 0, along?: [P, P], edge?: P[]) =>
      labs.push({ prim, box: textBox(prim.at, prim.text, prim.size, prim.rotate, tracking), rank, ...(along ? { along } : {}), ...(edge ? { edge } : {}) });
    order = { piece, step: 'allowance' };
    poly(cutLine(pc).map(t), 'cut', true);
    order = { piece, step: 'outline' };
    // A couture pattern is thread-traced along the stitching line, so it is drawn solid.
    poly(stitch, pc.meta.threadTrace ? 'stitchSolid' : 'stitch', true);
    // A second line for one side of the body: drawn only where it leaves the main one, and named
    // between the two lines.
    if (pc.alternate) {
      const alt = leaving(pc.alternate.outline.points(), pc.outline.points());
      alt.forEach((run) => poly(run.map(t), pc.meta.threadTrace ? 'stitchSolid' : 'stitch'));
      leaving(cutLine(pc, pc.alternate.outline), cutLine(pc)).forEach((run) => poly(run.map(t), 'cut'));
      const run = alt[0];
      if (run && run.length > 1) {
        const k = Math.floor(run.length / 2);
        const mid = run[k];
        const near = nearest(mid, pc.outline.points());
        const u = unit(sub(run[Math.min(run.length - 1, k + 1)], run[Math.max(0, k - 1)]));
        let rot = (Math.atan2(u.y, u.x) * 180) / Math.PI;
        if (rot > 90) rot -= 180;
        if (rot <= -90) rot += 180;
        lab(text(tl(add(lerp(mid, near, 0.5), p(0, 0.18)), 0.45, rot), `${pc.alternate.label} LINE`, 0.45, rot, 'middle', { face: 'label', tracking: 0.12 }), 4, 0.12);
      }
    }
    if (opts.atelier && pc.draft) {
      pc.draft.frame.forEach((ln) => poly(ln.map(t), 'fine'));
      pc.draft.points.forEach((dp) => {
        const c = t(dp.at);
        poly(Array.from({ length: 13 }, (_, i) => add(c, p(0.18 * Math.cos((i * Math.PI) / 6), 0.18 * Math.sin((i * Math.PI) / 6)))), 'mark', true);
        text(add(c, p(0.35, -0.3)), dp.n, 0.65, 0, 'start', { face: 'label', tracking: 0.05 });
      });
    }
    order = { piece, step: 'darts' };
    // The lines drawn across the piece (a roll line, dart legs, a pocket, a fold line): the name
    // block keeps off them.
    // The finished-measurement bullseyes: the peplum's waist mark printed through the middle of its name block
    // (pretend-tester walk, Nov 17). The ring and cross are the room kept clear round each mark; what prints there is
    // the level line and its end ticks (below), which sit inside them.
    const bullseyes = (pc.finished ?? []).map((f) => {
      const c = t(f.at);
      return [Array.from({ length: 25 }, (_, i) => add(c, p(0.5 * Math.cos((i * Math.PI) / 12), 0.5 * Math.sin((i * Math.PI) / 12)))), [add(c, p(-0.75, 0)), add(c, p(0.75, 0))], [add(c, p(0, -0.75)), add(c, p(0, 0.75))]];
    });
    const marks: P[][] = [...pc.lines.map((ln) => ln.points().map(t)), ...(pc.balance ?? []).map((b) => b.pts.map(t))];
    // The name block keeps off the bullseyes; the small labels settle round them as before.
    const blockMarks = [...marks, ...bullseyes.flat()];
    // Kept to break them under the name block if it finds no place clear of them (below).
    const drawnLines = pc.lines.map((ln) => {
      poly(ln.points().map(t), 'mark');
      return prims[prims.length - 1] as Extract<Prim, { kind: 'poly' }>;
    });
    drillHoles(pc).forEach((h) => drill(t(h)).forEach((ring) => poly(ring, 'mark')));
    order = { piece, step: 'grain' };
    (pc.balance ?? []).forEach((b) => {
      poly(b.pts.map(t), 'fine');
      const [a, c] = [b.pts[0], b.pts[b.pts.length - 1]];
      const u = unit(sub(c, a));
      const rot = (Math.atan2(u.y, u.x) * 180) / Math.PI;
      lab(text(tl(add(lerp(a, c, 0.75), mul(p(u.y, -u.x), 0.35)), 0.5, rot), b.label, 0.5, rot, 'middle', { face: 'label', tracking: 0.15, grey: 0.35 }), 4, 0.15);
    });
    // The pages' joining diamonds are printed over the sheet, and one sat on "WAIST · 5/8 IN ALLOWANCE" (pretend tester
    // DJ walk, Nov 19): where home paper (A4 or Letter, the same sheet for both) puts one, the labels keep off it.
    const diamonds = opts.paper === 'a0' ? [] : joinDiamonds(laid).map(bring);
    // The finished measurement marks: a bullseye at the level, its words under it on the sheet, turned
    // piece or not (F5, 2026-10-28).
    // Where each line of a mark's words goes, over the place `w` or under it.
    const titleAt = (w: P, over: boolean) => add(w, p(0, over ? -1.55 : 1.35));
    const noteAt = (w: P, over: boolean) => add(w, p(0, over ? -0.9 : 2.0));
    // Each mark's words, kept to move them as a pair if a joining diamond is left printing over one (below).
    const markWords: { c: P; own: P[][]; joined?: Prim; title: Lab; note: Lab }[] = [];
    (pc.finished ?? []).forEach((f, k) => {
      const c = t(f.at);
      const [, across, down] = bullseyes[k];
      // The words, where they had room: by the bullseye, or moved up or down the piece to where room was found. That
      // place is on the piece, so on a piece turned upside down on the sheet the words go there, on the sheet's other
      // side of the mark, rather than over the arrow or seam the room was found clear of.
      const turned = f.wordsDy !== undefined && sub(t(add(f.at, p(0, 1))), c).y < -0.5;
      const w = f.wordsDy ? t(add(f.at, p(0, f.wordsDy))) : c;
      const above = turned ? !f.above : !!f.above;
      // Moved 2 cm or more, a fine line joins them to it, so they read as its words.
      let joined: Prim | undefined;
      if (Math.abs(f.wordsDy ?? 0) >= 2) {
        const s = above ? -1 : 1;
        poly([add(c, p(0, s * 0.7)), add(w, p(0, above ? -0.55 : 0.7))], 'fine');
        joined = prims[prims.length - 1];
      }
      // The mark itself: a short level line with a tick across each end, as a measurement is drawn. It was a ring with
      // a cross through it, and a tester took the one by FINISHED BUST for the bust point (Ice Peplum Top, Dec 6).
      poly(across, 'mark');
      across.forEach((end) => poly([add(end, p(0, -0.3)), add(end, p(0, 0.3))], 'mark'));
      lab(text(titleAt(w, above), f.title, MARK_TEXT, 0, 'middle', { face: 'label', tracking: 0.12, inch: f.inch?.title }), 2, 0.12);
      lab(text(noteAt(w, above), f.note, 0.36, 0, 'middle', { face: 'label', tracking: 0.12, grey: 0.35, inch: f.inch?.note }), 2, 0.12);
      labs.slice(-2).forEach((l) => (l.offArrow = true));
      markWords.push({ c, own: [across, down], joined, title: labs[labs.length - 2], note: labs[labs.length - 1] });
    });
    // And the page footers: a band was cleared under each to keep it readable, and it cut the labels there short
    // ("SIDE SEA", "PANE", DR walk, Nov 20). The labels that can move keep out of the footer row instead. (The name
    // block doesn't: kept out of it too, a narrow piece's block landed on a diamond. Its words in that row print whole
    // on the page below, which is laid over this strip.)
    const footers = opts.paper === 'a0' ? [] : footerRows(laid).map(bring);
    // And the lines the pages are cut on: a label across one is cut in two, half of it on the strip cut away
    // ("ALLOWANCE", "BAG", DR walk, Nov 20). Labels that can move keep off them where they can, and so does the name block.
    const cuts = opts.paper === 'a0' ? [] : cutLines(laid).map(bring);
    // The grain arrow and the fold bracket: labels keep off them.
    const fixtures: Box[] = [];
    // The seam names keep off the grain arrow too: the peplum ruffle's "NECKLINE · 1 CM ALLOWANCE" ran through its
    // head (DR walk, Nov 20).
    const arrow: Box[] = [];
    // The arrow's lines and its word, kept to move them if the name block has nowhere clear of them (below).
    let grainMarks: { line: Extract<Prim, { kind: 'poly' }>; heads: Extract<Prim, { kind: 'poly' }>[]; word: Lab } | undefined;
    if (pc.grain) {
      const [a, b] = pc.grain.map(t);
      poly([a, b], 'mark');
      const line = prims[prims.length - 1] as Extract<Prim, { kind: 'poly' }>;
      arrowHeads(a, b).forEach((h) => poly(h, 'mark'));
      const heads = prims.slice(-2) as Extract<Prim, { kind: 'poly' }>[];
      const box = lineBox(a, b, 0.8);
      fixtures.push(box);
      arrow.push(box);
      const u = unit(sub(pc.grain[1], pc.grain[0]));
      const rot = (Math.atan2(u.y, u.x) * 180) / Math.PI;
      lab(text(tl(add(lerp(pc.grain[0], pc.grain[1], 0.5), mul(p(-u.y, u.x), -0.6)), 0.7, rot), 'GRAIN', 0.7, rot, 'middle', { face: 'label', tracking: 0.2 }), 1, 0.2, [a, b]);
      grainMarks = { line, heads, word: labs[labs.length - 1] };
    }
    if (pc.fold) {
      // Top to bottom, the fold edge on the left as drafted, so the bracket reaches in to the right. (A piece laid turned
      // is turned after, bracket and all.)
      const [a, b] = pc.fold.map(t).sort((q, r) => q.y - r.y);
      const side = 1;
      // The bracket reaches 2 cm into the piece, less on a narrow one (a fly shield), so its label
      // and the grain arrow have room beside it.
      const xs = stitch.map((q) => q.x);
      const reach = Math.max(0.8, Math.min(2, (Math.max(...xs) - Math.min(...xs)) / 4));
      const inset = p(side * reach, 0);
      const long = b.y - a.y > 9;
      poly([a, add(a, inset), add(b, inset), b], 'mark');
      // The arrows are on the bracket's two legs, pointing at the fold. They were on its long side, pointing up and down
      // along the fold, and a tester couldn't tell which edge went on it (fly shield, fit testers, Dec 1).
      const head = Math.min(0.9, reach);
      [a, b].forEach((end) => poly(arrowHeads(add(end, inset), end, head)[0], 'mark'));
      fixtures.push({ c: lerp(add(a, mul(inset, 0.5)), add(b, mul(inset, 0.5)), 0.5), u: p(0, 1), n: p(1, 0), hw: (b.y - a.y) / 2, hh: reach / 2 });
      lab(text(p(a.x + side * (reach + 0.6), (a.y + b.y) / 2), long ? 'PLACE ON FOLD' : 'FOLD', 0.7, side * 90, 'middle', { face: 'label', tracking: 0.2 }), 1, 0.2, [a, b]);
    }
    order = { piece, step: 'labels' };
    allNotches(pc).forEach(([pt, d]) => poly(notchSlit(pc, pt, d).map(t), 'notch'));
    // Facings are too narrow for seam names; their notches and the garment's own labels say it.
    if (pc.kind !== 'facing') edgeLabels(pc).forEach((l) => lab(text(tl(l.at, 0.45, l.rotate), l.text, 0.45, l.rotate, 'middle', { face: 'label', tracking: 0.12, grey: 0.3 }), 3, 0.12, undefined, l.edge.map(t)));
    const name = pc.name.toUpperCase();
    const fabric = FABRIC_NOTES.reduce((s, [re, to]) => s.replace(re, to), pc.fabric ?? 'Self fabric').toUpperCase();
    // Cutting words a piece carries beyond its count ("Cut 1 on fold, stretch along it") go in the
    // information block in place of the count.
    const isCut = (x: string) => x.toLowerCase().startsWith(pc.cut.toLowerCase());
    const cutWords = pc.labels.map((l) => l.text).filter(isCut).sort((a, b) => b.length - a.length)[0] ?? pc.cut;
    // The label the information block hangs from: the piece's name, or a shorter one just before its cutting words. The
    // Ice Peplum's bodice pieces say "SIDE FRONT" and the waistbands "WAISTBAND, CURVED", so they printed with no
    // piece number or cutting at all (pretend tester DM walk, Nov 19).
    const nameLabel = pc.labels.find((l) => l.text === name) ?? pc.labels.find((l, k) => k + 1 < pc.labels.length && !isCut(l.text) && isCut(pc.labels[k + 1].text));
    pc.labels.forEach((l) => {
      const rot = l.rotate ?? 0;
      if (info && isCut(l.text)) return; // part of the information block
      if (info && l === nameLabel) {
        const name = l.text;
        // The piece's information block: name, piece number and cutting, the pattern and its owner.
        // Small finishing pieces carry just the first line. It is fitted to the piece: lines too long
        // for it are broken at their separators, a name too long goes on two lines (smaller if it
        // must), a band too shallow for the block takes it as one row, and the block moves clear of
        // the seam names and the grain and fold marks.
        const size = pc.kind ? 0.42 : 0.5;
        const u = turn(p(1, 0), rot);
        const n = turn(p(0, 1), rot);
        const at0 = tl(l.at, l.size, rot);
        // The room along the text, clear of the fold and grain marks beside it, and across it, clear
        // of a grain arrow running along it.
        const span = stitch.map((q) => dot(sub(q, at0), u));
        const deep = stitch.map((q) => dot(sub(q, at0), n));
        const holesU: [number, number][] = [];
        const holesN: [number, number][] = [];
        for (const o of [...fixtures, ...labs.filter((x) => x.rank === 1).map((x) => x.box)]) {
          const halfN = o.hw * Math.abs(dot(o.u, n)) + o.hh * Math.abs(dot(o.n, n));
          const halfU = o.hw * Math.abs(dot(o.u, u)) + o.hh * Math.abs(dot(o.n, u));
          const cN = dot(sub(o.c, at0), n);
          const cU = dot(sub(o.c, at0), u);
          if (Math.abs(dot(o.u, u)) > 0.5) holesN.push([cN - halfN - LABEL_GAP, cN + halfN + LABEL_GAP]);
          else if (Math.abs(cN) <= halfN + 1.5) holesU.push([cU - halfU - LABEL_GAP, cU + halfU + LABEL_GAP]);
        }
        const run = freeRun(Math.min(...span) + 0.5, Math.max(...span) - 0.5, holesU, 0);
        const free = Math.max(4, run[1] - run[0]);
        const band = freeRun(Math.min(...deep) + 0.25, Math.max(...deep) - 0.25, holesN, 0);
        const room = band[1] - band[0];
        const width = (lines: string[], sz: number) => Math.max(...lines.map((x) => textWidth(x, sz, 0.12)));
        // The name on one line, or two when the piece is too narrow for it: a finishing piece, or a
        // garment piece the name would not fit across at all.
        let nameSize = l.size;
        let nameLines = [name];
        const tight = !!pc.kind || width(nameLines, nameSize) > Math.max(...span) - Math.min(...span) - 1;
        // The name broken in two where its lines come out narrowest.
        const twoLines = (sz: number) => {
          const words = name.split(' ');
          let split = 1;
          for (let k = 2; k < words.length; k++)
            if (width([words.slice(0, k).join(' '), words.slice(k).join(' ')], sz) < width([words.slice(0, split).join(' '), words.slice(split).join(' ')], sz)) split = k;
          return [words.slice(0, split).join(' '), words.slice(split).join(' ')];
        };
        if (tight && width(nameLines, nameSize) > free && name.includes(' ')) nameLines = twoLines(nameSize);
        while (tight && width(nameLines, nameSize) > free && nameSize > 0.5) nameSize = Math.max(0.5, nameSize - 0.05);
        const infoLine0 = `${pc.kind ? `PIECE ${piece + 1}/${pieces.length}` : `PIECE ${piece + 1} OF ${pieces.length}`} · ${cutWords.toUpperCase()} · ${fabric}`;
        const extras = [
          ...(pc.alternate ? [`TRIM YOUR ${pc.alternate.label.split(' ')[0]} SIDE TO THE ${pc.alternate.label} LINE`] : []),
          ...(pc.kind
            ? []
            : // The look's own name where it has one: the whole description ("Ruffled crew neck princess top with long
              // bishop sleeves…") made the block too big for its piece, and it ran into the cut strip (DS walk, Nov 21).
              // The cover and the booklet keep the description.
              [(info.name ?? info.pattern).toUpperCase(), [info.madeFor && madeForWords(info.madeFor), info.date, info.edition].filter(Boolean).join(' · ').toUpperCase()]),
        ].filter(Boolean);
        const trace = pc.meta.threadTrace ? 'THREAD-TRACE THE STITCHING LINE' : '';
        // The name block keeps off the diamonds themselves only: kept off their words as well, the skirt's side front
        // and the belt loops found nowhere clear and their blocks landed on a diamond.
        // On a curved band it keeps off the band's own words too (CENTRE FRONT, SIDE SEAM), which are placed after it: they
        // can't move far along a curve to get out of its way, so the block printed over the skirt's CENTRE FRONT and the
        // trousers' CENTRE BACK (bug hunt, Dec 21). A band is long enough to have room between them.
        const bandWords = pc.meta.curved ? pc.labels.filter((o) => o !== l && !isCut(o.text)).map((o) => textBox(tl(o.at, o.size, o.rotate ?? 0), o.text, o.size, o.rotate ?? 0, 0.1)) : [];
        const obstacles = [...fixtures, ...diamonds.map((d) => ({ ...d, hw: 0.8, hh: 0.8 })), ...labs.filter((x) => x.rank !== 2).map((x) => x.box)];
        let lines: string[] = [];
        let row = '';
        let nameAt = at0;
        let block: Box = textBox(at0, name, nameSize, rot, 0.12);
        let shift = p(0, 0);
        // The lines are wrapped to the room beside the marks; when the block then fits nowhere on
        // the piece (a narrow sleeve), or only across a line drawn on it (a collar's roll line),
        // they are wrapped tighter and the search is made again, and the best of the tries kept.
        const nameW0 = width([name], nameSize);
        const nameSize0 = nameSize;
        const nameLines0 = nameLines;
        type Try = { bestS: number; shift: P; lines: string[]; row: string; nameAt: P; block: Box; nameLines: string[]; nameSize: number };
        let kept: Try | undefined;
        // Last, a long name is made smaller to the width a shorter one wraps to, so the block narrows with it: "TOP
        // CENTRE FRONT" on the Ice Peplum's narrow centre front found nowhere clear at its full width, and pushed PLACE ON
        // FOLD onto the grain arrow (Top on the piece names, Dec 6).
        const tries: [number, number][] = [...new Set([free, Math.max(nameW0, Math.min(free, 8)), Math.max(nameW0, Math.min(free, 6))])].map((w) => [w, nameSize0]);
        for (const w of [Math.min(free, 8), Math.min(free, 6)])
          if (nameLines0.length === 1 && nameW0 > w) tries.push([w, Math.max(0.6, (nameSize0 * w) / nameW0)]);
        // A block that pokes out of the piece whichever way it is wrapped (a curved waistband: a straight block across
        // its curve ran over the stitching line, FR walk, Dec 9) is tried last as one row, the name and its cutting on
        // one baseline, which is shallow enough to sit inside the curve.
        const normal = tries.length;
        for (let k = 0; k < tries.length; k++) {
          const [wrapTo, startSize, oneRow, shortCut] = tries[k] as [number, number, boolean?, boolean?];
          const infoLine = shortCut ? infoLine0.replace(/ \([^)]*\)/, '') : infoLine0;
          nameSize = startSize;
          nameLines = nameLines0;
          row = '';
          const infoLines = wrapInfo(infoLine, size, 0.12, wrapTo);
          // Wrapped tight, the information line gives up its fabric: it goes on in words instead.
          const parts = infoLine.split(' · ');
          if (infoLines.flatMap((x) => x.split(' · ')).length < parts.length)
            infoLines.push(...wrapWords(ABBREVIATIONS.reduce((s, [re, to]) => s.replace(re, to), parts[parts.length - 1]), size, 0.12, wrapTo));
          lines = [...infoLines, ...extras.flatMap((e) => wrapWords(e, size, 0.12, wrapTo))];
          // The lines' baselines down from the name's, and the block's extent across the text.
          const lead = nameSize * 1.15;
          const stacked = () => {
            const topN = trace ? -nameSize * 1.2 - 0.45 * 0.75 : -nameSize * 0.75;
            const last = lead * (nameLines.length - 1);
            const botN = last + (lines.length ? nameSize * 0.45 + 0.72 * lines.length + 0.1 : nameSize * 0.15);
            return { topN, botN };
          };
          // A band too shallow for the stacked block takes the name and its cutting as one row.
          if (oneRow || stacked().botN - stacked().topN + 0.3 > room) {
            nameLines = [name];
            const fit = (avail: number) => fitRow(infoLine, size, 0.12, avail);
            row = fit(free - width(nameLines, nameSize) - 0.8);
            while (width(nameLines, nameSize) + 0.8 + textWidth(row, size, 0.12) > free && nameSize > 0.5) {
              nameSize = Math.max(0.5, nameSize - 0.05);
              row = fit(free - width(nameLines, nameSize) - 0.8);
            }
            lines = [];
          }
          const rowW = row ? textWidth(row, size, 0.12) : 0;
          const nameW = width(nameLines, nameSize);
          const widest = row ? nameW + 0.8 + rowW : Math.max(nameW, ...lines.map((ln) => textWidth(ln, size, 0.12)));
          // Centre the block in the room it has; a block wider than that stays put.
          let du = 0;
          if (widest < run[1] - run[0]) du = Math.max(run[0] + widest / 2, Math.min(run[1] - widest / 2, 0));
          nameAt = add(at0, mul(u, du));
          const { topN, botN } = stacked();
          block = { c: add(nameAt, mul(n, (topN + botN) / 2)), u, n, hw: widest / 2 + 0.15, hh: (botN - topN) / 2 + 0.15 };
          // The nearest shift that keeps the block on the piece, off the marks and clear of the lines
          // drawn across the piece: tried close by at a fine step, then over the whole piece, and
          // failing both, the spot that overlaps least (a line crossed counts for less than a label, and a page's cut
          // line for less again: taped, the block reads whole).
          const bx0 = block;
          const score = (d: P) => {
            const bx = shifted(bx0, d);
            const inner = { ...bx, hw: bx.hw - 0.15, hh: bx.hh - 0.15 };
            // Inside the piece with no stitching line across it: a block with its corners inside a curved band still ran
            // over the band's inner curve (the skirt's waistband, FR walk, Dec 9).
            return (
              (within(inner, stitch) && !crossesLine(inner, stitch) ? 0 : 1e4) +
              obstacles.filter((o) => overlaps(o, bx)).length * 100 +
              bandWords.filter((o) => overlaps(o, inner)).length * 1000 +
              blockMarks.filter((ln) => crossesLine(bx, ln)).length * 50 +
              [...cuts, ...footers].filter((o) => overlaps(o, bx)).length * 20
            );
          };
          shift = p(0, 0);
          let bestS = score(shift);
          if (bestS > 0) {
            const consider = (dux: number, dn: number) => {
              const d = add(mul(u, dux), mul(n, dn));
              const s = score(d) + Math.hypot(dux, dn * 1.2) / 100;
              if (s < bestS) {
                bestS = s;
                shift = d;
              }
            };
            for (let dn = -6; dn <= 6; dn += 0.25) for (let dux = -12; dux <= 12; dux += 0.5) consider(dux, dn);
            if (bestS >= 20) {
              const uLo = Math.min(...span) + block.hw - dot(sub(block.c, at0), u);
              const uHi = Math.max(...span) - block.hw - dot(sub(block.c, at0), u);
              const nLo = Math.min(...deep) + block.hh - dot(sub(block.c, at0), n);
              const nHi = Math.max(...deep) - block.hh - dot(sub(block.c, at0), n);
              for (let dn = nLo; dn <= nHi; dn += 0.5) for (let dux = uLo; dux <= uHi; dux += 1) consider(dux, dn);
            }
          }
          if (!kept || bestS < kept.bestS) kept = { bestS, shift, lines, row, nameAt, block, nameLines, nameSize };
          if (bestS < 50 || row) break;
          if (k === normal - 1 && kept.bestS >= 1e4) tries.push([free, nameSize0, true] as never);
          // Still on a band's own words: a smaller name, then the cutting without its bracket. A 3 cm band is only straight
          // enough for the block near its centre, where those words are, and the long line kept it from fitting beside them.
          if (k === normal - 1 && bandWords.length && kept.bestS >= 1000 && kept.bestS < 1e4) {
            for (const sz of [0.65, 0.55]) if (sz < nameSize0) tries.push([free, sz]);
            if (/\(.*\)/.test(cutWords)) tries.push([free, Math.min(0.55, nameSize0), false, true] as never);
          }
        }
        ({ shift, lines, row, nameAt, block, nameLines, nameSize } = kept!);
        const lead = nameSize * 1.15;
        const nameW = width(nameLines, nameSize);
        const rowW = row ? textWidth(row, size, 0.12) : 0;
        const place = (q: P) => add(q, shift);
        const lineAt = (k: number) => add(nameAt, mul(n, lead * (nameLines.length - 1) + nameSize * 0.45 + 0.72 * (k + 1)));
        const blockFrom = labs.length;
        nameLines.forEach((ln, k) => lab(text(place(add(nameAt, mul(n, lead * k))), ln, nameSize, rot, 'middle', { face: 'label', tracking: 0.12 }), 0, 0.12));
        if (row) {
          // The name to the left, its cutting to the right, on one baseline.
          const half = (nameW + 0.8 + rowW) / 2;
          const nameMid = add(nameAt, mul(u, nameW / 2 - half));
          const rowMid = add(nameAt, mul(u, half - rowW / 2));
          labs[labs.length - 1].prim.at = place(nameMid);
          labs[labs.length - 1].box = textBox(place(nameMid), name, nameSize, rot, 0.12);
          lab(text(place(rowMid), row, size, rot, 'middle', { face: 'label', tracking: 0.12 }), 0, 0.12);
        }
        lines.forEach((ln, k) =>
          lab(text(place(lineAt(k)), ln, size, rot, 'middle', { face: 'label', tracking: 0.12, grey: k ? 0.35 : 0 }), 0, 0.12),
        );
        if (trace) lab(text(place(add(nameAt, mul(n, -nameSize * 1.2))), trace, 0.45, rot, 'middle', { face: 'label', tracking: 0.15, grey: 0.35 }), 0, 0.15);
        // With nowhere clear of the lines drawn across the piece, the block stays where it crosses fewest and those lines
        // break under it, as a printed pattern's roll line does, so its words read whole. A block placed clear of them
        // leaves them as they are.
        // Each line of words breaks them only as wide as itself: broken under the whole block, the Power blazer collar's
        // roll line was left a stub.
        // Only a line through the letters themselves: one passing just beside them stays whole.
        for (const { prim: w } of labs.slice(blockFrom)) {
          const letters = textBox(w.at, w.text, w.size, w.rotate, w.tracking ?? 0, 0);
          const over = { ...letters, hw: letters.hw + 0.1, hh: letters.hh + 0.1 };
          for (let k = prims.length - 1; k >= 0; k--) {
            const dl = prims[k];
            if (dl.kind !== 'poly' || !drawnLines.includes(dl) || !crossesLine(letters, dl.pts)) continue;
            const parts = breakUnder(dl.pts, over).map((pts) => ({ ...dl, pts }));
            prims.splice(k, 1, ...parts);
            drawnLines.splice(drawnLines.indexOf(dl), 1, ...parts);
          }
        }
        return;
      }
      lab(text(tl(l.at, l.size, rot), l.text, l.size, rot, 'middle', { face: 'label', tracking: 0.1 }), l === nameLabel ? 0 : 2, 0.1);
    });
    if (pc.meta.threadTrace && !info) {
      const l = pc.labels[0];
      if (l) lab(text(t(add(l.at, turn(p(0, -l.size * 1.2), l.rotate ?? 0))), 'THREAD-TRACE THE STITCHING LINE', 0.45, l.rotate ?? 0, 'middle', { face: 'label', tracking: 0.15, grey: 0.35 }), 2, 0.15);
    }
    // A narrow piece's name block can find no spot clear of the grain arrow: the skirt's curved waistband printed its
    // name and cutting over the arrow, and the vest collar's GRAIN sat on its FOLD (DU walk, Nov 21). The
    // arrow only has to lie along the grain, so there the arrow moves instead, to the nearest spot on the piece clear of
    // the words that stay put.
    const gm = grainMarks;
    if (gm && !moveGrain(gm, labs, [...fixtures.filter((f) => !arrow.includes(f)), ...diamonds.map((d) => ({ ...d, hw: 0.8, hh: 0.8 }))], footers, stitch, (from, to) => {
      fixtures.splice(fixtures.indexOf(from), 1, to);
      arrow.splice(arrow.indexOf(from), 1, to);
    })) {
      // Nowhere clear on a small piece cut on the fold (the vest collar): a fold runs on the straight grain, so its
      // bracket says the grain, as a printed pattern's does, and the arrow and its word are left off.
      const [fa, fb] = pc.fold ?? [];
      const [ga, gb] = pc.grain!;
      if (fa && fb && Math.abs(dot(unit(sub(fb, fa)), unit(sub(gb, ga)))) > 0.99) {
        for (const pr of [gm.line, ...gm.heads, gm.word.prim]) prims.splice(prims.indexOf(pr), 1);
        labs.splice(labs.indexOf(gm.word), 1);
        fixtures.splice(fixtures.indexOf(arrow[0]), 1);
        arrow.splice(0, 1);
      }
    }
    // The other labels give way to the diamonds as to a label that can't move.
    const furniture: Lab[] = [
      ...diamonds.map((box) => ({ prim: { kind: 'text' as const, at: box.c, text: '', size: 0, rotate: 0, anchor: 'middle' as const }, box, rank: 0 })),
      ...footers.map((box) => ({ prim: { kind: 'text' as const, at: box.c, text: '', size: 0, rotate: 0, anchor: 'middle' as const }, box, rank: 0, minRank: 2 })),
      // Only the seam names give way to the grain arrow: the words that belong beside it ("CREASE LINE ON GRAIN") or
      // across it (the pleat instructions) moved onto a diamond.
      ...arrow.map((box) => ({ prim: { kind: 'text' as const, at: box.c, text: '', size: 0, rotate: 0, anchor: 'middle' as const }, box, rank: 0, minRank: 3 })),
      ...cuts.map((box) => ({ prim: { kind: 'text' as const, at: box.c, text: '', size: 0, rotate: 0, anchor: 'middle' as const }, box, rank: 0, minRank: 2, soft: true })),
      // The grain and fold words keep out of the footer row too where they can: "FOLD" sat on "PAGE D9" (DS walk, Nov
      // 21). Only where they can, as pushed out they landed on a diamond.
      ...footers.map((box) => ({ prim: { kind: 'text' as const, at: box.c, text: '', size: 0, rotate: 0, anchor: 'middle' as const }, box, rank: 0, minRank: 1, soft: true })),
    ];
    labs.push(...furniture);
    // Nor onto a bullseye: the Ice Peplum's bust note, pushed up out of the page's footer, printed through its own mark
    // (EL walk, Nov 27).
    // Nor onto the grain arrow, even from a spot already touching a bullseye's cross: the Ice Peplum's bust and waist
    // words moved onto it and its line cut through their fractions (EM walk, Nov 28).
    // (The arrow as wide as its heads, as the check for words on it reads it.)
    const grainLine = gm && prims.includes(gm.line) ? [lineBox(gm.line.pts[0], gm.line.pts[1], 0.8)] : [];
    settle(labs, stitch, blockMarks, grainLine);
    // A seam name can be left on the arrow with nowhere else along its edge to go (a narrow centre front's princess seam,
    // a back neckline over a centre back arrow): then the arrow moves off it, as it does for the name block above.
    if (gm && grainLine.length) {
      const own = labs.filter((l) => !furniture.includes(l));
      const names = own.filter((l) => l.rank === 3 && l !== gm.word).map((l) => l.box);
      // Or a curved band's own word (CENTRE FRONT), which has little room to move along the curve and can settle onto the
      // arrow: it did on a small Black Pleated Skirt's waistband, with no seam name on the arrow to move it (Dec 22).
      // Bands only: a skirt's pleat words are meant to run across its arrow.
      const words = pc.meta.curved ? own.filter((l) => l.rank === 2 && l !== gm.word && !l.offArrow).map((l) => l.box) : [];
      if ([...names, ...words].some((box) => overlaps(box, grainLine[0])))
        moveGrain(gm, own, [...fixtures.filter((x) => !arrow.includes(x)), ...diamonds.map((d) => ({ ...d, hw: 0.8, hh: 0.8 }))], footers, stitch, (from, to) => {
          fixtures.splice(fixtures.indexOf(from), 1, to);
          arrow.splice(arrow.indexOf(from), 1, to);
          // The arrow's stand-in among the labels moves with it, or a name beside the old place would be left off below.
          for (const l of furniture) if (l.box === from) l.box = to;
          grainLine[0] = to;
        }, names);
    }
    // A grain or fold word still on the name block, on a piece too small for it, printed over the name: the trousers' back
    // welt (GRAIN taller than the welt is deep) and fly shield (PLACE ON FOLD) on some sizes (bug hunt, Dec 21). Then
    // PLACE ON FOLD says FOLD, the grain word is set smaller, and the labels are settled again.
    const crowded = labs.filter((l) => l.rank === 1 && l.along && labs.some((o) => o.rank === 0 && !furniture.includes(o) && overlaps(o.box, l.box)));
    for (const l of crowded) {
      // (Settled again, the fold word keeps off the grain arrow: FOLD moved onto the fly shield's arrow.)
      if (l.prim.text === 'PLACE ON FOLD') Object.assign(l, { offArrow: true }).prim.text = 'FOLD';
      else l.prim.size = Math.min(l.prim.size, 0.5);
      l.box = textBox(l.prim.at, l.prim.text, l.prim.size, l.prim.rotate, 0.2);
      // Still on it, the word goes to the other side of its arrow or bracket where that side is clear, a little smaller
      // again if it must be to sit inside the stitching line (the welt is 2.4 cm deep).
      const [a, b] = l.along!;
      const u = unit(sub(b, a));
      const onName = (bx: Box) => labs.some((o) => o !== l && o.rank <= 1 && !furniture.includes(o) && overlaps(o.box, bx));
      // FOLD slides along its bracket to the nearest clear place, off the arrow (the fly shield's name block fills the
      // strip beside the bracket's middle).
      if (l.prim.text === 'FOLD' && onName(l.box)) {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const slides = Array.from({ length: Math.ceil(len / 0.5) }, (_, k) => (k + 1) * 0.5).flatMap((t) => [mul(u, t), mul(u, -t)]);
        const d = slides.find((m) => {
          const bx = shifted(l.box, m);
          // A clear word's width from the name, or FOLD and FLY SHIELD on one line read as one word.
          return within(bx, stitch) && besides(l, bx) && !onName({ ...bx, hw: bx.hw + 0.8 }) && !grainLine.some((g) => overlaps(g, bx));
        });
        if (d) moveLab(l, d);
        // With no room anywhere along it, the word is left off where the piece's own cutting line already says ON FOLD:
        // the bracket and its arrows mark the edge.
        else if (labs.some((o) => o.rank === 0 && /\bON FOLD\b/.test(o.prim.text))) {
          labs.splice(labs.indexOf(l), 1);
          prims.splice(prims.indexOf(l.prim), 1);
          continue;
        }
      }
      for (const size of [l.prim.size, 0.45, 0.4]) {
        if (!onName(l.box) || size > l.prim.size) break;
        const box = textBox(l.prim.at, l.prim.text, size, l.prim.rotate, 0.2);
        const d = mul(sub(add(a, mul(u, dot(sub(box.c, a), u))), box.c), 2);
        const other = shifted(box, d);
        if (!within(other, stitch) || onName(other)) continue;
        l.prim.size = size;
        l.box = box;
        moveLab(l, d);
      }
    }
    if (crowded.length) settle(labs, stitch, blockMarks, grainLine);
    // A finished mark's words can be left under a joining diamond with nowhere to slide to: on a small Ice Peplum side
    // front the bust note sat between a diamond and the name block (Dec 8). Then both lines go together to the mark's
    // other side, or up or down the piece to the nearest clear place, joined to the mark by a fine line as moved words are.
    for (const m of markWords) {
      const pair = [m.title, m.note];
      if (!pair.some((l) => diamonds.some((d) => overlaps(l.box, d)))) continue;
      const others = labs.filter((o) => !pair.includes(o) && !o.soft);
      const over = m.title.prim.at.y < m.c.y;
      // Last, up or down by half steps and a little to one side: on a narrow piece whose name sits just above a mark
      // at its lower edge, the only clear place was between the name and the grain arrow (Ice Peplum side front on a
      // large body, Dec 31). There the words may take a seam name's place, which is then left off as below.
      const aside = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6].flatMap((d) => [1, 1.5, 2, 2.5, 3].flatMap((x): [number, boolean, number][] => [[-d, true, -x], [-d, true, x], [d, false, -x], [d, false, x]]));
      const tries: [number, boolean, number][] = [[0, !over, 0], ...[2, 3, 4, 5, 6, 7, 8].flatMap((d): [number, boolean, number][] => [[-d, true, 0], [d, false, 0]]), ...aside];
      for (const [dy, up, dx] of tries) {
        const w = add(m.c, p(dx, dy));
        const boxes = [textBox(titleAt(w, up), m.title.prim.text, m.title.prim.size, 0, 0.12), textBox(noteAt(w, up), m.note.prim.text, m.note.prim.size, 0, 0.12)];
        const lines = blockMarks.filter((ln) => dy || !m.own.includes(ln));
        if (!boxes.every((bx) => within(bx, stitch) && !diamonds.some((d) => overlaps(bx, d)) && !others.some((o) => (!dx || o.rank !== 3) && overlaps(o.box, bx)) && !lines.some((ln) => crossesLine(bx, ln)) && !grainLine.some((g) => overlaps(g, bx)))) continue;
        pair.forEach((l, k) => moveLab(l, sub(boxes[k].c, l.box.c)));
        // The line that joined them to the mark from their old place goes with them.
        if (m.joined) prims.splice(prims.indexOf(m.joined), 1);
        if (dy) {
          order = { piece, step: 'grain' };
          poly([add(m.c, p(0, up ? -0.7 : 0.7)), add(w, p(0, up ? -0.55 : 0.7))], 'fine');
        }
        break;
      }
    }
    // A seam name left with no room is left off: the notches and the garment's own labels say it. One left across a
    // page's cut line stays (taped, it reads whole), and one on the grain arrow (better crossed than missing).
    for (const l of [...labs].reverse()) {
      if (l.rank !== 3 || !labs.some((o) => o !== l && !o.soft && !arrow.includes(o.box) && overlaps(o.box, l.box))) continue;
      labs.splice(labs.indexOf(l), 1);
      prims.splice(prims.indexOf(l.prim), 1);
    }
    labs.splice(0, labs.length, ...labs.filter((l) => !furniture.includes(l)));
    // On the screen, a dart's tab past its seam is named, so it doesn't read as a fault (dartTab.ts).
    if (opts.upright) {
      order = { piece, step: 'labels' };
      for (const at of dartTabWords(pc)) DART_TAB_WORDS.forEach((w, k) => text(t(p(at.x, at.y + k * DART_TAB_SIZE * 1.35)), w, DART_TAB_SIZE, 0, 'middle', { face: 'label', tracking: 0.05 }));
    }
    if (turned)
      for (const pr of prims) {
        if (pr.piece !== piece) continue;
        if (pr.kind === 'poly') pr.pts = pr.pts.map(half);
        else if (pr.kind === 'text') {
          pr.at = half(pr.at);
          pr.rotate = pr.rotate > 0 ? pr.rotate - 180 : pr.rotate + 180;
        }
      }
    order = {};
  });

  // The code card, on page 1: who and what the pattern is for, its code, and where the square is.
  const cc = p(MARGIN, MARGIN);
  poly([cc, add(cc, p(CODE_W, 0)), add(cc, p(CODE_W, 10)), add(cc, p(0, 10))], 'mark', true);
  text(add(cc, p(1, 1.5)), 'MAISON TRACÉ', 0.5, 0, 'start', { face: 'label', tracking: 0.3, grey: 0.35 });
  // The same short name as the title card's heading, at most two lines, the second ending in "…" if cut.
  const short = shortTitle(title.replace(/^Maison Tracé:\s*/, ''), info?.name);
  const nameSize = [1.0, 0.8, 0.65].find((sz) => textWidth(short, sz) <= CODE_W - 2) ?? 0.65;
  const wrapped = wrapWords(short, nameSize, 0, CODE_W - 2);
  const nameLines = wrapped.length > 2 ? [wrapped[0], `${wrapped[1].replace(/[ ,]+\S*$/, '')}…`] : wrapped;
  nameLines.forEach((ln, i) => text(add(cc, p(1, 2.9 + i * nameSize * 1.15)), ln, nameSize, 0, 'start', { face: 'bodyMedium' }));
  // Who and when, made smaller to stay on the card (and on page 1); a name too long even then keeps only itself.
  const whoParts = info ? [info.madeFor && madeForWords(info.madeFor), info.date].filter(Boolean).map((w) => String(w).toUpperCase()) : [];
  const whoFits = (t: string) => [0.4, 0.33, 0.28].find((sz) => textWidth(t, sz, 0.2) <= CODE_W - 2);
  const who = whoParts.join('   ·   ');
  const whoShown = whoFits(who) ? who : whoParts[0] ?? '';
  if (whoShown) text(add(cc, p(1, 5.3)), whoShown, whoFits(whoShown) ?? 0.28, 0, 'start', { face: 'label', tracking: 0.2, grey: 0.35 });
  if (info?.code) text(add(cc, p(1, 6.9)), `CODE ${info.code}`, 0.6, 0, 'start', { face: 'label', tracking: 0.1 });
  // No size in the words: in inches they would turn 10 cm into 3⅞ in, where the square itself says 3.94 in.
  text(add(cc, p(1, 8.9)), 'CHECK THE TEST SQUARE FIRST  →', 0.4, 0, 'start', { face: 'label', tracking: 0.2, grey: 0.35 });

  // 10 cm test square so a printed copy can be checked for scale. It sits in the title block
  // rather than under the pieces, which would often add a whole extra row of pages.
  const sq = p(MARGIN + SQUARE_AT, MARGIN);
  poly([sq, add(sq, p(10, 0)), add(sq, p(10, 10)), add(sq, p(0, 10))], 'stitchSolid', true);
  text(add(sq, p(5, 4.9)), '10 CM', 0.8, 0, 'middle', { face: 'label', tracking: 0.25 });
  text(add(sq, p(5, 5.9)), 'TEST SQUARE', 0.45, 0, 'middle', { face: 'label', tracking: 0.25, grey: 0.35 });

  // The title block, framed like an atelier's pattern card.
  const tx = MARGIN + TITLE_AT;
  poly([p(tx, MARGIN), p(tx + TITLE_W, MARGIN), p(tx + TITLE_W, MARGIN + 10), p(tx, MARGIN + 10)], 'mark', true);
  poly([p(tx, MARGIN + 4.4), p(tx + TITLE_W, MARGIN + 4.4)], 'fine');
  // Who it is for and the code are on the code card; the title card names the edition.
  text(p(tx + 1.2, MARGIN + 1.5), ['MAISON TRACÉ', info?.edition].filter(Boolean).join('   ·   ').toUpperCase(), 0.5, 0, 'start', { face: 'label', tracking: 0.3, grey: 0.35 });
  for (const t of titleCard(title.replace(/^Maison Tracé:\s*/, ''), info?.name)) text(p(tx + 1.2, MARGIN + t.y), t.text, t.size, 0, 'start', t.grey ? { face: 'body', grey: t.grey } : { face: 'bodyMedium' });
  // The notes wrap inside the card: unwrapped, a long one ran on past its edge, over the sheet where pieces lie. They
  // take the largest size whose lines all end above the card's foot.
  const allNotes = [...(info?.credit ? [info.credit] : []), ...notes];
  const noteAt = (sz: number) => ({ sz, lines: allNotes.flatMap((line) => wrapWords(line, sz, 0, TITLE_W - 2.4)), lead: sz * 1.22 });
  const fitsCard = (n: { lines: string[]; lead: number }) => 5.4 + (n.lines.length - 1) * n.lead <= 9.7;
  const noteSet = [0.45, 0.38, 0.32].map(noteAt).find(fitsCard) ?? noteAt(0.32);
  noteSet.lines.forEach((line, i) => text(p(tx + 1.2, MARGIN + 5.4 + i * noteSet.lead), line, noteSet.sz, 0, 'start', { face: 'body' }));

  return { prims, width: Math.max(packed.width, TITLE_BLOCK.w) + 2 * MARGIN, height: Math.max(packed.height, TITLE_BLOCK.h) + 2 * MARGIN };
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** A pattern's short name: the look's, or its description up to the first " with ". */
const shortTitle = (description: string, name?: string) => cap(name ?? description.split(' with ')[0]);

/**
 * The title card's heading, as lines (y from the sheet's margin). A long built-up description ran out of the
 * title card over the next piece (Cat's leopard shirt dress, Nov 12), so it never prints wider than the card:
 * the description alone when it fits, else a short name (the look's, or the description up to its first
 * "with") and the whole description wrapped small and grey beneath it.
 */
export function titleCard(description: string, name?: string): { text: string; size: number; y: number; grey?: number }[] {
  const room = TITLE_W - 2.4;
  if (!name && textWidth(cap(description), 1.3) <= room) return [{ text: cap(description), size: 1.3, y: 3.3 }];
  const tail = description.split(' with ').slice(1);
  const short = shortTitle(description, name);
  // Under a look's name, the whole description; under its own first words, only the rest of it.
  const full = name || !tail.length ? cap(description) : `With ${tail.join(' with ')}`;
  const cut = (lines: string[]) => (lines.length > 2 ? [lines[0], `${lines[1].replace(/[ ,]+\S*$/, '')}…`] : lines);
  const size = [1.3, 1.1, 0.9].find((s) => textWidth(short, s) <= room);
  // A short name too long for the card even at 0.9 (it is 15.5 cm wide since Nov 19, to sit whole on page 3) takes two
  // smaller lines instead of running out past its edge.
  const heads = size ? [short] : cut(wrapWords(short, 0.7, 0, room));
  const headY = heads.length > 1 ? [2.2, 2.95] : [2.75];
  // One line as large as the notes when it fits, else two small lines, both above the rule at 4.4 cm; past that the
  // second ends in "…" (the notes below say the rest).
  const small = textWidth(full, 0.6) <= room ? 0.6 : 0.45;
  const shown = cut(wrapWords(full, small, 0, room));
  const top = heads.length > 1 ? 3.62 : 3.55;
  const lead = heads.length > 1 ? 0.5 : 0.55;
  return [...heads.map((text, i) => ({ text, size: size ?? 0.7, y: headY[i] })), ...shown.map((text, i) => ({ text, size: small, y: top + i * lead, grey: 0.35 }))];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function toSvg(sheet: Sheet): string {
  const { width: w, height: h } = sheet;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${(w * 10).toFixed(1)}mm" height="${(h * 10).toFixed(1)}mm" viewBox="0 0 ${w.toFixed(3)} ${h.toFixed(3)}">`,
    `<rect width="${w.toFixed(3)}" height="${h.toFixed(3)}" fill="white"/>`,
  ];
  for (const pr of sheet.prims) {
    if (pr.kind === 'poly') {
      const st = STYLES[pr.style];
      const tag = pr.closed ? 'polygon' : 'polyline';
      const dash = st.dash ? ` stroke-dasharray="${st.dash.join(' ')}"` : '';
      const g = Math.round(st.grey * 255).toString(16).padStart(2, '0');
      const pts = pr.pts.map((q) => `${q.x.toFixed(3)},${q.y.toFixed(3)}`).join(' ');
      out.push(
        `<${tag} points="${pts}" fill="none" stroke="#${g}${g}${g}" stroke-width="${st.width}" stroke-linejoin="round"${dash}/>`,
      );
    } else {
      const tr = pr.rotate ? ` transform="rotate(${pr.rotate} ${pr.at.x.toFixed(3)} ${pr.at.y.toFixed(3)})"` : '';
      const face = pr.face ?? 'body';
      const weight = face === 'label' ? 600 : face === 'bodyMedium' ? 500 : 400;
      const g = Math.round((pr.grey ?? 0) * 255).toString(16).padStart(2, '0');
      const track = pr.tracking ? ` letter-spacing="${(pr.tracking * pr.size).toFixed(3)}"` : '';
      out.push(
        `<text x="${pr.at.x.toFixed(3)}" y="${pr.at.y.toFixed(3)}" font-family="${FONT_FAMILY[face]}" font-weight="${weight}" font-size="${pr.size}" fill="#${g}${g}${g}" text-anchor="${pr.anchor}"${track}${tr}>${esc(pr.text)}</text>`,
      );
    }
  }
  out.push('</svg>');
  return out.join('\n');
}

export type Paper = 'a4' | 'letter' | 'a0';

const PAPER_CM: Record<Paper, [number, number]> = {
  a4: [21.0, 29.7],
  letter: [21.59, 27.94],
  a0: [84.1, 118.9],
};

export const PAGE_MARGIN = 1; // printer-safe margin, cm
/** Where the joining diamonds sit along a page's edge, as shares of it from the top or left. Down a side join on the
 *  first row they sit lower, under the title block: at 0.3 the A3 diamond printed over the title card's words
 *  (pretend tester, Nov 18). Both pages of a join are on the same row, so their halves still meet. */
// (0.62, not 0.5: halfway down a Letter page fell on the cards' bottom corners, DI walk, Nov 19.)
export const joinMarks = (join: 'right' | 'below', row: number): number[] => (join === 'right' && row === 0 ? [0.62, 0.85] : [0.3, 0.7]);

/** Room kept round each joining diamond and its OVER or UNDER words, in cm either way from its centre: across a side
 *  join the words sit beside the diamond, up to 2 cm out; across a top or bottom join, above or below it. Kept to the
 *  diamond alone, "OVER D4" printed on "ARMHOLE · 1 CM ALLOWANCE" (DQ walk, Nov 20). */
const DIAMOND_ROOM = { right: [2, 0.8], below: [1, 1] } as const;

/**
 * Where the joining diamonds of A4 and of Letter pages fall on the sheet near these points (a piece's stitching
 * line), as boxes for the labels to keep off. The tiles start at the sheet's corner, a step apart, and the diamonds
 * sit on the trim line, halfway across each overlap (as toTiledPdf draws them).
 */
function joinDiamonds(near: P[]): Box[] {
  const xs = near.map((q) => q.x);
  const ys = near.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const out: Box[] = [];
  const add = (x: number, y: number, join: 'right' | 'below') => {
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) out.push({ c: p(x, y), u: p(1, 0), n: p(0, 1), hw: DIAMOND_ROOM[join][0], hh: DIAMOND_ROOM[join][1] });
  };
  for (const paper of ['a4', 'letter'] as const) {
    const [tw, th] = PAPER_CM[paper].map((v) => v - 2 * PAGE_MARGIN);
    const [sx, sy] = [tw - OVERLAP, th - OVERLAP];
    for (let r = Math.max(0, Math.floor(y0 / sy) - 1); r * sy <= y1; r++)
      for (let c = Math.max(0, Math.floor(x0 / sx) - 1); c * sx <= x1; c++) {
        for (const f of joinMarks('right', r)) add(c * sx + tw - OVERLAP / 2, r * sy + th * f, 'right');
        for (const f of joinMarks('below', r)) add(c * sx + tw * f, r * sy + th - OVERLAP / 2, 'below');
      }
  }
  return out;
}
/** How far up from a page's printed edge its footer reaches, in cm: the footer's line and the band cleared under it. */
const FOOTER_ROW = 0.45;

/** The footer rows of A4 and Letter pages near these points, as boxes for the labels to keep out of: each page's last
 *  FOOTER_ROW cm, its full width. */
function footerRows(near: P[]): Box[] {
  const xs = near.map((q) => q.x);
  const ys = near.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const out: Box[] = [];
  for (const paper of ['a4', 'letter'] as const) {
    const [tw, th] = PAPER_CM[paper].map((v) => v - 2 * PAGE_MARGIN);
    const [sx, sy] = [tw - OVERLAP, th - OVERLAP];
    for (let r = Math.max(0, Math.floor(y0 / sy) - 1); r * sy <= y1; r++) {
      const y = r * sy + th - FOOTER_ROW / 2;
      if (y < y0 || y > y1) continue;
      for (let c = Math.max(0, Math.floor(x0 / sx) - 1); c * sx <= x1; c++) out.push({ c: p(c * sx + tw / 2, y), u: p(1, 0), n: p(0, 1), hw: tw / 2, hh: FOOTER_ROW / 2 });
    }
  }
  return out;
}

/** The lines A4 and Letter pages are cut on near these points, as thin boxes for the labels to keep off: down each
 *  page's left edge and across its top, half the overlap in from the print area's edge (the first column and row
 *  aren't cut). */
function cutLines(near: P[]): Box[] {
  const xs = near.map((q) => q.x);
  const ys = near.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out: Box[] = [];
  const thin = 0.05;
  for (const paper of ['a4', 'letter'] as const) {
    const [tw, th] = PAPER_CM[paper].map((v) => v - 2 * PAGE_MARGIN);
    const [sx, sy] = [tw - OVERLAP, th - OVERLAP];
    const [cy, hy] = [(y0 + y1) / 2, (y1 - y0) / 2 + 1];
    const [cx, hx] = [(x0 + x1) / 2, (x1 - x0) / 2 + 1];
    for (let c = Math.max(1, Math.ceil((x0 - OVERLAP / 2) / sx)); c * sx + OVERLAP / 2 <= x1; c++) out.push({ c: p(c * sx + OVERLAP / 2, cy), u: p(1, 0), n: p(0, 1), hw: thin, hh: hy });
    for (let r = Math.max(1, Math.ceil((y0 - OVERLAP / 2) / sy)); r * sy + OVERLAP / 2 <= y1; r++) out.push({ c: p(cx, r * sy + OVERLAP / 2), u: p(1, 0), n: p(0, 1), hw: hx, hh: thin });
  }
  return out;
}

/** "MADE FOR YOU" on a pattern made for the account's own person ("Me"), as the screens and the booklet's cover say
 *  "Drafted to you": the print said "MADE FOR ME" (ES walk, Nov 29). Anyone else by name. */
export const madeForWords = (madeFor: string) => `MADE FOR ${madeFor === 'Me' ? 'you' : madeFor}`;

export const OVERLAP = 1; // cm shared by neighbouring pages for taping

/** Page size for a sheet: home paper is always portrait; a copy-shop A0 turns sideways when that takes fewer sheets. */
export function pageSize(sheet: Sheet, paper: Paper): [number, number] {
  const [w, h] = PAPER_CM[paper];
  if (paper !== 'a0') return [w, h];
  // Standing or lying, whichever prints fewer sheets; then fewer in the grid.
  const count = (pw: number, ph: number) => tilesAt(sheet, pw, ph).flat().filter(Boolean).length * 1000 + grid(sheet, pw, ph).rows * grid(sheet, pw, ph).cols;
  return count(h, w) < count(w, h) ? [h, w] : [w, h];
}

function grid(sheet: Sheet, pw: number, ph: number) {
  const stepX = pw - 2 * PAGE_MARGIN - OVERLAP;
  const stepY = ph - 2 * PAGE_MARGIN - OVERLAP;
  return {
    cols: Math.max(1, Math.ceil((sheet.width - OVERLAP) / stepX)),
    rows: Math.max(1, Math.ceil((sheet.height - OVERLAP) / stepY)),
  };
}

export function tileGrid(sheet: Sheet, paper: Paper): { rows: number; cols: number } {
  const [pw, ph] = pageSize(sheet, paper);
  return grid(sheet, pw, ph);
}

/** True when anything is drawn in the region (x, y, w, h) of the sheet. */
function inked(sheet: Sheet, x: number, y: number, w: number, h: number): boolean {
  return sheet.prims.some((pr) => {
    if (pr.kind === 'text') return pr.at.x > x - 1 && pr.at.x < x + w + 1 && pr.at.y > y && pr.at.y < y + h + pr.size;
    // Any vertex inside, or any edge crossing the region's middle lines, puts ink on the page.
    const pts = pr.closed ? [...pr.pts, pr.pts[0]] : pr.pts;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      if (q.x >= x && q.x <= x + w && q.y >= y && q.y <= y + h) return true;
      if (i === 0) continue;
      if (throughRect(pts[i - 1], q, x, y, w, h)) return true;
    }
    return false;
  });
}

/** Whether the segment a-b passes through the rectangle (x, y, w, h): Liang-Barsky clipping. */
function throughRect(a: P, b: P, x: number, y: number, w: number, h: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  for (const [pk, qk] of [
    [-dx, a.x - x],
    [dx, x + w - a.x],
    [-dy, a.y - y],
    [dy, y + h - a.y],
  ]) {
    if (pk === 0) {
      if (qk < 0) return false;
      continue;
    }
    const t = qk / pk;
    if (pk < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Which tiles have something on them. Blank ones aren't printed, which saves paper on a wide layout. Nor is a
 * tile whose only ink lies in the strip it shares with a printed page above or to its left: that page already
 * carries the strip in full, and the tile would be trimmed away to nothing when taped over it (the full-round
 * readiness check, 2026-11-02: a hem running a few millimetres into the next row cost up to five pages).
 */
export function usedTiles(sheet: Sheet, paper: Paper): boolean[][] {
  return tilesAt(sheet, ...pageSize(sheet, paper));
}

function tilesAt(sheet: Sheet, pw: number, ph: number): boolean[][] {
  const tw = pw - 2 * PAGE_MARGIN;
  const th = ph - 2 * PAGE_MARGIN;
  const { rows, cols } = grid(sheet, pw, ph);
  const used: boolean[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = c * (tw - OVERLAP);
      const y = r * (th - OVERLAP);
      if (!inked(sheet, x, y, tw, th)) continue;
      const above = r > 0 && used[r - 1][c];
      const left = c > 0 && used[r][c - 1];
      // Ink beyond the strips a printed neighbour already shows: its own part of the page.
      const own = inked(sheet, x + (left ? OVERLAP : 0), y + (above ? OVERLAP : 0), tw - (left ? OVERLAP : 0), th - (above ? OVERLAP : 0));
      used[r][c] = own;
    }
  // A page whose ink all lies in the strips a printed page to its right or below shows too: a trouser file printed pages
  // with nothing but such a strip, though the booklet says blank pages are left out (pretend tester DO walk, Nov 20).
  // Dropped one at a time, against the pages still printed, so every strip keeps a copy.
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!used[r][c]) continue;
      const x = c * (tw - OVERLAP);
      const y = r * (th - OVERLAP);
      const [left, above, right, below] = [c > 0 && used[r][c - 1], r > 0 && used[r - 1][c], used[r][c + 1], used[r + 1]?.[c]].map((v) => (v ? OVERLAP : 0));
      if (!right && !below) continue;
      used[r][c] = inked(sheet, x + left, y + above, tw - left - right, th - above - below);
    }
  return used;
}

export const pageCount = (sheet: Sheet, paper: Paper) => usedTiles(sheet, paper).flat().filter(Boolean).length;

/** Page name used on the tiles and the assembly map: row letter, column number. */
export const pageName = (r: number, c: number) => `${String.fromCharCode(65 + r)}${c + 1}`;
