// Minimal 2D geometry for pattern drafting. Units are centimetres, y points down.

export interface P {
  x: number;
  y: number;
}

export const p = (x: number, y: number): P => ({ x, y });
export const add = (a: P, b: P): P => p(a.x + b.x, a.y + b.y);
export const sub = (a: P, b: P): P => p(a.x - b.x, a.y - b.y);
export const mul = (a: P, k: number): P => p(a.x * k, a.y * k);
export const len = (a: P): number => Math.hypot(a.x, a.y);
export const unit = (a: P): P => {
  const n = len(a) || 1;
  return p(a.x / n, a.y / n);
};
export const lerp = (a: P, b: P, t: number): P => add(a, mul(sub(b, a), t));

type Seg = { kind: 'L'; to: P } | { kind: 'C'; c1: P; c2: P; to: P };

/** The Bezier weights at each of `steps` steps along a curve, worked out once per step count: every curve flattened
 *  with the same count uses the same ones. Each is the same product, in the same order, as written out in full, so a
 *  point comes out the same to the last digit. */
const weightsFor = new Map<number, Float64Array>();
function bezierWeights(steps: number): Float64Array {
  let w = weightsFor.get(steps);
  if (!w) {
    w = new Float64Array(4 * steps);
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const mt = 1 - t;
      w.set([mt ** 3, 3 * mt ** 2 * t, 3 * mt * t ** 2, t ** 3], 4 * (k - 1));
    }
    weightsFor.set(steps, w);
  }
  return w;
}

/** A path made of line and cubic Bezier segments. Each segment carries a tag such as "waist" or "hem". */
export class Path {
  segs: Seg[] = [];
  tags: string[] = [];
  closed = false;

  constructor(public start: P) {}

  get end(): P {
    return this.segs.length ? this.segs[this.segs.length - 1].to : this.start;
  }

  line(to: P, tag = ''): this {
    this.segs.push({ kind: 'L', to });
    this.tags.push(tag);
    return this;
  }

  curve(c1: P, c2: P, to: P, tag = ''): this {
    this.segs.push({ kind: 'C', c1, c2, to });
    this.tags.push(tag);
    return this;
  }

  /** Flatten into a polyline; tags[i] labels the edge pts[i] -> pts[i+1]. */
  taggedPoints(steps = 24): { pts: P[]; tags: string[] } {
    const pts = [this.start];
    const tags: string[] = [];
    let cur = this.start;
    this.segs.forEach((s, i) => {
      const tag = this.tags[i];
      if (s.kind === 'L') {
        pts.push(s.to);
        tags.push(tag);
      } else {
        const w = bezierWeights(steps);
        for (let k = 0; k < 4 * steps; k += 4) {
          pts.push(p(w[k] * cur.x + w[k + 1] * s.c1.x + w[k + 2] * s.c2.x + w[k + 3] * s.to.x, w[k] * cur.y + w[k + 1] * s.c1.y + w[k + 2] * s.c2.y + w[k + 3] * s.to.y));
          tags.push(tag);
        }
      }
      cur = s.to;
    });
    return { pts, tags };
  }

  points(steps = 24): P[] {
    return this.taggedPoints(steps).pts;
  }

  length(): number {
    let total = 0;
    this.edges(48, (d) => (total += d));
    return total;
  }

  /** Each edge's length, in order, for the polyline `taggedPoints(steps)` gives, with the segment's index: the same
   *  points by the same sums, so the same lengths to the last digit, without building the points. The bodice's
   *  searches measure armholes and side seams thousands of times a draft, and building the points was most of a
   *  draft's time (the full body sweep of 2,000 bodices ran 80 s here and past its 120 s limit on GitHub, Nov 15). */
  edges(steps: number, fn: (d: number, seg: number) => void): void {
    // (cur is where each segment's curve starts from; px, py the last point the polyline reached.)
    let cur = this.start;
    let px = cur.x;
    let py = cur.y;
    for (let i = 0; i < this.segs.length; i++) {
      const s = this.segs[i];
      if (s.kind === 'L') {
        fn(Math.hypot(s.to.x - px, s.to.y - py), i);
        px = s.to.x;
        py = s.to.y;
      } else {
        const w = bezierWeights(steps);
        for (let k = 0; k < 4 * steps; k += 4) {
          const x = w[k] * cur.x + w[k + 1] * s.c1.x + w[k + 2] * s.c2.x + w[k + 3] * s.to.x;
          const y = w[k] * cur.y + w[k + 1] * s.c1.y + w[k + 2] * s.c2.y + w[k + 3] * s.to.y;
          fn(Math.hypot(x - px, y - py), i);
          px = x;
          py = y;
        }
      }
      cur = s.to;
    }
  }
}

/** Length of the part of a path whose segments carry `tag`. */
export function taggedLength(path: Path, tag: string): number {
  let total = 0;
  path.edges(48, (d, seg) => {
    if (path.tags[seg] === tag) total += d;
  });
  return total;
}

/** Where the line through a along u meets the line through b along v. */
export function intersect(a: P, u: P, b: P, v: P): P | null {
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((b.x - a.x) * v.y - (b.y - a.y) * v.x) / den;
  return add(a, mul(u, t));
}

/** Offset a closed polygon outward. dists gives one distance per edge (edge i runs pts[i] -> pts[i+1]);
 * corners are mitred, very sharp ones bevelled. */
export function offsetPolygon(pts: P[], dists: number[] | number): P[] {
  const n0 = pts.length;
  const d = Array.isArray(dists) ? dists : new Array(n0).fill(dists);
  const clean: P[] = [];
  const cd: number[] = [];
  pts.forEach((pt, i) => {
    const q = pts[(i + 1) % n0];
    if (len(sub(q, pt)) > 1e-4) {
      clean.push(pt);
      cd.push(d[i % d.length]);
    }
  });
  const n = clean.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = clean[i];
    const b = clean[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  const sign = area > 0 ? 1 : -1;
  const normal = (a: P, b: P): P => {
    const u = unit(sub(b, a));
    return mul(p(-u.y, u.x), -sign);
  };
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = clean[(i - 1 + n) % n];
    const b = clean[i];
    const c = clean[(i + 1) % n];
    const d1 = cd[(i - 1 + n) % n];
    const d2 = cd[i];
    const p1 = add(b, mul(normal(a, b), d1));
    const p2 = add(b, mul(normal(b, c), d2));
    const x = intersect(p1, unit(sub(b, a)), p2, unit(sub(c, b)));
    // A corner on a fold always mitres, so the cutting line ends on the fold (at the point of a V neck,
    // say); elsewhere very sharp corners are bevelled.
    if (x === null || (d1 > 0 && d2 > 0 && len(sub(x, b)) > 3 * Math.max(d1, d2, 0.1))) {
      out.push(p1);
      if (len(sub(p2, p1)) > 1e-6) out.push(p2);
    } else {
      out.push(x);
    }
  }
  return removeLoops(out);
}

function segmentHit(a: P, b: P, c: P, d: P): P | null {
  const r = sub(b, a);
  const s = sub(d, c);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9 ? add(a, mul(r, t)) : null;
}

/** An open line with its small loops cut out, each at the point where it crosses itself (a facing's inner edge
 *  where it is offset from a closed dart's kink, say). */
export function unlooped(pts: P[], window = 16): P[] {
  const out = [...pts];
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 2; j < Math.min(out.length - 1, i + window); j++) {
      const hit = segmentHit(out[i], out[i + 1], out[j], out[j + 1]);
      if (hit) {
        out.splice(i + 1, j - i, hit);
        i--;
        break;
      }
    }
  }
  return out;
}

/** Where a concave curve is tighter than the offset distance (a neckline corner, say), the offset
 * folds back over itself in a small loop. Cut each loop out at the point where it crosses. */
function removeLoops(pts: P[], window = 16): P[] {
  // (Cutting one loop out can leave a crossing with a stretch the pass has already gone by: a small body's underarm
  // in couture allowances, where the wide side seam meets the armhole, kept a little loop in its cutting line, bug
  // hunt, Jan 2. So it goes round again while that finds more.)
  const pass = (arr: P[]) => {
    let cur = unlooped(arr, window);
    for (let k = 0; k < 3; k++) {
      const next = unlooped(cur, window);
      if (next.length === cur.length) break;
      cur = next;
    }
    return cur;
  };
  const once = pass(pts);
  // The line is closed, so a loop can run across the join between its last point and its first (a sweetheart's dip
  // at the centre front fold, where the line starts). A pass that starts there never sees that loop as one, so run
  // again starting halfway round, then turn the result to start at the earliest point of the original that is left.
  const half = Math.floor(once.length / 2);
  const twice = pass([...once.slice(half), ...once.slice(0, half)]);
  const order = new Map(once.map((q, i) => [q, i]));
  let first = 0;
  for (let i = 1; i < twice.length; i++) if ((order.get(twice[i]) ?? Infinity) < (order.get(twice[first]) ?? Infinity)) first = i;
  return [...twice.slice(first), ...twice.slice(0, first)];
}
