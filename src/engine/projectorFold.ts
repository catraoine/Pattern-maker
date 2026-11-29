// Opening out a piece cut on the fold, for projector mode (Cat, Nov 29, from the Notch review): a piece drawn as
// a half is shown whole, the half mirrored across its fold line, so it can be cut from a single layer of cloth.
import type { P } from './geometry';

/** A point mirrored across the line through a and b. */
export function mirrorAcross(q: P, [a, b]: [P, P]): P {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy || 1;
  const t = ((q.x - a.x) * dx + (q.y - a.y) * dy) / d2;
  const foot = { x: a.x + t * dx, y: a.y + t * dy };
  return { x: 2 * foot.x - q.x, y: 2 * foot.y - q.y };
}

/** How far a point is from the (endless) line through a and b. */
function offLine(q: P, [a, b]: [P, P]): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs((q.x - a.x) * dy - (q.y - a.y) * dx) / (Math.hypot(dx, dy) || 1);
}

/**
 * A closed outline opened out across the fold: one ring round the whole piece, with no line left down the fold
 * (a line there would read as one to cut). The outline's points on the fold line are its ends; the half between
 * them runs out and back mirrored. Undefined when the outline doesn't meet the fold along one edge, so the caller
 * draws the two halves instead.
 */
export function openRing(ring: P[], fold: [P, P], tol = 0.05): P[] | undefined {
  const n = ring.length;
  if (n < 3) return undefined;
  const on = ring.map((q) => offLine(q, fold) < tol);
  // The first point off the fold that follows a point on it: where the half leaves the fold.
  const start = on.findIndex((v, i) => !v && on[(i - 1 + n) % n]);
  if (start < 0) return undefined;
  const half: P[] = [ring[(start - 1 + n) % n]];
  let i = start;
  for (; !on[i]; i = (i + 1) % n) half.push(ring[i]);
  // Touching the fold at a single point is not an edge on the fold.
  if (i === (start - 1 + n) % n) return undefined;
  half.push(ring[i]);
  // Everything from there round to the start must lie on the fold, or the outline leaves it more than once.
  for (let j = i; j !== (start - 1 + n) % n; j = (j + 1) % n) if (!on[j]) return undefined;
  const back = half.slice(1, -1).reverse().map((q) => mirrorAcross(q, fold));
  return [...half, ...back];
}
