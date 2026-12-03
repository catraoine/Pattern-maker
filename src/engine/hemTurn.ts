// A hem allowance shaped to turn up: below the hem line the seams run on as the mirror of what is above it, so the
// turned-up hem is as wide as the leg it lies on. Offset straight down, a narrowing leg's allowance kept narrowing, and
// its edge came some 5 cm short of the leg round on the barrel trouser: a fit tester could only pin it (Nov 29).
import { P, add, len, mul, sub, unit } from './geometry';

/** `q` mirrored in the line through `a` and `b`. */
function mirrored(q: P, a: P, b: P): P {
  const u = unit(sub(b, a));
  const v = sub(q, a);
  const along = v.x * u.x + v.y * u.y;
  const foot = add(a, mul(u, along));
  return sub(mul(foot, 2), q);
}

/**
 * A closed stitching outline with its hem run swapped for the turn-up's own outline: down the mirror of the seam before
 * the hem until it is `depth` cm below the hem line, across, and back up the mirror of the seam after it. `tags[i]` names the edge from `pts[i]`
 * to the next point. The mirrored seams keep their seam's tag, so they get its allowance; the new lower edge is tagged
 * `hem-edge` and takes none, the depth being drawn already; it follows the hem line's own curve. Where the hem ends on a fold, the fold runs
 * straight on. Comes back unchanged where there is no single hem run between two edges (a hem that is the whole outline).
 */
export function turnedUpHem(pts: P[], tags: string[], depth: number, hem = 'hem'): { pts: P[]; tags: string[] } {
  const n = pts.length;
  const same = { pts, tags };
  if (depth <= 0 || !tags.includes(hem) || tags.every((t) => t === hem)) return same;
  // The first hem edge after an edge that is not one, and the run from there.
  const s = tags.findIndex((t, i) => t === hem && tags[(i - 1 + n) % n] !== hem);
  let count = 0;
  while (tags[(s + count) % n] === hem) count++;
  if (tags.filter((t) => t === hem).length !== count) return same;
  const e = (s + count) % n;
  const [a, b] = [pts[s], pts[e]];
  const [before, after] = [tags[(s - 1 + n) % n], tags[e]];
  // How far a point lies from the hem line, square to it.
  const u = unit(sub(b, a));
  const off = (q: P) => Math.abs((q.x - a.x) * -u.y + (q.y - a.y) * u.x);
  // The seam's own points going away from the hem's end, until they are `depth` cm from the hem line measured square
  // to it: the turn-up is then as deep as its label says, however the seam slopes. It stays on the one seam: a seam
  // that ends sooner than that gives nothing to mirror.
  const walk = (from: number, step: 1 | -1, seam: string): P[] | undefined => {
    const out: P[] = [];
    let at = pts[from];
    for (let k = 1; k < n; k++) {
      const edge = step === 1 ? (from + k - 1) % n : (from - k + n) % n;
      if (tags[edge] !== seam) return undefined;
      const next = pts[(from + step * k + n * k) % n];
      if (len(sub(next, at)) < 1e-9) continue;
      if (off(next) >= depth) {
        const t = (depth - off(at)) / (off(next) - off(at));
        out.push(add(at, mul(sub(next, at), t)));
        return out;
      }
      out.push(next);
      at = next;
    }
    return undefined;
  };
  // A fold has nothing to mirror: the cloth carries straight on, so the turn-up's edge there is the fold's own line
  // run on until it is `depth` below the hem line (a dress front cut on the fold, Dec 2).
  const straightOn = (end: P, beyond: P): P[] | undefined => {
    const dir = unit(sub(end, beyond));
    const fall = Math.abs(dir.x * -u.y + dir.y * u.x);
    return fall > 0.5 ? [add(end, mul(dir, depth / fall))] : undefined;
  };
  const down = before === 'fold' ? straightOn(a, pts[(s - 1 + n) % n]) : walk(s, -1, before)?.map((q) => mirrored(q, a, b));
  const up = after === 'fold' ? straightOn(b, pts[(e + 1) % n]) : walk(e, 1, after)?.map((q) => mirrored(q, a, b));
  if (!down?.length || !up?.length) return same;
  const outPts: P[] = [];
  const outTags: string[] = [];
  // From the hem's far end round to its near end, the outline as it was.
  for (let k = 0; k < n - count; k++) {
    outPts.push(pts[(e + k) % n]);
    outTags.push(tags[(e + k) % n]);
  }
  // Then down the mirrored seam, across the turn-up's edge, and up the other mirrored seam to where we began.
  outPts.push(a);
  outTags.push(before);
  down.forEach((q, i) => {
    outPts.push(q);
    outTags.push(i === down.length - 1 ? 'hem-edge' : before);
  });
  // The turn-up's edge follows the hem line's own curve, `depth` below it all along, drawn in or out evenly so it runs
  // from one mirrored corner to the other: on a flaring dress the corners sit inside the hem's ends, and the plain
  // copy of a curved hem would step back out past them.
  const side = (down[down.length - 1].x - a.x) * -u.y + (down[down.length - 1].y - a.y) * u.x > 0 ? 1 : -1;
  const along = (q: P) => (q.x - a.x) * u.x + (q.y - a.y) * u.y;
  const [from, to, whole] = [along(down[down.length - 1]), along(up[up.length - 1]), len(sub(b, a))];
  for (let k = 1; k < count; k++) {
    const q = pts[(s + k) % n];
    const moved = from + (along(q) / whole) * (to - from) - along(q);
    outPts.push(add(add(q, mul({ x: -u.y, y: u.x }, side * depth)), mul(u, moved)));
    outTags.push('hem-edge');
  }
  [...up].reverse().forEach((q) => {
    outPts.push(q);
    outTags.push(after);
  });
  return { pts: outPts, tags: outTags };
}

