// Small step diagrams for the sewing guide, in the Contour Line style: a few fine lines on a
// 40 x 24 box. Plain data, so the app draws them as SVG and the PDF draws the same lines.
import { P, add, lerp, mul, p, sub, unit } from './geometry';

export type DiagramId =
  | 'trace'
  | 'staystitch'
  | 'baste'
  | 'press'
  | 'pickzip'
  | 'french'
  | 'hongkong'
  | 'pinked'
  | 'overcast'
  | 'overlock'
  | 'understitch'
  | 'slipstitch'
  | 'catch'
  | 'easehead'
  | 'setsleeve';

/**
 * cloth: the fabric, filled. fold: a second layer or a turned-back edge, filled a little lighter.
 * edge: a cut or folded edge, or a seam. machine: machine stitching. hand: hand stitches, drawn one
 * by one. thread: tacking thread, in long stitches. under: something underneath, seen through. chalk: a line chalked
 * on the cloth from the pattern (a pocket box), drawn fine and dotted.
 */
export type PartKind = 'cloth' | 'fold' | 'edge' | 'machine' | 'hand' | 'thread' | 'under' | 'chalk';

/** Which side of which cloth a filled shape shows (Cat picked colour by side, Dec 5): the right side of the fabric in
 *  the garment's colour, the wrong side pale, the lining sage. Left out, the shape stays plain calico, so a drawing
 *  never claims a side it doesn't show. */
export type Side = 'right' | 'wrong' | 'lining';

export interface DiagramPart {
  pts: P[];
  kind: PartKind;
  closed?: boolean;
  side?: Side;
}

/** The same shapes, filled as the given side. */
export const as = (side: Side, ...parts: DiagramPart[]): DiagramPart[] => parts.map((pt) => (pt.kind === 'cloth' || pt.kind === 'fold' ? { ...pt, side } : pt));

export interface Diagram {
  w: number;
  h: number;
  parts: DiagramPart[];
  /** Small capitals on the drawing: the pattern's own marks (BACK POCKET) and which side is up. */
  notes?: { at: P; text: string; end?: boolean; mid?: boolean }[];
  /** What it shows, for screen readers and under the drawing in print. */
  caption: string;
}

const W = 40;
const H = 24;

/** What each kind of line means, in the order a key lists them. Only kinds a reader might misread are here: the cloth,
 *  its edges, the arrows and the hand stitches (each stroke drawn, as the zip teeth are) read as themselves (cold read, Nov 27: "no key for the dashed and grey lines"). */
const KEY: [PartKind | Side, string][] = [
  ['right', 'Coloured: right side of the fabric'],
  ['wrong', 'Pale: wrong side'],
  ['lining', 'Sage: lining'],
  ['machine', 'Red dashes: machine stitching'],
  ['thread', 'Long dashes: basting'],
  ['under', 'Grey dashes: underneath'],
  ['chalk', 'Fine dots: chalked from the pattern'],
  ['fold', 'Shaded: a second layer, or turned back'],
];

/** What a part counts as in the key: its side when it has one (a shaded layer with a side reads by its colour). */
const keyed = (pt: DiagramPart): PartKind | Side => pt.side ?? pt.kind;

/** The key for a drawing, or a row of them: only the lines they have, so a short key stays short. */
export const keyFor = (...dgs: Diagram[]): string[] => KEY.filter(([k]) => dgs.some((dg) => dg.parts.some((pt) => keyed(pt) === k))).map(([, t]) => t);


export const rect = (x0: number, y0: number, x1: number, y1: number, kind: PartKind = 'cloth'): DiagramPart => ({
  pts: [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)],
  kind,
  closed: true,
});
export const line = (kind: PartKind, ...pts: P[]): DiagramPart => ({ pts, kind });

/** A quadratic curve through `c`'s pull, as points. */
export function curve(a: P, c: P, b: P, n = 16): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return lerp(lerp(a, c, t), lerp(c, b, t), t);
  });
}

/** An arrowhead at the end of a run, pointing along it. */
export function arrow(pts: P[], kind: PartKind = 'edge'): DiagramPart[] {
  const tip = pts[pts.length - 1];
  const u = unit(sub(tip, pts[pts.length - 2]));
  const n = p(-u.y, u.x);
  return [line(kind, ...pts), line(kind, add(add(tip, mul(u, -1.2)), mul(n, 0.7)), tip, add(add(tip, mul(u, -1.2)), mul(n, -0.7)))];
}

/** Hand stitches: short separate strokes from each point of `from` to the matching point of `to`. */
const strokes = (from: P[], to: P[]): DiagramPart[] => from.map((a, i) => line('hand', a, to[i]));

const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);

/** A seam pressed open, seen from the inside: the two allowances either side of the seam line. */
function pressedOpen(edge: (x: number, side: -1 | 1) => DiagramPart[]): DiagramPart[] {
  return [...as('wrong', rect(2, 2, 38, 22), rect(13, 2, 27, 22, 'fold')), line('edge', p(20, 2), p(20, 22)), ...edge(13, -1), ...edge(27, 1)];
}

export const DIAGRAMS: Record<DiagramId, Diagram> = {
  trace: {
    w: W,
    h: H,
    caption: 'Thread tracing: long basting stitches along the stitching line and the dart, with a tailor\'s tack at the point.',
    parts: [
      rect(2, 3, 38, 21),
      line('thread', p(4, 17), p(36, 17)),
      line('thread', p(13, 17), p(17, 6.5), p(21, 17)),
      { pts: curve(p(16.3, 6.5), p(17, 4.2), p(17.7, 6.5), 6), kind: 'hand' },
      { pts: curve(p(16.5, 6.6), p(17, 8.4), p(17.5, 6.6), 6), kind: 'hand' },
    ],
  },
  staystitch: {
    w: W,
    h: H,
    caption: 'Staystitching: a line of machine stitches just inside the curve, sewn from the shoulder toward the centre.',
    parts: [
      { pts: [p(2, 22), p(2, 4), ...curve(p(2, 4), p(20, 22), p(38, 4)), p(38, 22)], kind: 'cloth', closed: true },
      { pts: curve(p(3.5, 6.5), p(20, 23.2), p(36.5, 6.5)), kind: 'machine' },
      ...arrow(curve(p(4, 2.5), p(7, 6), p(10, 7.5), 6)),
      ...arrow(curve(p(36, 2.5), p(33, 6), p(30, 7.5), 6)),
    ],
  },
  baste: {
    w: W,
    h: H,
    caption: 'Basting to fit: the seam tacked by hand along the traced line, to try on before machining.',
    parts: [...as('right', rect(2, 7, 38, 22)), ...as('wrong', rect(2, 2, 38, 17, 'fold')), line('thread', p(4, 12), p(36, 12))],
  },
  press: {
    w: W,
    h: H,
    caption: 'Pressing over a tailor\'s ham, so a dart or a curved seam keeps its shape.',
    parts: [
      { pts: range(0, 1, 1 / 32).map((t) => p(20 + 15 * Math.cos(t * 2 * Math.PI), 17 + 5.5 * Math.sin(t * 2 * Math.PI))), kind: 'fold', closed: true },
      { pts: curve(p(4, 16.5), p(20, 6), p(36, 16.5)), kind: 'edge' },
      line('machine', p(17, 11.6), p(21, 13.6)),
      { pts: [p(12, 7.5), p(15, 2.5), p(29, 2.5), p(29, 7.5)], kind: 'cloth', closed: true },
      line('edge', p(18, 2.5), p(19.5, 0.6), p(27, 0.6), p(27, 2.5)),
    ],
  },
  pickzip: {
    w: W,
    h: H,
    caption: 'A hand-picked zip: the folded edges meet over the teeth, held by tiny prick stitches.',
    parts: [
      rect(14.5, 1, 25.5, 23, 'under'),
      ...as('right', rect(2, 2, 19.7, 22), rect(20.3, 2, 38, 22)),
      ...range(3.5, 20.5, 2.2).flatMap((y) => [line('hand', p(17.6, y), p(17.6, y + 0.5)), line('hand', p(22.4, y), p(22.4, y + 0.5))]),
    ],
  },
  french: {
    w: W,
    h: H,
    caption: 'A French seam: the raw edges sewn inside a narrow second seam, pressed to one side.',
    parts: [...as('wrong', rect(2, 2, 38, 22), rect(20, 2, 23, 22, 'fold')), line('edge', p(20, 2), p(20, 22)), line('machine', p(22.2, 2), p(22.2, 22))],
  },
  hongkong: {
    w: W,
    h: H,
    caption: 'A Hong Kong finish: each allowance pressed open and its edge bound in bias strip.',
    parts: pressedOpen((x, s) => [rect(Math.min(x, x - 1.6 * s), 2, Math.max(x, x - 1.6 * s), 22, 'cloth'), line('machine', p(x - 1.9 * s, 2), p(x - 1.9 * s, 22))]),
  },
  pinked: {
    w: W,
    h: H,
    caption: 'Pinked: the allowances pressed open and their edges cut with pinking shears, for a lined garment or a firm wool.',
    parts: [
      ...as(
        'wrong',
        rect(2, 2, 38, 22),
        { pts: [p(20, 2), ...range(2, 22, 1).map((y, i) => p(i % 2 ? 13.6 : 12.8, y)), p(20, 22)], kind: 'fold', closed: true },
        { pts: [p(20, 2), ...range(2, 22, 1).map((y, i) => p(i % 2 ? 26.4 : 27.2, y)), p(20, 22)], kind: 'fold', closed: true },
      ),
      line('edge', p(20, 2), p(20, 22)),
    ],
  },
  overcast: {
    w: W,
    h: H,
    caption: 'Overcast by hand: slanted stitches over each raw edge, soft and flat under a lining.',
    parts: pressedOpen((x, s) => strokes(range(3, 21, 1.5).map((y) => p(x - 1.2 * s, y)), range(3, 21, 1.5).map((y) => p(x + 0.5 * s, y + 1)))),
  },
  overlock: {
    w: W,
    h: H,
    caption: 'Overlocked or zigzagged: the edge wrapped in machine stitches so it cannot fray.',
    parts: [rect(2, 2, 30, 22), line('hand', ...range(2, 22, 0.8).map((y, i) => p(i % 2 ? 30 : 27.6, y)))],
    // Named on the drawing: the key has no entry for it, and a zigzag drawn alone went unexplained (EL walk, Nov 27).
    notes: [{ at: p(26.6, 12.6), text: 'ZIGZAG', end: true }],
  },
  understitch: {
    w: W,
    h: H,
    caption: 'Understitching: the facing stitched to the seam allowances just beside the seam, so it rolls out of sight.',
    parts: [...as('right', rect(2, 2, 38, 10)), rect(2, 10, 38, 14.5, 'under'), ...as('right', rect(2, 10, 38, 22, 'fold')), line('edge', p(2, 10), p(38, 10)), line('machine', p(2, 11.4), p(38, 11.4))],
  },
  slipstitch: {
    w: W,
    h: H,
    caption: 'Slip-stitching: a folded edge sewn down by hand, the thread running inside the fold between stitches.',
    parts: [
      ...as('wrong', rect(2, 12, 38, 22), rect(2, 2, 38, 12.2, 'fold')),
      line('edge', p(2, 13.4), p(38, 13.4)),
      ...strokes(range(4, 36, 3).map((x) => p(x, 11.6)), range(4, 36, 3).map((x) => p(x + 0.4, 13.4))),
    ],
  },
  easehead: {
    w: W,
    h: H,
    caption: 'Easing the sleeve head: two rows of long stitches across the crown between the notches, drawn up so it cups without a tuck.',
    parts: [
      { pts: [p(2, 22), ...curve(p(2, 22), p(20, -8), p(38, 22)), p(38, 22)], kind: 'cloth', closed: true },
      { pts: curve(p(6.5, 15.6), p(20, -4.6), p(33.5, 15.6)), kind: 'thread' },
      { pts: curve(p(5.6, 17), p(20, -2.4), p(34.4, 17)), kind: 'thread' },
      line('edge', p(7.6, 13.4), p(9.4, 14.6)),
      line('edge', p(31.2, 13.2), p(33, 12)),
      line('edge', p(32.4, 14.8), p(34.2, 13.6)),
      line('edge', p(20, 7), p(20, 9.2)),
    ],
  },
  setsleeve: {
    w: W,
    h: H,
    caption: 'Setting in the sleeve: the sleeve inside the armhole, right sides together, the notches matched and the seam sewn with the sleeve on top.',
    parts: [
      { pts: range(0, 1, 1 / 32).map((t) => p(20 + 13 * Math.cos(t * 2 * Math.PI), 12 + 9 * Math.sin(t * 2 * Math.PI))), kind: 'fold', closed: true },
      { pts: range(0, 1, 1 / 32).map((t) => p(20 + 11.6 * Math.cos(t * 2 * Math.PI), 12 + 7.8 * Math.sin(t * 2 * Math.PI))), kind: 'machine', closed: true },
      line('edge', p(20, 1.6), p(20, 4.4)),
      line('edge', p(20, 19.6), p(20, 22.4)),
      ...arrow(curve(p(35.5, 18), p(37.5, 12), p(35.5, 6), 6)),
    ],
  },
  catch: {
    w: W,
    h: H,
    caption: 'A catch-stitched hem: crossed stitches over the hem edge, each catching a single thread of the skirt.',
    parts: [
      ...as('wrong', rect(2, 2, 38, 22), rect(2, 10, 38, 22, 'fold')),
      line('edge', p(2, 10), p(38, 10)),
      // A zigzag whose strokes run a little past each turn, so they cross in small Xs.
      ...range(4, 33.5, 2.5).map((x, i) => {
        const a = p(x, i % 2 ? 11.8 : 8.4);
        const b = p(x + 2.5, i % 2 ? 8.4 : 11.8);
        const u = mul(unit(sub(b, a)), 0.6);
        return line('hand', sub(a, u), add(b, u));
      }),
    ],
  },
};
