// Pieces laid outside the main torso sewing: trouser legs, and ruffles at a sleeve's or a leg's hem. Moved out of
// garment.ts unchanged when it was split (Dec 2026).
import { P } from '../geometry';
import { Piece } from '../piece';
import type { TrousersDraft } from '../trousers';
import { SimInput } from './sim';
import { Space } from './space';
import { knob } from './knob';
import type { V3, Panel } from './drapeTypes';
import { TAU } from './drapeConsts';
import { ringAt } from './bodyRing';
import { Builder, sew, dartLegs, isShell } from './builder';

/** Trousers: the hips round the body from the centre front and back, each leg round its own leg from the crease. */
export function trouserPanels(sp: Space, B: Builder, seams: SimInput['seams'], d: TrousersDraft, thick: number): SimInput['legs'] {
  const legsM = d as unknown as { crotch?: unknown; kneeCm: number; hemCm: number; lengthCm: number; fullLengthCm?: number };
  // A low (or high) rise is drafted from the line its waistband sits on, that far below (above) the waist: the
  // trousers are hung from there, so the crotch still comes to the body's own.
  const drop = -((d as { riseCm?: number }).riseCm ?? 0);
  const crotchC = drop + Math.max(...d.pieces.filter(isShell).map((pc) => (pc.meta.fork as P | undefined)?.y ?? 26));
  const hipSide = sp.bodyR(Math.PI / 2, crotchC - 4);
  const legX = hipSide * 0.5;
  // Each leg the cloth lies on: a thigh a little over half the hip's half-width round (a thigh is fuller than half a
  // hip; laid on a thinner one the cloth fell in between the legs and creased into fins at a knee-length hem, and a
  // tapered or capri leg tore), tapering to the ankle at the leg's full length whatever the trousers' length. Shorts
  // and a knee length used to end their legs at the hem, tapered to an ankle there, so the cloth fell in on a stick of
  // a thigh.
  const thighR = hipSide * 0.55;
  const legs = { x: legX, c0: crotchC - 2, c1: (legsM.fullLengthCm ?? legsM.lengthCm) + drop, r0: thighR, r1: 3.6 };
  const panels: Panel[] = [];
  // The plain fronts and backs: a slant pocket's cut corner is filled by its facing in the garment, as in the block.
  const block = (d as unknown as { block?: Piece[] }).block;
  for (const pc of (block?.length ? block : d.pieces).filter(isShell)) {
    const back = /back/i.test(pc.name);
    const fork = pc.meta.fork as P;
    const crease = (pc.meta.creaseX as number) ?? fork.x / 2;
    const { pts, tags } = pc.outline.taggedPoints(12);
    const cr = pts.filter((_, i) => tags[i] === 'crotch' || tags[i - 1] === 'crotch').sort((a, b) => a.y - b.y);
    const cfAt = (y: number) => {
      if (!cr.length || y <= cr[0].y) return cr[0]?.x ?? fork.x;
      for (let i = 1; i < cr.length; i++) if (y <= cr[i].y) return cr[i - 1].x + ((cr[i].x - cr[i - 1].x) * (y - cr[i - 1].y)) / (cr[i].y - cr[i - 1].y || 1);
      return fork.x;
    };
    const R = legs.r0 + 2;
    const p = B.add(
      pc,
      back ? 'peplum-back' : 'peplum-front',
      (q) => {
        const c = q.y + drop;
        const hip = ringAt(sp, Math.max(0, cfAt(q.y) - q.x), c, back, 1.5);
        const phi = back ? Math.PI - (crease - q.x) / R : (crease - q.x) / R;
        const leg: V3 = [legX + Math.sin(phi) * R, c, Math.cos(phi) * R];
        const w = Math.max(0, Math.min(1, (q.y - (fork.y - 6)) / 8));
        return [hip[0] * (1 - w) + leg[0] * w, c, hip[2] * (1 - w) + leg[2] * w];
      },
      thick,
    );
    panels.push(p);
  }
  const [f, b] = [panels.filter((p) => p.role === 'peplum-front'), panels.filter((p) => p.role === 'peplum-back')];
  const down = (q: P) => q.y;
  sew(seams, B.chain(f, 'side', down), B.chain(b, 'side', down));
  sew(seams, B.chain(f, 'inseam', down), B.chain(b, 'inseam', down));
  for (const p of panels) for (const [x, y] of dartLegs(p)) sew(seams, x, y);
  // A hem ruffle: one strip round the leg's hem, laid on after the legs have hung (see layLegRuffle).
  const strip = d.pieces.find((pc) => pc.name === 'Hem ruffle');
  if (strip) {
    const xs = strip.outline.points(12).map((q) => q.x);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const r = (d.hemCm ?? 40) / TAU;
    B.add(strip, 'peplum-front', (q) => {
      const a = ((q.x - x0) / (x1 - x0 || 1)) * TAU;
      return [legX + Math.sin(a) * (r + 1), legs.c1 + q.y, Math.cos(a) * (r + 1)];
      // (Meshed finer than the rest, for its folds to be drawn round rather than faceted.)
    }, thick, [], knob('__rufMesh') ?? 0.8);
  }
  return legs;
}

/** A cuff band's round and, for a tie cuff, how far along the strip the band starts (the first tie's length). */
export function bandGeom(band: Piece, L: number): { round: number; tie: number; wrap: number } {
  const round = (band.meta.roundCm as number | undefined) ?? L - 2.5;
  const tie = typeof band.meta.tieCm === 'number' ? (band.meta.tieCm as number) : 0;
  // (The length laid once round the wrist: a tie cuff's band between its ties; a buttoned cuff's whole strip, its
  // underlap spread round with the rest rather than piled on its start.)
  return { round, tie, wrap: tie > 0 ? round : L };
}

/** A sleeve ruffle, laid round the sleeve's hem as it hung: the strip's top edge gathered onto the hem all round,
 *  from the inside of the arm, and the rest falling from it, flaring a little and fluted by its gathers. */
export function laySleeveRuffle(sp: Space, B: Builder, res: Float64Array, strip: Panel, cuff: Panel | undefined): void {
  const sleeves = B.panels.filter((p) => p !== strip && p !== cuff && !p.hidden && p.role === 'sleeve' && p.mesh.runs.hem?.length);
  const hem = sleeves.flatMap((p) => p.mesh.runs.hem!.flat().map((i) => { const I = (p.base + i) * 3; return [res[I], res[I + 1], res[I + 2]] as V3; })).filter((v) => v[0] >= 0);
  if (hem.length < 6) return;
  const arm = sp.arm;
  const ab = [arm.b[0] - arm.a[0], arm.b[1] - arm.a[1], arm.b[2] - arm.a[2]];
  const Lab = Math.hypot(ab[0], ab[1], ab[2]);
  const dn = ab.map((v) => v / Lab);
  const ov0 = [1 - dn[0] * dn[0], -dn[0] * dn[1], -dn[0] * dn[2]];
  const ol = Math.hypot(ov0[0], ov0[1], ov0[2]);
  const ov = ov0.map((v) => v / ol);
  const fv = [dn[1] * ov[2] - dn[2] * ov[1], dn[2] * ov[0] - dn[0] * ov[2], dn[0] * ov[1] - dn[1] * ov[0]];
  if (fv[2] < 0) fv.forEach((_, k) => (fv[k] = -fv[k]));
  // Each hem point about the arm: how far down it, round it (from the inside, toward the body) and out from it.
  const about = (v: V3) => {
    const r = [v[0] - arm.a[0], v[1] - arm.a[1], v[2] - arm.a[2]];
    const u = r[0] * dn[0] + r[1] * dn[1] + r[2] * dn[2];
    const x = r[0] * ov[0] + r[1] * ov[1] + r[2] * ov[2];
    const z = r[0] * fv[0] + r[1] * fv[1] + r[2] * fv[2];
    let a = Math.atan2(z, x) - Math.PI;
    while (a < 0) a += TAU;
    while (a >= TAU) a -= TAU;
    return { a, r: Math.hypot(x, z), u };
  };
  const ring = hem.map(about).sort((p, q) => p.a - q.a);
  const at = (a: number) => {
    const n = ring.length;
    let k = ring.findIndex((q) => q.a >= a);
    if (k < 0) k = n;
    const u = ring[(k - 1 + n) % n];
    const w = ring[k % n];
    const span = (w.a - u.a + TAU) % TAU || TAU;
    const f = Math.min(1, Math.max(0, ((a - u.a + TAU) % TAU) / span));
    return { r: u.r + (w.r - u.r) * f, u: u.u + (w.u - u.u) * f };
  };
  // (The strip is cut across: x across its depth, y along its gathered length.)
  const xs = strip.mesh.pts.map((q) => q.x);
  const ys = strip.mesh.pts.map((q) => q.y);
  const [x0, y0, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...ys)];
  const folds = Math.max(6, Math.round((y1 - y0) / (knob('__rufFold') ?? 9)));
  const flare = knob('__cuffRufFlare') ?? 0.3;
  strip.mesh.pts.forEach((q, i) => {
    const t = (q.y - y0) / (y1 - y0 || 1);
    const a = t * TAU;
    const down = q.x - x0;
    const h = at(a);
    const R = h.r + (knob('__rufTop') ?? 0.5) + down * flare + (0.25 + down * (knob('__rufAmp2') ?? 0.2)) * Math.sin(t * folds * TAU);
    const u = h.u + down * 0.96;
    const I = (strip.base + i) * 3;
    for (let k = 0; k < 3; k++) res[I + k] = arm.a[k] + dn[k] * u + R * (Math.cos(a + Math.PI) * ov[k] + Math.sin(a + Math.PI) * fv[k]);
  });
}

/** A trouser hem ruffle, laid round the leg's hem as it hung: the strip's top edge on the hem all round, from the
 *  inside leg, and the rest falling from it, flaring a little and fluted by its gathers, more toward its edge. */
export function layLegRuffle(B: Builder, res: Float64Array): void {
  const strip = B.panels.find((p) => p.pc.name === 'Hem ruffle' && !p.hidden);
  if (!strip) return;
  const legs = B.panels.filter((p) => p !== strip && !p.hidden && /peplum/.test(p.role) && p.mesh.runs.hem?.length);
  const hem = legs.flatMap((p) => p.mesh.runs.hem!.flat().map((i) => { const I = (p.base + i) * 3; return [res[I], res[I + 1], res[I + 2]] as V3; }));
  if (hem.length < 6) return;
  const cx = hem.reduce((a, v) => a + v[0], 0) / hem.length;
  const cz = hem.reduce((a, v) => a + v[2], 0) / hem.length;
  // Round from the inside leg (toward the body's middle), through the front and back to it again.
  const ang = (v: V3) => { let a = Math.atan2(v[2] - cz, v[0] - cx) - Math.PI; while (a < 0) a += TAU; while (a >= TAU) a -= TAU; return a; };
  const ring = hem.map((v) => ({ a: ang(v), r: Math.hypot(v[0] - cx, v[2] - cz), y: v[1] })).sort((u, v) => u.a - v.a);
  // (Wherever the leg stands out further just above its hem, the ruffle starts out over it, not tucked inside.)
  const NB = 36;
  const hy = hem.reduce((a, v) => a + v[1], 0) / hem.length;
  const binR = new Array<number>(NB).fill(0);
  for (const p of legs)
    p.mesh.pts.forEach((_, i) => {
      const I = (p.base + i) * 3;
      if (res[I + 1] < hy - 4) return;
      const v: V3 = [res[I], res[I + 1], res[I + 2]];
      const k = Math.floor((ang(v) / TAU) * NB) % NB;
      binR[k] = Math.max(binR[k], Math.hypot(v[0] - cx, v[2] - cz));
    });
  for (let it = 0; it < 2; it++) {
    const c = binR.slice();
    for (let k = 0; k < NB; k++) binR[k] = Math.max(c[k], (c[(k + NB - 1) % NB] + c[(k + 1) % NB]) / 2);
  }
  for (let it = 0; it < (knob('__rufBinSm') ?? 6); it++) {
    const c = binR.slice();
    for (let k = 0; k < NB; k++) binR[k] = (c[(k + NB - 1) % NB] + 2 * c[k] + c[(k + 1) % NB]) / 4;
  }
  const at = (a: number) => {
    const n = ring.length;
    let k = ring.findIndex((q) => q.a >= a);
    if (k < 0) k = n;
    const u = ring[(k - 1 + n) % n];
    const w = ring[k % n];
    const span = (w.a - u.a + TAU) % TAU || TAU;
    const f = Math.min(1, Math.max(0, ((a - u.a + TAU) % TAU) / span));
    const fb = (a / TAU) * NB - 0.5;
    const k0 = Math.floor(fb);
    const b = binR[((k0 % NB) + NB) % NB] * (1 - (fb - k0)) + binR[(((k0 + 1) % NB) + NB) % NB] * (fb - k0);
    return { r: Math.max(u.r + (w.r - u.r) * f, b), y: u.y + (w.y - u.y) * f };
  };
  const xs = strip.mesh.pts.map((q) => q.x);
  const ys = strip.mesh.pts.map((q) => q.y);
  const [x0, x1, y0] = [Math.min(...xs), Math.max(...xs), Math.min(...ys)];
  const folds = Math.max(6, Math.round((x1 - x0) / (knob('__rufFold') ?? 9)));
  const flare = knob('__rufFlare') ?? 0.45;
  strip.mesh.pts.forEach((q, i) => {
    const t = (q.x - x0) / (x1 - x0 || 1);
    const a = t * TAU;
    const down = q.y - y0;
    const h = at(a);
    // (Less toward the other leg, so the two don't meet.)
    const fl = flare * (0.7 - 0.3 * Math.cos(a));
    const R = h.r + (knob('__rufTop') ?? 0.5) + down * fl + (0.25 + down * (knob('__rufAmp') ?? 0.2)) * Math.sin(t * folds * TAU);
    const I = (strip.base + i) * 3;
    res[I] = cx + Math.cos(a + Math.PI) * R;
    res[I + 1] = h.y + down * 0.96;
    res[I + 2] = cz + Math.sin(a + Math.PI) * R;
  });
}
