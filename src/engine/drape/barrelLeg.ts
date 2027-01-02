// A barrel leg's swell, seen from the front. The sim sews the leg as a soft tube, and cloth that loose settles round
// below the thigh: on the Chocolate Barrel Trouser the knee, 65 cm round in the cut, hung 19 cm across and 20 deep, no
// wider from the front than the thigh above it, so the leg read nearly straight in All round where the Front drawing and
// CLO's drape of the same pattern (clo-test/sweep-dec23/barrel) bow out to the knee and in to the hem (Jan 1). A barrel
// is cut in a firm twill, and a leg sewn from a front and a back lies wider across, between its two seams, than it is
// deep: so each level of the leg below the thigh is eased from round to that flatter oval, keeping its own length round
// and its inside edge where it hangs, so the swell goes out at the side as the Front drawing shows it.
import type { Draped } from './drapeTypes';
import type { P } from '../geometry';

/** How deep the leg lies for how wide it is across, once it has eased out: CLO's twill barrel at the knee. */
const FLAT = 0.7;
/** Below the fork the leg starts to ease out this far down, in cm: above it the seat holds the cloth's shape. */
const FROM = 6;
const BIN = 1;
/** How many levels each way the ease is smoothed over. */
const SMOOTH = 8;

export function swellBarrelLegs(d: Draped): void {
  const legs = d.panels.filter((p) => !p.hidden && (p.role === 'peplum-front' || p.role === 'peplum-back'));
  const front = legs.find((p) => p.role === 'peplum-front');
  if (!front || legs.length < 2) return;
  const ids: number[] = [];
  for (const p of legs) p.mesh.pts.forEach((_: P, i: number) => ids.push(p.base + i));
  const at = (i: number, k: number) => d.pos[i * 3 + k];
  const ys = ids.map((i) => at(i, 1));
  const top = Math.min(...ys);
  const low = Math.max(...ys);
  const n = Math.ceil((low - top) / BIN) + 1;
  // Each level's extent round the leg as it hangs.
  const rows = Array.from({ length: n }, () => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }));
  ids.forEach((i) => {
    const r = rows[Math.round((at(i, 1) - top) / BIN)];
    r.x0 = Math.min(r.x0, at(i, 0));
    r.x1 = Math.max(r.x1, at(i, 0));
    r.z0 = Math.min(r.z0, at(i, 2));
    r.z1 = Math.max(r.z1, at(i, 2));
  });
  // A level of the cut, at the height its points hang to once sewn (the cloth drops a little under its own weight).
  const hungAt = (cutY: number) => {
    const ys = front.mesh.pts.map((q: P, i: number) => (Math.abs(q.y - cutY) < 1.5 ? at(front.base + i, 1) : NaN)).filter(Number.isFinite);
    return ys.length ? ys.reduce((u: number, v: number) => u + v, 0) / ys.length : undefined;
  };
  const forkY = hungAt((front.pc.meta.fork as P | undefined)?.y ?? 26);
  // The knee, where the pattern marks it (point 7 on the crease).
  const mark = (front.pc.draft?.points as { n: string; at: P }[] | undefined)?.find((q) => q.n === '7')?.at.y;
  const kneeY = mark === undefined ? undefined : hungAt(mark);
  if (forkY === undefined || kneeY === undefined) return;
  const start = forkY + FROM;
  if (kneeY < start + 4) return;
  // Each level's stretch across (from its inside edge) and squeeze front to back, smoothed over a few levels so the
  // outline doesn't step.
  const sx = new Float64Array(n).fill(1);
  const sz = new Float64Array(n).fill(1);
  for (let j = 0; j < n; j++) {
    const r = rows[j];
    const y = top + j * BIN;
    if (y <= start || !(r.x1 > r.x0) || !(r.z1 > r.z0)) continue;
    const t = Math.min(1, (y - start) / (kneeY - start));
    const w = t * t * (3 - 2 * t);
    const a = (r.x1 - r.x0) / 2;
    const b = (r.z1 - r.z0) / 2;
    if (b / a <= FLAT) continue;
    // Round the same (a + b about constant on an oval), eased to the flatter oval.
    const a1 = (a + b) / (1 + FLAT);
    sx[j] = 1 + w * (a1 / a - 1);
    sz[j] = 1 + w * ((FLAT * a1) / b - 1);
  }
  // (Over 8 cm each way: the cut's outside leg runs straight to the knee and straight on to the hem, and eased out the
  // leg showed that corner at the knee.)
  const smooth = (s: Float64Array) => s.map((_, j) => {
    let t = 0;
    let c = 0;
    for (let k = Math.max(0, j - SMOOTH); k <= Math.min(n - 1, j + SMOOTH); k++) {
      const w = SMOOTH + 1 - Math.abs(k - j);
      t += s[k] * w;
      c += w;
    }
    return t / c;
  });
  const SX = smooth(sx);
  const SZ = smooth(sz);
  const inner = rows.map((r) => r.x0);
  const mid = rows.map((r) => (r.z0 + r.z1) / 2);
  for (const i of ids) {
    const f = (at(i, 1) - top) / BIN;
    const j = Math.min(n - 2, Math.max(0, Math.floor(f)));
    const u = Math.min(1, Math.max(0, f - j));
    const lerp = (s: ArrayLike<number>) => s[j] * (1 - u) + s[j + 1] * u;
    const x0 = Number.isFinite(inner[j + 1]) ? lerp(inner) : inner[j];
    const zc = Number.isFinite(mid[j + 1]) ? lerp(mid) : mid[j];
    if (!Number.isFinite(x0) || !Number.isFinite(zc)) continue;
    d.pos[i * 3] = x0 + (at(i, 0) - x0) * lerp(SX);
    d.pos[i * 3 + 2] = zc + (at(i, 2) - zc) * lerp(SZ);
  }
}
