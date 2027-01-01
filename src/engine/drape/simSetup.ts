// How the sim is set up to settle the cloth, by drape() in garment.ts: a fold bent round rather than flat, a skirt kept
// from passing through itself, a fluid cloth falling into its folds, a soft one seeded with waves. Moved out of
// garment.ts unchanged when that file was split (Dec 2026).
import { knob } from './knob';
import { droppedFlareCut, selfGap } from './skirtApart';
import { GATHER_SELF_EVERY, fullCircle, TAU } from './drapeConsts';
import type { DrapeState } from './drapeState';
import { lightenTrouserLegs } from './trouserPull';

// A flared peplum (or a hem's flounce) cut on the fold: the cloth beside the fold bends on round it rather than folding back flat
// against its other half (which left a knife-edge keel down the centre front).
export function bendRoundFold({ B, input }: Pick<DrapeState, 'B' | 'input'>) {
  if (!knob('__noMirror')) {
    const ids: number[] = [];
    const mr: number[] = [];
    for (const p of B.panels) {
      if (p.hidden || !(/^Peplum/.test(p.pc.name) || (/peplum/.test(p.role) && /ruffle|flounce/i.test(p.pc.name))) || !p.mesh.runs.fold?.length || p.mesh.runs.opening?.length) continue;
      p.mesh.pts.forEach((q, i) => {
        if (q.x > 0.05 && q.x < 3 && !p.turned[i]) {
          ids.push(p.base + i);
          mr.push(2 * q.x);
        }
      });
    }
    if (ids.length) input.mirror = { ids: Int32Array.from(ids), rest: Float64Array.from(mr), k: knob('__mk') ?? 0.5 };
  }
}

// A skirt's cloth is kept from passing through itself (sim.ts `self`).
export function keepSkirtApart({ seams, B, extra, o, input }: Pick<DrapeState, 'seams' | 'B' | 'extra' | 'o' | 'input'>) {
  if (!knob('__noSelf')) {
    const ids: number[] = [];
    const u: number[] = [];
    const v: number[] = [];
    const piece: number[] = [];
    const sewnAt = new Set<number>();
    for (const { i, j, k } of seams) sewnAt.add(i).add(j).add(k);
    let flare = 0;
    let anyGathered = false;
    B.panels.forEach((p, n) => {
      // (Not a pleated skirt's, whose pressed folds lie on each other, nor a balloon's, gathered onto its underskirt.)
      if (p.hidden || !/^Skirt/.test(p.pc.name) || !/peplum/.test(p.role) || p.mesh.runs.pleat?.length || p.pc.meta.pleatFolds || p.mesh.runs.balloon?.length) return;
      // (Only a skirt that flares out from its waist, a circle's or a trumpet's: its hem a quarter as long again as its waist
      // or more; or a gathered one, whose fullness is in its waist. A straighter skirt's cloth hangs apart on its own. At
      // half as long again, trumpet and gathered skirts were left out and folded through themselves, 2026-11-07.)
      const runLen = (tag: string) => (p.mesh.runs[tag] ?? []).reduce((sum, r) => sum + r.slice(1).reduce((a, m, k) => a + Math.hypot(p.mesh.pts[m].x - p.mesh.pts[r[k]].x, p.mesh.pts[m].y - p.mesh.pts[r[k]].y), 0), 0);
      const gathered = ((p.pc.meta.gathered as number | undefined) ?? 1) > 1.05 && !knob('__noSelfGather');
      // (Under a waist seam dropped onto the hip, a higher bar: skirtApart.ts.)
      if (!gathered && runLen('hem') < (knob('__selfFlare') ?? ((extra.drop ?? 0) > 1 ? droppedFlareCut(o.bendK ?? 0.05) : 1.25)) * runLen('waist')) return;
      // (Only a panel cut with its own waist: one sewn to a yoke has none, and read as a huge flare, 2026-11-08.)
      if (runLen('waist') > 5) flare = Math.max(flare, runLen('hem') / runLen('waist'));
      anyGathered ||= gathered;
      p.mesh.pts.forEach((q, i) => {
        ids.push(p.base + i);
        u.push(q.x);
        v.push(q.y);
        piece.push(n);
      });
    });
    if (ids.length) input.self = { ids: Int32Array.from(ids), u: Float64Array.from(u), v: Float64Array.from(v), piece: Int32Array.from(piece), sewn: Uint8Array.from(ids, (g) => (sewnAt.has(g) ? 1 : 0)), d: selfGap(flare), ...(anyGathered ? { every: GATHER_SELF_EVERY } : {}) };
  }
}

// Trousers settle in fewer steps: laid on their legs they are near where they hang, and left to run the full count the
// cloth below the crotch kept drifting into folds and opened the inside leg (All round quality, 2026-11-07: of 51
// trousers in three cloths, 35 passed at 260 steps and 44 at 60 to 100).
// The cloth's own behaviour (clothCard.ts): a fluid or heavy cloth falls harder into its folds; a knit gives along
// its length.
// (Only a skirt's cloth, or a dress's skirt (at most 1.4 times: a silk cowl's bodice folded into fins under more), and
// never a yoke: pulled harder, the cloth a skirt hangs from (a bodice, a
// yoke) stretched to 4 to 10 times its cut, and a big peplum or a cowl folded into fins, Fabric behaviour 2026-11-07.
// A skirt with a yoke keeps the light pull: its yoke carries the whole skirt.)
export function fallIntoFolds({ o, B, extra, pos, input }: Pick<DrapeState, 'o' | 'B' | 'extra' | 'pos' | 'input'>) {
  if (o.fall && o.fall > 1 && o.fallOn && !knob('__noFall')) {
    const hung = B.panels.filter((p) => (o.fallOn === 'all' || p.role.startsWith('peplum') || p.pc.meta.biasBelow !== undefined) && !p.hidden);
    // (Nor a full circle: see fullCircle.)
    if (hung.length && !fullCircle(extra.skirt) && !B.panels.some((p) => /yoke/i.test(p.pc.name))) {
      const sc = new Float32Array(pos.length / 3).fill(1);
      const fall = knob('__fall') ?? (o.fallOn === 'skirt' ? Math.min(o.fall, knob('__dressFall') ?? 1.4) : extra.trousers ? Math.min(3, o.fall * (knob('__trouserFallX') ?? 5 / 3)) : o.fall);
      // (A bias-cut piece in a fluid cloth hangs twice as hard, up to 3: its weight is what draws it in to cling. In a
      // cotton, pulled harder, the slip's back was drawn 2.5 times its cut.)
      for (const p of hung) {
        // (A bias slip dress hangs so from under the bust down; above it, its straps carry it as any bodice's do.)
        const from = o.fallOn === 'skirt' && !p.role.startsWith('peplum') ? (p.pc.meta.biasBelow as number | undefined) : undefined;
        for (let i = 0; i < p.mesh.pts.length; i++) if (from === undefined || p.mesh.pts[i].y > from) sc[p.base + i] = p.pc.meta.bias ? Math.min(3, fall * (from === undefined ? 2 : knob('__biasDressFall') ?? 1)) : fall;
      }
      input.gScale = sc;
    }
  }
  // (Down a trouser leg, below the crotch, back to the light pull: see trouserPull.ts.)
  if (extra.trousers) lightenTrouserLegs(B.panels, input, pos.length / 3);
}

export function seedSoftFolds({ o, extra, seedAmp, B, sp, pos }: Pick<DrapeState, 'o' | 'extra' | 'seedAmp' | 'B' | 'sp' | 'pos'>) {
  if (o.skirtBend !== undefined && o.skirtBend < 1 && o.fallOn && !extra.trousers && seedAmp > 0 && !fullCircle(extra.skirt) && !B.panels.some((p) => /tier|ruffle/i.test(p.pc.name)) && !knob('__noSeed')) {
    const hung = B.panels.filter((p) => (o.fallOn === 'all' || p.role.startsWith('peplum')) && !p.hidden && !p.pc.meta.bias);
    const lam = knob('__seedLam') ?? 9;
    const top = sp.cOf(0.82);
    let bot = top + 1;
    for (const p of hung) for (let i = 0; i < p.mesh.pts.length; i++) bot = Math.max(bot, pos[(p.base + i) * 3 + 1]);
    const soft = Math.min(1, (1 - o.skirtBend) / 0.4);
    for (const p of hung)
      for (let i = 0; i < p.mesh.pts.length; i++) {
        const I = (p.base + i) * 3;
        const t = Math.min(1, Math.max(0, (pos[I + 1] - top) / (bot - top)));
        if (!t) continue;
        const dx = pos[I];
        const dz = pos[I + 2];
        const r = Math.hypot(dx, dz) || 1;
        const a = Math.atan2(dx, dz) * r;
        const k = 1 + (seedAmp * soft * t * Math.sin((a / lam) * TAU)) / r;
        pos[I] = dx * k;
        pos[I + 2] = dz * k;
      }
  }
}
