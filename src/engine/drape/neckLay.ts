// A scoop, a round or a square neck lies on the chest. Settled, the coarse sim leaves the front's neck edge bridging
// the hollow below the collarbones, a little off the body, and seen from the side it stood off the chest as a lip
// (P47, the film's scoop dresses, Dec 26). Worn, its facing and understitching hold the edge down on the body. So the
// front's neck edge is laid in toward the body, round the body as it is (its outline from the front unchanged), no
// further off than a cloth's thickness and a little ease, the cloth within a few cm of it coming with it. (Not a
// plunge, taped by its own pass; not a cowl, which is meant to stand away; nor up at the shoulder, where the neck's
// corner is laid by openNeckCorners.)
import { knob } from './knob';
import type { DrapeState } from './drapeState';

export function layFrontNeck({ B, sp, res, thick }: Pick<DrapeState, 'B' | 'sp' | 'res' | 'thick'>) {
  if (knob('__noNeckLay') || B.panels.some((p) => p.role === 'collar' && !p.hidden)) return;
  const EASE = knob('__neckLayEase') ?? 0.05;
  const W = knob('__neckLayW') ?? 5;
  const FROM = knob('__neckLayFrom') ?? 4;
  const smooth = (u: number) => u * u * (3 - 2 * u);
  for (const p of B.panels) {
    if (p.hidden || p.role !== 'front' || p.pc.meta.plungeTape || p.pc.meta.cowl || p.turned.some(Boolean)) continue;
    const pts = p.mesh.pts;
    const neck = [...new Set((p.mesh.runs.neck ?? []).flat())];
    if (neck.length < 3) continue;
    // How far in each neck point is drawn: none at the shoulder end, all of it from FROM cm down the edge.
    const top = Math.min(...neck.map((i) => pts[i].y));
    const pull = new Map<number, number>();
    for (const i of neck) {
      const f = smooth(Math.min(1, Math.max(0, (pts[i].y - top) / FROM)));
      if (!f) continue;
      const I = (p.base + i) * 3;
      const rho = Math.hypot(res[I], res[I + 2]);
      const off = rho - sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]);
      const lie = Math.max(thick, p.thick[i] ?? 0) + EASE;
      if (off > lie) pull.set(i, (off - lie) * f);
    }
    if (!pull.size) continue;
    pts.forEach((q, i) => {
      let m = 0;
      for (const [n, d] of pull) {
        const dd = Math.hypot(pts[n].x - q.x, pts[n].y - q.y);
        if (dd < W) m = Math.max(m, d * smooth(1 - dd / W));
      }
      if (m <= 0) return;
      const I = (p.base + i) * 3;
      const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
      const k = (rho - m) / rho;
      res[I] *= k;
      res[I + 2] *= k;
    });
  }
}
