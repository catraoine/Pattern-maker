// A halter's strap laid round the neck, by drape() in garment.ts after the sim. Its front rises from the centre to the
// neck point and on along the shoulder to the strap end, where its ties are sewn and knotted behind the neck. The ties
// aren't sewn in the drape, so nothing held the strap down: it stood straight up behind the neck as a flap, 8 to 10 cm
// off it, on every halter (silk, cotton, fitted or not; seen first in the How it works film, Dec 25, open findings ED5).
// Tied, the strap lies on the neck: each point near the top of the front is drawn in round the body to lie a cloth's
// thickness off it, fully over the strap and fading out down the front.
import { knob } from './knob';
import type { DrapeState } from './drapeState';

/** How far down the front from its top the strap's hold reaches, in cm: all of it over the strap's own width, none
 *  past `FADE`. */
const STRAP = 2;
const FADE = 12;

export function layHalterStrap({ B, sp, res, thick }: Pick<DrapeState, 'B' | 'sp' | 'res' | 'thick'>) {
  if (knob('__noHalterLay')) return;
  for (const p of B.panels) {
    if (p.hidden || p.role !== 'front' || !p.pc.meta.halter) continue;
    const pts = p.mesh.pts;
    const y0 = Math.min(...pts.map((q) => q.y));
    pts.forEach((q, i) => {
      const [S, F] = [knob('__halterStrap') ?? STRAP, knob('__halterFade') ?? FADE];
      const t = Math.max(0, Math.min(1, 1 - (q.y - y0 - S) / (F - S)));
      if (t <= 0) return;
      const w = t * t * (3 - 2 * t);
      const I = (p.base + i) * 3;
      const [x, c, z] = [res[I], res[I + 1], res[I + 2]];
      const r = Math.hypot(x, z);
      const on = sp.bodyR(Math.atan2(x, z), c) + thick + 0.1;
      if (r <= on || r < 1e-9) return;
      const k = 1 - ((r - on) * w * (knob('__halterK') ?? 1)) / r;
      res[I] = x * k;
      res[I + 2] = z * k;
    });
  }
}
