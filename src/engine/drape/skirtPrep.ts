// Skirt pieces made ready to sew: gathers narrowed, pleats folded closed, godets opened, panels joined, and the creases
// a pressed pleat shows. Moved out of garment.ts unchanged when it was split (Dec 2026).
import { P, Path, p as pt } from '../geometry';
import { Piece } from '../piece';
import { knob } from './knob';
import { goresJoined } from '../skirtTrumpet';
import { boxCreases } from './boxPleats';
import type { PleatFold } from './drapeTypes';
import { SIM_GATHER, shadowW, SHADOW_CORE, FOLD_SHINE } from './drapeConsts';

export function narrowed(pc: Piece): Piece {
  const g = (pc.meta.gathered as number | undefined) ?? 1;
  if (g <= SIM_GATHER || pc.meta.waistRadius || knob("__noNarrow")) return pc;
  const sx = SIM_GATHER / g;
  const o = pc.outline;
  const f = (q: P) => pt(q.x * sx, q.y);
  const m = new Path(f(o.start));
  o.segs.forEach((sg, i: number) => (sg.kind === 'L' ? m.line(f(sg.to), o.tags[i]) : m.curve(f(sg.c1), f(sg.c2), f(sg.to), o.tags[i])));
  m.closed = true;
  return { ...pc, outline: m, lines: [], meta: { ...pc.meta, gathered: SIM_GATHER, gatherShown: g, simScale: sx } };
}

/** Where a closed outline crosses the level y: its leftmost and rightmost x there. */
function spanOf(pts: P[], y: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
    const x = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  return [lo, hi];
}

/** The level of the side seam's foot on an outline's points: the lowest point of its side edge (none: -Infinity). */
function seamFoot(pts: P[], tags: string[]): number {
  return Math.max(...pts.filter((_, i) => tags[i] === 'side' || tags[(i + pts.length - 1) % pts.length] === 'side').map((q) => q.y), -Infinity);
}

/** Where a skirt piece's side seam is across the piece at a level. Below the seam's foot the outline is only its hem
 *  curve, and the seam is taken to be where its foot is: a hem that runs nearly flat to the centre (hemLift.ts) crosses
 *  the level of a pleat's hem end right beside the pleat, every pleat then read as sitting on the side seam, and none
 *  was drawn in the All round view (Dec 23). */
export function sideSeamAt(pc: Piece): (y: number) => number {
  const { pts, tags } = pc.outline.taggedPoints(12);
  const foot = seamFoot(pts, tags);
  return (y) => spanOf(pts, Number.isFinite(foot) ? Math.min(y, foot - 0.2) : y)[1];
}

/** Where a pleated piece's mesh is cut so its edges run straight down each fold (and, on a knife pleat, down the
 *  edge of the shadow under it), so the fold's step and its shadow are crisp lines, not the mesh's stagger. */
export function creasesOf(pc: Piece): [P, P][] {
  const folds = pc.meta.pleatFolds as PleatFold[] | undefined;
  if (!folds || folds.length < 2) return [];
  // (An inverted pleat: only the fold edge down the V; its first fold is the centre line itself.)
  if (pc.meta.pleatKind === 'inverted') return [[folds[1].hip, folds[1].hem]];
  // (Box pleats: the meeting lines, the V each opens to below the hip, and the lit fold edges beside it, boxPleats.ts.)
  if (pc.meta.pleatKind === 'box' && !knob('__oldBox')) {
    return boxCreases(folds, sideSeamAt(pc));
  }
  const out: [P, P][] = folds.map((f) => [f.hip, f.hem]);
  if (pc.meta.pleatKind !== 'box') {
    const w = shadowW(folds[1].hip.x - folds[0].hip.x);
    // (Two lines: the shadow deepens from the outer one to the inner, and is darkest from there to the fold.)
    for (const f of folds) for (const v of [w, SHADOW_CORE, -FOLD_SHINE]) out.push([pt(f.hip.x - v, f.hip.y), pt(f.hem.x - v, f.hem.y)]);
  }
  return out;
}

/** Where pleat fold k lies across the worn skirt at the level y (straight from the hip down, in to the waist above). */
export function foldAt(f: PleatFold, y: number): number {
  if (y <= f.hip.y) return f.top.x + ((f.hip.x - f.top.x) * (y - f.top.y)) / (f.hip.y - f.top.y || 1);
  return f.hip.x + ((f.hem.x - f.hip.x) * (y - f.hip.y)) / (f.hem.y - f.hip.y || 1);
}

/** A pleated skirt piece as it is worn: its pleats pressed closed, so the underlay each is spread by folds away
 *  under the face. The sim hangs the piece at that width (the spread piece would stand out round the body as one
 *  open sheet); the folds are laid on for drawing. */
function pleatClosed(pc: Piece, folds: PleatFold[], kind: string): Piece {
  if (folds.length < 2) return pc;
  const { pts, tags } = pc.outline.taggedPoints(12);
  // The side seam's foot: below it the piece is only its hem curve, as wide at each level as the curve itself, and
  // closed against that width the whole curve was squashed onto the side seam's line. A low-rise skirt's front and back
  // hems now differ by 2 cm at the centre (hemLift.ts), so their squashed curves ended 1.7 cm apart at the seam (Dec 22).
  // Below the foot the hem keeps its shape, closed by the width at the foot.
  const foot = seamFoot(pts, tags);
  const last = folds[folds.length - 1];
  const prev = folds[folds.length - 2];
  const wornAt = (y: number) => foldAt(last, y) + (foldAt(last, y) - foldAt(prev, y)) / 2;
  const f = (q: P) => {
    const [, hi] = spanOf(pts, Math.min(Math.max(q.y, folds[0].top.y + 0.2), folds[0].hem.y - 0.2, Number.isFinite(foot) ? foot - 0.2 : Infinity));
    return pt(q.x * Math.min(1, wornAt(q.y) / (hi > 0 ? hi : 1)), q.y);
  };
  const o = pc.outline;
  const m = new Path(f(o.start));
  o.segs.forEach((sg, i) => (sg.kind === 'L' ? m.line(f(sg.to), o.tags[i]) : m.curve(f(sg.c1), f(sg.c2), f(sg.to), o.tags[i])));
  m.closed = true;
  return { ...pc, outline: m, lines: [], meta: { ...pc.meta, pleatFolds: folds, pleatKind: kind } };
}

/** An inverted pleat's piece as worn: its two folds meet at the centre, stitched closed to the hip (the back's from
 *  where its pleat starts, below the zip), and part below it into a narrow V to the hem with the underlay in shadow.
 *  The extension behind the pleat is left off (it lies hidden behind the face, and sewn open it hung as a wide open
 *  sheet with a gaping V down the centre, All round quality 2026-11-04): the face is draped as cut, and the pleat
 *  drawn on it as a crisp fold edge down the V with the cloth inside it set in and darkened. */
function invertedClosed(pc: Piece, inv: { depth: number; backFrom?: number }): Piece {
  const { pts, tags } = pc.outline.taggedPoints(12);
  const top = Math.min(...pts.map((q) => q.y));
  const hem = Math.max(...pts.map((q) => q.y));
  const hipY = /back/i.test(pc.name) && inv.backFrom !== undefined ? top + inv.backFrom : pc.balance?.find((b) => b.label === 'HIP LINE')?.pts[0].y ?? top + 20;
  const out: P[] = [];
  const outTags: string[] = [];
  pts.forEach((q, i) => {
    const r = pt(Math.max(0, q.x), q.y);
    if (out.length && Math.abs(out[out.length - 1].x - r.x) < 1e-6 && Math.abs(out[out.length - 1].y - r.y) < 1e-6) return;
    out.push(r);
    outTags.push(q.x < -1e-6 || pts[(i + 1) % pts.length].x < -1e-6 ? 'fold' : tags[i]);
  });
  const path = new Path(out[0]);
  for (let i = 1; i < out.length; i++) path.line(out[i], outTags[i - 1]);
  path.line(out[0], outTags[out.length - 1]);
  path.closed = true;
  const open = Math.min(inv.depth, knob('__invOpen') ?? 2.5);
  const folds: PleatFold[] = [
    { top: pt(0, top), hip: pt(0, hipY), hem: pt(0, hem) },
    { top: pt(0, top), hip: pt(0, hipY), hem: pt(open, hem) },
  ];
  return { ...pc, outline: path, lines: [], meta: { ...pc.meta, pleatFolds: folds, pleatKind: 'inverted' } };
}

/** A pleated skirt too wide for one width of cloth is cut in two each side, a side panel seamed on inside a pleat
 *  where it never shows. Hung, each side is joined back into the one piece it was drafted as, so its pleats close up as
 *  one (closed and hung apart, the side panels closed against their own width alone and hung as loose flaps at the
 *  sides; Cat's SS27 vest set's pleated skirt, 2026-11-07). */
function joinPanels(pieces: Piece[]): Piece[] {
  if (knob('__splitPanels')) return pieces;
  const out: Piece[] = [];
  const used = new Set<Piece>();
  for (const pc of pieces) {
    if (used.has(pc)) continue;
    const side = /side/i.test(pc.name) ? undefined : pieces.find((o) => o !== pc && !used.has(o) && /side/i.test(o.name) && /back/i.test(o.name) === /back/i.test(pc.name) && o.outline.tags.includes('panel'));
    if (!side || !pc.outline.tags.includes('panel')) {
      out.push(pc);
      continue;
    }
    // (Each outline walked from the end of its panel seam round to its start, the two walks laid end to end.)
    const walk = (p: Piece) => {
      const { pts, tags } = p.outline.taggedPoints(12);
      const n = pts.length;
      const on = (i: number) => tags[((i % n) + n) % n] === 'panel';
      let end = 0;
      while (end < n && !(on(end - 1) && !on(end))) end++;
      const path: { q: P; tag: string }[] = [];
      for (let k = 0; k < n; k++) {
        const i = (end + k) % n;
        path.push({ q: pts[i], tag: tags[i] });
        if (on(i)) break;
      }
      return path;
    };
    const a = walk(pc);
    const b = walk(side);
    const all = [...a, ...b];
    const m = new Path(all[0].q);
    for (let i = 1; i < all.length; i++) m.line(all[i].q, all[i - 1].tag === 'panel' ? 'pleat' : all[i - 1].tag);
    m.line(all[0].q, all[all.length - 1].tag === 'panel' ? 'pleat' : all[all.length - 1].tag);
    m.closed = true;
    used.add(side);
    out.push({ ...pc, outline: m });
  }
  return out;
}

/** The skirt pieces to hang: pleated ones closed as worn. */
export function hungSkirt(given: Piece[], vol?: { kind?: string; folds?: PleatFold[][]; godets?: { hemWidth: number; inSeams: boolean }; inverted?: { depth: number; backFrom?: number } }, size?: { hip?: number; hem?: number }): Piece[] {
  const pieces = goresJoined(given, godetsOpened);
  if (vol?.kind === 'godets' && vol.godets && !knob('__looseGodets')) return pieces.filter((pc) => !pc.meta.godet).map((pc) => godetsOpened(pc, vol.godets!));
  if (vol?.kind === 'inverted' && vol.inverted && !knob('__openPleats')) return pieces.map((pc) => (pc.meta.pleats === 'inverted' && pc.outline.taggedPoints(4).pts.some((q) => q.x < -1e-6) ? invertedClosed(pc, vol.inverted!) : pc));
  if (!vol?.folds?.length || (vol.kind !== 'knife' && vol.kind !== 'box') || knob('__openPleats')) return pieces;
  return joinPanels(pieces).map((pc) => (pc.meta.pleats ? pleatClosed(pc, wornFolds(vol.folds![/back/i.test(pc.name) ? 1 : 0] ?? vol.folds![0], size), vol.kind!) : pc));
}

/** A flared skirt's folds as worn, spread round the hip and out to the hem as its own finished hip and hem need:
 *  pressed closed as drafted, an A-line's pleats lie round less than its hip and hem, and hang straight down from the
 *  hip; worn, they open out below it, more toward the hem. Each fold is moved out in proportion. */
function wornFolds(folds: PleatFold[], size?: { hip?: number; hem?: number }): PleatFold[] {
  // (Only a flared skirt's: a straight one's pleats hang from the hip as drafted.)
  if (folds.length < 2 || !size?.hip || !((size.hem ?? 0) > size.hip * 1.05) || knob('__oldPleatWorn')) return folds;
  const n = folds.length;
  const reach = (k: 'top' | 'hip' | 'hem') => folds[n - 1][k].x + (folds[n - 1][k].x - folds[n - 2][k].x) / 2;
  const need = { hip: size.hip / 4, hem: Math.max(size.hip, size.hem ?? 0) / 4 };
  const sHip = Math.max(1, need.hip / (reach('hip') || 1));
  const sHem = Math.max(sHip, need.hem / (reach('hem') || 1));
  return folds.map((f) => ({ top: f.top, hip: pt(f.hip.x * sHip, f.hip.y), hem: pt(f.hem.x * sHem, f.hem.y) }));
}

/** A godet skirt's panel as the drape sews it: the godets' fullness is given to the panel itself. Each godet is a
 *  sector set into a slash from its point to the hem; here the panel's cloth beyond each slash is drawn out sideways
 *  by the godet's hem width, by nothing at the point and all of it at the hem, so the hem gains what the godets add
 *  and the skirt flares from the godets' height down, as it does worn. (Sewn as its own triangle, a godet hung loose
 *  below the hem, since its two edges are sewn to one line of the panel the mesh does not cut; All round quality,
 *  2026-11-04.) A side-seam godet gives half its width to each panel it sits between. */
function godetsOpened(pc: Piece, g: { hemWidth: number; inSeams: boolean }): Piece {
  const slashes = pc.meta.slashes as [P, P][] | undefined;
  if (!slashes?.length) return pc;
  const n = slashes.length;
  const shear = (q: P): P => {
    let out = q;
    slashes.forEach(([top, foot], k) => {
      const seam = g.inSeams && k === n - 1;
      const cross = (foot.x - top.x) * (q.y - top.y) - (foot.y - top.y) * (q.x - top.x);
      if (cross > 1e-6) return;
      const t = Math.max(0, Math.min(1, (q.y - top.y) / (foot.y - top.y || 1)));
      if (!t) return;
      // (Drawn out sideways, then kept as far from the godet's point as it was cut, as a sector's hem is from its
      // point: drawn out alone, the cloth beyond the slash was longer from the point to the hem and hung 9 cm lower
      // at the side than at the centre.)
      const R = Math.hypot(out.x - top.x, out.y - top.y);
      const moved = pt(out.x + (seam ? g.hemWidth / 2 : g.hemWidth) * t, out.y);
      const R2 = Math.hypot(moved.x - top.x, moved.y - top.y) || 1;
      out = knob('__godetNoRadius') ? moved : pt(top.x + ((moved.x - top.x) * R) / R2, top.y + ((moved.y - top.y) * R) / R2);
    });
    return out;
  };
  const { pts, tags } = pc.outline.taggedPoints(12);
  const path = new Path(shear(pts[0]));
  for (let i = 0; i < pts.length; i++) path.line(shear(pts[(i + 1) % pts.length]), tags[i]);
  path.closed = true;
  const lines = pc.lines.map((l) => {
    const ps = l.points(12).map(shear);
    const out = new Path(ps[0]);
    for (let i = 1; i < ps.length; i++) out.line(ps[i]);
    return out;
  });
  return { ...pc, outline: path, lines };
}

/** Whether a skirt panel is gathered, and so held to its cut length down its grain in the sim (the blush drop waist
 *  dress, Dec 10: a longer hem that covers the ankle). A gathered skirt's top is drawn in to a fraction of its width,
 *  and the sim's pull let its gathered cloth stretch a sixth to a third longer than it is cut: a maxi hung past the
 *  floor and the view cut its hem off flat, while a straight or A-line skirt stretched only a few per cent. Held down
 *  its grain as a trouser leg is, the skirt hangs its own length. (Only the edges running down the grain are held, so
 *  a woven skirt still gives on the bias. Not a tier: a satin tier held so folded into fins.) Gathered as the waist
 *  seam's passes take it: either its sewn or its shown gathers. Takes a panel, or a skirt piece before it is meshed. */
export function gatheredHeld(p: { role?: string; pc?: Piece } | Piece): boolean {
  const pc = 'pc' in p && p.pc ? p.pc : (p as Piece);
  if ('role' in p && typeof p.role === 'string' && !p.role.startsWith('peplum')) return false;
  // (Not a balloon's outer: sewn to its underskirt at the hem, that seam is what holds its length.)
  if ('mesh' in p && (p as { mesh?: { runs: Record<string, unknown> } }).mesh?.runs.balloon) return false;
  const g = (k: string) => ((pc.meta[k] as number | undefined) ?? 1) > 1.05;
  // (Nor a ruffle, a flounce or an underskirt, which the skirt passes leave to hang as they fall.)
  return (g('gathered') || g('gatherShown')) && !pc.meta.tier && !pc.meta.waistRadius && !/ruffle|flounce|underskirt/i.test(pc.name) && !knob('__noGatherHold') && !knob('__noHold');
}
