import * as THREE from 'three';

/** How far each new point bows out toward the cloth's curve (Phong tessellation's own usual weight). */
const BOW = 0.75;

/** The mean length of a piece's mesh edges, in cm, from its flat layout. */
export function meshSpacing(uv: ArrayLike<number>, tris: number[][]): number {
  let sum = 0;
  let k = 0;
  for (const [a, b, c] of tris)
    for (const [i, j] of [[a, b], [b, c], [c, a]]) {
      sum += Math.hypot(uv[i * 2] - uv[j * 2], uv[i * 2 + 1] - uv[j * 2 + 1]);
      k++;
    }
  return k ? sum / k : 0;
}

/**
 * The cloth drawn on a finer mesh than it was sewn on: each triangle split in four, the new point on each edge bowed
 * out along the curve its two ends' normals describe (Phong tessellation), so a coarse piece turns smoothly instead of
 * in flat facets. A full circle skirt is sewn on a coarse mesh to sew in time (CIRCLE_MESH), and close up its outline
 * at the sides, where the cloth turns away, read as a jagged grey band of facets (the How it works ending's gown, Dec 29).
 * The first points are the piece's own, in order; `ends` gives the two points each new one lies between.
 */
export function refined(g: THREE.BufferGeometry, idx: number[]): { g: THREE.BufferGeometry; idx: number[]; ends: Int32Array } {
  const pos = g.getAttribute('position').array as Float32Array;
  const nrm = g.getAttribute('normal').array as Float32Array;
  const uv = g.getAttribute('uv').array as Float32Array;
  const shade = g.getAttribute('shade').array as Float32Array;
  const n = pos.length / 3;
  const mid = new Map<number, number>();
  const ends: number[] = [];
  const midOf = (a: number, b: number) => {
    const key = Math.min(a, b) * n + Math.max(a, b);
    let m = mid.get(key);
    if (m === undefined) {
      m = n + ends.length / 2;
      mid.set(key, m);
      ends.push(a, b);
    }
    return m;
  };
  const out: number[] = [];
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k], b = idx[k + 1], c = idx[k + 2];
    const ab = midOf(a, b), bc = midOf(b, c), ca = midOf(c, a);
    // (Wound as the triangle it comes from, so each face still looks the same way.)
    out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const m = ends.length / 2;
  const P = new Float32Array((n + m) * 3);
  const N = new Float32Array((n + m) * 3);
  const U = new Float32Array((n + m) * 2);
  const S = new Float32Array(n + m);
  P.set(pos);
  N.set(nrm);
  U.set(uv);
  S.set(shade);
  for (let q = 0; q < m; q++) {
    const a = ends[q * 2], b = ends[q * 2 + 1], i = n + q;
    // The edge's middle, and where it lies on the plane through each end square to that end's normal.
    const mx = (pos[a * 3] + pos[b * 3]) / 2, my = (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, mz = (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2;
    let bx = 0, by = 0, bz = 0;
    for (const e of [a, b]) {
      const nx = nrm[e * 3], ny = nrm[e * 3 + 1], nz = nrm[e * 3 + 2];
      const d = (mx - pos[e * 3]) * nx + (my - pos[e * 3 + 1]) * ny + (mz - pos[e * 3 + 2]) * nz;
      bx += (mx - d * nx) / 2;
      by += (my - d * ny) / 2;
      bz += (mz - d * nz) / 2;
    }
    P[i * 3] = mx + (bx - mx) * BOW;
    P[i * 3 + 1] = my + (by - my) * BOW;
    P[i * 3 + 2] = mz + (bz - mz) * BOW;
    const nx = nrm[a * 3] + nrm[b * 3], ny = nrm[a * 3 + 1] + nrm[b * 3 + 1], nz = nrm[a * 3 + 2] + nrm[b * 3 + 2];
    const l = Math.hypot(nx, ny, nz) || 1;
    N[i * 3] = nx / l;
    N[i * 3 + 1] = ny / l;
    N[i * 3 + 2] = nz / l;
    U[i * 2] = (uv[a * 2] + uv[b * 2]) / 2;
    U[i * 2 + 1] = (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2;
    S[i] = (shade[a] + shade[b]) / 2;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(P, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  r.setAttribute('shade', new THREE.BufferAttribute(S, 1));
  r.setIndex(out);
  return { g: r, idx: out, ends: Int32Array.from(ends) };
}
