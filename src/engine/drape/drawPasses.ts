// The last things drape() in garment.ts draws on the settled cloth: new seams drawn across a piece, and the buttons.
// Moved out of garment.ts unchanged when that file was split (Dec 2026).
import { knob } from './knob';
import type { PleatFold } from './drapeTypes';
import { foldAt } from './skirtPrep';
import type { DrapeState } from './drapeState';

export function drawNewSeams({ B, lines }: Pick<DrapeState, 'B' | 'lines'>) {
  for (const p of B.panels) {
    if (p.hidden) continue;
    for (const tag of Object.keys(p.mesh.runs)) for (const r of p.mesh.runs[tag]) lines.push({ kind: tag, ids: r.map((i) => i + p.base) });
    // A new seam drawn across a piece (Draw a line, a new piece sewn back in, round 3): the mesh point nearest each step
    // along it, drawn as a yoke seam.
    for (const ln of p.pc.lines) {
      if (ln.tags[0] !== 'newseam') continue;
      // (Every other step, about the mesh's own spacing, so the line runs on rather than zigzags between rows. A piece
      // cut on the fold and sewn whole has the seam on both halves: the mirrored line is drawn too where the cloth is.)
      const steps = ln.points(1).filter((_, k, all) => k % 2 === 0 || k === all.length - 1);
      for (const flip of [1, -1]) {
        const ids: number[] = [];
        let found = 0;
        for (const q of steps) {
          let best = -1;
          let bd = 1.6;
          p.mesh.pts.forEach((m, i) => {
            const d = Math.hypot(m.x - q.x * flip, m.y - q.y);
            if (d < bd) {
              bd = d;
              best = i;
            }
          });
          if (best >= 0) found++;
          if (best >= 0 && ids[ids.length - 1] !== best + p.base) ids.push(best + p.base);
        }
        if (ids.length > 2 && found >= steps.length * 0.8) lines.push({ kind: 'yoke', ids });
      }
    }
    // A pressed pleat's fold edge, from where it is stitched down to the hem: the point nearest it in each row.
    const folds = p.pc.meta.pleatFolds as PleatFold[] | undefined;
    if (folds) {
      const rows = new Map<number, number[]>();
      p.mesh.pts.forEach((q, i) => {
        if (q.y < folds[0].hip.y - 4) return;
        const k = Math.round(q.y / 3);
        rows.set(k, [...(rows.get(k) ?? []), i]);
      });
      // (In bands 3 cm deep, the one point nearest the fold in each: the mesh is too fine for its rows to line up.)
      const ks = [...rows.keys()].sort((a, b) => a - b);
      for (const f of folds) {
        const ids: number[] = [];
        for (const k of ks) {
          const row = rows.get(k)!;
          // (On the fold's own side, where the cloth stands proudest, so the line shows rather than dips under.)
          const d = (v: number) => {
            const dx = p.mesh.pts[v].x - foldAt(f, p.mesh.pts[v].y);
            return (dx < -0.05 ? 9 : dx) + Math.abs(p.mesh.pts[v].y - k * 3) * 0.3;
          };
          const best = row.reduce((u, v) => (d(v) < d(u) ? v : u));
          const x = foldAt(f, p.mesh.pts[best].y);
          if (Math.abs(p.mesh.pts[best].x - x) < 1.2 && ids[ids.length - 1] !== best + p.base) ids.push(best + p.base);
        }
        if (ids.length > 2) lines.push({ kind: 'pleat', ids });
      }
    }
  }
}

export function placeButtons({ o, f0, buttons, res }: Pick<DrapeState, 'o' | 'f0' | 'buttons' | 'res'>) {
  if (o.buttons && f0) {
    // (A double-breasted front's in its two columns, either side of the centre, where the pattern puts them: all down
    // the centre, it read as a single-breasted jacket with a lapel too wide for it.)
    const cols = o.buttons.x?.length && !knob('__btnCentre') ? o.buttons.x : [0];
    const nearest = (tx: number, ty: number) => {
      let best = -1;
      let bd = Infinity;
      f0.mesh.pts.forEach((q, i) => {
        if (f0.turned[i]) return;
        const dd = Math.hypot(q.x - tx, q.y - ty);
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      });
      return best;
    };
    for (const y of o.buttons.y) for (const cx of cols) {
      const i = nearest(cx, y);
      if (i < 0) continue;
      const I = (f0.base + i) * 3;
      // (Buttoned, its buttonhole lies closed under it, out of sight, so none is drawn.)
      if (cols.length < 2) {
        buttons.push({ at: [0, res[I + 1], res[I + 2] + 0.4], r: o.buttons.r });
        continue;
      }
      // (The column over the extension where the cloth lies as the other side of the centre does, a cloth's thickness
      // out: at the top button, just under the break, the extension rolls out a little with the lapel, and a button
      // placed on it stood out on the front edge, Nov 10.)
      const m = nearest(Math.abs(cx), y);
      const J = (f0.base + Math.max(0, m)) * 3;
      const sideOk = cx > 0 || m < 0 || Math.abs(Math.abs(res[I]) - Math.abs(res[J])) < 1.5;
      buttons.push({ at: sideOk ? [res[I], res[I + 1], res[I + 2] + 0.4] : [-Math.abs(res[J]), res[J + 1], res[J + 2] + f0.thick[m] + 0.5], r: o.buttons.r });
    }
    // (The pair for show above them: each on its own front's side, the one across the centre on the under front where
    // the top front's lapel has turned back off it, so placed as the other side of the centre lies.)
    if (o.buttons.show)
      for (const cx of o.buttons.show.x) {
        const m = nearest(Math.abs(cx), o.buttons.show.y);
        if (m < 0) continue;
        const J = (f0.base + m) * 3;
        buttons.push({ at: [Math.sign(cx) * Math.abs(res[J]), res[J + 1], res[J + 2] + 0.4], r: o.buttons.r });
      }
  }
}
