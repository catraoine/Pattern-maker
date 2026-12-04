import type { Panel } from './garment';
import type { Space } from './space';
import { knob } from './knob';

/** How far above and below the waist seam the cloth is drawn in with it, in cm: clear of the armhole above, and gone by the high hip. */
const UP = 12;
const DOWN = 9;

/**
 * A dress's waist seam drawn in to the length it is cut. The skirt's weight pulls the side seam taut from the underarm
 * to the hip, straight across the hollow of the waist, and the few passes of the settling can't hold the seam's own
 * length against it: a fitted dress cut 2.5 cm over a 62 cm waist stood 75 cm round, 3 cm off the body at each side,
 * so every dress read boxy where the Front drawing nips in (Cat, Dec 3: "frumpy, not chic"). The seam's points are
 * moved toward the body until the seam measures what the pattern cuts, and the cloth above and below follows, easing
 * off to nothing. Never inside the body. A gathered skirt is left alone: its top stands in and out with its gathers.
 */
export function fitWaist(sp: Space, panels: Panel[], res: Float64Array): void {
  if (knob('__noWaistFit')) return;
  const shown = panels.filter((p) => !p.hidden);
  const tops = shown.filter((p) => (p.role === 'front' || p.role === 'back') && p.mesh.runs.waist?.length);
  const skirts = shown.filter((p) => /peplum/.test(p.role));
  if (!tops.length || !skirts.length || tops.some((p) => p.pc.meta.whole)) return;
  if (skirts.some((p) => ((p.pc.meta.gathered as number | undefined) ?? 1) > 1.05 || ((p.pc.meta.gatherShown as number | undefined) ?? 1) > 1.05 || p.pc.meta.tier)) return;
  // The seam as cut: the bodice's waist edge, piece by piece (a dart's mouth is not part of it).
  let cut = 0;
  for (const p of tops) for (const run of p.mesh.runs.waist!) for (let k = 1; k < run.length; k++) cut += Math.hypot(p.mesh.pts[run[k]].x - p.mesh.pts[run[k - 1]].x, p.mesh.pts[run[k]].y - p.mesh.pts[run[k - 1]].y);
  // And as it stands: round the body from the centre front to the centre back.
  const ring = tops
    .flatMap((p) => [...new Set(p.mesh.runs.waist!.flat())].map((i) => {
      const I = (p.base + i) * 3;
      const a = Math.atan2(res[I], res[I + 2]);
      const rho = Math.hypot(res[I], res[I + 2]);
      return { a, c: res[I + 1], off: Math.max(0, rho - sp.bodyR(a, res[I + 1]) - p.thick[i]), body: rho - Math.max(0, rho - sp.bodyR(a, res[I + 1]) - p.thick[i]) };
    }))
    .sort((u, v) => u.a - v.a);
  if (ring.length < 4 || cut <= 0) return;
  const round = (s: number) => {
    let L = 0;
    for (let k = 1; k < ring.length; k++) {
      const [u, v] = [ring[k - 1], ring[k]];
      const [ru, rv] = [u.body + u.off * s, v.body + v.off * s];
      L += Math.hypot(Math.sin(v.a) * rv - Math.sin(u.a) * ru, Math.cos(v.a) * rv - Math.cos(u.a) * ru);
    }
    return L;
  };
  // (Only a seam standing well over its cut length: one within a few per cent is the cloth's own give.)
  if (round(1) <= cut * (knob('__wfSlack') ?? 1.03)) return;
  let [lo, hi] = [0, 1];
  for (let it = 0; it < 24; it++) {
    const mid = (lo + hi) / 2;
    if (round(mid) > cut) hi = mid;
    else lo = mid;
  }
  const keep = lo;
  // How far in the seam moves, and its level, at any angle round the body.
  const at = (a: number) => {
    let k = 0;
    while (k < ring.length - 2 && ring[k + 1].a < a) k++;
    const [u, v] = [ring[k], ring[k + 1]];
    const t = v.a > u.a ? Math.min(1, Math.max(0, (a - u.a) / (v.a - u.a))) : 0;
    return { c: u.c + (v.c - u.c) * t, d: (u.off + (v.off - u.off) * t) * (1 - keep) };
  };
  const ease = (t: number) => t * t * (3 - 2 * t);
  const up = knob('__wfUp') ?? UP;
  const down = knob('__wfDown') ?? DOWN;
  for (const p of [...tops, ...skirts])
    p.mesh.pts.forEach((_, i) => {
      const I = (p.base + i) * 3;
      const rho = Math.hypot(res[I], res[I + 2]);
      if (rho < 1e-6) return;
      const a = Math.atan2(res[I], res[I + 2]);
      const w0 = at(a);
      const u = res[I + 1] - w0.c;
      const w = u < 0 ? 1 + u / up : 1 - u / down;
      if (w <= 0) return;
      const to = Math.max(Math.min(rho, sp.bodyR(a, res[I + 1]) + p.thick[i]), rho - w0.d * ease(w));
      res[I] *= to / rho;
      res[I + 2] *= to / rho;
    });
}
