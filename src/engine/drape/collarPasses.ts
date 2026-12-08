// The finishing passes for collars, lapels and fronts, run by drape() in garment.ts once the sim has settled the cloth:
// collars laid and turned down, lapels pressed, necklines drawn close, a shirt's placket and button stand laid smooth.
// Moved out of garment.ts unchanged when that file was split (Dec 2026).
import { P } from '../geometry';
import { BODY_TOP, BODY_BOTTOM, bodyHalf, shapeAt } from '../body';
import { knob } from './knob';
import { CollarOnFront, collarOnFront } from './collarEnd';
import type { V3, Panel } from './drapeTypes';
import { TAU } from './drapeConsts';
import { reflect } from './bodyRing';
import { reflectRoll } from './collarsOf';
import type { DrapeState } from './drapeState';

// A popped collar is held up by its interfacing and its roll, which the cloth here does not have: it keeps the shape
// it was set in, standing round the neck, and only moves as the neck it is sewn to moves.
export function holdPoppedCollars({ poppedPanels, res }: Pick<DrapeState, 'poppedPanels' | 'res'>) {
  for (const p of poppedPanels) {
    const neck = (p.mesh.runs.neck ?? []).flat();
    if (!neck.length) continue;
    p.mesh.pts.forEach((q, i) => {
      let j = neck[0];
      let bd = Infinity;
      for (const n of neck) {
        const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y);
        if (d < bd) {
          bd = d;
          j = n;
        }
      }
      const I = (p.base + i) * 3;
      const J = (p.base + j) * 3;
      for (let k = 0; k < 3; k++) res[I + k] = p.start[i][k] + (res[J + k] - p.start[j][k]);
    });
  }
}

// A roll line (the fold of a lapel) drawn as one clean crease: the points along it eased toward their neighbours.
export function creaseRollLines({ B, o, sewn, res }: Pick<DrapeState, 'B' | 'o' | 'sewn' | 'res'>) {
  for (const p of B.panels) {
    // (Not an open polo's collar: its fold, laid a set depth from its curved neck seam, isn't the straight line it is
    // cut by, and easing the points near that line together pulled the fall in a step at the side of the neck.)
    if (p.pc.meta.polo && !o.rollFront && !knob('__noPoloLie')) continue;
    for (const [a, b] of p.folds ?? []) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1;
      const along = p.mesh.pts
        .map((q, i) => ({ i, t: ((q.x - a.x) * dx + (q.y - a.y) * dy) / L, d: Math.abs(((q.x - a.x) * dy - (q.y - a.y) * dx) / L) }))
        .filter((o) => o.d < 1.1 && o.t > -1 && o.t < L + 1 && !sewn[o.i + p.base])
        .sort((u, v) => u.t - v.t);
      const ids = along.map((o) => o.i + p.base);
      for (let pass = 0; pass < 8; pass++) {
        const nx = ids.map((i) => [res[i * 3], res[i * 3 + 1], res[i * 3 + 2]]);
        for (let k = 2; k + 2 < ids.length; k++)
          for (let d = 0; d < 3; d++) nx[k][d] = res[ids[k] * 3 + d] * 0.4 + (res[ids[k - 1] * 3 + d] + res[ids[k + 1] * 3 + d] + res[ids[k - 2] * 3 + d] + res[ids[k + 2] * 3 + d]) * 0.15;
        ids.forEach((i, k) => {
          for (let d = 0; d < 3; d++) res[i * 3 + d] = nx[k][d];
        });
      }
    }
  }
}

// Turned cloth (a lapel, a collar's fall) lies on the cloth it turns over: each turned point is laid at the radius
// of the garment under it, a cloth's thickness out, so a pressed lapel or collar reads flat, not crumpled.
// A tailored neckline sits close round the neck, held by its collar and the tape in its seam; the coarse sim leaves
// it resting out on the slope of the shoulders. The neck edge is drawn in to the neck (a little ease off it), and the
// cloth within a few cm of it eases in with it; the collar's stand comes with its seam.
// A skirt's waist is held to the body by its waistband (and a pleated one by its stitched-down pleats): the coarse
// sim lets it stand off over the small of the back. Its top edge is drawn in to the body, a cloth's thickness off,
// and the cloth below eases in with it over the hip.
export function closeTailoredNeckline({ torso, B, res, sp }: Pick<DrapeState, 'torso' | 'B' | 'res' | 'sp'>) {
  if (!torso.length && !knob('__noWaistPull')) {
    for (const p of B.panels) {
      // (Not a tier's or a ruffle's top, which is gathered onto the edge above it, not held by a waistband: drawn in
      // to the body it left the band hanging 4 to 8 cm inside the hem it is sewn to, All round quality 2026-11-04.)
      if (p.hidden || !/peplum/.test(p.role) || /underskirt/i.test(p.pc.name) || p.pc.meta.tier) continue;
      const top = (p.mesh.runs.waist ?? []).flat();
      if (!top.length) continue;
      const pts = p.mesh.pts;
      const y0 = Math.min(...top.map((i) => pts[i].y));
      const pull = new Map<number, number>();
      for (const i of top) {
        const I = (p.base + i) * 3;
        const rho = Math.hypot(res[I], res[I + 2]);
        pull.set(i, Math.max(0, rho - (sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + p.thick[i] + 0.2)));
      }
      pts.forEach((q, i) => {
        let best = top[0];
        let bd = Infinity;
        for (const t of top) {
          const dd = Math.abs(pts[t].x - q.x);
          if (dd < bd) {
            bd = dd;
            best = t;
          }
        }
        const w = Math.max(0, 1 - (q.y - y0) / 14);
        const dl = w * w * (pull.get(best) ?? 0);
        if (dl <= 0) return;
        const I = (p.base + i) * 3;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const floor = sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + p.thick[i];
        const want = Math.max(floor, rho - dl);
        if (want >= rho) return;
        res[I] *= want / rho;
        res[I + 2] *= want / rho;
      });
    }
  }
}

export function drawJacketNeckIn({ o, B, res, sp, thick }: Pick<DrapeState, 'o' | 'B' | 'res' | 'sp' | 'thick'>) {
  if (o.pinFront?.length && !o.rollFront) {
    for (const p of B.panels) {
      if (p.hidden || (p.role !== 'front' && p.role !== 'back' && p.role !== 'collar')) continue;
      const neck = (p.mesh.runs.neck ?? []).flat();
      if (!neck.length) continue;
      const pts = p.mesh.pts;
      const pull = neck.map((i) => {
        const I = (p.base + i) * 3;
        const rho = Math.hypot(res[I], res[I + 2]);
        return Math.max(0, rho - (sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + thick + 0.4));
      });
      const moves: [number, number][] = [];
      pts.forEach((q, i) => {
        if (p.turned[i]) return;
        let best = 0;
        let bd = Infinity;
        neck.forEach((n, k) => {
          const dd = Math.hypot(pts[n].x - q.x, pts[n].y - q.y);
          if (dd < bd) {
            bd = dd;
            best = k;
          }
        });
        const w = Math.max(0, 1 - bd / 4);
        if (w > 0 && pull[best] > 0) moves.push([i, w * pull[best]]);
      });
      for (const [i, dl] of moves) {
        const I = (p.base + i) * 3;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const floor = sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + thick;
        const want = Math.max(floor, rho - dl);
        if (want >= rho) continue;
        res[I] *= want / rho;
        res[I + 2] *= want / rho;
      }
    }
  }
}

// A jacket front's neckline runs from the shoulder down round the neck: the coarse sim can leave it slid out across
// the top of the shoulder, longer than it is cut. It is drawn back along itself from the shoulder (never longer than
// cut, a little give), onto the body, and the front within a few cm of it comes with it.
// (Off since 2026-11-04: on a jacket or coat closed at the neck, a stand, funnel, hood or collarless one, it ran the
// neckline the wrong way round the neck, down the chest in a drooping V, and tore the front; the collar's seam
// then stood 9 to 23 cm off it. Left as the sim settles it, every one of those passes.)
export function layJacketNeckline({ o, B, res, ontoBody, thick, relax }: Pick<DrapeState, 'o' | 'B' | 'res' | 'ontoBody' | 'thick' | 'relax'>) {
  if (o.pinFront?.length && !o.rollFront && knob('__neckDev')) {
    for (const p of B.panels) {
      if (p.hidden || p.role !== 'front') continue;
      const pts = p.mesh.pts;
      const sh = new Set((p.mesh.runs.shoulder ?? []).flat());
      const delta = new Map<number, V3>();
      for (const run0 of p.mesh.runs.neck ?? []) {
        if (run0.length < 2) continue;
        const run = sh.has(run0[run0.length - 1]) ? [...run0].reverse() : sh.has(run0[0]) ? run0 : undefined;
        if (!run) continue;
        // Developed onto the body as cut: from the shoulder point, at the angle it is cut to the shoulder seam, each
        // step as long as cut and turning as the cut line turns, kept on the body.
        const shRun = (p.mesh.runs.shoulder ?? []).find((r2) => r2.includes(run[0]));
        if (!shRun || shRun.length < 2) continue;
        const sOrd = shRun[0] === run[0] ? shRun : [...shRun].reverse();
        const P3 = (j: number): V3 => [0, 1, 2].map((d) => res[(p.base + j) * 3 + d]) as V3;
        const nrmz = (u: V3): V3 => {
          const l = Math.hypot(u[0], u[1], u[2]) || 1e-9;
          return [u[0] / l, u[1] / l, u[2] / l];
        };
        const crs = (u: V3, v: V3): V3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const dot = (u: V3, v: V3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
        // The cloth's own outward normal at each of its points, as it settled (its lie is right where its place may not be).
        const vn = pts.map((): V3 => [0, 0, 0]);
        for (const [a0, b0, c0] of p.mesh.tris) {
          const A = P3(a0), Bv = P3(b0), C = P3(c0);
          const n = crs([Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]);
          for (const j of [a0, b0, c0]) for (let d = 0; d < 3; d++) vn[j][d] += n[d];
        }
        const normalOf = (j: number): V3 => {
          const n = nrmz(vn[j]);
          const v = P3(j);
          return n[0] * v[0] + n[2] * v[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
        };
        const rot = (u: V3, n: V3, ang: number): V3 => {
          const c0 = Math.cos(ang), s0 = Math.sin(ang);
          const kx = crs(n, u);
          const kd = dot(n, u);
          return [0, 1, 2].map((d) => u[d] * c0 + kx[d] * s0 + n[d] * kd * (1 - c0)) as V3;
        };
        const ang2 = (u: P, v: P) => Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y);
        const seg2 = (i0: number, i1: number): P => ({ x: pts[i1].x - pts[i0].x, y: pts[i1].y - pts[i0].y });
        let prev = P3(run[0]);
        const n0 = normalOf(run[0]);
        let dsh = P3(sOrd[1]).map((v, d) => v - prev[d]) as V3;
        dsh = nrmz(dsh.map((v, d) => v - n0[d] * dot(dsh, n0)) as V3);
        const th = ang2(seg2(sOrd[0], sOrd[1]), seg2(run[0], run[1]));
        // (Which way round the cut turns on the body: the way that takes the neckline forward.)
        const dA = rot(dsh, n0, th);
        const dB = rot(dsh, n0, -th);
        const hand = dA[2] >= dB[2] ? 1 : -1;
        let dir = hand > 0 ? dA : dB;
        for (let k = 1; k < run.length; k++) {
          const I = (p.base + run[k]) * 3;
          const cur: V3 = [res[I], res[I + 1], res[I + 2]];
          if (k > 1) dir = rot(dir, normalOf(run[k - 1]), hand * ang2(seg2(run[k - 2], run[k - 1]), seg2(run[k - 1], run[k])));
          const L = Math.hypot(pts[run[k]].x - pts[run[k - 1]].x, pts[run[k]].y - pts[run[k - 1]].y);
          let nx: V3 = [prev[0] + dir[0] * L, prev[1] + dir[1] * L, prev[2] + dir[2] * L];
          nx = ontoBody(nx, thick + 0.4);
          const nn = normalOf(run[k]);
          const step = nx.map((v, d) => v - prev[d]) as V3;
          dir = nrmz(step.map((v, d) => v - nn[d] * dot(step, nn)) as V3);
          delta.set(run[k], [nx[0] - cur[0], nx[1] - cur[1], nx[2] - cur[2]]);
          prev = nx;
        }
      }
      if (!delta.size) continue;
      const moved = [...delta.keys()];
      const moves: [number, V3][] = [];
      pts.forEach((q, i) => {
        if (delta.has(i)) return moves.push([i, delta.get(i)!]);
        let bd = Infinity;
        let best = moved[0];
        for (const n of moved) {
          const dd = Math.hypot(pts[n].x - q.x, pts[n].y - q.y);
          if (dd < bd) {
            bd = dd;
            best = n;
          }
        }
        const w = Math.max(0, 1 - bd / 5);
        if (w > 0) moves.push([i, delta.get(best)!.map((v) => v * w) as V3]);
      });
      for (const [i, dv] of moves) {
        const I = (p.base + i) * 3;
        res[I] += dv[0];
        res[I + 1] += dv[1];
        res[I + 2] += dv[2];
        const v = ontoBody([res[I], res[I + 1], res[I + 2]], thick);
        res[I] = v[0];
        res[I + 1] = v[1];
        res[I + 2] = v[2];
      }
      // (The cloth beside the neckline eased back to its cut lengths, the neckline and shoulder held: drawn back 6 to
      // 8 cm, the neck's last point and the gorge point beside it, carried by a steeper share, were drawn 2.8 times
      // their cut apart, All round quality 2026-11-04.)
      // (Only the cloth near the neckline is free to ease, and only on a front with a gorge, where the tear was: the
      // whole front freed, a collarless coat's centre front folded into a fin lower down.)
      if (!knob('__noNeckEase') && p.mesh.runs.gorge?.length) {
        const near = (q: P) => moved.some((n) => Math.hypot(pts[n].x - q.x, pts[n].y - q.y) < (knob('__neckEaseCm') ?? 10));
        relax(p, [...delta.keys(), ...sh, ...pts.map((q, i) => (near(q) ? -1 : i)).filter((i) => i >= 0)]);
      }
    }
  }
}

export function smoothCanvassedFront({ o, fsIt, edges, seams, centre, B, res, sp, thick }: Pick<DrapeState, 'o' | 'fsIt' | 'edges' | 'seams' | 'centre' | 'B' | 'res' | 'sp' | 'thick'>) {
  if (o.pinFront?.length && fsIt > 0) {
    const nb = new Map<number, number[]>();
    for (let e = 0; e < edges.length; e += 2) {
      const [u, v] = [edges[e], edges[e + 1]];
      (nb.get(u) ?? nb.set(u, []).get(u)!).push(v);
      (nb.get(v) ?? nb.set(v, []).get(v)!).push(u);
    }
    const held = new Set<number>();
    for (const { i, j, k } of seams) held.add(i).add(j).add(k);
    for (const c of centre) held.add(c);
    // (Down to the top button: below it the front hangs free, and drawing it in there would open the fronts.)
    const pinY = B.panels
      .filter((p) => p.role === 'front' && !p.hidden)
      .flatMap((p) => p.mesh.pts.flatMap((q, i) => (!p.turned[i] && Math.abs(q.x) < 0.9 && o.pinFront!.some((f) => Math.abs(q.y - f.y) < f.span) ? [res[(p.base + i) * 3 + 1]] : [])));
    const yBot = knob('__fsY') ?? (pinY.length ? pinY.reduce((a, b) => a + b, 0) / pinY.length + (knob('__fsBelow') ?? 1) : -1e9);
    for (const p of B.panels) {
      if (p.role !== 'front' || p.hidden) continue;
      // (A shirt worn open: its edges, the fold its fronts turn back at and its neckline, are held where they hung, or
      // smoothing would draw them in off the opening and widen it.)
      const edge = new Set<number>();
      if (o.rollFront && !knob('__fsEdges')) {
        for (const run of Object.values(p.mesh.runs)) for (const r of run as number[][]) for (const i of r) edge.add(p.base + i);
        p.mesh.pts.forEach((_, i) => {
          if (!p.turned[i] && (nb.get(p.base + i) ?? []).some((n) => n >= p.base && n < p.base + p.mesh.pts.length && p.turned[n - p.base])) edge.add(p.base + i);
        });
      }
      const ids = p.mesh.pts.map((_, i) => p.base + i).filter((g, i) => !p.turned[i] && !held.has(g) && !edge.has(g) && res[g * 3 + 1] < yBot);
      const inP = (g: number) => g >= p.base && g < p.base + p.mesh.pts.length && !p.turned[g - p.base];
      // (The front edge eased along itself only: drawn toward the mean of all its neighbours, all of them on the cloth's
      // side, the edge was drawn in off the opening, the button extension taken in by two thirds between the break and
      // the top button, and the front edge there bowed in toward the centre: Cat saw it as a zigzag between a
      // double-breasted front's buttons, Nov 8.)
      const along = new Set<number>();
      if (!knob('__noFsAlong')) for (const run of p.mesh.runs.opening ?? []) for (const i of run) along.add(p.base + i);
      for (let it = 0; it < fsIt; it++)
        for (const g of ids) {
          const ns = (nb.get(g) ?? []).filter((n) => inP(n) && (!along.has(g) || along.has(n)));
          if (along.has(g) && ns.length === 2) {
            const I = g * 3;
            for (let d = 0; d < 3; d++) res[I + d] += ((res[ns[0] * 3 + d] + res[ns[1] * 3 + d]) / 2 - res[I + d]) * 0.5;
            continue;
          }
          if (ns.length < 3) continue;
          const I = g * 3;
          for (let d = 0; d < 3; d++) {
            const m = ns.reduce((a, n) => a + res[n * 3 + d], 0) / ns.length;
            res[I + d] += (m - res[I + d]) * 0.5;
          }
          const a = Math.atan2(res[I], res[I + 2]);
          const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
          const lo = sp.bodyR(a, res[I + 1]) + thick + 0.3;
          if (rho < lo) {
            res[I] *= lo / rho;
            res[I + 2] *= lo / rho;
          }
        }
      // Below it, the front edge hangs as one straight line (its facing and canvas hold it): eased along itself, not
      // across, so it doesn't ripple and isn't drawn in.
      for (const run of p.mesh.runs.opening ?? []) {
        const ids2 = run.map((i) => p.base + i).filter((g) => res[g * 3 + 1] > yBot);
        for (let it = 0; it < (knob('__feIt') ?? 20); it++)
          for (let k = 1; k + 1 < ids2.length; k++) {
            if (held.has(ids2[k])) continue;
            for (const d of [0, 2]) {
              const I = ids2[k] * 3;
              res[I + d] += ((res[ids2[k - 1] * 3 + d] + res[ids2[k + 1] * 3 + d]) / 2 - res[I + d]) * 0.5;
            }
          }
      }
    }
  }
}

export function smoothPlacket({ o, lapelled, plBand, edges, seams, B, res, sp, thick }: Pick<DrapeState, 'o' | 'lapelled' | 'plBand' | 'edges' | 'seams' | 'B' | 'res' | 'sp' | 'thick'>) {
  if (o.closedFront && !lapelled && !o.pinFront?.length && plBand > 0) {
    const nb = new Map<number, number[]>();
    for (let e = 0; e < edges.length; e += 2) {
      const [u, v] = [edges[e], edges[e + 1]];
      (nb.get(u) ?? nb.set(u, []).get(u)!).push(v);
      (nb.get(v) ?? nb.set(v, []).get(v)!).push(u);
    }
    const held = new Set<number>();
    for (const { i, j, k } of seams) held.add(i).add(j).add(k);
    for (const p of B.panels) {
      if (p.role !== 'front' || p.hidden || !p.mesh.runs.opening) continue;
      const edge = p.mesh.runs.opening.flat().map((i) => p.mesh.pts[i]);
      const top = Math.min(...edge.map((e) => e.y)) + 2;
      const ids = p.mesh.pts.map((_, i) => p.base + i).filter((g, i) => {
        const q = p.mesh.pts[i];
        return !held.has(g) && q.y > top && edge.some((e) => Math.hypot(e.x - q.x, e.y - q.y) < plBand);
      });
      const inP = (g: number) => g >= p.base && g < p.base + p.mesh.pts.length;
      // (The edge itself is eased along itself only, so it stays where it is across.)
      const onEdge = new Set(p.mesh.runs.opening.flat().map((i) => p.base + i));
      for (let it = 0; it < (knob('__plIt') ?? 40); it++)
        for (const g of ids) {
          const ns = (nb.get(g) ?? []).filter((n) => inP(n) && (!onEdge.has(g) || onEdge.has(n)));
          if (ns.length < 2) continue;
          const I = g * 3;
          for (let d = 0; d < 3; d++) res[I + d] += (ns.reduce((a, n) => a + res[n * 3 + d], 0) / ns.length - res[I + d]) * 0.5;
          const a = Math.atan2(res[I], res[I + 2]);
          const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
          const lo = sp.bodyR(a, res[I + 1]) + thick + 0.3;
          if (rho < lo) {
            res[I] *= lo / rho;
            res[I + 2] *= lo / rho;
          }
        }
    }
  }
}

export function layExtension({ o, B, surfaceAt, res }: Pick<DrapeState, 'o' | 'B' | 'surfaceAt' | 'res'>) {
  if (o.pinFront?.length && o.layExtension && !knob('__noLayExt')) {
    // (Three times over: a point of the extension next to the centre line is laid on cloth whose triangles it shares.)
    for (let pass = 0; pass < 3; pass++) for (const p of B.panels) {
      if (p.role !== 'front' || p.hidden) continue;
      const pts = p.mesh.pts;
      const lapelY = pts.reduce((m, q, i) => (p.turned[i] ? Math.max(m, q.y) : m), -Infinity);
      // (A lapelled front only: on one buttoned to the neck, a stand or funnel collar's, laid so its front folded into
      // a fin at the centre and its collar was drawn long; checked over every jacket and coat option.)
      if (lapelY === -Infinity) continue;
      // (A double-breasted front's laid right up to the break, coming in over the 2 cm above it: eased in only below it,
      // its front edge leaned out at the top button, Cat Nov 10. A single-breasted one's narrow extension is not.)
      const wide = (p.folds?.[0]?.[0].x ?? 0) < -4;
      const from = lapelY - (wide ? 2 : 0);
      const moves: [number, V3][] = [];
      pts.forEach((q, i) => {
        if (p.turned[i] || q.x >= 0) return;
        const b = Math.min(1, Math.max(0, (q.y - from) / 2));
        const c = Math.min(1, -q.x);
        const w = b * b * (3 - 2 * b);
        if (!w) return;
        const u = surfaceAt(p, { x: -q.x, y: q.y }, false);
        if (!u) return;
        const rho = Math.hypot(u[0], u[2]) || 1e-9;
        const k = (rho + (p.thick[i] + 0.1) * c * c * (3 - 2 * c)) / rho;
        const I = (p.base + i) * 3;
        const t: V3 = [-u[0] * k, u[1], u[2] * k];
        moves.push([I, [res[I] + (t[0] - res[I]) * w, res[I + 1] + (t[1] - res[I + 1]) * w, res[I + 2] + (t[2] - res[I + 2]) * w]]);
      });
      for (const [I, v] of moves) for (let d = 0; d < 3; d++) res[I + d] = v[d];
    }
  }
}

export function pressLapels({ o, B, surfaceAt, res }: Pick<DrapeState, 'o' | 'B' | 'surfaceAt' | 'res'>) {
  if (o.pinFront?.length && !knob('__noPress')) {
    for (const p of B.panels) {
      const fold = p.folds?.[0];
      if (p.role !== 'front' || !fold || !p.turned.some(Boolean)) continue;
      const pts = p.mesh.pts;
      const at = (r: P) => surfaceAt(p, r, false);
      pts.forEach((q, i) => {
        if (!p.turned[i]) return;
        const u = at(reflect(q, fold[0], fold[1]));
        if (!u) return;
        const rho = Math.hypot(u[0], u[2]) || 1e-9;
        const k = (rho + 0.6) / rho;
        const I = (p.base + i) * 3;
        res[I] = u[0] * k;
        res[I + 1] = u[1];
        res[I + 2] = u[2] * k;
      });
    }
  }
}

// The passes above move each piece on its own; its seams are closed again after them (each side meets the other
// halfway), so no gap shows at a shoulder.
export function followLapelCollarEnds({ o, B, seams, res }: Pick<DrapeState, 'o' | 'B' | 'seams' | 'res'>) {
  if (o.pinFront?.length) {
    const roleOf = new Map<number, string>();
    for (const p of B.panels) for (let i = 0; i < p.mesh.pts.length; i++) roleOf.set(p.base + i, p.role);
    // (A raglan sleeve runs up to the neck as part of the body's yoke: its seams to the front and back close too, or the
    // front's neckline, drawn in to the neck, leaves the sleeve's top standing 2 to 3 cm off it.)
    const raglan = new Set<number>();
    if (!knob('__noRaglanClose')) for (const p of B.panels) if (p.role === 'sleeve' && !p.hidden && /raglan/i.test(p.pc.name)) for (let i = 0; i < p.mesh.pts.length; i++) raglan.add(p.base + i);
    const body = (g: number) => roleOf.get(g) === 'front' || roleOf.get(g) === 'back' || raglan.has(g);
    for (let it = 0; it < 4; it++)
      for (const { i, j, k, t } of seams) {
        // A collar end sewn to a pressed lapel (a shawl's) follows the lapel; the body never follows the collar.
        if (!body(j) || !body(k) || !(body(i) || (roleOf.get(i) === 'collar' && !knob('__noCollarFollow')))) continue;
        for (let d = 0; d < 3; d++) {
          const target = res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t;
          res[i * 3 + d] += (target - res[i * 3 + d]) * 0.5;
        }
      }
  }
}

export function turnTailoredCollarFall({ collarOnly, B, res, seams, surfaceAt, sp, thick, relax, ontoBody, o }: Pick<DrapeState, 'collarOnly' | 'B' | 'res' | 'seams' | 'surfaceAt' | 'sp' | 'thick' | 'relax' | 'ontoBody' | 'o'>) {
  if (knob("__lay") || collarOnly) {
    const NA = 90;
    const key = (a: number, c: number) => Math.round(((a + Math.PI) / TAU) * NA) * 1000 + Math.round(c * 2);
    const under = new Map<number, number>();
    for (const p of B.panels) {
      if (p.role === 'sleeve' || p.role === 'collar' || p.hidden) continue;
      p.mesh.pts.forEach((_, i) => {
        if (p.turned[i]) return;
        const I = (p.base + i) * 3;
        const k = key(Math.atan2(res[I], res[I + 2]), res[I + 1]);
        under.set(k, Math.max(under.get(k) ?? 0, Math.hypot(res[I], res[I + 2])));
      });
    }
    const gap = knob("__layGap") ?? 0.5;
    // A tailored collar's fall turns down over its stand at the roll line and lies on down over the back and shoulders
    // past it: each turned point goes to the stand point it covers, then on down the garment by however much further
    // out it is cut than the stand.
    const laidFall = new Set<number>();
    if (collarOnly && !knob("__oldFall"))
      for (const p of B.panels) {
        const fold = p.folds?.[0];
        if (p.role !== 'collar' || !fold || p.hidden) continue;
        const pts = p.mesh.pts;
        const moved: [number, V3][] = [];
        const x0 = Math.min(...pts.map((q) => q.x));
        // The seam it is sewn on by: the neck edge running on along the gorge (as one line, the way it is sewn).
        const neckRuns = (p.mesh.runs.neck ?? []).filter((run) => run.length > 1).map((run) => [...run]);
        if (!neckRuns.length) continue;
        for (const g of p.mesh.runs.gorge ?? []) {
          const run = neckRuns[neckRuns.length - 1];
          const end = pts[run[run.length - 1]];
          const d0 = Math.hypot(pts[g[0]].x - end.x, pts[g[0]].y - end.y);
          const d1 = Math.hypot(pts[g[g.length - 1]].x - end.x, pts[g[g.length - 1]].y - end.y);
          const gg = d1 < d0 ? [...g].reverse() : g;
          run.push(...gg.slice(gg[0] === run[run.length - 1] ? 1 : 0));
        }
        const onSeamPt = new Set(neckRuns.flat());
        // That seam first goes back onto what it is sewn to, as the lapels were pressed and the neckline drawn in after
        // the cloth settled.
        const lo3 = p.base;
        const hi3 = p.base + pts.length;
        const snapped = new Map<number, V3>();
        for (const { i, j, k, t } of seams) {
          if (i < lo3 || i >= hi3 || !onSeamPt.has(i - lo3) || (j >= lo3 && j < hi3)) continue;
          snapped.set(i - lo3, [0, 1, 2].map((d) => res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t) as V3);
        }
        // Where each seam point is sewn, in the pattern of the piece it is sewn to.
        const owner = (g: number) => B.panels.find((q) => g >= q.base && g < q.base + q.mesh.pts.length);
        const partner = new Map<number, { panel: Panel; at: P; turned: number }>();
        for (const { i, j, k, t } of seams) {
          if (i < lo3 || i >= hi3 || !onSeamPt.has(i - lo3) || (j >= lo3 && j < hi3)) continue;
          const pj = owner(j);
          if (!pj || owner(k) !== pj) continue;
          const A = pj.mesh.pts[j - pj.base];
          const Bq = pj.mesh.pts[k - pj.base];
          partner.set(i - lo3, { panel: pj, at: { x: A.x + (Bq.x - A.x) * t, y: A.y + (Bq.y - A.y) * t }, turned: pj.turned[j - pj.base] && pj.turned[k - pj.base] ? 1 : 0 });
        }
        for (const [i, v] of snapped) {
          const I = (p.base + i) * 3;
          res[I] = v[0];
          res[I + 1] = v[1];
          res[I + 2] = v[2];
          // (A seam point sewn to a turned lapel stays on it: not pushed out off the lapel with the fall below.)
          if (!knob('__pushSeam')) laidFall.add(p.base + i);
        }
        const at3 = (j: number): V3 => {
          const I = (p.base + j) * 3;
          return [res[I], res[I + 1], res[I + 2]];
        };
        const sub = (u: V3, v: V3): V3 => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
        const nrm = (u: V3): V3 => {
          const l = Math.hypot(u[0], u[1], u[2]) || 1e-9;
          return [u[0] / l, u[1] / l, u[2] / l];
        };
        const cross = (u: V3, v: V3): V3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const radial = (u: V3): V3 => nrm([u[0], 0, u[2]]);
        // The seam's own "up the neck" at each of its points: square to the seam, along the garment's surface.
        const ups = neckRuns.map((run) =>
          run.map((j, k) => {
            const T = nrm(sub(at3(run[Math.min(run.length - 1, k + 1)]), at3(run[Math.max(0, k - 1)])));
            return nrm(cross(T, radial(at3(j))));
          }),
        );
        // (One way round for the whole collar: the way that rises at its centre back.)
        let cbUp = 0;
        let cbX = Infinity;
        neckRuns.forEach((run, r) => run.forEach((j, k) => pts[j].x < cbX && ((cbX = pts[j].x), (cbUp = ups[r][k][1]))));
        const sg = cbUp > 0 ? -1 : 1;
        // (Which side of the seam the collar itself lies: where its stand is.)
        let collarSide = 1;
        const onSeam = (r2: P) => {
          let bd = Infinity;
          let P0: V3 = [0, 0, 0];
          let U: V3 = [0, -1, 0];
          let side = 1;
          let seg: [number, number, number, number] = [0, 0, 0, 0];
          neckRuns.forEach((run, ri) => {
            for (let k = 0; k + 1 < run.length; k++) {
              const A = pts[run[k]];
              const Bq = pts[run[k + 1]];
              const dx = Bq.x - A.x;
              const dy = Bq.y - A.y;
              // (Carried straight on past the seam's two ends, so the collar's ends rise square from it, not fanned.)
              const t0 = ((r2.x - A.x) * dx + (r2.y - A.y) * dy) / (dx * dx + dy * dy || 1);
              const t = Math.min(k + 2 === run.length ? Infinity : 1, Math.max(k === 0 ? -Infinity : 0, t0));
              const dd = Math.hypot(A.x + dx * t - r2.x, A.y + dy * t - r2.y);
              if (dd < bd) {
                bd = dd;
                side = dx * (r2.y - A.y) - dy * (r2.x - A.x) >= 0 ? 1 : -1;
                seg = [ri, k, t, 0];
                const a3 = at3(run[k]);
                const b3 = at3(run[k + 1]);
                P0 = [0, 1, 2].map((d) => a3[d] * (1 - t) + b3[d] * t) as V3;
                const ua = ups[ri][k];
                const ub = ups[ri][k + 1];
                U = nrm([0, 1, 2].map((d) => sg * (ua[d] * (1 - t) + ub[d] * t)) as V3);
              }
            }
          });
          return { h: bd * side * collarSide, P0, U, seg };
        };
        {
          const st = pts.map((_, j) => j).filter((j) => !p.turned[j] && !onSeamPt.has(j));
          const cx = st.reduce((a2, j) => a2 + pts[j].x, 0) / (st.length || 1);
          const cy = st.reduce((a2, j) => a2 + pts[j].y, 0) / (st.length || 1);
          collarSide = onSeam({ x: cx, y: cy }).h >= 0 ? 1 : -1;
        }
        // Where a point past the seam lies on the piece the collar is sewn to: as far in from that piece's edge.
        const onBody = (seg: [number, number, number, number], h: number): V3 | undefined => {
          const [ri, k, t] = seg;
          const run = neckRuns[ri];
          const a2 = partner.get(run[k]);
          const b2 = partner.get(run[k + 1]);
          const pa = a2 && b2 && a2.panel === b2.panel ? a2 : t < 0.5 ? (a2 ?? b2) : (b2 ?? a2);
          if (!pa) return undefined;
          const pc2 = pa.panel;
          // The piece's edge there, and which way is in.
          let ex = 0;
          let ey = 0;
          let Q = pa.at;
          if (a2 && b2 && a2.panel === b2.panel) {
            ex = b2.at.x - a2.at.x;
            ey = b2.at.y - a2.at.y;
            Q = { x: a2.at.x + ex * t, y: a2.at.y + ey * t };
          } else {
            const nb = [run[k - 1], run[k + 2], run[k], run[k + 1]].map((j) => (j === undefined ? undefined : partner.get(j))).filter((x2) => x2 && x2.panel === pc2 && x2 !== pa)[0];
            if (nb) {
              ex = nb.at.x - pa.at.x;
              ey = nb.at.y - pa.at.y;
            }
          }
          const el = Math.hypot(ex, ey) || 1;
          let nx = -ey / el;
          let ny = ex / el;
          const cxp = pc2.mesh.pts.reduce((a3, q) => a3 + q.x, 0) / pc2.mesh.pts.length;
          const cyp = pc2.mesh.pts.reduce((a3, q) => a3 + q.y, 0) / pc2.mesh.pts.length;
          if ((cxp - Q.x) * nx + (cyp - Q.y) * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
          return surfaceAt(pc2, { x: Q.x + nx * h, y: Q.y + ny * h }, true);
        };
        // The stand rises from the seam leaning a little in to the neck (never into it).
        const standAt = (r2: P, extraH = 0): { X: V3; U: V3; N: V3 } => {
          const { h, P0, U } = onSeam(r2);
          const N = radial(P0);
          const H = Math.max(0, h) + extraH;
          let X: V3 = [P0[0] + H * (U[0] - 0.2 * N[0]), P0[1] + H * U[1], P0[2] + H * (U[2] - 0.2 * N[2])];
          const a = Math.atan2(X[0], X[2]);
          const rho = Math.hypot(X[0], X[2]) || 1e-9;
          const lo = sp.bodyR(a, X[1]) + thick + 0.2;
          if (rho < lo) X = [X[0] * (lo / rho), X[1], X[2] * (lo / rho)];
          return { X, U, N };
        };
        const onFront = p.pc.meta.onFront as CollarOnFront | undefined;
        const lapelFront = B.panels.find((pp) => pp.role === 'front' && !pp.hidden && pp.turned.some(Boolean));
        const ff = p.pc.meta.fromFront as { E: P; tE: P; up: P; Q: P; d1: P; nF: P; hpsX: number } | undefined;
        const frontP = B.panels.find((f) => f.role === 'front' && !f.hidden && f.folds?.length && f.pc.meta.gorge);
        // (Not where a high lapel's long collar end is laid by collarEnd.ts below: that lay wins.)
        const wornLay = !knob('__noWornLay') && !!ff && !!frontP && !onFront;
        const wornOf = (q: P): { X: V3; w: number } | undefined => {
          if (!ff || !frontP) return undefined;
          const t = (q.x - ff.hpsX) / (ff.E.x - ff.hpsX || 1);
          const s0 = Math.max(0, Math.min(1, (t - (knob('__wornFrom') ?? 0.1)) / (knob('__wornSpan') ?? 0.5)));
          if (s0 <= 0) return undefined;
          const v = { x: q.x - ff.E.x, y: q.y - ff.E.y };
          const a = v.x * ff.tE.x + v.y * ff.tE.y;
          const b = v.x * ff.up.x + v.y * ff.up.y;
          const f = { x: ff.Q.x + ff.d1.x * a + ff.nF.x * b, y: ff.Q.y + ff.d1.y * a + ff.nF.y * b };
          const [ra, rb] = frontP.folds![0];
          // (Only what the pattern puts past the lapel's roll line, on the lapel: what falls short of it stands.)
          const sideOf = (r: P) => Math.sign((rb.x - ra.x) * (r.y - ra.y) - (rb.y - ra.y) * (r.x - ra.x));
          const ti = frontP.turned.findIndex(Boolean);
          if (ti < 0 || sideOf(f) !== sideOf(frontP.mesh.pts[ti])) return undefined;
          const X = surfaceAt(frontP, reflect(f, ra, rb), false);
          return X && { X, w: s0 * s0 * (3 - 2 * s0) };
        };
        pts.forEach((q, i) => {
          if (onSeamPt.has(i)) return;
          let X: V3;
          // Where it is sewn to a lapel (its gorge, the turned top of the front) the collar's end lies flat on with the
          // lapel, carried on from it; round the neck its stand rises. (Blended between the two along the seam.)
          const flatW = (seg: [number, number, number, number]) => {
            const run = neckRuns[seg[0]];
            const ta = partner.get(run[seg[1]])?.turned ?? 0;
            const tb = partner.get(run[seg[1] + 1])?.turned ?? 0;
            const tt = Math.max(0, Math.min(1, seg[2]));
            return ta * (1 - tt) + tb * tt;
          };
          const out = (v: V3, by: number): V3 => {
            const N = radial(v);
            return [v[0] + N[0] * by, v[1], v[2] + N[2] * by];
          };
          // (Lying flat on with the lapel: carried straight on across the seam in the cloth's own surface there, square
          // to the seam, as far as it is cut from it; not fitted to the lapel's settled shape, whose creases would twist it.)
          const flatOn = (s: { h: number; P0: V3; U: V3 }): V3 => [s.P0[0] + s.h * s.U[0], s.P0[1] + s.h * s.U[1], s.P0[2] + s.h * s.U[2]];
          const mix = (u: V3, v: V3 | undefined, w: number): V3 => (v && w > 0 ? [0, 1, 2].map((d) => u[d] * (1 - w) + v[d] * w) as V3 : u);
          if (!p.turned[i]) {
            const at0 = onSeam(q);
            const w = flatW(at0.seg);
            const flatV = w > 0 ? (knob('__oldEnds') ? onBody(at0.seg, -at0.h) : flatOn(at0)) : undefined;
            X = mix(standAt(q).X, flatV && out(flatV, 0.15), w);
            // (So does the stand, where the pattern puts it past the lapel's roll line: lying on the lapel with the fall.)
            const wl = wornLay ? wornOf(q) : undefined;
            if (wl) X = mix(X, out(wl.X, thick + 0.15), wl.w);
          } else {
            // Turned: laid over whatever its mirror at the roll line would be, the stand or (cut wider than the stand)
            // the piece below the seam, a cloth's thickness out.
            const r = reflectRoll(q, fold, p.folds?.[1]);
            const at0 = onSeam(r);
            const body = at0.h < 0 ? onBody(at0.seg, -at0.h) : undefined;
            const U0 = body ?? standAt(r).X;
            const w = flatW(at0.seg);
            const flatV = w > 0 ? (knob('__oldEnds') ? onBody(at0.seg, -at0.h) : flatOn(at0)) : undefined;
            X = mix(out(U0, thick + gap), flatV && out(flatV, 0.15 + thick + gap), w);
            // (Toward its front end the fall lies where the pattern puts it, on the lapel as worn: carried back onto the
            // front the way the collar was drafted from it, and turned over the lapel's roll line with it, so the collar
            // point lands on the draft's own. Laid from the sim's settling, it stood up beside the neck in a point.)
            const wl = wornLay ? wornOf(q) : undefined;
            if (wl) X = mix(X, out(wl.X, 2 * thick + gap), wl.w);
          }
          // A high lapel's long collar end lies where it falls when worn, over the lapel and on onto the chest (see
          // collarEnd.ts), two cloths' thickness out; its stand still rises round the neck.
          if (onFront && lapelFront && (p.turned[i] || q.x > onFront.neckC[onFront.neckC.length - 1].x - 1)) {
            const { at, w } = collarOnFront(q, onFront);
            const on = w > 0 ? surfaceAt(lapelFront, at, false) : undefined;
            if (on) X = mix(X, out(on, 2 * thick + gap), w);
          }
          // (Its centre back edge stays on the centre plane, closed against its mirror.)
          if (q.x - x0 < 0.3) X = [0, X[1], -Math.hypot(X[0], X[2])];
          moved.push([i, X]);
        });
        for (const [i, v] of moved) {
          const I = (p.base + i) * 3;
          res[I] = v[0];
          res[I + 1] = v[1];
          res[I + 2] = v[2];
          laidFall.add(p.base + i);
        }
        // (Placed point by point from the nearest stretch of its neck seam, the collar's end is torn where the nearest
        // stretch changes, from the neck's to the gorge's: one point stands up the neck, its neighbour lies flat on the
        // lapel, 4 to 5 cm apart. Eased back to its cut lengths from the seam, so the end rolls from the one into the
        // other, All round quality 2026-11-04. Every plain jacket and coat read as stretched there before.)
        if (!knob('__noCollarEase')) relax(p, [...onSeamPt]);
        // (Laid from the pattern, a fall can come to lie inside the form as it is drawn, whose shoulders stand out past
        // the sim's body: put out onto it now, before it is eased to its cut lengths, not pushed out after.)
        if (wornLay) {
          const cTop = sp.cOf(-1.45) + 2;
          const slope = (sp.yOf(cTop + 4) - sp.yOf(cTop)) / 4;
          for (const [i] of moved) {
            const I = (p.base + i) * 3;
            const yD = Math.max(BODY_TOP, Math.min(BODY_BOTTOM, res[I + 1] < cTop ? sp.yOf(cTop) + (res[I + 1] - cTop) * slope : sp.yOf(res[I + 1])));
            const drawn = bodyHalf(yD) * shapeAt(Math.abs(Math.atan2(res[I], res[I + 2])), yD) * sp.formK(Math.abs(Math.atan2(res[I], res[I + 2])), yD) * sp.scale(yD) + thick;
            const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
            if (rho < drawn) {
              res[I] *= drawn / rho;
              res[I + 2] *= drawn / rho;
            }
            const v = ontoBody([res[I], res[I + 1], res[I + 2]], thick);
            res[I] = v[0];
            res[I + 1] = v[1];
            res[I + 2] = v[2];
          }
        }
        if (wornLay && !knob('__noCollarEase')) relax(p, [...onSeamPt]);
        // The fall smoothed where it lies: laid point by point from the nearest stretch of the roll and the neck, it
        // folded over itself in creases where the neck curves round the side to the shoulder, and read as crumpled
        // there from behind the shoulder (Cat, Nov 8). Each turned point drawn toward its neighbours, its edge only
        // along itself, the roll line and the back of the neck held (smoothed there, its centre back edge lifted in a nick); kept out on whatever it lies over.
        // (Not a crisp cloth's, pressed flat after: smoothed first, the pressing left a waistcoat's fall jagged.)
        const fsN = knob('__fallSmooth') ?? 12;
        if (fsN > 0 && !o.stiff) {
          const nbr = new Map<number, Set<number>>();
          const cnt = new Map<string, number>();
          for (const [a, b, c] of p.mesh.tris)
            for (const [u, v] of [[a, b], [b, c], [c, a]]) {
              (nbr.get(u) ?? nbr.set(u, new Set()).get(u)!).add(v);
              (nbr.get(v) ?? nbr.set(v, new Set()).get(v)!).add(u);
              const k = u < v ? `${u},${v}` : `${v},${u}`;
              cnt.set(k, (cnt.get(k) ?? 0) + 1);
            }
          const rim = (u: number, v: number) => cnt.get(u < v ? `${u},${v}` : `${v},${u}`) === 1;
          const free = pts.map((_, j) => j).filter((j) => p.turned[j] && !onSeamPt.has(j) && pts[j].x - x0 >= (knob("__fallFromCb") ?? 4) && [...(nbr.get(j) ?? [])].every((n) => p.turned[n]));
          const before = new Map(free.map((j) => [j, Math.hypot(res[(p.base + j) * 3], res[(p.base + j) * 3 + 2])]));
          for (let it = 0; it < fsN; it++)
            for (const j of free) {
              const all = [...(nbr.get(j) ?? [])];
              const onRim = all.some((n) => rim(j, n));
              const ns = onRim ? all.filter((n) => rim(j, n)) : all;
              if (ns.length < 2) continue;
              const I = (p.base + j) * 3;
              for (let d = 0; d < 3; d++) {
                const m = ns.reduce((a2, n) => a2 + res[(p.base + n) * 3 + d], 0) / ns.length;
                res[I + d] += (m - res[I + d]) * 0.5;
              }
              const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
              const lo = before.get(j)! - 0.3;
              if (rho < lo) {
                res[I] *= lo / rho;
                res[I + 2] *= lo / rho;
              }
            }
          // (Smoothed, an edge across a crease could come out long: eased back to its cut length.)
          if (!knob('__noCollarEase')) relax(p, [...onSeamPt]);
        }
      }
    for (const p of B.panels) {
      if (p.role === 'sleeve' || p.hidden || (collarOnly && p.role !== 'collar')) continue;
      p.mesh.pts.forEach((_, i) => {
        if (!p.turned[i] || laidFall.has(p.base + i)) return;
        const I = (p.base + i) * 3;
        const a = Math.atan2(res[I], res[I + 2]);
        let R = 0;
        for (const da of [-1, 0, 1]) for (const dc of [-1, 0, 1]) R = Math.max(R, under.get(key(a + (da * TAU) / NA, res[I + 1] + dc * 0.5)) ?? 0);
        if (!R) return;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const k = (R + gap) / rho;
        res[I] *= k;
        res[I + 2] *= k;
      });
    }
  }
}

export function turnShirtCollarFalls({ shirtFalls, collarOnly, B, res, sp, thick }: Pick<DrapeState, 'shirtFalls' | 'collarOnly' | 'B' | 'res' | 'sp' | 'thick'>) {
  if (shirtFalls.length && !collarOnly && !knob('__noShirtFall')) {
    const NA = 120;
    const bin = (a: number, c: number) => Math.round(((a + Math.PI) / TAU) * NA) * 1000 + Math.round(c * 2);
    const under = new Map<number, number>();
    for (const p of B.panels) {
      if (p.role === 'sleeve' || p.hidden || shirtFalls.includes(p.pc)) continue;
      p.mesh.pts.forEach((_, i) => {
        const I = (p.base + i) * 3;
        const k = bin(Math.atan2(res[I], res[I + 2]), res[I + 1]);
        under.set(k, Math.max(under.get(k) ?? 0, Math.hypot(res[I], res[I + 2])));
      });
    }
    const gap = knob('__sfGap') ?? 0.35;
    const coverR = (a: number, c: number) => {
      let R = sp.bodyR(a, c) + thick;
      for (const da of [-1, 0, 1]) for (const dc of [-1, 0, 1]) R = Math.max(R, under.get(bin(a + (da * TAU) / NA, c + dc * 0.5)) ?? 0);
      return R + thick + gap;
    };
    const spread = knob('__sfSpread') ?? 0.35;
    for (const p of B.panels) {
      if (p.hidden || !shirtFalls.includes(p.pc)) continue;
      const fold = p.folds?.[0];
      if (!fold) continue;
      const pts = p.mesh.pts;
      const fx = fold[1].x - fold[0].x;
      const fy = fold[1].y - fold[0].y;
      const fl = Math.hypot(fx, fy) || 1;
      const x0 = Math.min(...pts.map((q) => q.x));
      const xEnd = Math.max(...pts.map((q) => q.x));
      // The roll line in 3D: where the cloth lies at the foot of each turned point on it, from the unturned points
      // nearest that foot (weighted by how near).
      const along = (q: P) => ((q.x - fold[0].x) * fx + (q.y - fold[0].y) * fy) / fl;
      const off = (q: P) => Math.abs((q.x - fold[0].x) * fy - (q.y - fold[0].y) * fx) / fl;
      const flat = pts.map((q, i) => ({ q, i })).filter((e) => !p.turned[e.i]);
      if (flat.length < 3) continue;
      const P3 = (i: number): V3 => [res[(p.base + i) * 3], res[(p.base + i) * 3 + 1], res[(p.base + i) * 3 + 2]];
      const rollAt = (s: number): V3 => {
        const f = { x: fold[0].x + (fx / fl) * s, y: fold[0].y + (fy / fl) * s };
        const near = flat.map((e) => ({ e, d: Math.hypot(e.q.x - f.x, e.q.y - f.y) })).sort((u, v) => u.d - v.d).slice(0, 5);
        let w = 0;
        const X: V3 = [0, 0, 0];
        for (const { e, d } of near) {
          const k = 1 / (d + 0.3);
          const v = P3(e.i);
          for (let c = 0; c < 3; c++) X[c] += v[c] * k;
          w += k;
        }
        return [X[0] / w, X[1] / w, X[2] / w];
      };
      const moved: [number, V3][] = [];
      // Pressed: the fall is a stiff, interfaced piece. Its fold is one smooth line round the neck (the roll line where
      // it settled, eased smooth and mirrored at the centre back), and from it each point goes straight out and down
      // at one fixed angle by its cut distance past the fold: flat, straight-edged, its points lying on the chest.
      if (!knob('__oldShirtFall')) {
        // (Measured from the seam it is sewn to the stand by, along its curve: the fold a set height above it.)
        const seamIds = [...new Set((p.mesh.runs.stand ?? []).flat())].sort((u, v) => along(pts[u]) - along(pts[v]));
        const fGap = knob('__sfFold') ?? 0.6;
        const nearSeam = (q: P): { s: number; d: number } => {
          let best = { s: along(q), d: Infinity };
          for (let k = 0; k + 1 < seamIds.length; k++) {
            const [u, v] = [pts[seamIds[k]], pts[seamIds[k + 1]]];
            const L2 = (v.x - u.x) ** 2 + (v.y - u.y) ** 2 || 1e-9;
            const t = Math.max(0, Math.min(1, ((q.x - u.x) * (v.x - u.x) + (q.y - u.y) * (v.y - u.y)) / L2));
            const f = { x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t };
            const d = Math.hypot(q.x - f.x, q.y - f.y);
            if (d < best.d) best = { s: along(f), d };
          }
          return best;
        };
        const curvedSeam = seamIds.length > 2;
        const seamAt = (s: number): V3 => {
          const ss = seamIds.map((j) => along(pts[j]));
          let k = 0;
          while (k + 2 < ss.length && ss[k + 1] < s) k++;
          const t = Math.max(0, Math.min(1, (s - ss[k]) / (ss[k + 1] - ss[k] || 1)));
          const A = P3(seamIds[k]);
          const B = P3(seamIds[k + 1]);
          return [A[0] * (1 - t) + B[0] * t, A[1] * (1 - t) + B[1] * t - fGap, A[2] * (1 - t) + B[2] * t];
        };
        const sMin = Math.min(...pts.map(along));
        const sMax = Math.max(...pts.map(along));
        const st = 0.5;
        const S: number[] = [];
        for (let s = sMin; s <= sMax + 1e-6; s += st) S.push(s);
        const ring = S.map((s) => (curvedSeam ? seamAt(s) : rollAt(s)));
        // (Which end is the centre back: the end nearer the centre plane.)
        const cbFirst = Math.abs(ring[0][0]) <= Math.abs(ring[ring.length - 1][0]);
        if (!cbFirst) ring.reverse();
        for (let it = 0; it < (knob('__sfRingIt') ?? 30); it++) {
          const old = ring.map((v) => [...v] as V3);
          for (let k = 0; k + 1 < ring.length; k++) {
            const lo = k === 0 ? 1 : k - 1;
            for (const d of [1, 2]) ring[k][d] = (old[lo][d] + 2 * old[k][d] + old[k + 1][d]) / 4;
            ring[k][0] = k === 0 ? 0 : (old[k - 1][0] + 2 * old[k][0] + old[k + 1][0]) / 4;
          }
          // (The far end carried on straight, so the collar's point isn't bent.)
          const n = ring.length - 1;
          if (n >= 2) for (let d = 0; d < 3; d++) ring[n][d] = 2 * ring[n - 1][d] - ring[n - 2][d];
        }
        if (!cbFirst) ring.reverse();
        const ringAtS = (s: number): V3 => {
          const u = Math.max(0, Math.min(ring.length - 1, (s - sMin) / st));
          const k = Math.min(ring.length - 2, Math.floor(u));
          const t = u - k;
          return [0, 1, 2].map((d) => ring[k][d] * (1 - t) + ring[k + 1][d] * t) as V3;
        };
        const T = thick * 2 + gap;
        // The angle it falls at, round the neck: as steep as it can lie without going into what is under it (the
        // stand, then the shoulders and chest), so it rests on them as a straight, flat plane from the fold down.
        // (Eased round the neck, mirrored at the centre back.)
        const hMax = Math.max(1, ...pts.map((q, i) => (p.turned[i] ? (curvedSeam ? nearSeam(q).d - fGap : off(q)) : 0)));
        const phiMin = (knob('__sfAngMin') ?? 22) * (Math.PI / 180);
        // (Only as deep as the fall is cut there: its points reach further down than its back.)
        const depth = S.map(() => 0);
        pts.forEach((q, i) => {
          if (!p.turned[i]) return;
          const n = curvedSeam ? nearSeam(q) : { s: along(q), d: off(q) + fGap };
          const k = Math.max(0, Math.min(S.length - 1, Math.round((n.s - sMin) / st)));
          depth[k] = Math.max(depth[k], n.d - fGap);
        });
        for (let k = 1; k < depth.length; k++) if (!depth[k]) depth[k] = depth[k - 1];
        // (Worn, a shirt's fall laps only just past its stand: drawn a little shallower than cut, the same amount
        // all round, so it hugs the neck at the back and its points lie in on the chest.)
        const shorter = knob('__sfShort') ?? (p.pc.meta.longPoint ? 0.3 : 1);
        // (Not at the points: they keep their full cut length, lying out on the chest.)
        const backness = ring.map((F) => Math.min(1, Math.max(0, 0.5 - F[2] / (Math.hypot(F[0], F[2]) || 1))));
        const fallH = (h: number, k: number) => Math.max(0, h - shorter * backness[k] * Math.min(1, h / Math.max(1, depth[k])));
        for (let k = 0; k < depth.length; k++) depth[k] = fallH(depth[k], k);
        const phis = ring.map((F, kk) => {
          const rho = Math.hypot(F[0], F[2]) || 1e-9;
          const a = Math.atan2(F[0], F[2]);
          let ph = phiMin;
          for (let y = 0.5; y <= Math.min(hMax, Math.max(1, depth[kk])) + 1e-6; y += 0.25) {
            const need = coverR(a, F[1] + y) - rho - T;
            if (need > 0) ph = Math.max(ph, Math.atan2(need, y));
          }
          return ph;
        });
        // (Never eased below what that spot needs; a little extra round it instead.)
        const raw = [...phis];
        for (let it = 0; it < (knob('__sfAngIt') ?? 10); it++) {
          const old = [...phis];
          const cb = cbFirst ? 0 : phis.length - 1;
          for (let k = 0; k < phis.length; k++) {
            const lo = k === 0 ? (cb === 0 ? 1 : 0) : k - 1;
            const hi = k === phis.length - 1 ? (cb === k ? k - 1 : k) : k + 1;
            phis[k] = Math.max(raw[k], (old[lo] + 2 * old[k] + old[hi]) / 4);
          }
        }
        const phiAt = (s: number) => {
          const u = Math.max(0, Math.min(phis.length - 1, (s - sMin) / st));
          const k = Math.min(phis.length - 2, Math.floor(u));
          return phis[k] * (1 - (u - k)) + phis[k + 1] * (u - k);
        };
        pts.forEach((q, i) => {
          if (!p.turned[i]) return;
          const ns = curvedSeam ? nearSeam(q) : undefined;
          const sq = ns ? ns.s : along(q);
          const F = ringAtS(sq);
          const phi = knob('__sfAng') !== undefined ? knob('__sfAng')! * (Math.PI / 180) : phiAt(sq);
          const kS = Math.max(0, Math.min(S.length - 1, Math.round((sq - sMin) / st)));
          const h = fallH(ns ? Math.max(0, ns.d - fGap) : off(q), kS);
          const rho = Math.hypot(F[0], F[2]) || 1e-9;
          const o = [F[0] / rho, F[2] / rho];
          // (At the front it also turns in a little toward the placket, so the points lie in on the chest.)
          const front = Math.max(0, F[2] / rho);
          const inX = -Math.sign(F[0]) * h * front * front * (knob('__sfIn') ?? (p.pc.meta.longPoint ? 0 : 0.3));
          // (Tight at the fold, a cloth's thickness round it, easing out to clear what it lies over.)
          const Th = thick * (knob('__sfFoldT') ?? 1.2) + (T - thick * (knob('__sfFoldT') ?? 1.2)) * Math.min(1, h / (knob('__sfRamp') ?? 0.3));
          let X: V3 = [F[0] + o[0] * (Th + h * Math.sin(phi)) + inX, F[1] + h * Math.cos(phi), F[2] + o[1] * (Th + h * Math.sin(phi))];
          // (Never inside what it lies over.)
          const a = Math.atan2(X[0], X[2]);
          const R = Math.hypot(X[0], X[2]);
          const lo = coverR(a, X[1]);
          if (R < lo) X = [Math.sin(a) * lo, X[1], Math.cos(a) * lo];
          if (q.x - x0 < 0.3) X = [0, X[1], -Math.hypot(X[0], X[2])];
          moved.push([i, X]);
        });
        // Then laid down onto what it covers (the stand, the shoulders, the chest): no air under it, a cloth's
        // thickness off, drawn in by how far each point stands off, eased over its neighbours so the edges stay clean.
        // (Not at the fold itself, which keeps its crease.)
        if (!knob('__sfFloat')) {
          const onto = thick * (knob('__sfOnto') ?? 1);
          const nbr: number[][] = pts.map(() => []);
          for (const [a, b, c] of p.mesh.tris) {
            nbr[a].push(b, c);
            nbr[b].push(a, c);
            nbr[c].push(a, b);
          }
          const idx = new Map(moved.map(([i], k) => [i, k]));
          let del = moved.map(([i, X]) => {
            const a = Math.atan2(X[0], X[2]);
            const R = Math.hypot(X[0], X[2]);
            const lie = coverR(a, X[1]) - thick - gap + onto;
            const ns = curvedSeam ? nearSeam(pts[i]) : undefined;
            const h = ns ? Math.max(0, ns.d - fGap) : off(pts[i]);
            return Math.min(0, lie - R) * Math.min(1, h / (knob('__sfLieFrom') ?? 0.8));
          });
          // (Never through it: a cloth's thickness out at the least, the easing kept above that.)
          let fl = moved.map(([, X]) => Math.min(0, coverR(Math.atan2(X[0], X[2]), X[1]) - gap - Math.hypot(X[0], X[2])));
          // (What it covers, read off coarse cloth, is lumpy: its floor eased smooth first.)
          for (let it = 0; it < (knob('__sfFloorIt') ?? 6); it++)
            fl = fl.map((v, k) => {
              const ks = nbr[moved[k][0]].map((j) => idx.get(j)).filter((x): x is number => x !== undefined);
              return ks.length ? v * 0.5 + (ks.reduce((t, j) => t + fl[j], 0) / ks.length) * 0.5 : v;
            });
          del = del.map((v, k) => Math.max(v, fl[k]));
          for (let it = 0; it < (knob('__sfLieIt') ?? 10); it++)
            del = del.map((v, k) => {
              const ks = nbr[moved[k][0]].map((j) => idx.get(j)).filter((x): x is number => x !== undefined);
              return Math.max(fl[k], ks.length ? v * 0.5 + (ks.reduce((t, j) => t + del[j], 0) / ks.length) * 0.5 : v);
            });
          moved.forEach(([, X], k) => {
            const R = Math.hypot(X[0], X[2]) || 1e-9;
            const f2 = (R + del[k]) / R;
            X[0] *= f2;
            X[2] *= f2;
          });
        }
        // Its inner layer, from the stand seam up to the same fold, so the two meet in one clean line.
        if (curvedSeam && !knob('__sfKeepInner'))
          pts.forEach((q, i) => {
            if (p.turned[i]) return;
            const ns = nearSeam(q);
            const F = ringAtS(ns.s);
            const I = (p.base + i) * 3;
            res[I] = q.x - x0 < 0.3 ? 0 : F[0];
            res[I + 1] = F[1] + Math.max(0, fGap - ns.d);
            res[I + 2] = F[2];
          });
      }
      else pts.forEach((q, i) => {
        if (!p.turned[i]) return;
        const s = along(q);
        const F = rollAt(s);
        let a = Math.atan2(F[0], F[2]);
        let c = F[1];
        let R = Math.max(Math.hypot(F[0], F[2]), coverR(a, c));
        // Down the outside of what is under it, step by step, by the length it is cut past the roll.
        let left = off(q);
        // (Towards its point the fall also spreads out sideways, the way a collar point lies open on the chest.)
        const toward = Math.max(0, (q.x - x0) / (xEnd - x0 || 1) - 0.5) * 2;
        const da = (Math.sign(F[0]) || 1) * spread * toward;
        while (left > 1e-6) {
          const st = Math.min(0.25, left);
          const c2 = c + st;
          const a2 = a + (da * st) / Math.max(4, R);
          const R2 = Math.max(coverR(a2, c2), R - st * 0.6);
          const ds = Math.hypot(st, R2 - R) || st;
          const f = Math.min(1, left / ds);
          c += st * f;
          a += (a2 - a) * f;
          R += (R2 - R) * f;
          left -= ds * f;
        }
        let X: V3 = [Math.sin(a) * R, c, Math.cos(a) * R];
        if (q.x - x0 < 0.3) X = [0, X[1], -Math.hypot(X[0], X[2])];
        moved.push([i, X]);
      });
      for (const [i, v] of moved) {
        const I = (p.base + i) * 3;
        res[I] = v[0];
        res[I + 1] = v[1];
        res[I + 2] = v[2];
      }
      // (Eased over its neighbours a few times, so the laid fall is smooth cloth.)
      const nb: number[][] = pts.map(() => []);
      for (const [a, b, c] of p.mesh.tris) {
        nb[a].push(b, c);
        nb[b].push(a, c);
        nb[c].push(a, b);
      }
      for (let pass = 0; pass < (knob('__sfSmooth') ?? (knob('__oldShirtFall') ? 3 : 0)); pass++) {
        const next = moved.map(([i]) => {
          const v = P3(i);
          const list = nb[i].filter((j) => p.turned[j]);
          if (!list.length) return [i, v] as [number, V3];
          const m: V3 = [0, 0, 0];
          for (const j of list) {
            const u = P3(j);
            for (let c = 0; c < 3; c++) m[c] += u[c] / list.length;
          }
          // (At the centre back it meets its mirror: eased up or down and in or out with it, kept on the centre plane,
          // so the fall's edge runs level across the back instead of dipping to a point.)
          if (pts[i].x - x0 < 0.3) {
            if (knob('__sfHoldCB')) return [i, v] as [number, V3];
            const R = (Math.hypot(v[0], v[2]) + Math.hypot(m[0], m[2])) / 2;
            return [i, [0, (v[1] + m[1]) / 2, -R] as V3] as [number, V3];
          }
          return [i, [0, 1, 2].map((c) => v[c] * 0.5 + m[c] * 0.5) as V3] as [number, V3];
        });
        for (const [i, v] of next) {
          const I = (p.base + i) * 3;
          res[I] = v[0];
          res[I + 1] = v[1];
          res[I + 2] = v[2];
        }
      }
    }
  }
}

// (Where it lies, it lies on the shirt: each such point put out onto the shirt's own surface there, by as much as it
// lies, then eased to its cut lengths again.)
export function lieStandOnShirt({ toRelax, lieOf, B, res, settle }: Pick<DrapeState, 'toRelax' | 'lieOf' | 'B' | 'res' | 'settle'>) {
  if (toRelax.length && lieOf.size && !knob('__noLieOn')) {
    const NA = 180;
    const binOf = (a: number, y: number) => Math.round(((a + Math.PI) / TAU) * NA) * 10000 + Math.round(y * 2);
    const shell = new Map<number, number>();
    for (const p of B.panels) {
      if ((p.role !== 'front' && p.role !== 'back') || p.hidden) continue;
      p.mesh.pts.forEach((_, i) => {
        const I = (p.base + i) * 3;
        const k = binOf(Math.atan2(res[I], res[I + 2]), res[I + 1]);
        shell.set(k, Math.max(shell.get(k) ?? 0, Math.hypot(res[I], res[I + 2]) + (p.turned[i] ? p.thick[i] : 0)));
      });
    }
    const shellAt = (a: number, y: number): number | undefined => {
      let best: number | undefined;
      for (let da = -2; da <= 2; da++)
        for (let dy = -2; dy <= 2; dy++) {
          const v = shell.get(binOf(a + (da * TAU) / NA, y + dy / 2));
          if (v !== undefined) best = Math.max(best ?? 0, v);
        }
      return best;
    };
    for (let round = 0; round < (knob('__lieRounds') ?? 8); round++) {
      for (const [g, [w, off]] of lieOf) {
        const I = g * 3;
        const a = Math.atan2(res[I], res[I + 2]);
        const R = shellAt(a, res[I + 1]);
        if (R === undefined) continue;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const want = R + off;
        const k = (rho + (want - rho) * Math.min(1, w * (knob('__lieK') ?? 1.5))) / rho;
        res[I] *= k;
        res[I + 2] *= k;
      }
      settle();
      // (Its free edge drawn as a smooth line, as pressed, not with the mesh's stagger.)
      for (const [p] of toRelax)
        for (const run of p.mesh.runs.collar ?? [])
          for (let it = 0; it < (knob('__lieEdge') ?? 20); it++)
            for (let k = 1; k + 1 < run.length; k++) {
              const [A, I, C] = [run[k - 1], run[k], run[k + 1]].map((j) => (p.base + j) * 3);
              for (let d = 0; d < 3; d++) res[I + d] += ((res[A + d] + res[C + d]) / 2 - res[I + d]) * 0.5;
            }
    }
  }
}

// (Laid open, the stand and collar are each drawn as one smooth band, not rippled: every point eased toward the
// middle of its neighbours (with a step back each other time, so the band keeps its depth), the seam each is sewn
// by held; then its edges drawn smooth, and eased back to its cut lengths.)
export function smoothOpenCollars({ toRelax, res, settle }: Pick<DrapeState, 'toRelax' | 'res' | 'settle'>) {
  if (toRelax.length) {
    for (const [p, held] of toRelax) {
      // (Not an open polo's collar, laid flat on the shirt as cut: smoothed, its fall drew in to half its depth.)
      if (p.pc.meta.polo) continue;
      const hs = new Set(held);
      const nb = p.mesh.pts.map(() => new Set<number>());
      for (const t of p.mesh.tris)
        for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          nb[u].add(v);
          nb[v].add(u);
        }
      for (let it = 0; it < (knob('__surfSm') ?? 60); it++) {
        const lam = it % 2 ? -0.53 : 0.5;
        const nx = Float64Array.from(res.subarray(p.base * 3, (p.base + p.mesh.pts.length) * 3));
        p.mesh.pts.forEach((_, i) => {
          if (hs.has(i) || !nb[i].size) return;
          for (let d = 0; d < 3; d++) {
            let m = 0;
            for (const j of nb[i]) m += res[(p.base + j) * 3 + d];
            nx[i * 3 + d] = res[(p.base + i) * 3 + d] + (m / nb[i].size - res[(p.base + i) * 3 + d]) * lam;
          }
        });
        res.set(nx, p.base * 3);
      }
    }
    settle();
    for (const [p] of toRelax.filter(([q]) => !q.pc.meta.polo))
      for (const run of [...(p.mesh.runs.collar ?? []), ...(p.mesh.runs.stand ?? [])])
        for (let it = 0; it < (knob('__lieEdge') ?? 20); it++)
          for (let k = 1; k + 1 < run.length; k++) {
            const [A, I, C] = [run[k - 1], run[k], run[k + 1]].map((j) => (p.base + j) * 3);
            for (let d = 0; d < 3; d++) res[I + d] += ((res[A + d] + res[C + d]) / 2 - res[I + d]) * 0.5;
          }
    settle();
  }
}

// (An open polo's collar closes at the centre back over the zip: eased to its cut lengths, its fall drew a hair off
// the centre plane and the two halves parted in a slot there. Its centre back edge is put back on it, and the cloth
// beside it with it.)
export function closePoloBack({ B, o, res }: Pick<DrapeState, 'B' | 'o' | 'res'>) {
  for (const p of B.panels) {
    if (p.role !== 'collar' || p.hidden || !p.pc.meta.polo || o.rollFront || knob('__noPoloCB')) continue;
    const pts = p.mesh.pts;
    const x0 = Math.min(...pts.map((q) => q.x));
    const cb = pts.map((q, i) => [q, i] as const).filter(([q]) => q.x - x0 < 0.05);
    if (!cb.length) continue;
    const off = cb.map(([q, i]) => [q.y, res[(p.base + i) * 3]] as const);
    pts.forEach((q, i) => {
      const u = q.x - x0;
      const W = knob('__cbW') ?? 5;
      if (u >= W) return;
      let best = off[0];
      for (const c of off) if (Math.abs(c[0] - q.y) < Math.abs(best[0] - q.y)) best = c;
      res[(p.base + i) * 3] -= best[1] * (1 - u / W);
    });
  }
}

// (Behind, its outer edge, where it crosses the shoulder seam, stood a little off the shirt and showed the dark of its
// underside: the cloth near that edge is put down onto the shirt under it, less so further in from the edge. In
// front, where it already lies, left as it is.)
export function layPoloEdge({ o, B, res }: Pick<DrapeState, 'o' | 'B' | 'res'>) {
  if (!o.rollFront && !knob('__noPoloEdge'))
    for (const p of B.panels) {
      if (p.role !== 'collar' || p.hidden || !p.pc.meta.polo) continue;
      const pts = p.mesh.pts;
      const edge = (p.mesh.runs.collar ?? []).flat();
      if (!edge.length) continue;
      const shirt: number[] = [];
      for (const q of B.panels) if ((q.role === 'front' || q.role === 'back') && !q.hidden) q.mesh.pts.forEach((_, i) => shirt.push((q.base + i) * 3));
      const W = knob('__poloEdgeW') ?? 1.5;
      const gapMax = knob('__poloEdgeGap') ?? 0.2;
      // (Each edge point's move down onto the shirt, taken smooth along the edge, so the edge stays one clean line.)
      const mv = new Map<number, number[]>();
      for (const run of p.mesh.runs.collar ?? []) {
        const raw = run.map((j) => {
          const I = (p.base + j) * 3;
          let bd = Infinity;
          let bJ = -1;
          for (const J of shirt) {
            const d = Math.hypot(res[J] - res[I], res[J + 1] - res[I + 1], res[J + 2] - res[I + 2]);
            if (d < bd) [bd, bJ] = [d, J];
          }
          if (bJ < 0 || bd <= gapMax || bd > (knob('__poloEdgeR') ?? 2.5) || res[I + 2] > (knob('__poloEdgeZ') ?? 0)) return [0, 0, 0];
          const k = 1 - gapMax / bd;
          return [0, 1, 2].map((d) => (res[bJ + d] - res[I + d]) * k);
        });
        let sm = raw;
        for (let it = 0; it < (knob('__poloEdgeSm') ?? 12); it++)
          sm = sm.map((v, k) => v.map((x, d) => (sm[Math.max(0, k - 1)][d] + 2 * x + sm[Math.min(sm.length - 1, k + 1)][d]) / 4));
        run.forEach((j, k) => mv.set(j, sm[k]));
      }
      pts.forEach((q, i) => {
        let e = Infinity;
        let m: number[] | undefined;
        for (const [j, v] of mv) {
          const d = Math.hypot(pts[j].x - q.x, pts[j].y - q.y);
          if (d < e) [e, m] = [d, v];
        }
        if (!m || e >= W) return;
        const I = (p.base + i) * 3;
        for (let d = 0; d < 3; d++) res[I + d] += m[d] * (1 - e / W);
      });
    }
}

// (Buttoned, the button stand past the centre front lies over the other front, as that front lies there: not folded
// back on its own side in a keel down the buttons.)
export function layButtonStand({ o, B, surfaceAt, res }: Pick<DrapeState, 'o' | 'B' | 'surfaceAt' | 'res'>) {
  if (o.closedFront && !o.pinFront?.length && !o.rollFront && !knob('__noStandLie')) {
    for (const p of B.panels) {
      if (p.role !== 'front' || p.hidden || !p.mesh.runs.opening) continue;
      const pts = p.mesh.pts;
      // (Only where it has folded back: over onto its own side of the centre.)
      const top = Math.min(...p.mesh.runs.opening.flat().map((i) => pts[i].y)) + 2;
      pts.forEach((q, i) => {
        if (q.x > -0.6 || p.turned[i] || q.y < top) return;
        const I = (p.base + i) * 3;
        const u = surfaceAt(p, { x: -q.x, y: q.y }, false);
        if (!u) return;
        const rho = Math.hypot(u[0], u[2]) || 1e-9;
        const k = (rho + (knob('__standOff') ?? 0.15)) / rho;
        res[I] = -u[0] * k;
        res[I + 1] = u[1];
        res[I + 2] = u[2] * k;
      });
    }
  }
}
