import type { DrapedLite } from '../engine/drape/run';
import type { Fall } from '../engine/drape/fall';

// A skirt's spare width hung in folds, for All round. The drape settles a flared or gathered skirt as a smooth cone at
// the full width it was cut, so a circle skirt in silk stood out stiff as a lampshade, with no folds (Cat, Dec 3: "frumpy,
// not chic"). Cloth hangs in toward the body below the waist, as far as its stiffness lets it, and the width it no
// longer spans falls into folds running down to the hem. Drawing only: the pattern, the drape and the fit map are
// untouched.

/** Bins round the half body (centre front to centre back) the body's and the cloth's widths are read in. */
const BINS = 90;
/** Levels from the waist to the hem the body's width is read in. */
const LEVELS = 80;
/** How far down from the waist the cloth has hung in all it will, in cm: a little below the hip. */
const DOWN = 27;
/** How far off the body the cloth stays at the least, past the body's own radius, in cm. */
const CLEAR = 0.6;

/** The drape's points with the skirt hung in and its spare width in folds, or undefined when nothing below the waist
 *  stands off the body. Points are in the drape's cm: x across (the wearer's left half), c down from the waist, z
 *  forward; `bodyR` the body's radius under each point round the same centre. */
export function hangInFolds(d: Pick<DrapedLite, 'panels'>, bodyR: Float32Array, fall: Fall, pos: Float64Array): Float64Array | undefined {
  const n = pos.length / 3;
  // Below the waist, on the body's own pieces: not the sleeves or a collar, and not a pressed pleat, which hangs as
  // pressed.
  const below = new Uint8Array(n);
  for (const p of d.panels) {
    if (p.hidden || p.pleated || p.role === 'sleeve' || p.collar) continue;
    for (let i = 0; i < p.uv.length / 2; i++) if (pos[(p.base + i) * 3 + 1] > 0) below[p.base + i] = 1;
  }
  const ang = (i: number) => Math.atan2(Math.abs(pos[i * 3]), pos[i * 3 + 2]);
  const rad = (i: number) => Math.hypot(pos[i * 3], pos[i * 3 + 2]);
  const bin = (a: number) => Math.min(BINS - 1, Math.floor((a / Math.PI) * BINS));
  let hemC = 0;
  for (let i = 0; i < n; i++) if (below[i]) hemC = Math.max(hemC, pos[i * 3 + 1]);
  if (hemC < DOWN) return undefined;
  // The least the cloth can hang in to at each point: the widest the body has been above it, round that angle (a skirt
  // can't hang in under the hip it passed over), and a little off it.
  const level = (c: number) => Math.min(LEVELS - 1, Math.max(0, Math.floor((c / hemC) * LEVELS)));
  const widest = Array.from({ length: BINS }, () => new Float64Array(LEVELS));
  for (let i = 0; i < n; i++) if (below[i]) { const row = widest[bin(ang(i))], l = level(pos[i * 3 + 1]); row[l] = Math.max(row[l], bodyR[i]); }
  for (const row of widest) for (let l = 1; l < LEVELS; l++) row[l] = Math.max(row[l], row[l - 1]);
  const floorOf = (i: number, r: number) => Math.min(r, widest[bin(ang(i))][level(pos[i * 3 + 1])] + CLEAR);
  // Hung in more the further down, all it will by DOWN.
  const hungR = (i: number, r: number, floor: number) => floor + (r - floor) * (1 - (1 - fall.keep) * Math.min(1, pos[i * 3 + 1] / DOWN) ** 2);
  // The skirt's width at the hem, as hung: what sets how many folds go round it.
  let hemR = 0, hemK = 0;
  for (let i = 0; i < n; i++) {
    if (!below[i] || pos[i * 3 + 1] < hemC - 3) continue;
    const r = rad(i);
    hemR += hungR(i, r, floorOf(i, r));
    hemK++;
  }
  hemR /= hemK || 1;
  // A whole number of folds round the skirt, so they meet at the centre front and back (the mirrored half takes the same
  // angle), and the same number all the way down, so each fold runs to the hem, widening as the skirt does.
  const N = Math.max(6, Math.round((2 * Math.PI * hemR) / fall.wave));
  const out = Float64Array.from(pos);
  let moved = false;
  for (let i = 0; i < n; i++) {
    if (!below[i]) continue;
    const a = ang(i), r = rad(i), c = pos[i * 3 + 1];
    const floor = floorOf(i, r);
    if (r <= floor + 0.2) continue;
    const rt = hungR(i, r, floor);
    // The width it no longer spans goes into the folds. A shallow fold of width w and depth h takes up about
    // (pi h / w)^2 / 4 more than its width, so a spare share s needs h = (2 w / pi) sqrt(s); no deeper than a fold can
    // be and stay a fold. (From the waist the folds grow in as the cloth hangs in.)
    const w = (2 * Math.PI * rt) / N;
    const h = Math.min(w * 0.45, ((2 * w) / Math.PI) * Math.sqrt(Math.max(0, r / rt - 1))) * Math.min(1, c / DOWN);
    const k = (rt + h * 0.5 * (1 + Math.cos(N * a))) / r;
    out[i * 3] = pos[i * 3] * k;
    out[i * 3 + 2] = pos[i * 3 + 2] * k;
    moved = true;
  }
  return moved ? out : undefined;
}
