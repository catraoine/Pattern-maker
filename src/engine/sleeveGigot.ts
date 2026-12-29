// The gigot, or leg-of-mutton sleeve (Cat, Dec 25 2026: "get inspired by history", sleeves first). Worn huge in the
// 1830s and again in the mid 1890s: the head stands up wide and gathered over the shoulder, and the sleeve narrows to
// fit close from the elbow to the wrist, like a leg of lamb. It is drafted as a puff's raised, gathered crown on a
// fitted sleeve's forearm: the underseams run in from the wide bicep to a fitted elbow, then on to the wrist. Kept apart
// from sleeve.ts, which drafts the crown and calls these for the widths.
import type { SleeveFullness } from './sleeve';
import { P, add, len, mul, sub } from './geometry';

/** The head's round as a multiple of the arm and its ease, by fullness, when no volume is set. Soft is the restrained
 *  1890s day sleeve; full is about twice the arm, the height of the fashion in 1895. */
const GIGOT_VOLUME: Record<SleeveFullness, number> = { soft: 1.6, full: 2 };

/** The most a gigot's or puff's head may be widened by a set volume: Runway on the From history dial goes past
 *  anything worn, but no further than the armhole can still be gathered into evenly. */
export const MAX_VOLUME = 3;

/** The head's round as a multiple of the arm and its ease: a volume set on the From history dial (eraDetails.ts), or the
 *  fullness's own. */
export const gigotVolume = (fullness: SleeveFullness | undefined, volume?: number) => (volume ? Math.min(MAX_VOLUME, Math.max(1.2, volume)) : GIGOT_VOLUME[fullness ?? 'soft']);

/** How much higher the crown stands than a plain sleeve's, in cm, for a head `volume` times the arm: the wider the
 *  head, the more of its fullness goes up over the shoulder rather than out. */
export const gigotRaise = (volume: number) => 4 + (volume - 1) * 7;

/** A puff's own head, with no volume set: 1.3 times the arm, its crown 4 cm above a plain one's. */
const PUFF = { volume: 1.3, raise: 4 };

/** How much higher a puff's crown stands for a head `volume` times the arm. Below its own head (Subtle on the From
 *  history dial) it comes down in step with the width: on the gigot's line a 1.2 head stood 5.4 cm up, taller than the
 *  period puff it was meant to tone down. From its own head up it follows the gigot's line, as Runway does. */
export const puffRaise = (volume: number) => (volume < PUFF.volume ? (PUFF.raise * (volume - 1)) / (PUFF.volume - 1) : gigotRaise(volume));

/** A gigot's crown can stand this much taller than the armhole is deep (a plain crown stops at 0.95 of it): an 1890s gigot head stood well above the shoulder. */
export const GIGOT_CROWN_MAX = 1.8;

/** Round the fitted forearm at the elbow, as a share of the arm and its ease: close, but with room to bend. */
export const GIGOT_ELBOW = 0.88;

/** The hem of a gigot: a long one closes at the wrist as a fitted sleeve does, with a vent for the hand; a
 *  three-quarter one ends below the elbow, close but wide enough for the hand. */
export const gigotHem = (length: 'three_quarter' | 'long', elbow: number, wrist: number, hand: number) => (length === 'long' ? Math.max(wrist + 6, 20) : Math.max(elbow * 0.94, hand + 2));

/** Where a gigot's underseam rounds its elbow (Dec 29, open findings ED4): from `a`, part way down from the underarm `U`
 *  to the elbow `E`, in a curve to `b`, part way on toward the hem `W`, so the head runs into the forearm without a
 *  corner. Each underseam is rounded alike, so the two still sew together. */
export function gigotBend(U: P, E: P, W: P): { a: P; c1: P; c2: P; b: P } {
  const up = sub(U, E);
  const down = sub(W, E);
  // (The bend reaches 6 cm each way, or less on a short run: a third of the way up to the underarm, a third down.)
  const a = add(E, mul(up, Math.min(6, len(up) / 3) / (len(up) || 1)));
  const b = add(E, mul(down, Math.min(6, len(down) / 3) / (len(down) || 1)));
  return { a, c1: add(a, mul(sub(E, a), 0.55)), c2: add(b, mul(sub(E, b), 0.55)), b };
}
