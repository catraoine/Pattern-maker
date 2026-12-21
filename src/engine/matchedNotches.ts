// The notches on edges that are sewn to each other, matched in number on the printed pattern. The drafts mark a side
// seam with one notch on the front and two on the back, to tell the pieces apart, and two testers took that for a
// fault: on a shop pattern, joining edges carry the same notch (Ice Peplum Top, fit testers, Dec 5 and 6). The pieces
// are named in print, so on a seam sewn front to back the back's pair prints as one notch, where the front's is.
// Double notches stay where they tell back from front on one piece: an armhole, a sleeve head, a back yoke.
import { P, add, len, lerp, mul, sub, unit } from './geometry';
import type { Piece } from './piece';

/** The seams sewn front to back, edge to edge (the same seams patternGeometry.ts checks the notches of). */
const FRONT_TO_BACK = ['side', 'inseam', 'underarm', 'overarm'];
/** A double notch's two are drafted 1 cm apart along the seam, so a little under that straight across on a curve. A
 *  front's hip notch can sit about as near its pocket's mouth notch (1.1 to 1.2 cm on a slant pocket's facing), and
 *  those are two marks, not a pair: only a back carries the pair. */
const PAIR: [number, number] = [0.85, 1.05];
/** A new notch keeps this far from the ones already there, so it is never read as half of a double. */
const CLEAR = 1.25;
/** How far off its edge a notch can sit and still be that edge's (as pockets.ts reads them). */
const ON_EDGE = 0.2;

/** The tag of the edge nearest a point, how far off it the point is, and the place on the edge nearest it. */
function edgeAt(pc: Piece, q: P): { tag: string; d: number; on: P } {
  const { pts, tags } = pc.outline.taggedPoints(12);
  let best = { tag: '', d: Infinity, on: q };
  for (let i = 0; i < tags.length && pts[i + 1]; i++) {
    const ab = sub(pts[i + 1], pts[i]);
    const l = len(ab);
    if (l < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((q.x - pts[i].x) * ab.x + (q.y - pts[i].y) * ab.y) / (l * l)));
    const on = add(pts[i], mul(ab, t));
    const d = len(sub(q, on));
    if (d < best.d) best = { tag: tags[i], d, on };
  }
  return best;
}

/** The piece with each double notch on a front-to-back seam as one notch, halfway between its two. */
function singled(pc: Piece): Piece {
  if (!/back/i.test(pc.name)) return pc;
  const on = pc.notches.map(([q]) => edgeAt(pc, q));
  const mine = (i: number) => on[i].d <= ON_EDGE && FRONT_TO_BACK.includes(on[i].tag);
  const gone = new Set<number>();
  const notches = pc.notches.map((n) => n);
  for (let i = 0; i < notches.length; i++) {
    if (gone.has(i) || !mine(i)) continue;
    const j = notches.findIndex(([q], k) => k > i && !gone.has(k) && mine(k) && on[k].tag === on[i].tag && len(sub(q, notches[i][0])) >= PAIR[0] && len(sub(q, notches[i][0])) <= PAIR[1]);
    if (j < 0) continue;
    // On the stitching line itself: halfway between two notches either side of a bend in the seam (a skirt's hip) is a
    // little inside it.
    notches[i] = [edgeAt(pc, lerp(notches[i][0], notches[j][0], 0.5)).on, unit(add(notches[i][1], notches[j][1]))];
    gone.add(j);
  }
  return gone.size ? { ...pc, notches: notches.filter((_, i) => !gone.has(i)) } : pc;
}

/** A sleeve gathered into a band, with a notch at the middle of its hem for the band's own middle notch: the step
 *  says "its notch at the middle of the sleeve", and the sleeve had none there (Ice Peplum Top, fit tester, Dec 5). */
function bandNotched(pc: Piece): Piece {
  const { pts, tags } = pc.outline.taggedPoints(24);
  if (!tags.includes('sleeve-front') || !tags.includes('sleeve-back')) return pc;
  const run = tags.flatMap((t, i) => (t === 'hem' && pts[i + 1] ? [[pts[i], pts[i + 1]] as [P, P]] : []));
  const total = run.reduce((s, [a, b]) => s + len(sub(b, a)), 0);
  if (total < 1) return pc;
  let left = total / 2;
  for (const [a, b] of run) {
    const l = len(sub(b, a));
    if (left <= l) {
      const at = lerp(a, b, l < 1e-9 ? 0 : left / l);
      // Out of the piece: on a hem that is down the page, as every sleeve's is drafted.
      const n = unit({ x: b.y - a.y, y: a.x - b.x });
      const out = n.y < 0 ? mul(n, -1) : n;
      return pc.notches.some(([q]) => len(sub(q, at)) < CLEAR) ? pc : { ...pc, notches: [...pc.notches, [at, out]] };
    }
    left -= l;
  }
  return pc;
}

/** The printed pieces with their notches matched: one notch each side of a front-to-back seam, and a sleeve's hem
 *  notched for its band. */
export function withMatchedNotches(pieces: Piece[]): Piece[] {
  const band = pieces.some((pc) => pc.kind === 'band' && pc.name === 'Sleeve band');
  return pieces.map((pc) => {
    const one = singled(pc);
    return band && !pc.kind && /^sleeve$/i.test(pc.name) ? bandNotched(one) : one;
  });
}
