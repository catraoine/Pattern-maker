// A sleeve drawn inside out: its tube folded through itself down the arm, so the far side of the cloth comes out in
// front of the near side and the drawing shows the cloth's inside in dark patches. Every other check passed it: the
// seams are closed, no edge is long, and the folds are too gentle to count as fins (weekly eye check 2026-12-30, the
// new gigot sleeve: its close forearm showed its inside from elbow to wrist on a top and a dress the score let turn).
// Measured as the share of the sleeve's cloth that faces in toward the middle of the sleeve, where a sleeve hanging
// right faces out all the way round.
import type { Draped } from './garment';

// (The sleeve's middle is taken from the cloth within this far up and down the cut piece, in cm.)
const BAND = 2;
// (Facing in by more than this: cloth edge-on to the middle, as the sides of a soft fold are, is not inside out.)
const TURNED = 0.3;

/** The share (0 to 1) of a sleeve piece's cloth that is drawn facing in toward the sleeve's own middle. */
export function sleeveInsideShare(d: Pick<Draped, 'pos'>, p: Draped['panels'][number]): number {
  const pos = d.pos;
  const pts = p.mesh.pts;
  const P = (i: number) => [pos[(p.base + i) * 3], pos[(p.base + i) * 3 + 1], pos[(p.base + i) * 3 + 2]];
  const y0 = Math.min(...pts.map((q) => q.y));
  // The middle of the sleeve at each height down the cut piece: the mean of its points in the bands either side.
  const sums: number[][] = [];
  pts.forEach((q, i) => {
    const k = Math.round((q.y - y0) / BAND);
    const X = P(i);
    for (const b of [k - 1, k, k + 1]) {
      if (b < 0) continue;
      const s = (sums[b] ??= [0, 0, 0, 0]);
      for (let a = 0; a < 3; a++) s[a] += X[a];
      s[3]++;
    }
  });
  let wrong = 0;
  let all = 0;
  for (const t of p.mesh.tris) {
    const [a, b, c] = t.map(P);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = Math.hypot(n[0], n[1], n[2]) / 2;
    const s = sums[Math.round(((pts[t[0]].y + pts[t[1]].y + pts[t[2]].y) / 3 - y0) / BAND)];
    if (!area || !s || s[3] < 4) continue;
    const r = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3 - s[k] / s[3]);
    const face = (n[0] * r[0] + n[1] * r[1] + n[2] * r[2]) / (2 * area * (Math.hypot(r[0], r[1], r[2]) || 1));
    all += area;
    // (Every piece's triangles are wound the same way round, so that this measure reads below zero on cloth facing out,
    // as 0.98 of a plain sleeve's does: above zero is cloth facing in. Not taken as the smaller of the two sides, which
    // would fall again on a sleeve more than half inside out.)
    if (face > TURNED) wrong += area;
  }
  return all ? wrong / all : 0;
}
