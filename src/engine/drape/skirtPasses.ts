// The finishing passes for skirts, run by drape() in garment.ts once the sim has settled the cloth: each corrects what
// the coarse sim gets wrong about how a skirt hangs. Moved out of garment.ts unchanged when that file was split (Dec 2026).
import { P, p as pt } from '../geometry';
import { knob } from './knob';
import { topPeplumSeam } from './peplumSeam';
import type { Panel, V3 } from './drapeTypes';
import type { DrapeState } from './drapeState';

// A pressed pleated skirt hangs its own length: on its finer mesh the sim lets its weight draw it a few cm long, so
// its hem fell well past where it is cut to land. Its cloth is drawn back up toward the waist, evenly, until the hem
// sits where its pattern puts it.
export function pleatsOwnLength({ B, res }: Pick<DrapeState, 'B' | 'res'>) {
  {
    const pl = B.panels.filter((p) => !p.hidden && p.pc.meta.pleatFolds && p.mesh.runs.waist && p.mesh.runs.hem);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
    let num = 0;
    let den = 0;
    const waistC = new Map<Panel, number>();
    for (const p of pl) {
      const w = p.mesh.runs.waist!.flat();
      const h = p.mesh.runs.hem!.flat();
      const cw = mean(w.map((i) => res[(p.base + i) * 3 + 1]));
      waistC.set(p, cw);
      num += mean(h.map((i) => p.mesh.pts[i].y)) - mean(w.map((i) => p.mesh.pts[i].y));
      den += mean(h.map((i) => res[(p.base + i) * 3 + 1])) - cw;
    }
    const k = den > 0 ? num / den : 1;
    if (k < 1 && k > 0.8)
      for (const p of pl) {
        const cw = waistC.get(p)!;
        for (let i = 0; i < p.mesh.pts.length; i++) {
          const I = (p.base + i) * 3 + 1;
          if (res[I] > cw) res[I] = cw + (res[I] - cw) * k;
        }
      }
  }
}

// A skirt's waist and hem are pressed edges: each runs level round the body, not up and down with the mesh.
export function levelWaistAndHem({ B, res }: Pick<DrapeState, 'B' | 'res'>) {
  // Pressed pleated panels sewn into one skirt share one hem level. Each panel taken to its own level left the front and
  // back hems apart where they meet at the side seam once a low-rise skirt's front was cut shorter at the centre than its
  // back (hemLift.ts): the back hung below the front there as a dark tab (Dec 23).
  const pressed = B.panels.filter((p) => /peplum/.test(p.role) && !p.hidden && p.pc.meta.pleatFolds).flatMap((p) => (p.mesh.runs.hem ?? []).flat().map((i) => res[(p.base + i) * 3 + 1]));
  const sharedHem = pressed.length ? pressed.reduce((t, y) => t + y, 0) / pressed.length : undefined;
  for (const p of B.panels) {
    if (!/peplum/.test(p.role)) continue;
    // (The top edge is waist and pleat intake by turns: it is evened as one edge, in order across the piece.)
    for (const tags of [['waist', 'pleat'], ['hem']]) {
      let at = [...new Set(tags.flatMap((t) => (p.mesh.runs[t] ?? []).flat()))]
        .filter((i) => tags[0] !== 'waist' || p.mesh.pts[i].y < 3)
        .sort((u, v) => p.mesh.pts[u].x - p.mesh.pts[v].x);
      // (A pleated hem is cut across by the narrow strips down each fold, whose bits of hem are too short to make a
      // run of their own: every point on the hem line is taken, so none hangs below as a tab.)
      if (tags[0] === 'hem' && p.pc.meta.pleatFolds && at.length > 1) {
        const hp = at.map((i) => p.mesh.pts[i]);
        const hemAt = (x: number) => {
          let k = 0;
          while (k < hp.length - 2 && hp[k + 1].x < x) k++;
          const [a, b] = [hp[k], hp[k + 1]];
          return a.y + ((b.y - a.y) * Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x || 1))));
        };
        const more = p.mesh.pts.map((q, i) => [q, i] as const).filter(([q, i]) => !at.includes(i) && q.y >= hemAt(q.x) - 0.08 && q.x >= hp[0].x && q.x <= hp[hp.length - 1].x).map(([, i]) => i);
        at = [...at, ...more].sort((u, v) => p.mesh.pts[u].x - p.mesh.pts[v].x);
      }
      const ids = at.map((i) => (p.base + i) * 3 + 1);
      // (A pressed pleat's hem as one level line all round: the sim leaves each pleat's face hanging lower at one
      // end, a sawtooth as wide as the pleat, which a few passes don't even out. The cloth above follows its hem.)
      const pressedHem = tags[0] === 'hem' && !!p.pc.meta.pleatFolds;
      const before = pressedHem ? ids.map((I) => res[I]) : [];
      // (A plain hem is evened along each of its runs in their own order, their ends held where the side seams sew them.
      // Taken across the piece instead, a full circle's back hem, which curls round past its side seam's foot, put the
      // seam's corner mid-row, and evening it drew that corner 2 cm off the front's: a slit of light at the hem of
      // every silk circle dress, so All round showed the drawing (bug hunt, Dec 25).)
      const rows = tags[0] === 'hem' && !pressedHem ? (p.mesh.runs.hem ?? []).map((r) => r.map((i) => (p.base + i) * 3 + 1)) : [ids];
      for (let pass = 0; pass < (pressedHem ? 80 : 8); pass++)
        for (const row of rows) {
          const was = row.map((I) => res[I]);
          for (let j = 1; j < row.length - 1; j++) res[row[j]] = (was[j - 1] + 2 * was[j] + was[j + 1]) / 4;
        }
      if (pressedHem && at.length) {
        // (Its ends too, at the side seams, which the evening above leaves where the sim put them: all at one level.)
        // (Only a panel that already hangs within 3 cm of the shared level: one cut to end higher or lower keeps its own.)
        const own = ids.reduce((t, I) => t + res[I], 0) / ids.length;
        const lv = !p.hidden && sharedHem !== undefined && Math.abs(own - sharedHem) < 3 ? sharedHem : own;
        for (const I of ids) res[I] = lv;
        const hemY = Math.max(...at.map((i) => p.mesh.pts[i].y));
        const reach = 10;
        for (let i = 0; i < p.mesh.pts.length; i++) {
          const q = p.mesh.pts[i];
          if (at.includes(i) || q.y < hemY - reach - 3) continue;
          let best = 0;
          let bd = Infinity;
          at.forEach((h, k) => {
            const dd = Math.abs(p.mesh.pts[h].x - q.x);
            if (dd < bd) {
              bd = dd;
              best = k;
            }
          });
          const up = p.mesh.pts[at[best]].y - q.y;
          const w = Math.max(0, 1 - up / reach);
          const I = (p.base + i) * 3 + 1;
          res[I] += (res[ids[best]] - before[best]) * w;
          // (Right by the hem, each point as far above it as it is cut: the sim leaves them ragged there.)
          const near = Math.max(0, 1 - up / 3);
          res[I] += (res[ids[best]] - up - res[I]) * near;
        }
      }
    }
  }
}

export function dropYokeTier({ B, foldA, soft, FLARE_ON, res, sp }: Pick<DrapeState, 'B' | 'foldA' | 'soft' | 'FLARE_ON' | 'res' | 'sp'>) {
  for (const p of B.panels) {
    const gather = ((p.pc.meta.gatherShown ?? p.pc.meta.gathered) as number | undefined) ?? 1;
    if (!/peplum/.test(p.role) || gather < 1.05 || !foldA) continue;
    const simScale = (p.pc.meta.simScale as number | undefined) ?? 1;
    const xs = p.mesh.pts.map((q) => q.x);
    const ys = p.mesh.pts.map((q) => q.y);
    const x0 = Math.min(...xs);
    const W = Math.max(...xs) - x0;
    const y0 = Math.min(...ys);
    // (Heavy gathers fall in narrower folds, which the finer mesh it is cut on can hold.)
    // (A long one in wider: down a maxi's length the narrow folds drew its hem in a sawtooth.)
    const lamCloth = (knob("__lamC") ?? (p.pc.meta.gatherShown && gather > 2 ? (Math.max(...ys) - y0 > 90 ? 4 : 3) : 6)) * gather;
    const n = Math.max(2, Math.round(W / simScale / (lamCloth / 2)));
    // A tier below a drop yoke hangs long from its seam: softer folds, and it falls more down than out.
    const tier = !!p.pc.meta.tier;
    const A = Math.min(3.5, (knob("__fk") ?? (tier ? 1 : 2)) * Math.sqrt(gather - 1)) * foldA;
    // The fullness holds the skirt out from the body a little more the further down it falls.
    const flare = (gather - 1) * (knob("__flare") ?? 0.15);
    p.mesh.pts.forEach((q, i) => {
      const I = (p.base + i) * 3;
      const lv = q.y - y0;
      const amp = A * (soft ? (knob('__fold0') ?? 0.12) + (1 - (knob('__fold0') ?? 0.12)) * Math.min(1, lv / (knob('__foldL') ?? 30)) : 0.35 + 0.65 * Math.min(1, lv / 18));
      // (Soft cloth falls close from the waist and swings out toward the hem, a bell; crisper cloth stands out from the
      // waist.)
      const bell = soft ? Math.min(1, lv / (knob('__bellL') ?? 70)) ** (knob('__bellP') ?? 1) : 1;
      const off = amp * Math.sin((Math.PI * n * (q.x - x0)) / W) + bell * (tier ? Math.min(flare * Math.min(lv, 45), 1) : flare * (Math.min(lv, 45) + FLARE_ON * Math.max(0, lv - 45)));
      const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
      const R = sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + p.thick[i];
      const k = Math.max(rho + off, R) / rho;
      res[I] *= k;
      res[I + 2] *= k;
    });
  }
}

// A flared skirt (a trumpet, an A-line, a flared peplum): the sim hangs its hem straight down and quietly takes the
// flare's width in, so a trumpet reads as a tube. Below the hip, each level is drawn out as wide round as it is cut:
// most of the extra width swings the cloth out, the rest falls in a few soft folds, a seam on each fold's crest.
export function flareHem({ sp, B, res }: Pick<DrapeState, 'sp' | 'B' | 'res'>) {
  if (!knob('__noFlare')) {
    const hipC = sp.cOf(0.82);
    for (const p of B.panels) {
      const gather = ((p.pc.meta.gatherShown ?? p.pc.meta.gathered) as number | undefined) ?? 1;
      // (Nor a balloon's outer skirt: its hem is gathered onto the underskirt's, so its fullness is not width to draw out.)
      if (p.hidden || !/peplum/.test(p.role) || gather > 1.05 || p.pc.meta.bias || p.pc.meta.tier || /ruffle|flounce/i.test(p.pc.name) || p.mesh.runs.balloon) continue;
      const pts = p.mesh.pts;
      // (A circle skirt's levels are arcs round its waist's centre, not the piece's rows: its side seam is a radius, lying
      // along the fall. Binned by row, the row beside the seam ran from waist to hem, its drawn width across next to
      // nothing, and was flung out to the side as a wing, All round quality 2026-11-04.)
      const Rw = p.pc.meta.waistRadius as number | undefined;
      const lvl = (q: P) => (Rw ? Math.hypot(q.x, q.y + Rw) - Rw : q.y);
      const across = (q: P) => (Rw ? Math.atan2(q.x, q.y + Rw) : q.x);
      const ys = pts.map(lvl);
      const y0 = Math.min(...ys);
      const nb = Math.ceil(Math.max(...ys) - y0) + 1;
      const bins: number[][] = Array.from({ length: nb }, () => []);
      pts.forEach((q, i) => bins[Math.min(nb - 1, Math.round(lvl(q) - y0))].push(i));
      const ratio = bins.map((b) => {
        if (b.length < 3) return 1;
        const o2 = [...b].sort((u, v) => across(pts[u]) - across(pts[v]));
        const pw = (across(pts[o2[o2.length - 1]]) - across(pts[o2[0]])) * (Rw ? Rw + lvl(pts[o2[0]]) : 1);
        let dw = 0;
        for (let k = 1; k < o2.length; k++) {
          const I = (p.base + o2[k]) * 3;
          const J = (p.base + o2[k - 1]) * 3;
          dw += Math.hypot(res[I] - res[J], res[I + 2] - res[J + 2]);
        }
        return dw > 1 ? Math.max(1, pw / dw) : 1;
      });
      // (Not past the line of the levels above it at the hem: the hem's free edge draws in narrower in the sim than the
      // cloth above it, its ratio leapt there, and the hem was drawn turned out in a ring, Cat 2026-11-07 "why does the
      // edge turn out so much at the bottom".)
      const tail = knob('__hemTail') ?? 6;
      if (tail > 0 && nb > 3 * tail) {
        const a = nb - 1 - 2 * tail;
        const b = nb - 1 - tail;
        const slope = (ratio[b] - ratio[a]) / tail;
        for (let k = b + 1; k < nb; k++) ratio[k] = Math.min(ratio[k], ratio[b] + Math.max(0, slope) * (k - b));
      }
      // (Eased over its neighbours, so one level doesn't stand out from the next.)
      const sm = ratio.map((_, k) => {
        let a = 0;
        let n = 0;
        for (let j = Math.max(0, k - 4); j <= Math.min(nb - 1, k + 4); j++) {
          a += ratio[j];
          n++;
        }
        return a / n;
      });
      const xs = pts.map(across);
      const x0 = Math.min(...xs);
      const W = Math.max(...xs) - x0;
      const lam = knob('__flareLam') ?? 16;
      const n = 2 * Math.max(1, Math.round((W * (Rw ? Rw + Math.max(...ys) : 1)) / (2 * lam)));
      const OUT = knob('__flareOut') ?? 0.65;
      pts.forEach((q, i) => {
        const I = (p.base + i) * 3;
        const r = sm[Math.min(nb - 1, Math.round(lvl(q) - y0))];
        const below = Math.min(1, Math.max(0, (res[I + 1] - hipC) / 15));
        if (r <= 1.02 || !below) return;
        const sOut = 1 + (r - 1) * OUT * below;
        const rest = Math.max(0, r / sOut - 1);
        const A = (lam / Math.PI) * Math.sqrt(rest) * below * (knob('__flareFold') ?? 1);
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const k = (rho * sOut + A * Math.cos((Math.PI * n * (across(q) - x0)) / W)) / rho;
        res[I] *= k;
        res[I + 2] *= k;
      });
    }
  }
}

// A flared skirt cut in two pieces (an A-line): the sim hangs its flare out at the side seams and the hem rides up
// there. The hem is let down where it rode up, so it runs level round the body (the cloth above it eased down with
// it, more nearer the hem). (Its stand-off can also be evened round the body, off by default: below the hip the
// body's own flat front and wide sides already set it.)
export function evenTwoPieceFlare({ sp, B, res, o }: Pick<DrapeState, 'sp' | 'B' | 'res' | 'o'>) {
  if (!knob('__noEven')) {
    const hipC = sp.cOf(0.82);
    const flared = B.panels.filter((p) => {
      const gather = ((p.pc.meta.gatherShown ?? p.pc.meta.gathered) as number | undefined) ?? 1;
      return !p.hidden && /peplum/.test(p.role) && gather <= 1.05 && !p.pc.meta.bias && !p.pc.meta.tier && !p.pc.meta.pleatFolds && !/ruffle|flounce|underskirt/i.test(p.pc.name) && !p.mesh.runs.balloon;
    });
    const hemIds = flared.flatMap((p) => (p.mesh.runs.hem ?? []).flat().map((i) => p.base + i));
    const hemC0 = hemIds.length ? Math.min(...hemIds.map((g) => res[g * 3 + 1])) : 0;
    const hemC1 = hemIds.length ? Math.max(...hemIds.map((g) => res[g * 3 + 1])) : 0;
    // (Only a skirt whose hem rose at the sides well clear of the mesh's own noise, and not a long one: a maxi's
    // weight hangs its own flare.)
    // (Not a hem cut unlevel on purpose: a diagonal's short side was let down to the long side's level, the cloth above
    // it stretched to 2.8 times its cut, All round quality 2026-11-04.)
    if (flared.length && !o.shapedHem && hemC1 - hemC0 > (knob('__evenMin') ?? 1.5) && hemC1 < (knob('__evenMax') ?? 70)) {
      const W = (o.crisp ? 1 : 0.6) * (knob('__even') ?? 0);
      const ids = flared.flatMap((p) => p.mesh.pts.map((_, i) => p.base + i)).filter((g) => res[g * 3 + 1] > hipC);
      const bins = new Map<number, { s: number; n: number }>();
      const off = (g: number) => Math.hypot(res[g * 3], res[g * 3 + 2]) - sp.bodyR(Math.atan2(res[g * 3], res[g * 3 + 2]), res[g * 3 + 1]);
      for (const g of ids) {
        const k = Math.round(res[g * 3 + 1]);
        const b = bins.get(k) ?? { s: 0, n: 0 };
        b.s += off(g);
        b.n++;
        bins.set(k, b);
      }
      for (const g of ids) {
        const b = bins.get(Math.round(res[g * 3 + 1]))!;
        const below = Math.min(1, (res[g * 3 + 1] - hipC) / 10);
        const o0 = off(g);
        const o1 = o0 + (b.s / b.n - o0) * W * below;
        const rho = Math.hypot(res[g * 3], res[g * 3 + 2]) || 1e-9;
        const k = (rho + o1 - o0) / rho;
        res[g * 3] *= k;
        res[g * 3 + 2] *= k;
      }
      // (The hem's drop by its direction round the body, from the hem points of both pieces.)
      const hem = hemIds.map((g) => [Math.abs(Math.atan2(res[g * 3], res[g * 3 + 2])), res[g * 3 + 1]] as [number, number]).sort((u, v) => u[0] - v[0]);
      const target = hem.reduce((a, q) => Math.max(a, q[1]), -Infinity) - (knob('__evenUp') ?? 0.2) * (hemC1 - hemC0);
      const dropAt = (a: number) => {
        let k = 0;
        while (k < hem.length - 1 && hem[k + 1][0] < a) k++;
        const [a0, c0] = hem[k];
        const [a1, c1] = hem[Math.min(hem.length - 1, k + 1)];
        const c = a1 > a0 ? c0 + ((c1 - c0) * Math.min(1, Math.max(0, (a - a0) / (a1 - a0)))) : c0;
        return Math.max(0, target - c);
      };
      // (Eased in from the hip, or from higher up the cloth when the hem is close below the hip: a big peplum hung from
      // a lowered waist has its hem a few cm under the hip, and let down over those few cm, the band of cloth there was
      // drawn out to 2 to 5 times its cut and All round fell back to the drawing on every body, the Ice Peplum look on
      // the bug hunt, Nov 12. Over four times the drop, the steepest the ease runs draws the cloth out by half at most.)
      const all = flared.flatMap((p) => p.mesh.pts.map((_, i) => p.base + i));
      const topC = Math.min(...all.map((g) => res[g * 3 + 1]));
      const most = hem.reduce((m, [a]) => Math.max(m, dropAt(a)), 0);
      const from = knob('__oldEvenRamp') ? hipC : Math.max(topC, Math.min(hipC, hemC0 - 4 * most));
      for (const g of from < hipC ? all.filter((g) => res[g * 3 + 1] > from) : ids) {
        const t = Math.min(1, Math.max(0, (res[g * 3 + 1] - from) / Math.max(1, hemC0 - from)));
        res[g * 3 + 1] += dropAt(Math.abs(Math.atan2(res[g * 3], res[g * 3 + 2]))) * t * t;
      }
    }
  }
}

// (A heavily gathered skirt is hung in the sim at less than its real fullness, so it lies closer on the body than it
// does worn and rode up over the seat and the tummy, its hem rising toward the centres. Worn, all that fullness
// stands it off them and it hangs near level: its hem let down most of the way there, the cloth above eased with it.)
export function levelGathers({ sp, B, res }: Pick<DrapeState, 'sp' | 'B' | 'res'>) {
  if (!knob('__noGatherLevel')) {
    const hipC = sp.cOf(0.82);
    const gp = B.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && !p.pc.meta.tier && ((p.pc.meta.gatherShown as number | undefined) ?? 1) > ((p.pc.meta.gathered as number | undefined) ?? 1) + 0.3 && !/ruffle|flounce|underskirt/i.test(p.pc.name));
    const hemIds = gp.flatMap((p) => (p.mesh.runs.hem ?? []).flat().map((i) => p.base + i));
    if (hemIds.length) {
      const low = Math.max(...hemIds.map((g) => res[g * 3 + 1]));
      const hem = hemIds.map((g) => [Math.abs(Math.atan2(res[g * 3], res[g * 3 + 2])), res[g * 3 + 1]] as [number, number]).sort((u, v) => u[0] - v[0]);
      const K = knob('__gatherLevel') ?? 0.6;
      const dropAt = (a: number) => {
        let k = 0;
        while (k < hem.length - 1 && hem[k + 1][0] < a) k++;
        const [a0, c0] = hem[k];
        const [a1, c1] = hem[Math.min(hem.length - 1, k + 1)];
        const c = a1 > a0 ? c0 + (c1 - c0) * Math.min(1, Math.max(0, (a - a0) / (a1 - a0))) : c0;
        return Math.max(0, low - c) * K;
      };
      const c0 = Math.min(...hemIds.map((g) => res[g * 3 + 1]));
      for (const p of gp)
        p.mesh.pts.forEach((_, i) => {
          const g = p.base + i;
          const t = Math.min(1, Math.max(0, (res[g * 3 + 1] - hipC) / Math.max(1, c0 - hipC)));
          res[g * 3 + 1] += dropAt(Math.abs(Math.atan2(res[g * 3], res[g * 3 + 2]))) * t * t;
        });
    }
  }
}

// A bias slip: cut on the bias the cloth gives round the body, so it moulds to the hip and below it falls in a few
// long soft folds, deepening to the hem, as its slight flare and the bias's swing let it. Each seam lies where a
// fold turns, so the pieces still meet.
export function biasSlip({ sp, B, res }: Pick<DrapeState, 'sp' | 'B' | 'res'>) {
  if (!knob('__noBias')) {
    const hipC = sp.cOf(0.82);
    for (const p of B.panels) {
      if (p.hidden || !/peplum/.test(p.role) || !p.pc.meta.bias) continue;
      const xs = p.mesh.pts.map((q) => q.x);
      const x0 = Math.min(...xs);
      const W = Math.max(...xs) - x0;
      // (An even number of half waves: the centre line and the seam both lie flat across a fold's crest, so the
      // halves meet without a crease and the seams match.)
      // (At the centre line the sim gathers what flare there is into a narrow pinch either side of it, a few cm of cloth
      // in under a cm, which draws as a string of dimples down the centre below the hip: the cloth there is spread
      // out evenly from the centre line to a few cm across, lying flat across the centre as it turns there.)
      // (Out to the first fold's crest beside it: round the body from the centre line evenly, standing off it in a
      // smooth curve, flat across the centre.)
      const reach = knob('__biasBand') ?? 9;
      if (reach > 0) {
        const pts = p.mesh.pts;
        const near = pts.map((_, i) => i).filter((i) => pts[i].x - x0 < reach + 1);
        const P3 = (i: number) => [res[(p.base + i) * 3], res[(p.base + i) * 3 + 1], res[(p.base + i) * 3 + 2]];
        const ang = (v: number[]) => Math.atan2(v[0], v[2]);
        const rhoOf = (v: number[]) => Math.hypot(v[0], v[2]);
        const out = new Map<number, [number, number]>();
        for (const i of near) {
          const q = pts[i];
          const dx = q.x - x0;
          if (dx < 0.05 || P3(i)[1] < hipC) continue;
          const row = near.filter((j) => Math.abs(pts[j].y - q.y) < 1.0);
          const cbs = row.filter((j) => pts[j].x - x0 < 0.05);
          if (!cbs.length) continue;
          const c = P3(cbs[0]);
          // (The crest: the point of the row standing furthest out, past which the cloth turns back in.)
          let crest = -1;
          let best = -Infinity;
          for (const j of row) {
            const v = P3(j);
            const r = rhoOf(v) - sp.bodyR(ang(v), v[1]);
            if (pts[j].x - x0 > 1 && r > best) {
              best = r;
              crest = j;
            }
          }
          if (crest < 0) continue;
          const cx = pts[crest].x - x0;
          if (dx >= cx) continue;
          const f = P3(crest);
          const t = dx / cx;
          const s = t * t * (3 - 2 * t);
          const a0 = ang(c);
          let a1 = ang(f);
          if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
          if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
          const a = a0 + (a1 - a0) * t;
          const y = P3(i)[1];
          const off0 = rhoOf(c) - sp.bodyR(a0, c[1]);
          const off1 = rhoOf(f) - sp.bodyR(ang(f), f[1]);
          const r = Math.max(sp.bodyR(a, y) + p.thick[i], sp.bodyR(a, y) + off0 + (off1 - off0) * s);
          out.set(i, [Math.sin(a) * r, Math.cos(a) * r]);
        }
        for (const [i, [x, z]] of out) {
          res[(p.base + i) * 3] = x;
          res[(p.base + i) * 3 + 2] = z;
        }
      }
      const n = 2 * Math.max(1, Math.round(W / (2 * (knob('__biasLam') ?? 13))));
      const A = knob('__biasA') ?? 2;
      let hemC = -Infinity;
      p.mesh.pts.forEach((_, i) => (hemC = Math.max(hemC, res[(p.base + i) * 3 + 1])));
      p.mesh.pts.forEach((q, i) => {
        const I = (p.base + i) * 3;
        const u0 = Math.min(1, Math.max(0, (res[I + 1] - hipC) / Math.max(1, hemC - hipC)));
        if (!u0) return;
        const u = u0 * u0 * (3 - 2 * u0);
        // (A fold drifts a little as it falls: the bias never hangs ruler-straight.)
        const ph = (Math.PI * n * (q.x - x0)) / W + 0.6 * Math.sin((Math.PI * (q.x - x0)) / W) ** 2 * u;
        const off = A * u * Math.cos(ph);
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const R = sp.bodyR(Math.atan2(res[I], res[I + 2]), res[I + 1]) + p.thick[i];
        const k = Math.max(rho + off, R) / rho;
        res[I] *= k;
        res[I + 2] *= k;
      });
    }
  }
}

// A flounce sewn on below a heavily gathered skirt: the sim, with the skirt drawn in across its width and the flounce
// not, crushes it into pillows. It is laid on instead as the skirt's own folds carried on down from its hem, as a
// ruffle gathered onto that hem falls, flaring out a little as it goes.
export function layFlounce({ B, res }: Pick<DrapeState, 'B' | 'res'>) {
  if (!knob('__noFlounceLay')) {
    for (const side of ['peplum-front', 'peplum-back']) {
      const skirt = B.panels.filter((p) => !p.hidden && p.role === side && !p.pc.meta.tier && ((p.pc.meta.gatherShown as number | undefined) ?? 1) > 2 && p.mesh.runs.tier?.length);
      const fl = B.panels.filter((p) => !p.hidden && p.role === side && /ruffle|flounce/i.test(p.pc.name));
      if (!skirt.length || !fl.length) continue;
      // The hem, in order round from the centre: where each point of it ended up.
      const hem = skirt.flatMap((p) => p.mesh.runs.tier!.flat().map((i) => {
        const I = (p.base + i) * 3;
        return { x: p.mesh.pts[i].x, v: [res[I], res[I + 1], res[I + 2]] as V3 };
      }));
      hem.sort((u, v) => u.x - v.x);
      const x0 = hem[0].x;
      const x1 = hem[hem.length - 1].x;
      const at = (t: number): V3 => {
        const x = x0 + t * (x1 - x0);
        let k = 1;
        while (k < hem.length - 1 && hem[k].x < x) k++;
        const u = hem[k - 1];
        const w = hem[k];
        const f = w.x - u.x > 1e-9 ? Math.min(1, Math.max(0, (x - u.x) / (w.x - u.x))) : 0;
        return [u.v[0] + (w.v[0] - u.v[0]) * f, u.v[1] + (w.v[1] - u.v[1]) * f, u.v[2] + (w.v[2] - u.v[2]) * f];
      };
      for (const p of fl) {
        const xs = p.mesh.pts.map((q) => q.x);
        const ys = p.mesh.pts.map((q) => q.y);
        const fx0 = Math.min(...xs);
        const fx1 = Math.max(...xs);
        const fy0 = Math.min(...ys);
        p.mesh.pts.forEach((q, i) => {
          const I = (p.base + i) * 3;
          const top = at((q.x - fx0) / (fx1 - fx0 || 1));
          const down = q.y - fy0;
          const rho = Math.hypot(top[0], top[2]) || 1e-9;
          const k = (rho + down * (knob('__flOut') ?? 0.35)) / rho;
          res[I] = top[0] * k;
          res[I + 1] = top[1] + down * 0.94;
          res[I + 2] = top[2] * k;
        });
      }
    }
  }
}

export function seatBands({ res, B, seatOn }: Pick<DrapeState, 'res' | 'B' | 'seatOn'>) {
  if (!knob('__noBandSeat')) {
    const topC = (p: Panel) => Math.min(...p.mesh.runs.waist!.flat().map((i) => res[(p.base + i) * 3 + 1]));
    const bands = B.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && p.pc.meta.tier && p.mesh.runs.waist?.length).sort((a, b) => topC(a) - topC(b));
    for (const p of bands) seatOn(p, 'waist');
  }
}

// A skirt cut on the fold runs on smooth across its centre: each point on the fold sits as far out as the cloth either
// side of it, not in a crease the mesh draws as a row of beads.
export function smoothFold({ centre, seams, B, res }: Pick<DrapeState, 'centre' | 'seams' | 'B' | 'res'>) {
  if (!knob('__noFoldSmooth')) {
    const onC = new Set(centre);
    const sewnAll = new Set(seams.flatMap(({ i, j, k }) => [i, j, k]));
    // (A top's points sewn to its own peplum, not a dress's to its skirt: peplumSeam.ts.)
    const toPeplum = topPeplumSeam(B.panels, seams);
    for (const p of B.panels) {
      // (A skirt cut on the fold, or a top's centre back seam: the same smoothing either way.)
      const skirtFold = (p.role === 'peplum-front' || p.role === 'peplum-back') && !!(p.mesh.runs.fold?.length || (p.mesh.runs.centre?.length && !knob('__noSkirtCentre')));
      const topCentre = (p.role === 'front' || p.role === 'back') && !p.mesh.runs.opening && !!(p.mesh.runs.fold?.length || p.mesh.runs.centre?.length) && !knob('__noTopFold');
      if (!skirtFold && !topCentre) continue;
      const nb: number[][] = p.mesh.pts.map(() => []);
      for (const [a, b, c] of p.mesh.tris) for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        nb[u].push(v);
        nb[v].push(u);
      }
      const pts = p.mesh.pts;
      if (!pts.some((_, i) => onC.has(p.base + i))) continue;
      // (And the cloth just beside the fold, along itself, so the row either side runs as smooth as the fold.)
      // (Below the hip: above it the waist and whatever is tucked in under it stay as they settled.)
      const yTop = Math.min(...pts.map((q) => q.y)) + (knob('__foldFrom') ?? 18);
      // (Not down a vent: the cloth beside the centre there is the vent's overlap and underlap, two layers that lap, not
      // one fold to run smooth; smoothing them together drew the underlap 2.4 times its cut, All round quality 2026-11-04.)
      const ventTop = p.mesh.runs.vent?.length && !knob('__foldVent') ? Math.min(...p.mesh.runs.vent.flat().map((i) => pts[i].y)) : Infinity;
      // (Nor a tier's hem with the next tier gathered onto it: drawn out to the cloth beside it, it stood 2 to 3 cm off the
      // tier below's top at the centre front and back, 2026-11-13.)
      // (Nor a top's waist with a peplum sewn to it: drawn out at the centre back, a bust-dart-only top's waist stood
      // 1.6 to 1.9 cm off its balloon peplum in wool, cotton and linen, and fell back to the drawing, Nov 14.)
      const held = new Set<number>();
      if (p.pc.meta.tier && !knob('__tierHemFree')) for (const i of (p.mesh.runs.hem ?? []).flat()) if (sewnAll.has(p.base + i)) held.add(i);
      if (topCentre && !knob('__topWaistFree')) for (const g of toPeplum) if (g >= p.base && g < p.base + pts.length) held.add(g - p.base);
      // (Nor a top's neck edge where it runs down beside the centre, a plunge's V: smoothed with the cloth beside it, its
      // last 8 cm were drawn out to the middle of the band, 1.7 to 2.4 cm off the centre where it is cut 0.5 to 2.3, so
      // the V read as a slot with a blunt tip, Cat Dec 5.)
      if (topCentre && !knob('__vNeckFree')) for (const i of (p.mesh.runs.neck ?? []).flat()) held.add(i);
      const band = (i: number) => Math.abs(pts[i].x) < (knob('__foldBand') ?? 2.5) && !onC.has(p.base + i) && pts[i].y > yTop && pts[i].y < ventTop && !held.has(i);
      for (let it = 0; it < (knob('__foldIt') ?? 6); it++)
        pts.forEach((_, i) => {
          if (!band(i)) return;
          const ns = nb[i].filter((j) => band(j));
          if (ns.length < 2) return;
          const I = (p.base + i) * 3;
          for (const d of [0, 2]) {
            let a = 0;
            for (const j of ns) a += res[(p.base + j) * 3 + d];
            res[I + d] += (a / ns.length - res[I + d]) * 0.5;
          }
        });
      for (let it = 0; it < (knob('__foldIt') ?? 6); it++)
        pts.forEach((_, i) => {
          const g = p.base + i;
          if (!onC.has(g) || pts[i].y <= yTop || held.has(i)) return;
          const off = nb[i].filter((j) => !onC.has(p.base + j));
          if (!off.length) return;
          const I = g * 3;
          let y = 0;
          let z = 0;
          for (const j of off) {
            y += res[(p.base + j) * 3 + 1];
            z += res[(p.base + j) * 3 + 2];
          }
          // (Out to the cloth beside it, not along it: the hem and waist stay where they are.)
          res[I + 2] += (z / off.length - res[I + 2]) * 0.5;
        });
    }
  }
}

export function balloonHem({ outerB, underB, seams, res, seatOn }: Pick<DrapeState, 'outerB' | 'underB' | 'seams' | 'res' | 'seatOn'>) {
  if (outerB.length && underB.length) {
    // (The underskirt's side seam first closed, each pair of its points put on their place on the other piece: the sim
    // left a peplum's short underskirt up to 2 cm open at the side, and the outer's hem was then seated on a ring with a
    // step in it, 2026-11-06.)
    const uSide = new Set(underB.flatMap((p) => (p.mesh.runs.side ?? []).flat().map((i) => p.base + i)));
    for (let it = 0; it < 4; it++)
      for (const { i, j, k, t } of seams) {
        if (!uSide.has(i) || !uSide.has(j) || !uSide.has(k)) continue;
        for (let d = 0; d < 3; d++) res[i * 3 + d] += (res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t - res[i * 3 + d]) * 0.5;
      }
    const hOf = (ps: Panel[]) => Math.max(...ps.flatMap((p) => p.mesh.pts.map((q) => q.y))) - Math.min(...ps.flatMap((p) => p.mesh.pts.map((q) => q.y)));
    const puffCm = Math.max(3, hOf(outerB) - hOf(underB)) * (knob("__bal") ?? 1);
    for (const p of outerB) {
      const ys = p.mesh.pts.map((q) => q.y);
      const y0 = Math.min(...ys);
      // (Each point's depth by the hem below it, which on an A-line piece rises toward the side: by the piece's full
      // height, the side hem was still 2 cm up the swell and stood off the underskirt's hem.)
      const hem = (p.mesh.runs.balloon ?? []).flat().map((i) => p.mesh.pts[i]);
      const hemAt = (x: number) => hem.reduce((b, h) => (Math.abs(h.x - x) < Math.abs(b.x - x) ? h : b), hem[0] ?? pt(x, Math.max(...ys))).y;
      p.mesh.pts.forEach((q, i) => {
        const H = Math.max(1, hemAt(q.x) - y0);
        const t = Math.max(0, Math.min(1, ((q.y - y0) / H - 0.3) / 0.7));
        // (To nothing at its hem, which is gathered onto the underskirt's hem and must meet it: short of that, the hem
        // stood 9 to 10 cm off the hem it is sewn to, All round quality 2026-11-04.)
        const off = puffCm * Math.sin(Math.PI * Math.pow(t, 0.8) * (knob('__balHem') ?? 1));
        const I = (p.base + i) * 3;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        res[I] *= (rho + off) / rho;
        res[I + 2] *= (rho + off) / rho;
      });
      // (Its hem then set back on the underskirt's hem, the cloth within 8 cm of it eased with it: the coarse sim leaves
      // the seam 2 to 3 cm open at the sides, where the outer's fullness bunches.)
      seatOn(p, 'balloon', 8);
    }
  }
}

// A gathered skirt sewn to a seam dropped to the hip stood out from the body just below the seam far more at the front
// than round the sides and back: 4 to 8 cm off at the centre front against 1.5 to 2 behind, a shelf over the tummy and
// the front hips (the blush drop waist dress, Dec 11). The gathers are spread evenly along the seam, so worn they stand
// out about evenly all round. Below the seam, each height's cloth is drawn in round the body to no further off than its
// own sides and back stand there (the middle of its spread round the body), and a little over for the gathers' own
// play, fading out further down, where the skirt is free to swing. (The seam itself stays where it was sewn.)
export function evenGatheredTop({ extra, B, res, sp }: Pick<DrapeState, 'extra' | 'B' | 'res' | 'sp'>, gathered: (p: Panel) => boolean, mirror?: Float64Array) {
  // (Not over an underskirt or lining: drawn in, the skirt would pass inside it.)
  if (!extra.drop || extra.drop < (knob('__evenTopFrom') ?? 6) || extra.under?.length || knob('__noEvenTop')) return;
  const sk = B.panels.filter((p) => !p.hidden && gathered(p) && p.mesh.runs.waist?.length);
  if (!sk.length) return;
  const ROW = 2;
  const ROWS = Math.ceil((knob('__evenTopTo') ?? 30) / ROW) + 1;
  const BINS = 12;
  const offOf = (at: Float64Array, I: number) => Math.hypot(at[I], at[I + 2]) - sp.bodyR(Math.atan2(at[I], at[I + 2]), at[I + 1]);
  const binOf = (at: Float64Array, I: number) => Math.min(BINS - 1, Math.floor((Math.atan2(Math.abs(at[I]), at[I + 2]) / Math.PI) * BINS));
  // How far below its own seam each point hangs, the seam's height read round the body (a seam lower at the front than
  // at the sides is kept sewn there too).
  const seamAt = new Array<number>(BINS).fill(Infinity);
  for (const p of sk)
    for (const i of p.mesh.runs.waist!.flat()) {
      const I = (p.base + i) * 3;
      const b = binOf(res, I);
      seamAt[b] = Math.min(seamAt[b], res[I + 1]);
    }
  const known = seamAt.filter((c) => c < Infinity);
  if (!known.length) return;
  const highest = Math.min(...known);
  for (let b = 0; b < BINS; b++) if (seamAt[b] === Infinity) seamAt[b] = highest;
  const below = (at: Float64Array, I: number) => at[I + 1] - seamAt[binOf(at, I)];
  // The furthest cloth off the body in each height's row and each side of the body, then the middle of those round it.
  const ridge = Array.from({ length: ROWS }, () => new Array<number>(BINS).fill(-Infinity));
  for (const p of sk)
    for (let i = 0; i < p.mesh.pts.length; i++) {
      const I = (p.base + i) * 3;
      const r = Math.round(below(res, I) / ROW);
      if (r < 0 || r >= ROWS) continue;
      const b = binOf(res, I);
      ridge[r][b] = Math.max(ridge[r][b], offOf(res, I));
    }
  const mid = ridge.map((row) => {
    const seen = row.filter((v) => v > -Infinity).sort((a, b) => a - b);
    return seen.length >= BINS / 2 ? seen[Math.floor(seen.length / 2)] : Infinity;
  });
  const play = knob('__evenTopPlay') ?? 0.5;
  const full = knob('__evenTopFull') ?? 15;
  const to = knob('__evenTopTo') ?? 30;
  const smooth = (u: number) => u * u * (3 - 2 * u);
  // (In from nothing at the seam over its first 3 cm, so the seam stays sewn; out from 15 cm below it to 30.)
  const weight = (d: number) => Math.min(smooth(Math.min(1, Math.max(0, d / 3))), smooth(Math.min(1, Math.max(0, (to - d) / (to - full)))));
  // Each row and side's share of its standing off kept, so its folds come in whole, their ridges and hollows alike
  // (drawn in to a cap alone, the ridges were pressed in past the hollows and the cloth went through itself).
  // (Never below nothing: a row whose middle lies on the body keeps its cloth on it, not pressed inside.)
  const keep = ridge.map((row, r) => row.map((v) => (v > 0 && Number.isFinite(mid[r]) && v > mid[r] + play ? Math.max(0, mid[r] + play) / v : 1)));
  const keepAt = (d: number, a: number) => {
    const u = Math.min(ROWS - 1, Math.max(0, d / ROW));
    const r0 = Math.floor(u);
    const r1 = Math.min(ROWS - 1, r0 + 1);
    const v = Math.min(BINS - 1, Math.max(0, (a / Math.PI) * BINS - 0.5));
    const b0 = Math.floor(v);
    const b1 = Math.min(BINS - 1, b0 + 1);
    const at = (r: number) => keep[r][b0] + (keep[r][b1] - keep[r][b0]) * (v - b0);
    return at(r0) + (at(r1) - at(r0)) * (u - r0);
  };
  for (const at of mirror ? [res, mirror] : [res])
    for (const p of sk)
      for (let i = 0; i < p.mesh.pts.length; i++) {
        const I = (p.base + i) * 3;
        const d = below(at, I);
        const w = weight(d);
        if (w <= 0) continue;
        const off = offOf(at, I);
        if (off <= 0) continue;
        const f = 1 - (1 - keepAt(d, Math.atan2(Math.abs(at[I]), at[I + 2]))) * w;
        if (f >= 1) continue;
        const rho = Math.hypot(at[I], at[I + 2]) || 1e-9;
        const k = (rho - off * (1 - f)) / rho;
        at[I] *= k;
        at[I + 2] *= k;
      }
}

// A gathered skirt cut on the fold runs smooth over its centre. The sim leaves the cloth meeting its mirror at an angle
// there, in a groove down from the seam and a ridge or groove on down to the hem, which drew as a puckered line straight
// down the centre front (an ivory drop waist dress, Dec 11). The cloth within a few cm of the fold is laid on a curve
// that leaves the fold square to it, meeting the cloth further out at its own height and slope, so the two halves join
// with no crease and the folds either side keep their depth.
export function roundFoldCentre({ B, res }: Pick<DrapeState, 'B' | 'res'>, gathered: (p: Panel) => boolean, mirror?: Float64Array) {
  if (knob('__noFoldRound')) return;
  const U = knob('__foldRoundU') ?? 2.5;
  // (The curve laid in full to U, then eased out to the cloth as it lies over the next EASE cm, where it is read from.)
  const EASE = 0.8;
  const E = U + EASE;
  const smooth = (u: number) => u * u * (3 - 2 * u);
  for (const p of B.panels) {
    if (p.hidden || !gathered(p) || !p.mesh.runs.fold?.length) continue;
    const pts = p.mesh.pts;
    const fx = p.mesh.runs.fold.flat().map((i) => pts[i].x);
    // (Only a straight fold, as a gathered skirt's is: the cloth's distance from it read across the cut.)
    if (Math.max(...fx) - Math.min(...fx) > 0.5) continue;
    const x0 = fx.reduce((s, x) => s + x, 0) / fx.length;
    const uOf = (i: number) => Math.abs(pts[i].x - x0);
    const top = Math.min(...pts.map((q) => q.y));
    const near = pts.map((_, i) => i).filter((i) => uOf(i) < E);
    // (Read from the cloth just past the band only, not the crease inside it.)
    const out = pts.map((_, i) => i).filter((i) => uOf(i) >= E && uOf(i) < E + 1.5);
    for (const at of mirror ? [res, mirror] : [res]) {
      const z = near.map((i) => {
        // The cloth just beyond the band: its height and slope across the cut there, read from a plane through the
        // points round it (weighted to those nearest in height).
        let s0 = 0, s1 = 0, s2 = 0, s11 = 0, s12 = 0, s22 = 0, t0 = 0, t1 = 0, t2 = 0;
        for (const j of out) {
          const dy = pts[j].y - pts[i].y;
          if (Math.abs(dy) > 1.5) continue;
          const w = 1 - Math.abs(dy) / 1.5;
          const a = uOf(j) - E,
            zj = at[(p.base + j) * 3 + 2];
          s0 += w; s1 += w * a; s2 += w * dy; s11 += w * a * a; s12 += w * a * dy; s22 += w * dy * dy;
          t0 += w * zj; t1 += w * a * zj; t2 += w * dy * zj;
        }
        if (s0 < 1) return NaN;
        // (Three unknowns: the height at the band's edge, its slope across and its slope down; Cramer's rule.)
        const det = s0 * (s11 * s22 - s12 * s12) - s1 * (s1 * s22 - s12 * s2) + s2 * (s1 * s12 - s11 * s2);
        if (Math.abs(det) < 1e-9) return NaN;
        const zU = (t0 * (s11 * s22 - s12 * s12) - s1 * (t1 * s22 - s12 * t2) + s2 * (t1 * s12 - s11 * t2)) / det;
        const slope = (s0 * (t1 * s22 - s12 * t2) - t0 * (s1 * s22 - s12 * s2) + s2 * (s1 * t2 - t1 * s2)) / det;
        // Level at the fold, rising (or falling) to meet the cloth beyond at its own slope.
        const u = uOf(i);
        return zU + (slope * (u * u - E * E)) / (2 * E);
      });
      near.forEach((i, k) => {
        if (!Number.isFinite(z[k])) return;
        // (In from nothing at the seam over 3 cm, so the seam stays where it was sewn; and out to nothing at the band's
        // edge, so it meets the cloth beyond with no step.)
        const w = smooth(Math.min(1, Math.max(0, (pts[i].y - top) / 3))) * smooth(Math.min(1, (E - uOf(i)) / EASE));
        const I = (p.base + i) * 3 + 2;
        at[I] += (z[k] - at[I]) * w;
      });
    }
  }
}
