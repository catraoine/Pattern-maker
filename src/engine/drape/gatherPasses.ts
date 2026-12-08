// Finishing passes for gathered skirts, run by drape() in garment.ts once the sim has settled the cloth: hung from a
// yoke, side seams closed, and the centre cut on the fold eased smooth. Moved out of garment.ts unchanged when that
// file was split (Dec 2026).
import { knob } from './knob';
import type { V3 } from './drapeTypes';
import type { DrapeState } from './drapeState';

export function hangFromYoke({ gwD, B, seams, res }: Pick<DrapeState, 'gwD' | 'B' | 'seams' | 'res'>) {
  if (gwD > 0)
    for (const p of B.panels) {
      if (p.hidden || !/peplum/.test(p.role) || (((p.pc.meta.gatherShown ?? p.pc.meta.gathered) as number | undefined) ?? 1) <= 1.05) continue;
      const lo = p.base;
      const hi = p.base + p.mesh.pts.length;
      const disp = new Map<number, V3>();
      for (const { i, j, k, t } of seams) {
        if (i < lo || i >= hi || (j >= lo && j < hi)) continue;
        const own = B.panels.find((q) => j >= q.base && j < q.base + q.mesh.pts.length);
        if (!own || !/yoke/i.test(own.pc.name)) continue;
        disp.set(i - lo, [0, 1, 2].map((d) => res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t - res[i * 3 + d]) as V3);
      }
      if (!disp.size) continue;
      const pts = p.mesh.pts;
      const mv: [number, V3][] = [];
      pts.forEach((q, i) => {
        const own = disp.get(i);
        if (own) return mv.push([i, own]);
        let sw = 0;
        let dmin = Infinity;
        const acc: V3 = [0, 0, 0];
        for (const [j, v] of disp) {
          const dd = Math.hypot(pts[j].x - q.x, pts[j].y - q.y);
          dmin = Math.min(dmin, dd);
          const w = 1 / (dd * dd + 0.01);
          sw += w;
          for (let c = 0; c < 3; c++) acc[c] += w * v[c];
        }
        if (dmin >= gwD) return;
        const f = (1 - dmin / gwD) ** 2;
        mv.push([i, acc.map((v) => (v / sw) * f) as V3]);
      });
      for (const [i, v] of mv) {
        const I = (p.base + i) * 3;
        // (Its centre line stays on the centre, so the two halves never part.)
        const onCentre = Math.abs(res[I]) < 0.6;
        for (let c = 0; c < 3; c++) if (!(onCentre && c === 0)) res[I + c] += v[c];
      }
    }
}

// (A gathered skirt's centre front and back, cut on the fold: the fullness either side crowded the centre line and
// folded the cloth next to it back on itself in a keel down to the hem. The cloth near the centre is eased smooth, the
// centre line kept on the centre.)
// (Its side seams first closed: the folds laid on each piece left its edge standing a little off the other's there,
// a step down the seam with a shadow behind it. Each pair of seam points is put on their middle.)
export function snapGatheredSideSeams({ B, seams, res }: Pick<DrapeState, 'B' | 'seams' | 'res'>) {
  if (!knob('__noCentreSmooth') && !knob('__noSideSnap')) {
    const gs = B.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && !p.pc.meta.tier && ((p.pc.meta.gathered as number | undefined) ?? 0) > 1.05);
    const ids = (role: RegExp) => gs.filter((p) => role.test(p.role)).flatMap((p) => (p.mesh.runs.side ?? []).flat().map((i) => p.base + i));
    const F = [...new Set(ids(/front/))];
    const Bk = [...new Set(ids(/back/))];
    // (Closed by the seam as sewn, each point to its place on the other piece's edge, both ways and halfway each time.
    // Pairing each front point with the nearest back point put two front points on one back point where the front's
    // mesh is the finer, and left the seam a sawtooth down a dress's gathered skirt: 47 teeth, All round quality
    // 2026-11-04. The skirt alone, its back the finer, passed by luck of which piece was meshed finer.)
    if (!knob('__oldSnap')) {
      const onF = new Set(F);
      const onB = new Set(Bk);
      const across = seams.filter(({ i, j, k }) => (onF.has(i) && onB.has(j) && onB.has(k)) || (onB.has(i) && onF.has(j) && onF.has(k)));
      for (let it = 0; it < 4; it++)
        for (const { i, j, k, t } of across)
          for (let d = 0; d < 3; d++) {
            const target = res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t;
            res[i * 3 + d] += (target - res[i * 3 + d]) * 0.5;
          }
    } else
      for (const f of F) {
        let best = -1;
        let bd = knob('__snapR') ?? 1.5;
        for (const b of Bk) {
          const d = Math.hypot(res[f * 3] - res[b * 3], res[f * 3 + 1] - res[b * 3 + 1], res[f * 3 + 2] - res[b * 3 + 2]);
          if (d < bd) [bd, best] = [d, b];
        }
        if (best < 0) continue;
        for (let d = 0; d < 3; d++) {
          const m = (res[f * 3 + d] + res[best * 3 + d]) / 2;
          res[f * 3 + d] = m;
          res[best * 3 + d] = m;
        }
      }
    // (Then the seam itself run smooth down its length: the two pieces' points along it, set at their own spacings,
    // were paired unevenly and left the seam in small bumps, drawn as a ragged edge down the side.)
    const all = [...F, ...Bk];
    const top = Math.min(...all.map((i) => res[i * 3 + 1]));
    const sig = knob('__sideSig') ?? 1.5;
    for (let it = 0; it < (knob('__sideIt') ?? 4); it++) {
      const nx = all.map((i) => {
        let w = 0;
        const m = [0, 0, 0];
        for (const j of all) {
          const dy = res[j * 3 + 1] - res[i * 3 + 1];
          if (Math.abs(dy) > 3 * sig) continue;
          const k = Math.exp(-(dy * dy) / (2 * sig * sig));
          w += k;
          for (let d = 0; d < 3; d++) m[d] += res[j * 3 + d] * k;
        }
        // (Not up by the waist, where it is sewn to the bodice; nor the hem's level.)
        const a = Math.min(1, Math.max(0, (res[i * 3 + 1] - top - 1) / 4));
        return [0, 2].map((d) => res[i * 3 + d] + (m[d] / w - res[i * 3 + d]) * a);
      });
      all.forEach((i, k) => {
        res[i * 3] = nx[k][0];
        res[i * 3 + 2] = nx[k][1];
      });
    }
  }
}

export function smoothGatheredCentres({ B, sewnIds, res, extra }: Pick<DrapeState, 'B' | 'sewnIds' | 'res' | 'extra'>) {
  if (!knob('__noCentreSmooth'))
    for (const p of B.panels) {
      if (p.hidden || !/peplum/.test(p.role) || !((p.pc.meta.gathered as number | undefined) ?? 0)) continue;
      const pts = p.mesh.pts;
      // (And either side of its side seams, which the folds there drew into a groove: the seam itself held, so the
      // pieces still meet.)
      const sideS = new Set(knob('__noCsSide') ? [] : (p.mesh.runs.side ?? []).flat());
      const cl = [...(p.mesh.runs.fold ?? []), ...(p.mesh.runs.centre ?? []), ...sideS].flat();
      if (!cl.length) continue;
      const onC = new Set(cl);
      const top = Math.min(...pts.map((q) => q.y));
      const W = knob('__csW') ?? 5;
      const wOf = pts.map((q) => {
        let e = Infinity;
        for (const j of cl) e = Math.min(e, Math.hypot(pts[j].x - q.x, pts[j].y - q.y));
        // (Not up by the waist, where the gathers are sewn.)
        return e < W ? (1 - e / W) * Math.min(1, Math.max(0, (q.y - top - (knob('__csTop') ?? 10)) / (knob('__csRamp') ?? 25))) : 0;
      });
      const waist = new Set((p.mesh.runs.waist ?? p.mesh.runs.top ?? []).flat());
      // (A tier's hem with the next tier gathered onto it is held as its top is: eased round on its own, it stood off the
      // tier below's top by 2 to 4 cm at the centre front and back, 2026-11-13.)
      if (p.pc.meta.tier && !knob('__tierHemFree'))
        for (const i of (p.mesh.runs.hem ?? []).flat()) if (sewnIds().has(p.base + i)) waist.add(i);
      // (The hem keeps its level: eased only round, not up.)
      const hemS = new Set((p.mesh.runs.hem ?? []).flat());
      const nb = pts.map(() => new Set<number>());
      for (const t of p.mesh.tris)
        for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          nb[u].add(v);
          nb[v].add(u);
        }
      for (let it = 0; it < (knob('__csIt') ?? 30); it++) {
        const nx = Float64Array.from(res.subarray(p.base * 3, (p.base + pts.length) * 3));
        const lam = knob('__csTaubin') && it % 2 ? -0.53 : 0.5;
        pts.forEach((_, i) => {
          if (!wOf[i] || waist.has(i) || sideS.has(i) || !nb[i].size) return;
          for (let d = 0; d < 3; d++) {
            if ((d === 0 && onC.has(i)) || (d === 1 && hemS.has(i))) continue;
            // (On the centre line its neighbours across the fold count too, the mirror of those this side, so the cloth
            // runs over the fold smoothly rather than meeting its mirror at an angle.)
            const mir = onC.has(i) && !sideS.has(i) && !knob('__noMirC');
            let m = 0, n = 0;
            for (const j of nb[i]) {
              const k = mir && !onC.has(j) ? 2 : 1;
              m += res[(p.base + j) * 3 + d] * k;
              n += k;
            }
            nx[i * 3 + d] = res[(p.base + i) * 3 + d] + (m / n - res[(p.base + i) * 3 + d]) * lam * wOf[i];
          }
        });
        res.set(nx, p.base * 3);
      }
      // (Down each fold, even: the sim left a gathered skirt's fold crests zigzagging from one row of the mesh to the
      // next, which drew as a serrated edge where a fold turns from the light. Each point is eased round toward its
      // neighbours above and below only, so the folds keep their depth and the hem its level.)
      if (!knob('__noFoldRun')) {
        // (Its nearest neighbour above and below in the cut, each as near straight up or down as the mesh has: the
        // point eased to their middle. Both are needed, or a point pulled one way only stood out as a bead.)
        const pair = pts.map((q, i) => {
          const A = new Map<number, number>(), Bw = new Map<number, number>();
          for (const t of p.mesh.tris) {
            if (!t.includes(i)) continue;
            for (const j of t) {
              if (j === i) continue;
              const dx = pts[j].x - q.x, dy = pts[j].y - q.y;
              const c = ((dy * dy) / (dx * dx + dy * dy || 1)) ** 2;
              if (c < 0.2) continue;
              (dy > 0 ? A : Bw).set(j, c);
            }
          }
          return A.size && Bw.size ? [[...A], [...Bw]] : null;
        });
        const side = (lst: [number, number][], d: number) => {
          let m = 0, w = 0;
          for (const [j, c] of lst) {
            m += res[(p.base + j) * 3 + d] * c;
            w += c;
          }
          return m / w;
        };
        // (Gathered tiers longer: on their finer mesh the sim leaves more small crumples, which the even gathers laid on
        // afterwards replace, tierGathers.ts.)
        for (let it = 0; it < (p.pc.meta.tier && (extra.tiers?.length ?? 0) > 1 ? knob('__tierFr') ?? 150 : knob('__frIt') ?? 20); it++) {
          const nx = Float64Array.from(res.subarray(p.base * 3, (p.base + pts.length) * 3));
          pts.forEach((q, i) => {
            const pr = pair[i];
            if (!pr || waist.has(i) || sideS.has(i)) return;
            const w = Math.min(1, Math.max(0, (q.y - top - 2) / 8));
            if (!w) return;
            for (const d of [0, 2]) {
              if (d === 0 && onC.has(i)) continue;
              const m = (side(pr[0] as [number, number][], d) + side(pr[1] as [number, number][], d)) / 2;
              nx[i * 3 + d] = res[(p.base + i) * 3 + d] + (m - res[(p.base + i) * 3 + d]) * 0.5 * w;
            }
          });
          res.set(nx, p.base * 3);
        }
        // (Points where the mesh is not a plain lattice have no true above and below: those eased to all their
        // neighbours instead, so none is left standing out.)
        for (let it = 0; it < (knob('__frIrr') ?? 6); it++)
          pts.forEach((q, i) => {
            if (waist.has(i) || sideS.has(i) || onC.has(i) || hemS.has(i) || nb[i].size === 6 || !nb[i].size) return;
            if (q.y - top < 2) return;
            for (const d of [0, 2]) {
              let m = 0;
              for (const j of nb[i]) m += res[(p.base + j) * 3 + d];
              res[(p.base + i) * 3 + d] = m / nb[i].size;
            }
          });
      }
      // (And the centre line no further in than the cloth beside it: drawn in on the body, it showed as a cleft.)
      // (Only by the centre line: by a side seam the same push raised small beads down the seam.)
      const cOnly = [...(p.mesh.runs.fold ?? []), ...(p.mesh.runs.centre ?? [])].flat();
      const byC = pts.map((q) => {
        if (knob('__csFillSide')) return true;
        let e = Infinity;
        for (const j of cOnly) e = Math.min(e, Math.hypot(pts[j].x - q.x, pts[j].y - q.y));
        return e < W;
      });
      for (let it = 0; it < (knob('__csFill') ?? 20); it++) {
        const rho = pts.map((_, i) => Math.hypot(res[(p.base + i) * 3], res[(p.base + i) * 3 + 2]));
        pts.forEach((_, i) => {
          if (!wOf[i] || !byC[i] || waist.has(i) || sideS.has(i) || !nb[i].size) return;
          let m = 0;
          for (const j of nb[i]) m += rho[j];
          m /= nb[i].size;
          if (m <= rho[i]) return;
          const I = (p.base + i) * 3;
          res[I] *= m / (rho[i] || 1e-9);
          res[I + 2] *= m / (rho[i] || 1e-9);
        });
      }
    }
}
