import { knob } from './knob';
import type { Panel, V3 } from './drapeTypes';
import type { DrapeState } from './drapeState';

// Each shoulder seam faired along itself, after the neck's corners are slid down off the neck's hollow (openNeckCorners,
// topPasses.ts). Slid point by point over a shoulder that steps as it turns (a pear body's, sleeveless), one point of the
// seam slid less than its neighbours and stood up as a tooth, and the Blush Shift drew as its flat drawing (Dec 11 bug
// hunt). The front's seam is faired, and every piece's cloth near the seam (the back's seam too, sewn on it) moves as
// the seam beside it does, so the two sides stay sewn and no step is left.
export function fairShoulderSeams({ B, res }: Pick<DrapeState, 'B' | 'res'>, tops: Panel[]) {
  if (knob('__noShFair')) return;
  const fronts = tops.filter((p) => p.role === 'front');
  // Each faired point of the front's seams: where it was, how far it moves, and the reach of its pull (shorter on a
  // shorter shoulder, as the corners' own reaches are).
  const src: [V3, V3, number][] = [];
  for (const p of fronts.length ? fronts : tops)
    for (const run of p.mesh.runs.shoulder ?? []) {
      if (run.length < 3) continue;
      const ids = run.map((i) => (p.base + i) * 3);
      const was = ids.map((I): V3 => [res[I], res[I + 1], res[I + 2]]);
      let len = 0;
      for (let k = 1; k < was.length; k++) len += Math.hypot(was[k][0] - was[k - 1][0], was[k][1] - was[k - 1][1], was[k][2] - was[k - 1][2]);
      const reach = 2 * Math.min(1, len / 12);
      let at = was;
      for (let it = 0; it < (knob('__shFairIt') ?? 3); it++)
        at = at.map((v, k): V3 => (k === 0 || k === at.length - 1 ? v : ([0, 1, 2].map((d) => v[d] + ((at[k - 1][d] + at[k + 1][d]) / 2 - v[d]) * 0.5) as V3)));
      // (Not put back on the form after: the form's radius over a pear body's shoulder steps as it turns, which is what
      // left the tooth, and laid back on it the seam took the steps again. Three passes move a tooth under a cm.)
      at.forEach((v, k) => src.push([was[k], [v[0] - was[k][0], v[1] - was[k][1], v[2] - was[k][2]], reach]));
    }
  if (!src.some(([, s]) => Math.hypot(...s) > 1e-6)) return;
  // A point's move: the seam's moves near it blended by how near each is, faded out by how far it is from the seam.
  const moveAt = (v: V3): V3 | undefined => {
    let w = 0, near = Infinity;
    const m: V3 = [0, 0, 0];
    for (const [q, s, reach] of src) {
      const d = Math.hypot(v[0] - q[0], v[1] - q[1], v[2] - q[2]);
      if (d >= reach) continue;
      near = Math.min(near, d / reach);
      const k = (1 - d / reach) ** 2 / (d + 0.05);
      w += k;
      for (let i = 0; i < 3; i++) m[i] += s[i] * k;
    }
    if (!w) return undefined;
    const fade = 1 - near;
    return [(m[0] / w) * fade, (m[1] / w) * fade, (m[2] / w) * fade];
  };
  const moves: [number, V3][] = [];
  for (const p of B.panels) {
    if (p.hidden) continue;
    for (let i = 0; i < p.mesh.pts.length; i++) {
      const I = (p.base + i) * 3;
      const m = moveAt([res[I], res[I + 1], res[I + 2]]);
      if (m) moves.push([I, m]);
    }
  }
  for (const [I, m] of moves) for (let d = 0; d < 3; d++) res[I + d] += m[d];
}
