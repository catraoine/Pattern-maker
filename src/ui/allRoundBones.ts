// A boned bodice's boning channels in All round, close up: each bone lies in a channel stitched through the bodice, and
// from outside it shows as two fine rows of stitching a bone's width apart, the cloth raised a little between them over
// the bone (the How it works ending's boned gown, Dec 29: "really seeing all the construction"). Laid where the pattern
// puts each bone (corset.ts boneMarks), on the piece as cut, then carried onto the cloth as it settled.

/** A point on the cloth: the three mesh points of the triangle it lies in, and how much of each. */
export type OnCloth = { ids: [number, number, number]; w: [number, number, number] };

/** A bone's channel: each stitch row as dashes (pairs of points on the cloth), and the bone's own line down the middle. */
interface Channel {
  rows: [OnCloth, OnCloth][][];
  ridge: OnCloth[];
  /** On the centre line itself (a bone at a fold): its own half's row only, the mirrored half drawing the other, and
   *  the bone itself drawn once. */
  centre?: boolean;
}

/** How far each stitch row lies from the bone's middle, in cm: a channel for a 7 mm bone. */
const HALF = 0.4;
/** The dashes of a stitch row, in cm, as the seams' (allRoundMesh.ts stitchBeside). */
const DASH = 0.32, GAP = 0.18;

type Q = [number, number];

/** Where q lies on the piece's cloth, from its flat layout `uv` (x, -y per point) and its triangles. */
function locate(q: Q, uv: ArrayLike<number>, tris: number[][]): OnCloth | undefined {
  let best: OnCloth | undefined, worst = Infinity;
  for (const [a, b, c] of tris) {
    const ax = uv[a * 2], ay = uv[a * 2 + 1], bx = uv[b * 2], by = uv[b * 2 + 1], cx = uv[c * 2], cy = uv[c * 2 + 1];
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-9) continue;
    const l1 = ((by - cy) * (q[0] - cx) + (cx - bx) * (q[1] - cy)) / det;
    const l2 = ((cy - ay) * (q[0] - cx) + (ax - cx) * (q[1] - cy)) / det;
    const l3 = 1 - l1 - l2;
    // (Inside when none is below 0; a point a hair outside every triangle, on the edge, takes the nearest.)
    const out = Math.max(0, -l1, -l2, -l3);
    if (out < worst) {
      worst = out;
      const k1 = Math.max(0, l1), k2 = Math.max(0, l2), k3 = Math.max(0, l3), s = k1 + k2 + k3 || 1;
      best = { ids: [a, b, c], w: [k1 / s, k2 / s, k3 / s] };
      if (out === 0) break;
    }
  }
  return worst < 0.05 ? best : undefined;
}

/** The line moved `off` cm to one side, square to it at each point. */
function beside(line: Q[], off: number): Q[] {
  return line.map((q, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    return [q[0] - (ty / l) * off, q[1] + (tx / l) * off];
  });
}

/** The line cut into dashes of DASH cm with GAP cm between. */
function dashes(line: Q[]): [Q, Q][] {
  const out: [Q, Q][] = [];
  let along = 0;
  for (let k = 1; k < line.length; k++) {
    const A = line[k - 1], B = line[k], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    for (let s0 = 0; s0 < len; ) {
      const ph = (along + s0) % (DASH + GAP);
      const on = ph < DASH;
      const step = Math.min(len - s0, on ? DASH - ph : DASH + GAP - ph);
      if (on && step > 0.02) {
        const at = (f: number): Q => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
        out.push([at(s0 / len), at((s0 + step) / len)]);
      }
      s0 += Math.max(step, 1e-3);
    }
    along += len;
  }
  return out;
}

/** The line resampled every `step` cm, so it follows the cloth's curve and not just its two ends. */
function resample(line: Q[], step = 0.5): Q[] {
  const out: Q[] = [line[0]];
  for (let k = 1; k < line.length; k++) {
    const A = line[k - 1], B = line[k], n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / step));
    for (let j = 1; j <= n; j++) out.push([A[0] + ((B[0] - A[0]) * j) / n, A[1] + ((B[1] - A[1]) * j) / n]);
  }
  return out;
}

/**
 * Each bone's channel on a piece. A bone lying close beside a seam takes the seam's own stitching for its inner row, so
 * only its outer row is drawn: two rows a millimetre apart read as one blurred line. (The centre front, cut on the fold,
 * has no seam stitching, so a bone there has both.)
 */
export function boneChannels(bones: number[][], uv: ArrayLike<number>, tris: number[][]): Channel[] {
  // The piece's edge: the sides of triangles no other triangle shares.
  const count = new Map<string, number>();
  for (const [a, b, c] of tris)
    for (const [i, j] of [[a, b], [b, c], [c, a]]) {
      const k = i < j ? `${i},${j}` : `${j},${i}`;
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  const edge = [...count].filter(([, n]) => n === 1).map(([k]) => k.split(',').map(Number) as [number, number]);
  const toEdge = (q: Q, fold: boolean) => {
    let m = Infinity;
    for (const [i, j] of edge) {
      const ax = uv[i * 2], ay = uv[i * 2 + 1], bx = uv[j * 2], by = uv[j * 2 + 1];
      // (The fold's own edge, along the centre, doesn't count: there is no seam there.)
      if (fold && Math.abs(ax) < 0.05 && Math.abs(bx) < 0.05) continue;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / l2));
      m = Math.min(m, Math.hypot(q[0] - ax - t * dx, q[1] - ay - t * dy));
    }
    return m;
  };
  const out: Channel[] = [];
  for (const flat of bones) {
    const line: Q[] = [];
    for (let i = 0; i + 1 < flat.length; i += 2) line.push([flat[i], flat[i + 1]]);
    if (line.length < 2) continue;
    const mid = line[Math.floor(line.length / 2)];
    const fold = line.every((q) => Math.abs(q[0]) < 1.2) && edge.some(([i, j]) => Math.abs(uv[i * 2]) < 0.05 && Math.abs(uv[j * 2]) < 0.05);
    // (A bone beside a fold is the piece's half of the one bone down the centre front: marked on the half piece a
    // little in from the fold, it lies on the centre line once the piece is cut out whole, so it is drawn there, once.
    // Drawn where it is marked on each half, it showed as two bones a cm apart.)
    if (fold) for (const q of line) q[0] = 0;
    const rows: Q[][] = [];
    const sides = fold ? [beside(line, HALF).every((q) => q[0] >= 0) ? beside(line, HALF) : beside(line, -HALF)] : [beside(line, HALF), beside(line, -HALF)];
    if (!fold && toEdge(mid, false) < 1.2) {
      // The outer row only: the side farther from the seam.
      const [a, b] = sides.map((r) => toEdge(r[Math.floor(r.length / 2)], false));
      rows.push(a > b ? sides[0] : sides[1]);
    } else rows.push(...sides);
    const on = (q: Q) => locate(q, uv, tris);
    const ch: Channel = { rows: [], ridge: [], ...(fold ? { centre: true } : {}) };
    for (const r of rows) {
      const row: [OnCloth, OnCloth][] = [];
      for (const [a, b] of dashes(r)) {
        const A = on(a), B = on(b);
        if (A && B) row.push([A, B]);
      }
      ch.rows.push(row);
    }
    for (const q of resample(line)) {
      const c = on(q);
      if (c) ch.ridge.push(c);
    }
    out.push(ch);
  }
  return out;
}
