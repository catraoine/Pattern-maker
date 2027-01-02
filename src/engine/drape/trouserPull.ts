// Trousers hang by three times the light pull (garment.ts: under the light one a short leg's crotch stayed caught at
// the front and back of the body). Down a whole leg that pull stretched the cloth 15 to 20 cm past its cut length, past
// the form's feet, so every trouser's hem ran off the bottom of All round and a barrel leg's curve in at the hem was
// never seen (bug hunt, Dec 31). The heavier pull is kept round the crotch, where it is needed, and eased back to the
// light pull down the leg below it, and the few cm it still hangs long are drawn back in after it settles.
import type { SimInput } from './sim';
import type { Draped, Panel } from './drapeTypes';
import type { P } from '../geometry';
import { knob } from './knob';

/** How far below the crotch (cm, on the pattern) the leg still hangs by the heavier pull, and over how far it eases. */
const HEAVY_BELOW = 10;
const EASE_OVER = 8;
/** A leg shorter than this below the crotch (cm, on the pattern: shorts, a Bermuda) keeps the heavier pull all the way
 *  down. It never hung far past its cut, and under the light pull a silk Bermuda's short front folded into a fin: All
 *  round fell back to the drawing for the Gold Python Bermuda on the bug hunt walk's petite body (Jan 2). */
const SHORT_LEG = 35;

/** Scales the pull on each trouser leg's cloth below the crotch back to the light pull (`gK` is the heavier pull's
 *  multiple); a cloth's own fall into folds (gScale, clothCard.ts) is kept. */
export function lightenTrouserLegs(panels: Panel[], input: Pick<SimInput, 'gK' | 'gScale'>, n: number): void {
  const gK = input.gK ?? 1;
  if (gK <= 1 || knob('__heavyLegs')) return;
  const sc = input.gScale ?? new Float32Array(n).fill(1);
  for (const p of panels) {
    const fork = p.pc.meta.fork as P | undefined;
    if (!fork || p.hidden || !/peplum/.test(p.role)) continue;
    if (Math.max(...p.mesh.pts.map((q) => q.y)) - fork.y < SHORT_LEG) continue;
    for (let i = 0; i < p.mesh.pts.length; i++) {
      const t = Math.min(1, Math.max(0, (p.mesh.pts[i].y - fork.y - HEAVY_BELOW) / EASE_OVER));
      sc[p.base + i] *= 1 + (1 / gK - 1) * t;
    }
  }
  input.gScale = sc;
}

/** How far below the crotch (cm, on the pattern) the legs are taken back to their cut length from. */
const FROM_BELOW = 10;

/** Down each leg the cloth still hangs a few cm long under the light pull (as a skirt does, 2 to 4 per cent), and on a
 *  full-length leg that is past the form's feet. The sewn legs below the crotch are drawn in so the hem hangs where the
 *  pattern puts it (its length below the waist, `drop` cm lower on a low rise, which is hung from its own band): each
 *  point's height is scaled toward the crotch, the same for every point at one height so the seams stay closed, eased
 *  in over 6 cm at the top. Only ever shorter. */
export function legsToCutLength(d: Pick<Draped, 'panels' | 'pos' | 'posMirror'>, drop = 0): void {
  if (knob('__noLegLength')) return;
  const legs = d.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && p.pc.meta.fork);
  if (!legs.length) return;
  const c = (p: Panel, i: number) => d.pos[(p.base + i) * 3 + 1];
  let c0s = 0, n0 = 0, cut = 0, sewn = 0;
  for (const p of legs) {
    const y0 = (p.pc.meta.fork as P).y + FROM_BELOW;
    const hemY = Math.max(...p.mesh.pts.map((q) => q.y));
    const at0 = p.mesh.pts.flatMap((q, i) => (Math.abs(q.y - y0) < 1 ? [c(p, i)] : []));
    const hem = p.mesh.pts.flatMap((q, i) => (q.y > hemY - 1 ? [c(p, i)] : []));
    if (!at0.length || !hem.length) continue;
    const top = at0.reduce((t, v) => t + v, 0) / at0.length;
    c0s += top;
    n0++;
    cut += hemY + drop - top;
    sewn += hem.reduce((t, v) => t + v, 0) / hem.length - top;
  }
  if (!n0 || sewn <= 0) return;
  const c0 = c0s / n0;
  const k = Math.min(1, Math.max(0.75, cut / sewn));
  if (k >= 1) return;
  for (const arr of [d.pos, d.posMirror]) {
    if (!arr) continue;
    for (let j = 1; j < arr.length; j += 3) {
      const w = Math.min(1, Math.max(0, (arr[j] - (c0 - 6)) / 6));
      if (w > 0) arr[j] = c0 + (arr[j] - c0) * (1 + (k - 1) * w * w * (3 - 2 * w));
    }
  }
}
