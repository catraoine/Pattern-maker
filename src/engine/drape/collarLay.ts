// A stiff collar or stand laid on the neckline it is sewn to once the sim has settled the cloth, by drape() in
// garment.ts: built on the line it is sewn by, its fall turned down, a polo's laid on the shirt. Moved out of garment.ts
// unchanged when that file was split (Dec 2026).
import { P } from '../geometry';
import { knob } from './knob';
import type { V3 } from './drapeTypes';
import { TAU } from './drapeConsts';
import { distLine, reflect, arcFromBack, halfRing } from './bodyRing';
import type { DrapeState } from './drapeState';

// (The shirt's outer surface, as settled: how far out from the body's axis it is at each angle round and height.)
export function layStiffCollars({ B, res, stiffPanels, o, alongChain, open, panelChain, frameOf, standFr, lieOf, toRelax, seamOf, sp }: Pick<DrapeState, 'B' | 'res' | 'stiffPanels' | 'o' | 'alongChain' | 'open' | 'panelChain' | 'frameOf' | 'standFr' | 'lieOf' | 'toRelax' | 'seamOf' | 'sp'>) {
  let topAt: (a: number, rho: number) => number | undefined = () => undefined;
  const shellOf = () => {
    const NA = 180;
    const binOf = (a: number, y: number) => Math.round(((a + Math.PI) / TAU) * NA) * 10000 + Math.round(y * 2);
    const shell = new Map<number, number>();
    const tops = new Map<number, number>();
    for (const p of B.panels) {
      if ((p.role !== 'front' && p.role !== 'back') || p.hidden) continue;
      p.mesh.pts.forEach((_, i) => {
        const I = (p.base + i) * 3;
        const k = binOf(Math.atan2(res[I], res[I + 2]), res[I + 1]);
        shell.set(k, Math.max(shell.get(k) ?? 0, Math.hypot(res[I], res[I + 2]) + (p.turned[i] ? p.thick[i] : 0)));
        const t = binOf(Math.atan2(res[I], res[I + 2]), Math.hypot(res[I], res[I + 2]));
        tops.set(t, Math.min(tops.get(t) ?? Infinity, res[I + 1] - (p.turned[i] ? p.thick[i] : 0)));
      });
    }
    // (And, over the shoulders, where it runs out more than down: how high it is at each angle and distance out.)
    topAt = (a: number, rho: number): number | undefined => {
      let best: number | undefined;
      for (let da = -2; da <= 2; da++)
        for (let dr = -2; dr <= 2; dr++) {
          const v = tops.get(binOf(a + (da * TAU) / NA, rho + dr / 2));
          if (v !== undefined) best = Math.min(best ?? Infinity, v);
        }
      return best;
    };
    return (a: number, y: number): number | undefined => {
      let best: number | undefined;
      for (let da = -2; da <= 2; da++)
        for (let dy = -2; dy <= 2; dy++) {
          const v = shell.get(binOf(a + (da * TAU) / NA, y + dy / 2));
          if (v !== undefined) best = Math.max(best ?? 0, v);
        }
      return best;
    };
  };
  for (const { p, by, roll, key, target, on, carry, hang } of stiffPanels) {
    const anchor = (p.mesh.runs[by] ?? []).flat();
    if (!anchor.length) continue;
    if (o.rollFront && !knob('__noOpenCol')) {
      // (Where the turned-back neckline curls up again at the centre front, the collar runs on straight past its
      // lowest point instead, so it ends lying along the lapel rather than hooked back up.)
      const onNeck = target
        ? () => {
            const s3: number[] = [0];
            for (let k = 1; k < target.ids.length; k++) {
              const [u, v] = [target.ids[k - 1] * 3, target.ids[k] * 3];
              s3.push(s3[k - 1] + Math.hypot(res[v] - res[u], res[v + 1] - res[u + 1], res[v + 2] - res[u + 2]));
            }
            const L = s3[s3.length - 1] || 1;
            const lowest = target.ids.reduce((b, g, n) => (res[g * 3 + 1] > res[target.ids[b] * 3 + 1] ? n : b), 0);
            const base = alongChain(target);
            const fl = s3[lowest] / L;
            const pre = base(Math.max(0, fl - 1.5 / L))!;
            const at0 = base(fl)!;
            const dl = Math.hypot(at0[0] - pre[0], at0[1] - pre[1], at0[2] - pre[2]) || 1;
            open(p, key, by, (f) => (f <= fl || knob('__hook') ? base(f) : (at0.map((v, k) => v + ((at0[k] - pre[k]) / dl) * (f - fl) * L) as V3)));
          }
        : undefined;
      if (onNeck) onNeck();
      if (!onNeck && on) open(p, key, by, alongChain(panelChain(on.panel, 'stand', on.key)));
      if (!roll) {
        // (The stand: each point up from the neck seam point below it by its height above the neck edge.)
        const seam = panelChain(p, by, key);
        const ks = seam.s;
        const posAt = (s: number): V3 => {
          let k = 1;
          while (k < ks.length - 1 && ks[k] < s) k++;
          const d = ks[k] - ks[k - 1];
          const t = d > 1e-9 ? (s - ks[k - 1]) / d : 0;
          return [0, 1, 2].map((q) => res[seam.ids[k - 1] * 3 + q] * (1 - t) + res[seam.ids[k] * 3 + q] * t) as V3;
        };
        const nk = seam.ids.map((g) => p.mesh.pts[g - p.base]);
        const fr = frameOf(posAt, ks[0], ks[ks.length - 1]);
        standFr.set(p, { fr, k0: ks[0], k1: ks[ks.length - 1] });
        p.mesh.pts.forEach((q, i) => {
          if (anchor.includes(i) || (carry && !carry(q))) return;
          const s0 = key(q);
          const X = posAt(s0);
          let h = Infinity;
          for (const n of nk) h = Math.min(h, Math.hypot(n.x - q.x, n.y - q.y));
          const { U, w } = fr(s0);
          const rho = Math.hypot(X[0], X[2]) || 1;
          const N: V3 = [X[0] / rho, 0, X[2] / rho];
          const I = (p.base + i) * 3;
          // (Round the back, where it stands as it does buttoned, it keeps the shape it settled in, carried by its seam.)
          let j = anchor[0];
          let bd = Infinity;
          for (const a of anchor) {
            const dd = Math.hypot(p.mesh.pts[a].x - q.x, p.mesh.pts[a].y - q.y);
            if (dd < bd) {
              bd = dd;
              j = a;
            }
          }
          const J = (p.base + j) * 3;
          // (A flat collar keeps the shape it was laid out in over the shoulders, carried by its seam: stood up from the
          // seam like a stand, it was a band round the neck.)
          const v = carry ? 0 : knob('__standBlend') === 0 ? 1 : w;
          for (let k = 0; k < 3; k++) res[I + k] = (X[k] + U[k] * h + N[k] * (0.1 + 0.3 * w)) * v + (p.start[i][k] + (res[J + k] - p.start[j][k])) * (1 - v);
          if (w > 0) lieOf.set(p.base + i, [w, 0.1]);
        });
        if (!knob('__noRelax') && !carry) toRelax.push([p, anchor, onNeck]);
        continue;
      }
    }
    if (roll && !knob('__oldFall')) {
      // A collar with a fall: built on the line it is sewn by, as settled. Up from it to the fold (the collar's inner
      // layer standing round the neck), then the fall turned down from the fold, out and down over the stand onto the
      // shoulders: a stiff, interfaced piece, each point at its cut distance from the fold.
      const ring = [...new Set(anchor)].map((j) => ({ s: key(p.mesh.pts[j]), d: distLine(p.mesh.pts[j], roll), X: [0, 1, 2].map((k) => res[(p.base + j) * 3 + k]) as V3 })).sort((a, b) => a.s - b.s);
      // (Its height round the neck eased smooth, so the fold runs as one clean line: mirrored at the centre back.)
      for (let it = 0; it < (o.rollFront ? knob('__ringItOpen') ?? 0 : knob('__ringIt') ?? 8); it++) {
        const y = ring.map((r) => r.X[1]);
        const dd = ring.map((r) => r.d);
        for (let k = 0; k + 1 < ring.length; k++) {
          const lo = k === 0 ? 1 : k - 1;
          ring[k].X[1] = (y[lo] + 2 * y[k] + y[k + 1]) / 4;
          ring[k].d = (dd[lo] + 2 * dd[k] + dd[k + 1]) / 4;
        }
      }
      const at = (s: number): { X: V3; d: number } => {
        if (s <= ring[0].s) return ring[0];
        for (let k = 1; k < ring.length; k++)
          if (s <= ring[k].s) {
            const t = (s - ring[k - 1].s) / (ring[k].s - ring[k - 1].s || 1);
            return { X: [0, 1, 2].map((d) => ring[k - 1].X[d] * (1 - t) + ring[k].X[d] * t) as V3, d: ring[k - 1].d * (1 - t) + ring[k].d * t };
          }
        // (Past the end of the seam, the collar's point: carried on in the direction the seam was running.)
        const a = ring[ring.length - 2];
        const b = ring[ring.length - 1];
        const t = (s - b.s) / (b.s - a.s || 1);
        return { X: [0, 1, 2].map((d) => b.X[d] + (b.X[d] - a.X[d]) * t) as V3, d: b.d };
      };
      const phi = (knob('__fallAng') ?? 50) * (Math.PI / 180);
      // (The fold follows the curve of the seam, a set distance from it, not the straight line between its ends: the
      // fall is as deep at the centre back as either side of it, so its edge doesn't dip to a point there.)
      const seam = [...new Set(anchor)].map((j) => p.mesh.pts[j]).sort((u, v) => key(u) - key(v));
      const gap = Math.max(0.1, ring.reduce((t, r) => t + r.d, 0) / ring.length);
      const near = (q: P): { foot: P; dist: number } => {
        let best = { foot: seam[0], dist: Infinity };
        for (let k = 0; k + 1 < seam.length; k++) {
          const [u, v] = [seam[k], seam[k + 1]];
          const L2 = (v.x - u.x) ** 2 + (v.y - u.y) ** 2 || 1e-9;
          const t = Math.max(0, Math.min(1, ((q.x - u.x) * (v.x - u.x) + (q.y - u.y) * (v.y - u.y)) / L2));
          const f = { x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t };
          const dist = Math.hypot(q.x - f.x, q.y - f.y);
          if (dist < best.dist) best = { foot: f, dist };
        }
        return best;
      };
      const curved = !knob('__straightRoll') && seam.length > 2;
      // A shirt worn open: where its neck seam has turned back with the fronts and lies down the chest, the collar
      // lies open with it rather than standing round the neck: its stand flat on the chest, away from the opening,
      // and its fall pressed nearly flat over that. (How far each part of the seam has dropped below the back neck
      // says how far it has turned.)
      const sf = on ? standFr.get(on.panel) : undefined;
      const r0 = ring[0].s;
      const r1 = ring[ring.length - 1].s;
      const lieFr = !o.rollFront ? undefined : sf && !knob('__ownFrame') ? (s: number) => sf.fr(sf.k0 + ((s - r0) / (r1 - r0 || 1)) * (sf.k1 - sf.k0)) : frameOf((s) => at(s).X, r0, r1);
      const lieAt = (s: number): { U: V3; w: number } => (lieFr ? lieFr(s) : { U: [0, -1, 0], w: 0 });
      const poloShell = p.pc.meta.polo && !o.rollFront && !knob('__noPoloLie') ? shellOf() : undefined;
      const poloFall: { s: number; I: number; T: number; h: number; back: boolean; need: (ph: number) => boolean; put: (ph: number) => void }[] = [];
      const clearOf = (I: number, T: number) => {
        const a = Math.atan2(res[I], res[I + 2]);
        const rho = Math.hypot(res[I], res[I + 2]);
        const R = poloShell!(a, res[I + 1]);
        if (R === undefined || rho >= R + T) return true;
        const top = topAt(a, rho);
        return top !== undefined && res[I + 1] <= top - T;
      };
      p.mesh.pts.forEach((q, i) => {
        const r = p.turned[i] ? reflect(q, roll[0], roll[1]) : q;
        const nq = curved ? near(q) : undefined;
        const foot = nq ? nq.foot : { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 };
        const s0 = key(p.turned[i] || nq ? foot : q);
        const base0 = at(s0);
        // (An open polo's roll line slants, from a stand's height at the centre back down to the neck edge at the
        // front: its fold is as far from the seam as that, place by place, not the one mean depth.)
        const gp = poloShell ? base0.d : gap;
        const base = nq ? { X: base0.X, d: gp } : base0;
        const rho = Math.hypot(base.X[0], base.X[2]) || 1e-9;
        const out = [base.X[0] / rho, 0, base.X[2] / rho];
        const I = (p.base + i) * 3;
        const lie = lieAt(s0);
        if (lie.w > 0) {
          const U = lie.U;
          const ph = phi * (1 - lie.w) + (knob('__lieAng') ?? 5) * (Math.PI / 180) * lie.w;
          const lift = 0.1 + lie.w * 0.3;
          if (!p.turned[i]) {
            const up = nq ? Math.min(gp, nq.dist) : Math.max(0, base.d - distLine(q, roll));
            for (let k = 0; k < 3; k++) res[I + k] = base.X[k] + out[k] * lift + U[k] * up;
            lieOf.set(p.base + i, [lie.w, knob("__lieIn") ?? 0.35]);
          } else {
            const h = nq ? Math.max(0, nq.dist - gp) : Math.hypot(q.x - r.x, q.y - r.y) / 2;
            const T = (Math.min(p.thick[i], 0.6) * 2 + 0.15) * (1 - lie.w) + (knob("__lieT") ?? 0.5) * lie.w;
            for (let k = 0; k < 3; k++) res[I + k] = base.X[k] + U[k] * (base.d - h * Math.cos(ph)) + out[k] * (lift + T + h * Math.sin(ph));
            lieOf.set(p.base + i, [lie.w, knob("__lieOut") ?? 0.7]);
          }
          return;
        }
        if (!p.turned[i]) {
          // (Inner layer: up from the seam by as far as it is cut from it, toward the fold.)
          const up = nq ? Math.min(gp, nq.dist) : Math.max(0, base.d - distLine(q, roll));
          res[I] = base.X[0] + out[0] * 0.1;
          res[I + 1] = base.X[1] - up;
          res[I + 2] = base.X[2] + out[2] * 0.1;
        } else {
          const h = nq ? Math.max(0, nq.dist - gp) : Math.hypot(q.x - r.x, q.y - r.y) / 2;
          const top = base.X[1] - base.d;
          // (Turned over its own inner layer, no further out than two layers' thickness: an open polo's fall held out by
          // the turned layer's whole made-up thickness stood a step off the fold at the side of the neck.)
          const T = (o.rollFront ? Math.min(p.thick[i], 0.6) : poloShell ? Math.min(p.thick[i], knob('__poloT') ?? 0.2) : p.thick[i]) * 2 + 0.15;
          const put = (ph: number) => {
            res[I] = base.X[0] + out[0] * (T + h * Math.sin(ph));
            res[I + 1] = top + h * Math.cos(ph);
            res[I + 2] = base.X[2] + out[2] * (T + h * Math.sin(ph));
          };
          // (An open polo's fall, with no stand under it, turns down onto the shoulders and chest: each point as
          // near straight down from the fold as the shirt under it lets it lie, not out on one cone from the neck,
          // which stood its front points off the chest.)
          put(phi);
          if (poloShell) poloFall.push({ s: s0, I, T, h, back: base.X[2] < (knob('__poloBackZ') ?? 0), need: (ph) => (put(ph), clearOf(I, T)), put });
        }
      });
      // (An open polo's fall, with no stand under it, turns down onto the shoulders and chest: at each place round the
      // neck, as near straight down from the fold as the shirt under it lets the whole depth of the fall lie, eased
      // smooth round the neck; not out on one cone from the neck, which stood its front points off the chest.)
      if (poloShell && poloFall.length) {
        const lo0 = (knob('__poloMin') ?? 5) * (Math.PI / 180);
        const NB = 48;
        const s0 = Math.min(...poloFall.map((f) => f.s));
        const s1 = Math.max(...poloFall.map((f) => f.s));
        const binS = (v: number) => Math.min(NB - 1, Math.max(0, Math.floor(((v - s0) / (s1 - s0 || 1)) * NB)));
        const want = new Array<number>(NB).fill(-1);
        // (By the fall's outer part: next to the fold it barely moves whichever way it turns, and the shirt's own
        // neckline rising there would stand the whole fall out level.)
        for (const f of poloFall) {
          if (f.h < (knob('__poloH') ?? 1.5)) continue;
          let lo = lo0;
          let hi = Math.PI / 2;
          if (f.need(lo)) hi = lo;
          else if (f.need(hi))
            for (let it = 0; it < 14; it++) {
              const mid = (lo + hi) / 2;
              if (f.need(mid)) hi = mid;
              else lo = mid;
            }
          const b = binS(f.s);
          want[b] = Math.max(want[b], hi);
        }
        for (let b = 0; b < NB; b++) if (want[b] < 0) want[b] = b ? want[b - 1] : phi;
        // (Behind, over the back of the shoulders, no flatter than this: laid out level there, its edge stood off them.)
        const cap = (knob('__poloMax') ?? 30) * (Math.PI / 180);
        const behind = new Array<boolean>(NB).fill(false);
        for (const f of poloFall) if (f.back) behind[binS(f.s)] = true;
        for (let b = 0; b < NB; b++) if (behind[b]) want[b] = Math.min(want[b], cap);
        for (let it = 0; it < (knob('__poloSm') ?? 6); it++) {
          const w0 = [...want];
          for (let b = 0; b < NB; b++) want[b] = Math.max(w0[b], (w0[Math.max(0, b - 1)] + 2 * w0[b] + w0[Math.min(NB - 1, b + 1)]) / 4);
        }
        for (const f of poloFall) f.put(want[binS(f.s)]);
        // (Where that leaves it standing off the shirt, over the shoulders or behind, it is laid down on it.)
        if (!knob('__noPoloDown'))
          for (const f of poloFall) {
            const I = f.I;
            const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
            const a = Math.atan2(res[I], res[I + 2]);
            // (Over the shoulders, down onto their top; behind, in onto the back.)
            const top = topAt(a, rho);
            if (top !== undefined && res[I + 1] < top - f.T - 0.3) {
              res[I + 1] = top - f.T;
              continue;
            }
            const R = poloShell(a, res[I + 1]);
            if (R === undefined || res[I + 2] > 0 || rho <= R + f.T + 0.2) continue;
            const k = (R + f.T) / rho;
            res[I] *= k;
            res[I + 2] *= k;
          }
        // (Laid down that far, its outer edge round more than it is cut there: eased back in to its cut lengths.)
        if (!knob('__noPoloRelax')) toRelax.push([p, anchor]);
      }
      if (o.rollFront && !knob('__noRelax')) toRelax.push([p, anchor, on ? () => open(p, key, by, alongChain(panelChain(on.panel, 'stand', on.key))) : undefined]);
      continue;
    }
    const moved = new Map<number, V3>();
    const settled = new Map<number, V3>();
    const arcOf = new Map<number, number>();
    for (const j of anchor) {
      const J = (p.base + j) * 3;
      let at: V3 = [res[J], res[J + 1], res[J + 2]];
      // (A strip cut longer than its seam, gathered or on the bias, buckles along it as it settles, its centre back
      // shoved out behind: carried instead from where its seam edge is sewn, on the neckline as it settled.)
      const sm = carry ? seamOf.get(p.base + j) : undefined;
      if (sm) at = [0, 1, 2].map((k) => res[sm.j * 3 + k] * (1 - sm.t) + res[sm.k * 3 + k] * sm.t) as V3;
      moved.set(j, [at[0] - p.start[j][0], at[1] - p.start[j][1], at[2] - p.start[j][2]]);
      settled.set(j, at);
    }
    const anchors = [...new Set(anchor)];
    p.mesh.pts.forEach((q, i) => {
      let j = anchor[0];
      let bd = Infinity;
      for (const n of anchor) {
        const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y);
        if (d < bd) {
          bd = d;
          j = n;
        }
      }
      let D = moved.get(j)!;
      // (A gathered or bias strip's seam edge settles in a zigzag along its seam: a point carried by the one nearest
      // seam point took that point's own jog, and the strip tore between neighbours. Carried by the seam's movement
      // averaged over the few centimetres of it nearest, it moves as one piece. A shirt's stand the same: under a
      // sleeved shirt's weight its neck seam settles a little unevenly over the shoulder, and the top of the stand,
      // carried point by point, was drawn out to twice its cut there, the Leopard Shirt Dress on the bug hunt, Nov 12.)
      if (carry || !knob('__oldStandCarry')) {
        const sg = knob('__carrySigma') ?? 2;
        const acc: V3 = [0, 0, 0];
        let wt = 0;
        for (const n of anchors) {
          const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y) - bd;
          const w = Math.exp(-((d / sg) * (d / sg)));
          const m = moved.get(n)!;
          for (let k = 0; k < 3; k++) acc[k] += m[k] * w;
          wt += w;
        }
        if (wt > 0) D = acc.map((v) => v / wt) as V3;
      }
      const I = (p.base + i) * 3;
      for (let k = 0; k < 3; k++) res[I + k] = p.start[i][k] + D[k];
      // (A hood is hung afresh from where its neck seam settled: carried straight down with it, it was inside the
      // shoulders, and the push back out tore it.)
      if (hang) {
        let arc = 0;
        let wt = 0;
        let cs = 0;
        const seat: V3 = [0, 0, 0];
        // (The level the pouch hangs from: where the seam's centre back end, the nape, settled.)
        const nape = settled.get(anchors.reduce((b, n) => (key(p.mesh.pts[n]) < key(p.mesh.pts[b]) ? n : b), anchors[0]))![1];
        for (const n of anchors) {
          const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y) - bd;
          if (d > 6) continue;
          const w = Math.exp(-((d / 2) * (d / 2)));
          const at = settled.get(n)!;
          arc += (arcOf.get(n) ?? arcOf.set(n, arcFromBack(sp, Math.atan2(at[0], at[2]), at[1]) / halfRing(sp, at[1])).get(n)!) * w;
          cs += at[1] * w;
          for (let k = 0; k < 3; k++) seat[k] += at[k] * w;
          wt += w;
        }
        if (wt > 0) {
          const v = hang(q, nape, arc / wt, cs / wt);
          // (Its first few centimetres up from the seam run from where the seam itself settled, which can stand off
          // the body more than the hung cloth does.)
          const tt = Math.min(1, bd / (knob('__hoodSeamBlend') ?? 18));
          for (let k = 0; k < 3; k++) res[I + k] = (seat[k] / wt) * (1 - tt) + v[k] * tt;
        }
      }
    });
  }
}
