// Seams closed and run smooth after the sim, by drape() in garment.ts: what is left of each seam closed for drawing,
// and a skirt's or a sleeveless top's side seams smoothed down the side. Moved out of garment.ts unchanged when that
// file was split (Dec 2026).
import { knob } from './knob';
import type { Panel } from './drapeTypes';
import type { DrapeState } from './drapeState';

// Close what is left of each seam for drawing, so no slit of light shows along it.
// (A bodice sewn to a gathered skirt can settle with its waist several cm off the skirt's, the gathers standing it
// out and up. Closed by its edge alone, the bodice's last row of cloth was drawn up to twice its cut, torn along the
// waist; its move is carried up into the bodice instead, fading out over a few cm.)
// (A plain skirt's too, where it pulls the waist well down: a full circle maxi's weight hung a boned sweetheart's waist
// 3 cm below its bodice, and its last row read as torn, so All round showed the drawing; bug hunt, Dec 25. Only past
// HEAVY_CM: a waist that settles where it was sewn is left as the sim drew it.)
const HEAVY_CM = 1.5;
export function closeSeams({ B, seams, res, seamOf }: Pick<DrapeState, 'B' | 'seams' | 'res' | 'seamOf'>) {
  const ownerOf = (i: number) => B.panels.find((p) => i >= p.base && i < p.base + p.mesh.pts.length);
  const gatheredOf = (p?: Panel) => !!p && !p.hidden && /peplum/.test(p.role) && (((p.pc.meta.gathered as number | undefined) ?? 1) > 1.05 || ((p.pc.meta.gatherShown as number | undefined) ?? 1) > 1.05);
  const carried = new Map<Panel, number[]>();
  const plain = new Set<Panel>();
  if (!knob('__noCloseCarry')) for (const { i, j } of seams) {
    const pi = ownerOf(i);
    const pj = ownerOf(j);
    if (!pi || !/bodice/i.test(pi.pc.name) || !pj || pj.hidden || !/peplum/.test(pj.role)) continue;
    carried.set(pi, [...(carried.get(pi) ?? []), i]);
    if (!gatheredOf(pj)) plain.add(pi);
  }
  const before = carried.size ? Float64Array.from(res) : undefined;
  for (let pass = 0; pass < 12; pass++) {
    for (const { i, j, k, t } of seams) {
      for (let d = 0; d < 3; d++) {
        const target = res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t;
        res[i * 3 + d] += (target - res[i * 3 + d]) * 0.5;
      }
    }
  }
  if (before) for (const [p, edge] of carried) {
    if (plain.has(p) && !edge.some((e) => Math.hypot(res[e * 3] - before[e * 3], res[e * 3 + 1] - before[e * 3 + 1], res[e * 3 + 2] - before[e * 3 + 2]) > HEAVY_CM)) continue;
    const R = knob('__carryR') ?? 6;
    const on = new Set(edge);
    for (let a = 0; a < p.mesh.pts.length; a++) {
      const I = p.base + a;
      if (on.has(I) || seamOf.has(I)) continue;
      const q = p.mesh.pts[a];
      let wSum = 0;
      const dv = [0, 0, 0];
      for (const e of edge) {
        const r = p.mesh.pts[e - p.base];
        const w = Math.max(0, 1 - Math.hypot(r.x - q.x, r.y - q.y) / R);
        if (w <= 0) continue;
        const w2 = w * w;
        wSum += w2;
        for (let d = 0; d < 3; d++) dv[d] += (res[e * 3 + d] - before[e * 3 + d]) * w2;
      }
      if (!wSum) continue;
      let near = 0;
      for (const e of edge) { const r = p.mesh.pts[e - p.base]; near = Math.max(near, 1 - Math.hypot(r.x - q.x, r.y - q.y) / R); }
      for (let d = 0; d < 3; d++) res[I * 3 + d] += (dv[d] / wSum) * near;
    }
  }
}

// A skirt's side seams, from the waist down: the cloth runs on round the seam as one smooth curve, not out to a ridge along
// it (the two pieces settle as separate halves and meet at an angle, which shows as a fin down the side). Within a
// few cm of the seam each point is eased to the distance out of the cloth round it, across the seam as well as
// along its own piece; its direction round the body is kept, so the hem's length and the seam's place don't move.
// (A sleeveless top's side seams the same, from a little below the underarm: with no sleeve to hold it, the coarse
// sim leaves the seam wavering in and out down the side.)
// (Over the hip too, across a wider band: left from the hip down only, the seam stood out as a step over the hip.)
export function smoothSideSeams({ B, extra, o, seams, res }: Pick<DrapeState, 'B' | 'extra' | 'o' | 'seams' | 'res'>) {
  const sideGroups = [
    ...[
      // (Over the hip a wider band, more times over, fading out by the hip's foot; below it, where a fluid skirt falls in
      // folds, a narrow one, so the folds by the seam aren't pressed flat into fins.)
      { from: knob('__hipFrom') ?? 0, to: knob('__hipTo') ?? 22, band: knob('__hipBand') ?? 5, its: knob('__hipIt') ?? 30 },
      { from: knob('__sideFrom') ?? 16, band: knob('__sideBand') ?? 3, its: knob('__sideIt') ?? 8 },
    ].map((g) => ({ ps: B.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && p.mesh.runs.side?.length && !(p.pc.meta as { pleatFolds?: unknown } | undefined)?.pleatFolds), ...g })),
    ...(!B.panels.some((p) => p.role === 'sleeve' && !p.hidden) && !extra.skirt?.length && !extra.trousers && !o.pinFront?.length && !knob('__noTopSide')
      ? [{ ps: B.panels.filter((p) => !p.hidden && (p.role === 'front' || p.role === 'back') && p.mesh.runs.side?.length), from: knob('__topSideFrom') ?? 4, to: undefined, band: knob('__sideBand') ?? 3, its: knob('__sideIt') ?? 8 }]
      : []),
  ];
  if (!knob('__noSideSmooth'))
  for (const { ps: skirtP, from, to, band, its } of sideGroups as { ps: Panel[]; from: number; to?: number; band: number; its: number }[]) {
    if (skirtP.length) {
      const nb = new Map<number, Set<number>>();
      const link = (u: number, v: number) => {
        (nb.get(u) ?? nb.set(u, new Set()).get(u)!).add(v);
        (nb.get(v) ?? nb.set(v, new Set()).get(v)!).add(u);
      };
      const own = new Set<number>();
      for (const p of skirtP) {
        for (let i = 0; i < p.mesh.pts.length; i++) own.add(p.base + i);
        for (const [a, b, c] of p.mesh.tris) for (const [u, v] of [[a, b], [b, c], [c, a]]) link(p.base + u, p.base + v);
      }
      for (const { i, j, k } of seams) if (own.has(i) && own.has(j) && own.has(k)) {
        link(i, j);
        link(i, k);
      }
      const sideIds = skirtP.flatMap((p) => (p.mesh.runs.side ?? []).flat().map((i) => p.base + i));
      const W = band;
      const c0 = Math.min(...sideIds.map((g) => res[g * 3 + 1]));
      const top = c0 + from;
      const near = new Map<number, number>();
      for (const g of own) {
        if (res[g * 3 + 1] < top) continue;
        const fade = to === undefined ? 1 : Math.min(1, Math.max(0, (c0 + to - res[g * 3 + 1]) / 6));
        if (!fade) continue;
        let bd = Infinity;
        for (const s of sideIds) bd = Math.min(bd, Math.hypot(res[g * 3] - res[s * 3], res[g * 3 + 1] - res[s * 3 + 1], res[g * 3 + 2] - res[s * 3 + 2]));
        if (bd < W) near.set(g, (1 - bd / W) * fade);
      }
      const hem = new Set(skirtP.flatMap((p) => (p.mesh.runs.hem ?? []).flat().map((i) => p.base + i)));
      for (let it = 0; it < its; it++) {
        const next = new Map<number, number>();
        for (const [g, w] of near) {
          const ns = [...(nb.get(g) ?? [])].filter((h) => !hem.has(g) || hem.has(h));
          if (ns.length < 2) continue;
          let r = 0;
          for (const h of ns) r += Math.hypot(res[h * 3], res[h * 3 + 2]);
          const r0 = Math.hypot(res[g * 3], res[g * 3 + 2]) || 1e-9;
          next.set(g, r0 + (r / ns.length - r0) * 0.5 * Math.min(1, w * 2));
        }
        for (const [g, r] of next) {
          const r0 = Math.hypot(res[g * 3], res[g * 3 + 2]) || 1e-9;
          res[g * 3] *= r / r0;
          res[g * 3 + 2] *= r / r0;
        }
      }
      // Each side's own smoothing moves it to its own radius, so the two edges of the seam can come away from each
      // other: met again here, each edge moving half the way. (Left to the seams' closing at the end, a circle maxi's side
      // seam stood 2.1 cm open at the thigh on a body 5 mm longer from shoulder to waist than the example's, and All
      // round showed the drawing; How it works film 4, Dec 31.)
      if (!knob('__noSideMeet')) for (let pass = 0; pass < 6; pass++) for (const { i, j, k, t } of seams) {
        if (!near.has(i) || !own.has(j) || !own.has(k)) continue;
        for (let d = 0; d < 3; d++) {
          const half = (res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t - res[i * 3 + d]) / 2;
          res[i * 3 + d] += half;
          res[j * 3 + d] -= half * (1 - t);
          res[k * 3 + d] -= half * t;
        }
      }
    }
  }
}
