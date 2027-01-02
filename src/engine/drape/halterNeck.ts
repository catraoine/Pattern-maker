// A halter's strap laid round the neck, by drape() in garment.ts after the sim. Its front rises from the centre to the
// neck point and on along the shoulder to the strap end, where its ties are sewn and knotted behind the neck. The ties
// aren't sewn in the drape, so nothing held the strap down: it stood straight up behind the neck as a flap, 8 to 10 cm
// off it, on every halter (silk, cotton, fitted or not; seen first in the How it works film, Dec 25, open findings ED5).
// Tied, the strap lies on the neck: each point near the top of the front is drawn in round the body to lie a cloth's
// thickness off it, fully over the strap and fading out down the front.
import { knob } from './knob';
import { HALTER } from '../corset';
import type { DrapeState } from './drapeState';

/** How far down the front from its top the strap's hold reaches, in cm: all of it over the strap's own width, none
 *  past `FADE`. */
const STRAP = 2;
const FADE = 12;
/** Where the strap's top lies round the neck, as an angle from the centre front: at the front of the side of the neck.
 *  (Turned right round to the side, the neck edge below it had to stretch to reach: the strap's end and its tie
 *  carry it on round.) */
const SIDE = 1;
/** How far up the neck, from where it meets the shoulder, the tied strap's armhole edge sits, in cm. */
const UP = 2.5;
/** How far below the strap, in cm, its ring round the neck blends back into the front as it lay. */
const RING = 3;
/** How far behind the side of the neck the strap's end stands, as an angle. */
const BACK = 0.35;

export function layHalterStrap({ B, sp, res, thick }: Pick<DrapeState, 'B' | 'sp' | 'res' | 'thick'>) {
  if (knob('__noHalterLay')) return;
  for (const p of B.panels) {
    if (p.hidden || p.role !== 'front' || !p.pc.meta.halter) continue;
    const pts = p.mesh.pts;
    const y0 = Math.min(...pts.map((q) => q.y));
    const [S, F] = [knob('__halterStrap') ?? STRAP, knob('__halterFade') ?? FADE];
    // Untied, the strap also falls forward onto the front of the neck and stands up it as a thin strip. Tied, the
    // ties pull its end round to the side of the neck, where the shoulder meets it: turn the top round the neck to
    // there, all of it over the strap, fading out down the front.
    const top = pts.map((q, i) => (q.y < y0 + S ? (p.base + i) * 3 : -1)).filter((I) => I >= 0);
    const aTop = top.reduce((t, I) => t + Math.atan2(Math.abs(res[I]), res[I + 2]), 0) / Math.max(1, top.length);
    const side = knob('__halterSide') ?? SIDE;
    const rTop = top.reduce((t, I) => t + Math.hypot(res[I], res[I + 2]), 0) / Math.max(1, top.length);
    const turn = top.length ? side - aTop : 0;
    const nx = pts.reduce((b, q) => (q.y < b.y ? q : b), pts[0]).x;
    pts.forEach((q, i) => {
      const t = Math.max(0, Math.min(1, 1 - (q.y - y0 - S) / (F - S)));
      if (t <= 0) return;
      const w = t * t * (3 - 2 * t);
      const I = (p.base + i) * 3;
      if (turn > 0) {
        const [x0, z0] = [res[I], res[I + 2]];
        // Turned by the same distance round, not the same angle, so the wide front below doesn't swing out.
        const r0 = Math.hypot(x0, z0);
        // (Not at the centre front, which stays on the fold: the turn grows from nothing there to all of it by the
        // neck point.)
        const f = Math.max(0, Math.min(1, q.x / Math.max(nx, 1e-9)));
        const a = Math.atan2(Math.abs(x0), z0) + turn * w * f * f * (3 - 2 * f) * Math.min(1, rTop / Math.max(r0, 1e-9));
        res[I] = Math.sign(x0 || 1) * Math.sin(a) * r0;
        res[I + 2] = Math.cos(a) * r0;
      }
      const [x, c, z] = [res[I], res[I + 1], res[I + 2]];
      const r = Math.hypot(x, z);
      const on = sp.bodyR(Math.atan2(x, z), c) + thick + 0.1;
      if (r <= on || r < 1e-9) return;
      const k = 1 - ((r - on) * w * (knob('__halterK') ?? 1)) / r;
      res[I] = x * k;
      res[I + 2] = z * k;
    });
    // The strap's end (where the ties are sewn) runs out along the shoulder in the flat: laid like that it juts up the
    // front of the neck, or out over the shoulder as a wing. Tied, the strap wraps round the neck and its end stands
    // upright just behind the side of the neck, the neck edge on top and the armhole edge just above the shoulder.
    // Lay the strap so: each point as far down the end as it lies along it from the neck point, and as far round
    // toward the front as it lies in from the end, blending back into the front over `RING` below the strap.
    const nk = pts.reduce((b, q) => (q.y < b.y ? q : b), pts[0]);
    const se = pts.filter((q) => q.y < y0 + 1.5).reduce((b, q) => (q.x > b.x ? q : b), nk);
    const L = Math.hypot(se.x - nk.x, se.y - nk.y);
    if (!top.length || L < 1e-6) continue;
    const al = { x: (se.x - nk.x) / L, y: (se.y - nk.y) / L };
    const dn = al.x > 0 ? { x: -al.y, y: al.x } : { x: al.y, y: -al.x };
    // The shoulder starts where the body first widens well past the neck, below the strap's top (y grows down).
    const cTop = top.reduce((t, I) => t + res[I + 1], 0) / top.length;
    const neckR = sp.bodyR(side, cTop);
    let base = cTop;
    while (base < cTop + 10 && sp.bodyR(side, base) < neckR + 2) base += 0.25;
    // (No shoulder within 10 cm below, or the strap's top already on it: the sim left it somewhere unlooked-for, so
    // the end stays within 4 cm of where it settled.)
    // The end is gathered into its tie as it is sewn (HALTER.tieWidth): laid its full width up the neck, it stood
    // above and below the tie as a square tab each side. (Laid into the tie's width, so drawn shorter than it is cut
    // along the end, as the gathered cloth is.)
    const H = Math.min(L, knob('__halterEndH') ?? HALTER.tieWidth);
    const cEnd = Math.min(cTop + 4, Math.max(cTop - 4, base - (knob('__halterUp') ?? UP) - H));
    const aEnd = side + (knob('__halterBack') ?? BACK);
    const ring = knob('__halterRing') ?? RING;
    pts.forEach((q, i) => {
      const t = Math.max(0, Math.min(1, 1 - (q.y - y0 - S) / ring));
      if (t <= 0) return;
      const w = t * t * (3 - 2 * t);
      const I = (p.base + i) * 3;
      const [dx, dy] = [q.x - nk.x, q.y - nk.y];
      const c = cEnd + (Math.max(0, Math.min(L, dx * al.x + dy * al.y)) * H) / L;
      const a = aEnd - Math.max(0, dx * dn.x + dy * dn.y) / (sp.bodyR(side, c) + thick);
      const R = sp.bodyR(a, c) + thick + 0.1;
      const sx = Math.sign(res[I] || 1);
      res[I] += (sx * Math.sin(a) * R - res[I]) * w;
      res[I + 1] += (c - res[I + 1]) * w;
      res[I + 2] += (Math.cos(a) * R - res[I + 2]) * w;
    });
  }
}
