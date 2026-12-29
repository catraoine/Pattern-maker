// A scoop or a round neck lies on the chest. Settled, the coarse sim leaves the front's neck edge bridging
// the hollow below the collarbones, a little off the body, and seen from the side it stood off the chest as a lip
// (P47, the film's scoop dresses, Dec 26). Worn, its facing and understitching hold the edge down on the body. So the
// front's neck edge is laid in toward the body, round the body as it is, no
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
    const runs = (p.mesh.runs.neck ?? []).filter((r) => r.length > 1);
    if (runs.reduce((n, r) => n + r.length, 0) < 3) continue;
    // (Not a neck with corners, a square or a sweetheart: laid in, its edge out at the sides of the chest moved in round
    // the body and stepped at the corners, Dec 29. A scoop's edge turns a little at each point, a corner all at once.)
    const turn = (a: number, b: number, c: number) => {
      const u = Math.atan2(pts[b].y - pts[a].y, pts[b].x - pts[a].x), v = Math.atan2(pts[c].y - pts[b].y, pts[c].x - pts[b].x);
      return Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u)));
    };
    if (runs.some((r) => r.some((_, k) => k > 0 && k < r.length - 1 && turn(r[k - 1], r[k], r[k + 1]) > (knob('__neckLayCorner') ?? 0.7)))) continue;
    // How far in each neck point is drawn: none at the shoulder end, all of it from FROM cm along the edge. (Along it,
    // not down: a square neck's edge runs level across the top from the shoulder, and measured down, all of it stayed put.)
    const along = new Map<number, number>();
    for (const r of runs) {
      const run = pts[r[0]].y <= pts[r[r.length - 1]].y ? r : [...r].reverse();
      let s = 0;
      run.forEach((i, k) => {
        if (k) s += Math.hypot(pts[i].x - pts[run[k - 1]].x, pts[i].y - pts[run[k - 1]].y);
        along.set(i, Math.min(along.get(i) ?? Infinity, s));
      });
    }
    const pull = new Map<number, number>();
    for (const [i, s] of along) {
      const f = smooth(Math.min(1, s / FROM));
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
