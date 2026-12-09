// A boned top's top edge laid on the body after the sim, for the drape (run.ts): kept in its own file, as new garment
// logic is.
import type { Draped } from './garment';
import type { Space } from './space';

/** How far round a standing point the edge is drawn in with it, cm of the cut piece. */
const SPREAD = 4;
/** How far down from the top edge the pull reaches, cm of the cut piece. */
const DEPTH = 6;

/** A strapless or sweetheart top's top edge, boned, laid against the body. The sim holds the edge at the height it is
 *  worn, but not in to the body: where the edge turns a corner at a seam (the side front's top at the princess seam,
 *  the back's at the side seam) its corner stood out from the body as a small point, and the band read as a stiff shell
 *  (weekly eye check 2026-12-09, standing since at least Nov 18). Boning and a grip in the top edge hold it to the body
 *  all round, so each point of the edge that stands off the body by more than the cloth's own thickness is drawn in to
 *  it, and the cloth just below the edge comes with it, fading out over a few cm, so the edge moves as a band. */
export function layBonedEdge(d: Pick<Draped, 'panels' | 'pos' | 'posMirror'>, sp: Space): void {
  for (const pos of [d.pos, ...(d.posMirror ? [d.posMirror] : [])])
    for (const p of d.panels) {
      if (p.hidden || (p.role !== 'front' && p.role !== 'back')) continue;
      const edge = [...new Set((p.mesh.runs.neck ?? []).flat())];
      if (edge.length < 2) continue;
      const pts = p.mesh.pts;
      // Each edge point standing off the body, and how far in it needs to come.
      const out: { k: number; need: number }[] = [];
      for (const k of edge) {
        const I = (p.base + k) * 3;
        const [x, c, z] = [pos[I], pos[I + 1], pos[I + 2]];
        const need = Math.hypot(x, z) - (sp.bodyR(Math.atan2(x, z), c) + p.thick[k] * 1.5);
        if (need > 0.15) out.push({ k, need });
      }
      if (!out.length) continue;
      for (let k = 0; k < pts.length; k++) {
        // How far below the edge this point is: measured to the edge itself, not to the piece's highest point, as a side
        // front's top edge slopes down from the princess seam to the side seam, and its low end is as much the edge.
        let down = Infinity;
        for (const e of edge) down = Math.min(down, Math.hypot(pts[k].x - pts[e].x, pts[k].y - pts[e].y));
        if (down > DEPTH) continue;
        // The pull here: each standing point's own need, falling off round it; the strongest wins, so a point on the
        // edge comes all the way in and the cloth round it follows (an average would leave the worst corner half out).
        let pull = 0;
        for (const s of out) {
          const w = Math.exp(-((pts[k].x - pts[s.k].x) ** 2 + (pts[k].y - pts[s.k].y) ** 2) / (2 * SPREAD * SPREAD));
          pull = Math.max(pull, w * s.need);
        }
        const move = pull * (1 - down / DEPTH);
        const I = (p.base + k) * 3;
        const r = Math.hypot(pos[I], pos[I + 2]);
        if (move < 1e-4 || r < 1e-6) continue;
        // (Never through the body: in to the cloth's own thickness off it at most.)
        const floor = sp.bodyR(Math.atan2(pos[I], pos[I + 2]), pos[I + 1]) + p.thick[k];
        const s = Math.max(floor, r - move) / r;
        pos[I] *= s;
        pos[I + 2] *= s;
      }
    }
}
