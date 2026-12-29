// The finishing passes for tops and bodices, run by drape() in garment.ts once the sim has settled the cloth: the
// centre back, straps, an unshaped top's fall, a plunge's taped edge, and a dress's bodice sewn to its skirt. Moved out
// of garment.ts unchanged when that file was split (Dec 2026).
import { knob } from './knob';
import { fairShoulderSeams } from './shoulderFair';
import type { V3 } from './drapeTypes';
import { TAU } from './drapeConsts';
import { gatheredHeld } from './skirtPrep';
import type { DrapeState } from './drapeState';

// Down a back cut on the fold the coarse sim leaves a ripple along the centre (the cloth either side pressing on its
// mirror): there the back is eased over its neighbours a few times, fading out over the first few cm from the centre.
export function easeCentreBack({ B, res }: Pick<DrapeState, 'B' | 'res'>) {
  if (!knob('__noCbEase')) {
    for (const p of B.panels) {
      if (p.hidden || p.role !== 'back') continue;
      const pts = p.mesh.pts;
      const W0 = knob('__cbEaseW') ?? 4;
      // (Its edges stay where they were sewn: a waist seam or hem eased toward the cloth inside it would rise off it.)
      const edge = new Set(Object.values(p.mesh.runs).flatMap((rs) => (rs ?? []).flat()));
      const near = pts.map((_, i) => i).filter((i) => Math.abs(pts[i].x) < W0 && !p.turned[i] && !edge.has(i));
      if (!near.length) continue;
      const nb: number[][] = pts.map(() => []);
      for (const [a, b, c] of p.mesh.tris) {
        nb[a].push(b, c);
        nb[b].push(a, c);
        nb[c].push(a, b);
      }
      for (let pass = 0; pass < (knob('__cbEase') ?? 6); pass++) {
        const next = near.map((i) => {
          const I = (p.base + i) * 3;
          const list = nb[i];
          const m: V3 = [0, 0, 0];
          for (const j of list) for (let c = 0; c < 3; c++) m[c] += res[(p.base + j) * 3 + c] / list.length;
          const w = 0.5 * (1 - Math.abs(pts[i].x) / W0);
          return [I, [0, 1, 2].map((c) => res[I + c] * (1 - w) + m[c] * w)] as [number, number[]];
        });
        for (const [I, v] of next) {
          // (Its centre stays on the centre plane.)
          res[I] = Math.abs(res[I]) < 0.05 ? res[I] : v[0];
          res[I + 1] = v[1];
          res[I + 2] = v[2];
        }
      }
    }
  }
}

// A sleeveless bodice hung from straps set out at the shoulder (a plunge's, cut down past the bust front and back)
// has no cloth across its middle to wrap it round the body: the coarse sim leaves its sides hanging straight down
// from the strap, standing well off the ribs under the arm. On a body the cut's own shaping lays them in, so below
// the strap the side is drawn in toward the body until it stands off no more than a sleeveless bodice's ease.
export function hangFromStraps({ B, extra, res, sp, thick }: Pick<DrapeState, 'B' | 'extra' | 'res' | 'sp' | 'thick'>) {
  if (!B.panels.some((p) => p.role === 'sleeve' && !p.hidden) && !extra.trousers && !knob('__noHug')) {
    const CAP = 1;
    for (const p of B.panels) {
      if (p.hidden || (p.role !== 'front' && p.role !== 'back') || p.pc.meta.cowl) continue;
      const pts = p.mesh.pts;
      const sh = (p.mesh.runs.shoulder ?? []).flat();
      const waist = (p.mesh.runs.waist ?? []).flat();
      if (!sh.length || !waist.length) continue;
      // (By its height on the form, below the shoulder's tip, not by its place on the flat piece: the top of the front
      // armhole, cut just below the tip but hanging level with it past the form's narrow shoulder, was drawn in to
      // the body's narrow top and folded up over the shoulder as a wing, All round quality 2026-11-03.)
      const shY = Math.max(...sh.map((i) => res[(p.base + i) * 3 + 1]));
      const wY = Math.min(...waist.map((i) => pts[i].y));
      pts.forEach((q, i) => {
        if (q.y >= wY) return;
        const w = Math.min(1, Math.max(0, (res[(p.base + i) * 3 + 1] - shY) / 8));
        const s = w * w * (3 - 2 * w);
        if (!s) return;
        const I = (p.base + i) * 3;
        const a = Math.atan2(res[I], res[I + 2]);
        const R = sp.bodyR(a, res[I + 1]) + thick;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const off = rho - R;
        if (off <= CAP) return;
        const k = (R + CAP + (off - CAP) * (1 - 0.9 * s)) / rho;
        res[I] *= k;
        res[I + 2] *= k;
      });
    }
  }
}

// An unshaped shirt or top (cut as wide at the waist as the bust) hangs from the bust and shoulder blades in a few
// long folds: below them it falls straight, not back in over the ribs or out over the belly in small ripples. The
// cloth's own small ripples are eased out first (seams held), then each point down the front and back is kept at
// least as far out as the cloth above it at that angle (from the bust down), so it falls as a curtain.
export function fallAsCurtain({ o, edges, seams, centre, sp, res, B }: Pick<DrapeState, 'o' | 'edges' | 'seams' | 'centre' | 'sp' | 'res' | 'B'>) {
  if (o.curtain && !knob('__noCurtain')) {
    const nb = new Map<number, number[]>();
    for (let e = 0; e < edges.length; e += 2) {
      const [u, v] = [edges[e], edges[e + 1]];
      (nb.get(u) ?? nb.set(u, []).get(u)!).push(v);
      (nb.get(v) ?? nb.set(v, []).get(v)!).push(u);
    }
    const held = new Set<number>();
    for (const { i, j, k } of seams) held.add(i).add(j).add(k);
    for (const c of centre) held.add(c);
    let bustY = 0;
    let bR = 0;
    for (let y = -40; y <= 0; y += 0.5) {
      const r = sp.bodyR(0.3, y);
      if (r > bR) {
        bR = r;
        bustY = y;
      }
    }
    const smooth = (ids: number[], inP: (g: number) => boolean, n: number) => {
      for (let it = 0; it < n; it++)
        for (const g of ids) {
          const ns = (nb.get(g) ?? []).filter(inP);
          if (ns.length < 3) continue;
          for (let d = 0; d < 3; d++) {
            const m = ns.reduce((acc, q) => acc + res[q * 3 + d], 0) / ns.length;
            res[g * 3 + d] += (m - res[g * 3 + d]) * 0.5;
          }
        }
    };
    const NB = 72;
    for (const p of B.panels) {
      if (p.hidden || (p.role !== 'front' && p.role !== 'back')) continue;
      const inP = (g: number) => g >= p.base && g < p.base + p.mesh.pts.length && !p.turned[g - p.base];
      // (From the bust down, as the curtain is: smoothed to the top, the rows under the shoulder seam were drawn
      // across the shoulder's bend into the form, and the oversized top's last clamp then slid them 3 cm out along
      // the shoulder, All round quality 2026-11-04.)
      const ids = p.mesh.pts.map((_, i) => p.base + i).filter((g) => inP(g) && !held.has(g) && (knob('__curtainTop') || res[g * 3 + 1] >= bustY));
      smooth(ids, inP, knob('__curtainIt') ?? 12);
      const run = new Float64Array(NB);
      const bin = (a: number) => Math.min(NB - 1, Math.max(0, Math.floor(((a + Math.PI) / TAU) * NB)));
      const order = p.mesh.pts.map((_, i) => p.base + i).filter(inP).sort((g, h) => res[g * 3 + 1] - res[h * 3 + 1]);
      for (const g of order) {
        const I = g * 3;
        const a = Math.atan2(res[I], res[I + 2]);
        const fwd = p.role === 'front' ? Math.abs(a) : Math.PI - Math.abs(a);
        if (fwd > (knob('__curtainA') ?? 0.9) || res[I + 1] < bustY) continue;
        const b = bin(a);
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        // (Fading out toward the sides, which follow the body's turn.)
        const w = Math.min(1, ((knob('__curtainA') ?? 0.9) - fwd) / 0.3);
        const want = Math.max(run[b], run[Math.max(0, b - 1)] * 0.5 + run[Math.min(NB - 1, b + 1)] * 0.5);
        if (rho < want) {
          const k = (rho + (want - rho) * w) / rho;
          res[I] *= k;
          res[I + 2] *= k;
        }
        run[b] = Math.max(run[b], Math.hypot(res[I], res[I + 2]));
      }
      smooth(ids, inP, 3);
    }
  }
}

// A plunge's edge is stay-taped: it can't stretch or fall away from the body, so it lies where the pattern puts it,
// as far round the body from the centre front as it is cut, on the body a cloth's thickness off. The cloth within a
// few cm of it comes with it.
export function tapePlungeEdge({ B, sp, res }: Pick<DrapeState, 'B' | 'sp' | 'res'>) {
  if (!knob('__noStay'))
    for (const p of B.panels) {
      if (p.hidden || p.role !== 'front' || p.turned.some(Boolean)) continue;
      const pts = p.mesh.pts;
      const neck = (p.mesh.runs.neck ?? []).flat();
      if (!neck.length) continue;
      const ny = neck.map((i) => pts[i].y);
      if (Math.max(...ny) - Math.min(...ny) < (knob('__stayDeep') ?? 15)) continue;
      // (A neckline that plunges: its deepest point is at the centre front. A halter's top edge is tagged neck all the
      // way from the centre up round the neck and down its cut-in armhole to the side, as deep as a plunge: walked down
      // the body from its neck point by cut length, that armhole was drawn round toward the centre front, the upper
      // chest stretched twice its cut and the side seam's top dragged 4 cm, All round quality 2026-11-04.)
      if (Math.abs(pts[neck[ny.indexOf(Math.max(...ny))]].x) > 2) continue;
      // (Only a plunge, whose pattern is taped: any neck 15 cm deep was walked this way, and a scoop, a V or a square
      // neck came out with its edge bent, a hook at the shoulder and a flat, angled foot where the pattern's curve is
      // smooth. Cat, 2026-11-11, of the bias slip's scoop: "Neckline doesn't seem smooth?". Left to settle they lie as cut.)
      if (!p.pc.meta.plungeTape && !knob('__stayAll')) continue;
      // (A plunge to the waist is a narrow V between covered shoulders: settled, its edge lies 4 cm further round the
      // body than its cut distance from the centre, the front's cloth spread over the bust, and within 2.5 cm of the
      // body. Walked all the way back to its cut distance it tore the cloth beside it 2.6 times its cut, 2026-11-06,
      // so it was left to settle, and the V gaped open on the bust where Cat's picture has a narrow V (round 4). Its
      // tape brings the edge part of the way back, the cloth over a wider band beside it coming with it; a sleeveless
      // one only half way, since its narrow strap stretched twice its cut when pulled further.)
      const sleeved = B.panels.some((o) => o.role === 'sleeve' && !o.hidden);
      const narrow = p.pc.meta.narrowPlunge ? (knob('__narrowStay') ?? (sleeved ? 0.9 : 0.5)) : 1;
      const arcTo = (y: number, s: number) => {
        let a = 0;
        let acc = 0;
        const da = 0.004;
        while (acc < s && a < Math.PI) {
          acc += sp.bodyR(a + da / 2, y) * da;
          a += da;
        }
        return a;
      };
      const disp = new Map<number, V3>();
      // Walked down the body from the neck point along the edge, each step its cut length, at the distance round from
      // the centre front its pattern puts it: so the edge lies flat on the body, as long as it is cut, and the V's point
      // lands as deep as it is cut.
      const order = [...new Set(neck)].sort((a, b) => pts[a].y - pts[b].y);
      const surf = (s0: number, c: number): V3 => {
        const a = arcTo(c, Math.max(0, s0));
        const r = sp.bodyR(a, c) + p.thick[order[0]] + 0.1;
        return [Math.sin(a) * r, c, Math.cos(a) * r];
      };
      const I0 = (p.base + order[0]) * 3;
      let cur: V3 = [res[I0], res[I0 + 1], res[I0 + 2]];
      let c = res[I0 + 1];
      order.forEach((i, k) => {
        if (k > 0) {
          const L = Math.hypot(pts[i].x - pts[order[k - 1]].x, pts[i].y - pts[order[k - 1]].y);
          let nxt = surf(pts[i].x, c);
          for (let g = 0; g < 400 && Math.hypot(nxt[0] - cur[0], nxt[1] - cur[1], nxt[2] - cur[2]) < L; g++) {
            c += 0.1;
            nxt = surf(pts[i].x, c);
          }
          cur = nxt;
        }
        const I = (p.base + i) * 3;
        // (Eased in from the strap: up at the shoulder the strap's own hold governs.)
        const f = Math.min(1, Math.max(0, (pts[i].y - Math.min(...ny)) / (knob('__stayFade') ?? 10)));
        // (Only ever down: where the cloth already hangs lower over the bust, it stays.)
        if (cur[1] < res[I + 1]) {
          c = res[I + 1];
          cur = surf(pts[i].x, c);
        }
        disp.set(i, [(cur[0] - res[I]) * f * narrow, (cur[1] - res[I + 1]) * f * narrow, (cur[2] - res[I + 2]) * f * narrow]);
      });
      const W = knob('__stayW') ?? (narrow < 1 ? (knob('__narrowW') ?? 12) : 5);
      // (Below the V's point the cloth down to the waist eases down with it, over that whole length.)
      const yV = Math.max(...ny);
      const yW = Math.min(...(p.mesh.runs.waist ?? p.mesh.runs.hem ?? []).flat().map((i) => pts[i].y), yV + 20);
      const vBot = order[order.length - 1];
      pts.forEach((q, i) => {
        let best = -1;
        let bd = Infinity;
        for (const n of neck) {
          const d = Math.hypot(pts[n].x - q.x, pts[n].y - q.y);
          if (d < bd) {
            bd = d;
            best = n;
          }
        }
        if (q.y > yV && q.x < W) {
          // Under the point: by how far down toward the waist.
          const t0 = 1 - (q.y - yV) / Math.max(1, yW - yV);
          if (t0 > 0 && (bd >= W || t0 > 1 - bd / W)) {
            best = vBot;
            bd = (1 - t0) * W;
          }
        }
        if (best < 0 || bd >= W) return;
        const t = 1 - bd / W;
        const w = t * t * (3 - 2 * t);
        const D = disp.get(best)!;
        const I = (p.base + i) * 3;
        res[I] += D[0] * w;
        res[I + 1] += D[1] * w;
        res[I + 2] += D[2] * w;
      });
    }
}

// A bodice cut whole over a skirt drafted to one half: its waist is sewn to the skirt only on the half the skirt is
// drafted to (the sim's seams know one skirt half); the other half is drawn over the skirt's mirror, so its waist is
// set on that mirror's edge here, the cloth just above carried with it. (Left as it settled, it rode a centimetre
// up off the skirt and the form showed through the gap, All round quality 2026-11-04.)
export function sewWholeBodiceWaist({ B, res }: Pick<DrapeState, 'B' | 'res'>) {
  if (!knob('__noMirrorWaist'))
    for (const p of B.panels) {
      if (p.hidden || !p.pc.meta.whole || (p.role !== 'front' && p.role !== 'back')) continue;
      const pts = p.mesh.pts;
      const waist = [...new Set((p.mesh.runs.waist ?? []).flat())].filter((i) => pts[i].x < -0.05);
      if (!waist.length) continue;
      const side = p.role === 'front' ? 'peplum-front' : 'peplum-back';
      const edge: V3[] = [];
      for (const q of B.panels) {
        if (q.hidden || q.role !== side || q.pc.meta.tier) continue;
        for (const i of new Set((q.mesh.runs.waist ?? []).flat())) {
          const I = (q.base + i) * 3;
          edge.push([res[I], res[I + 1], res[I + 2]]);
        }
      }
      if (!edge.length) continue;
      const disp = new Map<number, V3>();
      for (const i of waist) {
        const I = (p.base + i) * 3;
        const m: V3 = [-res[I], res[I + 1], res[I + 2]];
        let best = edge[0];
        let bd = Infinity;
        for (const e of edge) {
          const d = Math.hypot(e[0] - m[0], e[1] - m[1], e[2] - m[2]);
          if (d < bd) {
            bd = d;
            best = e;
          }
        }
        if (bd > (knob('__mwFar') ?? 2)) continue;
        disp.set(i, [-best[0] - res[I], best[1] - res[I + 1], best[2] - res[I + 2]]);
      }
      const R = 4;
      pts.forEach((q, i) => {
        if (q.x >= -0.05) return;
        let best = -1;
        let bd = Infinity;
        for (const w of disp.keys()) {
          const d = Math.hypot(pts[w].x - q.x, pts[w].y - q.y);
          if (d < bd) {
            bd = d;
            best = w;
          }
        }
        if (best < 0 || bd >= R) return;
        const t = 1 - bd / R;
        const w = t * t * (3 - 2 * t);
        const D = disp.get(best)!;
        const I = (p.base + i) * 3;
        res[I] += D[0] * w;
        res[I + 1] += D[1] * w;
        res[I + 2] += D[2] * w;
      });
    }
}

// (A dress's bodice seams and darts closed exactly at the end: the passes above leave a sewn point a hair off the
// edge it is sewn to, and the gap showed as dark specks down the side seam and at the foot of the dart.)
export function closeBodiceSeams({ extra, B, seams, res }: Pick<DrapeState, 'extra' | 'B' | 'seams' | 'res'>) {
  if (extra.skirt?.length && !knob('__noBodClose')) {
    const own = new Set<number>();
    for (const p of B.panels) if (!p.hidden && (p.role === 'front' || p.role === 'back')) p.mesh.pts.forEach((_, i) => own.add(p.base + i));
    for (let it = 0; it < 4; it++)
    for (const s of seams) {
      if (!own.has(s.i) || !own.has(s.j) || !own.has(s.k)) continue;
      for (let d = 0; d < 3; d++) {
        const e = res[s.j * 3 + d] + (res[s.k * 3 + d] - res[s.j * 3 + d]) * s.t;
        const m = (res[s.i * 3 + d] + e) / 2;
        const dd = m - e;
        res[s.i * 3 + d] = m;
        res[s.j * 3 + d] += dd * (1 - s.t);
        res[s.k * 3 + d] += dd * s.t;
      }
    }
  }
}

// (A dress's bodice under a full skirt: what the passes above leave stretched by the skirt's weight, eased back to
// near its cut lengths, its seams held.)
export function relaxBodice({ extra, B, sewn, relax }: Pick<DrapeState, 'extra' | 'B' | 'sewn' | 'relax'>) {
  if (extra.skirt?.length && !knob('__noBodiceRelax'))
    for (const p of B.panels) {
      if (p.hidden || (p.role !== 'front' && p.role !== 'back')) continue;
      const held = [...new Set([...Object.values(p.mesh.runs).flatMap((rs) => rs.flat()), ...p.mesh.pts.map((_, i) => i).filter((i) => sewn[p.base + i])])];
      const g = globalThis as unknown as Record<string, number | undefined>;
      const keepIt = g.__relaxIt;
      const keepTo = g.__relaxTo;
      g.__relaxIt = knob('__brIt') ?? 200;
      g.__relaxTo = knob('__brTo') ?? 1.2;
      relax(p, held);
      g.__relaxIt = keepIt;
      g.__relaxTo = keepTo;
    }
}

export function layBodiceWaist({ extra, gatheredSkirt, B, res }: Pick<DrapeState, 'extra' | 'gatheredSkirt' | 'B' | 'res'>) {
  if (extra.skirt?.length && !knob('__noWaistLay') && !gatheredSkirt) {
    const sk = B.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && !p.pc.meta.tier);
    const ring = sk
      .flatMap((p) => (p.mesh.runs.waist ?? []).flat().map((i) => (p.base + i) * 3))
      .map((I) => [Math.atan2(res[I], res[I + 2]), Math.hypot(res[I], res[I + 2]), res[I + 1]] as const);
    if (ring.length) {
      const near = (a: number) => {
        let best = ring[0];
        for (const r of ring) if (Math.abs(r[0] - a) < Math.abs(best[0] - a)) best = r;
        return best;
      };
      const gap = knob('__wlGap') ?? 0.1;
      const R = knob('__wlR') ?? 3;
      // (The skirt's top edge round the body, smooth: by angle, its sewn points' level.)
      const byA = [...ring].sort((u, v) => u[0] - v[0]);
      const yAt = (a: number) => {
        let k = 0;
        while (k < byA.length - 1 && byA[k + 1][0] < a) k++;
        const [a0, , c0] = byA[k];
        const [a1, , c1] = byA[Math.min(byA.length - 1, k + 1)];
        return a1 > a0 ? c0 + (c1 - c0) * Math.min(1, Math.max(0, (a - a0) / (a1 - a0))) : c0;
      };
      // (And its edge down to that, a little over it: where it rode up between the gathers sewn to it, the form showed
      // dark through the notch. The drop is taken smooth round the body, across both pieces and their darts, so the
      // edge stays one line; the cloth above eased down with it.)
      const dn = knob('__wlDown') ?? 0.3;
      const RD = knob('__wlDownR') ?? 4;
      const tp = B.panels.filter((p) => !p.hidden && (p.role === 'front' || p.role === 'back') && p.mesh.runs.waist?.length);
      const all = tp.flatMap((p) => [...new Set(p.mesh.runs.waist!.flat())].map((i) => ({ p, i, a: Math.atan2(res[(p.base + i) * 3], res[(p.base + i) * 3 + 2]) }))).sort((u, v) => u.a - v.a);
      let drop = all.map(({ p, i, a }) => Math.max(0, yAt(a) + dn - res[(p.base + i) * 3 + 1]));
      for (let it = 0; it < (knob('__wlSm') ?? 8); it++) drop = drop.map((v, k) => Math.max(v, (drop[Math.max(0, k - 2)] + drop[Math.max(0, k - 1)] + v + drop[Math.min(drop.length - 1, k + 1)] + drop[Math.min(drop.length - 1, k + 2)]) / 5));
      for (const p of tp) {
        const mine = all.map((u, k) => [u, drop[k]] as const).filter(([u]) => u.p === p);
        p.mesh.pts.forEach((q, i) => {
          let e = Infinity;
          let m = 0;
          for (const [u, v] of mine) {
            const d = Math.hypot(p.mesh.pts[u.i].x - q.x, p.mesh.pts[u.i].y - q.y);
            if (d < e) [e, m] = [d, v];
          }
          if (e < RD) res[(p.base + i) * 3 + 1] += m * (1 - e / RD);
        });
      }
      for (const p of B.panels) {
        if (p.hidden || (p.role !== 'front' && p.role !== 'back')) continue;
        const w = (p.mesh.runs.waist ?? []).flat().map((i) => p.mesh.pts[i]);
        if (!w.length) continue;
        p.mesh.pts.forEach((q, i) => {
          let e = Infinity;
          for (const u of w) e = Math.min(e, Math.hypot(u.x - q.x, u.y - q.y));
          if (e >= R) return;
          const I = (p.base + i) * 3;
          const a = Math.atan2(res[I], res[I + 2]);
          const [, r0, y0] = near(a);
          if (res[I + 1] < y0 - 1) return;
          const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
          // (Nor left under it: tucked inside, the skirt's own top edge stood out over the bodice as a lip, in steps
          // round the side. The bodice edge lies just over the skirt's, either way.)
          if (rho <= r0 + gap && knob('__wlInOnly')) return;
          const k = (rho + (r0 + gap - rho) * (1 - e / R)) / rho;
          res[I] *= k;
          res[I + 2] *= k;
        });
      }
    }
  }
}

// Where a neckline meets the shoulder seam the form's neck sweeps out into its shoulders in a hollow. The coarse sim
// laid the neck's corner up that hollow, on the neck's side, left the cloth round it bridging the hollow (a cm off the
// form, two or three at its points), and the back neck rode up the back of the neck above it: from the front the
// shoulder rose to the neck and met the neckline in a tight point, on every neckline (Cat, Dec 10: "the fabric should
// curve the other way not in this tight V ... smoother and a bit more boat"). Worn, the neck's corner lies on the
// shoulder below the hollow, and the back neck falls away from it to the centre back, the neckline rounding over into
// the shoulder line. So, on each side: the cloth round the corner is laid on the form; then slid down the form's
// surface away from the neck, most at the corner and none from a hand's width off; then a back neck standing higher
// than a drafted back neck would (falling about 1.5 cm from the corner to the centre back) is slid down to it, the
// cloth below it with it, fading out over a few cm. Each the same distance off the form as it was. (By its place on
// the form, not its piece, so the shoulder seam stays sewn. Not under a collar, ruffle or cape, sewn to the neckline
// as cut.)
export function openNeckCorners({ o, B, res, sp }: Pick<DrapeState, 'o' | 'B' | 'res' | 'sp'>) {
  // (Nor a coat's or jacket's neckline, laid by its own tailored passes: moved here too, a collarless coat's centre
  // front parted from its back by 2 cm, Dec 10.)
  if (knob('__noNeckOpen') || o.buttons || B.panels.some((p) => p.role === 'collar' && !p.hidden)) return;
  const tops = B.panels.filter((p) => !p.hidden && (p.role === 'front' || p.role === 'back') && p.mesh.runs.neck?.length && !p.pc.meta.cowl);
  // Only the top's own cloth moves, front and back (a facing under it too): a sleeve's cap is laid by its own passes,
  // and clampToBody leaves sleeves alone. (Each point with how far off the form its piece lies.)
  const own: [number, number][] = [];
  for (const p of B.panels) if (p.role === 'front' || p.role === 'back') p.mesh.pts.forEach((_, i) => own.push([(p.base + i) * 3, p.thick[i] ?? 0]));
  // The neck's corner on a side: the shoulder seam's point nearest the neck, and how long that seam is.
  const cornerOf = (side: number): [V3, number] | undefined => {
    let best: V3 | undefined;
    const seam: V3[] = [];
    for (const p of tops)
      for (const i of (p.mesh.runs.shoulder ?? []).flat()) {
        const I = (p.base + i) * 3;
        if (res[I] * side <= 0) continue;
        const v: V3 = [res[I], res[I + 1], res[I + 2]];
        seam.push(v);
        if (!best || Math.hypot(v[0], v[2]) < Math.hypot(best[0], best[2])) best = v;
      }
    if (!best) return undefined;
    const b = best;
    return [b, Math.max(...seam.map((v) => Math.hypot(v[0] - b[0], v[1] - b[1], v[2] - b[2])))];
  };
  const smooth = (u: number) => u * u * (3 - 2 * u);
  // Cloth standing well off the form, a puff or a gathered neck's fullness, is left as it stands: fully moved up to 2 cm
  // off, not at all from 3. (Faded, not cut off, so neighbouring points don't part.)
  const loose = (off: number) => smooth(Math.min(1, Math.max(0, 3 - off)));
  // A point slid down the form's surface at its place round the body, a quarter centimetre at a time, as far off it
  // as it was.
  const slide = (I: number, move: number) => {
    const a = Math.atan2(res[I], res[I + 2]);
    let c = res[I + 1];
    const off = Math.hypot(res[I], res[I + 2]) - sp.bodyR(a, c);
    for (let left = move * loose(off); left > 1e-6; left -= 0.25) {
      const step = Math.min(0.25, left);
      const dr = sp.bodyR(a, c + 0.05) - sp.bodyR(a, c);
      c += (0.05 * step) / Math.hypot(0.05, dr);
    }
    const r = sp.bodyR(a, c) + off;
    res[I] = Math.sin(a) * r;
    res[I + 1] = c;
    res[I + 2] = Math.cos(a) * r;
  };
  // How steeply the form's surface falls from a point, down and out (rise over run): up the neck's side it is steep,
  // on the shoulder gentle.
  const steep = (a: number, c: number) => 0.5 / Math.max(0.05, sp.bodyR(a, c + 0.5) - sp.bodyR(a, c));
  const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  // (Each half on its own, a point on the centre with the first.)
  const onSide = (I: number, side: number) => (side > 0 ? res[I] >= 0 : res[I] < 0);
  // (Not a plunge's: its neck is cut wide, the corner out on the shoulder, and laid onto the form there it was drawn
  // in 1.5 cm toward the neck while the strap's edge just below stayed out, so the strap's top hooked in like a notched
  // lapel at each shoulder, the champagne plunge's strap wings, Dec 4.)
  const plunge = tops.some((p) => p.pc.meta.plungeTape) && !knob('__plungeNeckOpen');
  for (const side of plunge ? [] : [1, -1]) {
    const at = cornerOf(side);
    if (!at) continue;
    const [N, seamLen] = at;
    // The reaches are a grown woman's, for a shoulder seam of 12 cm; a shorter shoulder (a child's) takes them shorter.
    const k = Math.min(1, seamLen / 12);
    const most = (knob('__neckOpen') ?? 3.5) * k;
    const reach = (knob('__neckOpenR') ?? 9) * k;
    const layReach = (knob('__neckLayR') ?? 4) * k;
    const backReach = (knob('__neckBackR') ?? 5) * k;
    const backDrop = (knob('__neckBackDrop') ?? 1.5) * k;
    const backMost = (knob('__neckBackMost') ?? 2.5) * k;
    // First the cloth round the corner laid on the form, its own thickness off it: the sim leaves it bridging the
    // hollow, a centimetre or more off, two or three at the corner's points, and they stood out as points.
    for (const [I, thick] of own) {
      if (!onSide(I, side)) continue;
      const d = Math.hypot(res[I] - N[0], res[I + 1] - N[1], res[I + 2] - N[2]);
      if (d >= layReach) continue;
      const a = Math.atan2(res[I], res[I + 2]);
      const rho = Math.hypot(res[I], res[I + 2]);
      const lie = Math.max(0.4, thick);
      const off = rho - sp.bodyR(a, res[I + 1]);
      if (off <= lie) continue;
      const r = rho - (off - lie) * smooth(1 - d / layReach) * loose(off);
      res[I] = Math.sin(a) * r;
      res[I + 2] = Math.cos(a) * r;
    }
    // Then slid down off the hollow. (Only as far as the corner lies up it: none where the form under it is already as
    // gentle as a shoulder, a boat neck's or a wide square neck's corner.)
    const lift = Math.min(1, Math.max(0, (steep(Math.atan2(N[0], N[2]), N[1]) - 0.35) / 0.4));
    if (lift > 0)
      for (const [I] of own) {
        if (!onSide(I, side)) continue;
        const d = Math.hypot(res[I] - N[0], res[I + 1] - N[1], res[I + 2] - N[2]);
        if (d < reach) slide(I, most * lift * smooth(1 - d / reach));
      }
    // Then the back neck falling from the corner toward the centre back, slowly at first, as a back neck is drafted
    // (its centre about 2 cm below the neck point): level with the corner or above it, the view's slight look from
    // above showed it rising behind the corner as a point. (Height on the form runs downward. At most 2.5 cm: slid
    // further, uncapped, the back of a T-shirt on a very large body stretched and folded, Dec 10.)
    if (knob('__noNeckBack')) continue;
    const C = cornerOf(side)![0];
    const aC = Math.atan2(C[0], C[2]);
    const toCB = Math.abs(wrapA(Math.PI - aC)) || 1;
    // How far round from the corner toward the centre back a point is, 0 on the corner's front side.
    const backward = (I: number) => {
      const turn = wrapA(Math.atan2(res[I], res[I + 2]) - aC) * Math.sign(C[0] || 1);
      return Math.min(1, Math.max(0, turn / toCB));
    };
    const high: [V3, number][] = [];
    for (const p of tops)
      if (p.role === 'back')
        for (const i of p.mesh.runs.neck!.flat()) {
          const I = (p.base + i) * 3;
          if (!onSide(I, side)) continue;
          const want = C[1] + backDrop * smooth(backward(I));
          if (res[I + 1] < want) high.push([[res[I], res[I + 1], res[I + 2]], Math.min(backMost, want - res[I + 1])]);
        }
    if (!high.length) continue;
    const moves: [number, number][] = [];
    for (const [I] of own) {
      if (!onSide(I, side)) continue;
      let m = 0;
      for (const [E, e] of high) {
        const d = Math.hypot(res[I] - E[0], res[I + 1] - E[1], res[I + 2] - E[2]);
        if (d < backReach) m = Math.max(m, e * smooth(1 - d / backReach));
      }
      // (Only the back: the front's neckline beside the corner stays where it is, the seam's own points barely move.)
      m *= Math.min(1, backward(I) / 0.1);
      if (m > 0) moves.push([I, m]);
    }
    for (const [I, m] of moves) slide(I, m);
  }
  fairShoulderSeams({ B, res }, tops);
}

// A dress with its waist seam dropped to the hip has nothing holding its bodice in at the waist: the sim hung it from
// the bust and the shoulder blades straight down to the seam, 1.5 to 2 cm off the back and over the seam, and the long
// torso a drop waist is worn for read wide and puffed (the How it works film's blush dress, Dec 10: a drop waist is
// meant to make the torso look long and slim, with nothing puffing out at the sides above the seam). Worn, its darts
// and side seams take it in through the waist as cut. So between the bust and the seam the bodice is drawn in to the
// body, no further off than its cut waist's ease allows, most at the waist, fading out above it toward the bust and
// below it toward the seam, which stays where it was sewn. (Only cloth standing further off than that, and round the
// body as it is, so the shape is the cut's.)
export function hugDroppedWaist({ extra, B, res, sp, buttons }: Pick<DrapeState, 'extra' | 'B' | 'res' | 'sp' | 'buttons'>, mirror?: Float64Array) {
  if (!extra.skirt?.length || !extra.waistFin || knob('__noDropHug')) return;
  const tops = B.panels.filter((p) => !p.hidden && (p.role === 'front' || p.role === 'back') && p.mesh.runs.waist?.length);
  // The seam's height on the form (height runs downward, the waist at 0), round the body: a seam dropped lower at the
  // front than at the side fades out above its own height there. Only a seam well below the waist.
  const BINS = 36;
  const binOf = (x: number, z: number) => Math.min(BINS - 1, Math.floor(((Math.atan2(Math.abs(x), z) / Math.PI) * BINS)));
  const seamAt = new Array<number>(BINS).fill(Infinity);
  for (const p of tops)
    for (const i of p.mesh.runs.waist!.flat()) {
      const I = (p.base + i) * 3;
      const k = binOf(res[I], res[I + 2]);
      seamAt[k] = Math.min(seamAt[k], res[I + 1]);
    }
  const seen = seamAt.filter((c) => c < Infinity);
  if (!seen.length || Math.min(...seen) < (knob('__dropHugFrom') ?? 6)) return;
  // (A side no seam point fell in takes the nearest side's height.)
  for (let k = 0; k < BINS; k++)
    if (seamAt[k] === Infinity)
      for (let d = 1; d < BINS; d++) {
        const c = Math.min(seamAt[Math.max(0, k - d)], seamAt[Math.min(BINS - 1, k + d)]);
        if (c < Infinity) {
          seamAt[k] = c;
          break;
        }
      }
  // The ease the cut waist has over the body's, spread round it, and never under a cloth's thickness.
  let body = 0;
  for (let k = 0; k < 72; k++) body += (sp.bodyR((k / 72) * TAU, 0) * TAU) / 72;
  const off = Math.max(knob('__dropHugMin') ?? 0.4, (extra.waistFin - body) / TAU);
  // (Each layer kept over the one under it by its own thickness: a wrap's two fronts drawn in to one radius went
  // through each other.)
  const thin = Math.min(...tops.flatMap((p) => Array.from(p.thick)));
  const smooth = (u: number) => u * u * (3 - 2 * u);
  const up = knob('__dropHugUp') ?? 14;
  // (Over a plain skirt, faded out from the waist and gone 6 cm above its seam, where the seam's own fairing takes the
  // side on into the skirt: drawn in down to the seam, the bodice stepped in above an A-line's top and left a ledge
  // round the hip. A gathered skirt stands out from its seam whatever the bodice does, so there the hug runs down to 4
  // cm above it, where the puff over the hip showed most.)
  const gathered = extra.skirt.some(gatheredHeld);
  const free = knob('__dropHugFree') ?? (gathered ? 0 : 6);
  // (Over a gathered skirt, all the way down to the seam and its whole edge: faded out over the last 4 cm, the top
  // stepped back out to the skirt's gathered top and left a ledge at each side of the seam, a blush drop waist dress, Dec 11.
  // The skirt's top is brought in to meet it instead, below.)
  const seamIn = gathered && !knob('__noSeamIn');
  const below = (seam: number, c: number) => (seamIn ? 1 - smooth(Math.min(1, Math.max(0, (c - seam - 3) / 3))) : smooth(Math.min(1, Math.max(0, (seam - free - c) / (knob('__dropHugLow') ?? (gathered ? 4 : Math.max(2, seam - free)))))));
  // (Eased in from the bust down to 8 cm above the waist, and out above the seam.)
  const weight = (x: number, c: number, z: number) => Math.min(smooth(Math.min(1, Math.max(0, (c + up) / (up - 8)))), below(seamAt[binOf(x, z)], c));
  // How far each point is drawn in, as a share of its distance from the body's centre line (1 = not moved).
  const scale = (at: Float64Array, I: number, t: number) => {
    const w = weight(at[I], at[I + 1], at[I + 2]);
    if (w <= 0) return 1;
    const rho = Math.hypot(at[I], at[I + 2]) || 1e-9;
    const want = sp.bodyR(Math.atan2(at[I], at[I + 2]), at[I + 1]) + off + t - thin;
    return rho <= want ? 1 : (rho - (rho - want) * w) / rho;
  };
  // The buttons down the front move in with the cloth they are sewn to (they were placed before this pass).
  const kOf = buttons.map((b) => {
    let best = 1;
    let bd = Infinity;
    for (const p of tops)
      for (let i = 0; i < p.mesh.pts.length; i++) {
        const I = (p.base + i) * 3;
        const d = (res[I] - b.at[0]) ** 2 + (res[I + 1] - b.at[1]) ** 2 + (res[I + 2] - b.at[2]) ** 2;
        if (d < bd) {
          bd = d;
          best = scale(res, I, p.thick[i]);
        }
      }
    return best;
  });
  for (const at of mirror ? [res, mirror] : [res])
    for (const p of tops)
      for (let i = 0; i < p.mesh.pts.length; i++) {
        const I = (p.base + i) * 3;
        const k = scale(at, I, p.thick[i]);
        at[I] *= k;
        at[I + 2] *= k;
      }
  buttons.forEach((b, n) => {
    b.at[0] *= kOf[n];
    b.at[2] *= kOf[n];
  });
  // A gathered skirt's top meets the top where it now lies: its gathers are sewn into the seam, close on the body there,
  // and stand out below it. Round the body, the skirt's seam is drawn in by as much as it stands past the top's edge, and
  // the cloth below it with it, all of it alike so its folds keep their shape (drawn to the body alone, ridges went
  // through hollows), less and less over 10 cm down.
  if (!seamIn) return;
  const skirt = B.panels.filter((p) => !p.hidden && gatheredHeld(p) && p.mesh.runs.waist?.length);
  for (const at of mirror ? [res, mirror] : [res]) {
    const sum = new Float64Array(BINS);
    const cnt = new Float64Array(BINS);
    for (const p of skirt)
      for (const i of p.mesh.runs.waist!.flat()) {
        const I = (p.base + i) * 3;
        const b = binOf(at[I], at[I + 2]);
        const want = sp.bodyR(Math.atan2(at[I], at[I + 2]), at[I + 1]) + off + p.thick[i] - thin;
        sum[b] += Math.max(0, Math.hypot(at[I], at[I + 2]) - want);
        cnt[b]++;
      }
    // (Read between the two nearest bins round the body, an empty bin taking its nearest neighbour's, so the pull-in runs
    // smoothly round rather than in steps that drew as creases down the gathers.)
    const mean = Array.from(sum, (v, b) => (cnt[b] ? v / cnt[b] : NaN));
    const excess = mean.map((v, b) => {
      for (let k = 0; Number.isNaN(v) && k < BINS; k++) v = [mean[b - k], mean[b + k]].find((u) => u !== undefined && !Number.isNaN(u)) ?? NaN;
      return Number.isNaN(v) ? 0 : v;
    });
    const excessAt = (x: number, z: number) => {
      const v = Math.min(BINS - 1, Math.max(0, (Math.atan2(Math.abs(x), z) / Math.PI) * BINS - 0.5));
      const b0 = Math.floor(v), b1 = Math.min(BINS - 1, b0 + 1);
      return excess[b0] + (excess[b1] - excess[b0]) * (v - b0);
    };
    const fade = knob('__seamInFade') ?? 10;
    for (const p of skirt) {
      const waist = new Set(p.mesh.runs.waist!.flat());
      for (let i = 0; i < p.mesh.pts.length; i++) {
        const I = (p.base + i) * 3;
        const b = binOf(at[I], at[I + 2]);
        const d = at[I + 1] - seamAt[b];
        const w = 1 - smooth(Math.min(1, Math.max(0, d / fade)));
        if (w <= 0) continue;
        const rho = Math.hypot(at[I], at[I + 2]) || 1e-9;
        // (No further in than the top's own edge: a hollow between gathers drawn in past it showed the top through.)
        const edge = sp.bodyR(Math.atan2(at[I], at[I + 2]), at[I + 1]) + off + p.thick[i] - thin;
        // (The seam itself to the top's edge, point by point, so the two sides of the seam still meet.)
        const pull = waist.has(i) ? rho - edge : excessAt(at[I], at[I + 2]) * w;
        if (pull <= 0) continue;
        const k = Math.max(edge, rho - pull) / rho;
        if (k >= 1) continue;
        at[I] *= k;
        at[I + 2] *= k;
      }
    }
  }
}
