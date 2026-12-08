// Finishing passes that tidy the cloth as a whole, run by drape() in garment.ts once the sim has settled it: over the
// form's arm stumps, along free edges, at darts, a coat's flare, and nothing left inside the body. Moved out of
// garment.ts unchanged when that file was split (Dec 2026).
import { BODY_BOTTOM, BODY_TOP, bodyHalf, shapeAt } from '../body';
import { dartsOf } from '../marks';
import { knob } from './knob';
import { TAU } from './drapeConsts';
import type { DrapeState } from './drapeState';

export function easeOverArmStumps({ B, passes, sewn, res, sp, legs }: Pick<DrapeState, 'B' | 'passes' | 'sewn' | 'res' | 'sp' | 'legs'>) {
  for (const p of B.panels) {
    const np = p.mesh.pts.length;
    const nbr: number[][] = Array.from({ length: np }, () => []);
    for (const [a, b, c] of p.mesh.tris) {
      nbr[a].push(b, c);
      nbr[b].push(a, c);
      nbr[c].push(a, b);
    }
    const edge = new Uint8Array(np);
    for (const t of Object.keys(p.mesh.runs)) for (const r of p.mesh.runs[t]) for (const i of r) edge[i] = 1;
    for (let pass = 0; pass < passes; pass++) {
      const nx = new Float64Array(np * 3);
      for (let i = 0; i < np; i++) {
        const I = (p.base + i) * 3;
        // Above the underarm the form's arm stumps sit just under the cloth: leave it as settled there.
        if (edge[i] || sewn[p.base + i] || !nbr[i].length || (p.role !== 'sleeve' && res[I + 1] < sp.tip.c + 17)) {
          for (let d = 0; d < 3; d++) nx[i * 3 + d] = res[I + d];
          continue;
        }
        for (let d = 0; d < 3; d++) {
          let sum = 0;
          for (const j of nbr[i]) sum += res[(p.base + j) * 3 + d];
          nx[i * 3 + d] = res[I + d] + (sum / nbr[i].length - res[I + d]) * (pass % 2 ? -0.53 : 0.5);
        }
      }
      for (let i = 0; i < np; i++) {
        for (let d = 0; d < 3; d++) res[(p.base + i) * 3 + d] = nx[i * 3 + d];
        // Smoothing draws cloth in; none goes inside the body for it.
        if (p.role === 'sleeve' || legs) continue;
        const I = (p.base + i) * 3;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const R = sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + p.thick[i];
        if (rho < R) {
          res[I] *= R / rho;
          res[I + 2] *= R / rho;
        }
      }
    }
  }
}

export function smoothFreeEdges({ B, FREE, res, sewn, onCentre }: Pick<DrapeState, 'B' | 'FREE' | 'res' | 'sewn' | 'onCentre'>) {
  for (let pass = 0; pass < (knob("__edgeSm") ?? 6); pass++) {
    for (const p of B.panels) {
      for (const tag of FREE) {
        for (const run of p.mesh.runs[tag] ?? []) {
          const ids = run.map((i) => i + p.base);
          const nx = ids.map((i) => [res[i * 3], res[i * 3 + 1], res[i * 3 + 2]]);
          for (let k = 1; k + 1 < ids.length; k++) {
            if (sewn[ids[k]]) continue;
            for (let d = 0; d < 3; d++) nx[k][d] = res[ids[k] * 3 + d] * 0.5 + (res[ids[k - 1] * 3 + d] + res[ids[k + 1] * 3 + d]) * 0.25;
          }
          if (p.role === 'collar' && !knob('__noMirrorEnd'))
            for (const [k, n] of [
              [0, 1],
              [ids.length - 1, ids.length - 2],
            ])
              if (ids.length > 2 && onCentre.has(ids[k])) for (const d of [1, 2]) nx[k][d] = res[ids[k] * 3 + d] * 0.5 + res[ids[n] * 3 + d] * 0.5;
          ids.forEach((i, k) => {
            for (let d = 0; d < 3; d++) res[i * 3 + d] = nx[k][d];
          });
        }
      }
    }
  }
}

// A skirt's dart pressed flat to its point, and its centre front cut on the fold: the coarse sim draws the cloth in
// beside the fold (held on the centre, it stands as a ridge with a hollow either side) and where a dart's legs meet,
// dents that read as marks on the front. There, a point drawn in from the cloth round it is put back out to it.
export function fillDarts({ B, sewn, res }: Pick<DrapeState, 'B' | 'sewn' | 'res'>) {
  if (!knob('__noDartFill'))
    for (const p of B.panels) {
      if (p.hidden || !/peplum/.test(p.role)) continue;
      const tips = dartsOf(p.pc).map((d) => d.tip);
      const fold = (p.mesh.runs.fold ?? []).flat().map((i) => p.mesh.pts[i]);
      if (!tips.length && !fold.length) continue;
      const R = knob('__dartFillR') ?? 5;
      const FR = p.pc.meta.pleatFolds || p.pc.meta.gathered ? 0 : knob('__foldFillR') ?? 5;
      const near = p.mesh.pts.map((q) => tips.some((t) => Math.hypot(q.x - t.x, q.y - t.y) < R) || (FR > 0 && fold.some((f) => Math.hypot(q.x - f.x, q.y - f.y) < FR)));
      // (Only the cloth itself: a point on an edge, or sewn (a dart's legs among them), stays where it is.)
      const edge = new Set(Object.entries(p.mesh.runs).filter(([t]) => t !== 'fold').flatMap(([, rs]) => rs.flat()));
      p.mesh.pts.forEach((_, i) => {
        if (sewn[p.base + i] || edge.has(i)) near[i] = false;
      });
      if (!near.some(Boolean)) continue;
      const nb = p.mesh.pts.map(() => new Set<number>());
      for (const t of p.mesh.tris)
        for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          nb[u].add(v);
          nb[v].add(u);
        }
      for (let it = 0; it < (knob('__dartFillIt') ?? 8); it++) {
        const rho = p.mesh.pts.map((_, i) => Math.hypot(res[(p.base + i) * 3], res[(p.base + i) * 3 + 2]));
        p.mesh.pts.forEach((_, i) => {
          if (!near[i] || !nb[i].size) return;
          let m = 0;
          for (const j of nb[i]) m += rho[j];
          m /= nb[i].size;
          if (m <= rho[i]) return;
          const I = (p.base + i) * 3;
          const k = m / (rho[i] || 1e-9);
          res[I] *= k;
          res[I + 2] *= k;
        });
      }
    }
}

export function holdCoatFlare({ widthAt, o, hemC, B, res }: Pick<DrapeState, 'widthAt' | 'o' | 'hemC' | 'B' | 'res'>) {
  if (widthAt && !o.boxy && !knob('__noKick') && (hemC < 40 || !knob('__kickShortOnly'))) {
    const tors = B.panels.filter((p) => (p.role === 'front' || p.role === 'back') && !p.hidden);
    const NB = 72;
    const girth = new Map<number, number>();
    const rows = new Map<number, number[]>();
    for (const p of tors)
      p.mesh.pts.forEach((_, i) => {
        const I = (p.base + i) * 3;
        if (res[I + 1] <= 0) return;
        const k = Math.round(res[I + 1] / 2);
        const row = rows.get(k) ?? new Array(NB).fill(0);
        const a = Math.atan2(Math.abs(res[I]), res[I + 2]);
        const b = Math.min(NB / 2 - 1, Math.floor((a / Math.PI) * (NB / 2)));
        row[b] = Math.max(row[b], Math.hypot(res[I], res[I + 2]));
        rows.set(k, row);
      });
    for (const [k, row] of rows) {
      const filled = row.slice(0, NB / 2).filter((x) => x > 0);
      // (A row the cloth only partly rings, at a curved hem, says nothing of how far it stands out.)
      if (filled.length < NB * 0.4) continue;
      girth.set(k, 2 * filled.reduce((t, x) => t + (x * Math.PI) / (NB / 2), 0) * ((NB / 2) / filled.length));
    }
    const kStep = knob('__kick') ?? 0.45;
    const kFlute = knob('__flute') ?? 0.25;
    for (const p of tors) {
      const xs = p.mesh.pts.map((q) => q.x);
      const x0 = Math.min(...xs);
      const W = Math.max(...xs) - x0 || 1;
      p.mesh.pts.forEach((q, i) => {
        const I = (p.base + i) * 3;
        const c = res[I + 1];
        if (c <= 0 || p.turned[i]) return;
        // A row the cloth only partly rings takes the step of the nearest full row above it, so the hem goes with it.
        let k0 = Math.round(c / 2);
        while (k0 > 0 && !girth.has(k0)) k0--;
        const extra = Math.max(0, widthAt!(Math.min(Math.round(c), 2 * k0)) - (girth.get(k0) ?? Infinity));
        // Growing evenly from the waist to the hem, so it flares in a clean line from the cinch rather than ballooning
        // round the hip.
        const ramp = Math.min(1, c / hemC);
        // (At most a few cm: past that, cloth this full hangs down in its folds rather than out.)
        const step = Math.min(4, (kStep * extra) / TAU) * ramp;
        // One flute across each panel, crests between its seams, so the seams still meet.
        const flute = Math.min(2, (kFlute * extra) / TAU) * ramp * Math.sin((Math.PI * (q.x - x0)) / W);
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const k = (rho + step + flute) / rho;
        res[I] *= k;
        res[I + 2] *= k;
      });
    }
  }
}

// (Trousers too, down to the form's last row: the form is drawn down past the crotch, so between the legs at the
// top the cloth lies over it, as it does on a dress form, rather than leaving it showing through.)
export function clampToBody({ o, extra, B, drawnY, res, sp, thick, ontoBody }: Pick<DrapeState, 'o' | 'extra' | 'B' | 'drawnY' | 'res' | 'sp' | 'thick' | 'ontoBody'>) {
  if (o.pinFront?.length || extra.trousers || !knob('__noClampAll'))
    for (const p of B.panels) {
      if (p.hidden || p.role === 'sleeve') continue;
      p.mesh.pts.forEach((_, i) => {
        const I = (p.base + i) * 3;
        if (extra.trousers && drawnY(res[I + 1]) > BODY_BOTTOM) return;
        // (Eased off over the form's last few cm, so the cloth below carries on from it without a step.)
        const ease = extra.trousers ? Math.min(1, Math.max(0, (sp.cOf(BODY_BOTTOM) - res[I + 1]) / 0.3)) : 1;
        // (Against the form as drawn, whose shoulders the cloth's own body table holds in round the armholes.)
        const a = Math.atan2(res[I], res[I + 2]);
        const y = Math.max(BODY_TOP, Math.min(BODY_BOTTOM, drawnY(res[I + 1])));
        const drawn = bodyHalf(y) * shapeAt(Math.abs(a), y) * sp.formK(Math.abs(a), y) * sp.scale(y) + thick;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        if (rho < drawn) {
          const k = 1 + (drawn / rho - 1) * ease;
          res[I] *= k;
          res[I + 2] *= k;
        }
        if (ease < 1) return;
        const v = ontoBody([res[I], res[I + 1], res[I + 2]], thick);
        res[I] = v[0];
        res[I + 1] = v[1];
        res[I + 2] = v[2];
      });
    }
}
