// Bell and trumpet sleeves (Cat, Dec 7 2026, from a slash-and-spread drawing of bishop, bell and lantern sleeves; she
// asked for every option on the sheet). A bell is the straight sleeve slashed from the hem up to the crown and spread
// at the hem, the same cut as a flutter, but at elbow length or longer: the crown keeps its length and its ease, and
// the hem swings out. A trumpet keeps close to the arm down to the elbow and flares from there. Both have a soft and
// a full cut, under Sleeve fullness, as the puff and bishop do. Kept apart from sleeve.ts, which draws them.
import { P, add, len, mul, p, sub, unit } from './geometry';
import type { SleeveFullness, SleeveShape } from './sleeve';

type FlaredShape = 'bell' | 'trumpet';

export const isFlared = (shape: SleeveShape): shape is FlaredShape => shape === 'bell' || shape === 'trumpet';

/** Round the hem as a share of the bicep, by fullness. Soft about half as wide again as the arm, full a little over
 *  twice: Cat's drawing spreads the bell to about twice. */
const FLARE_SPREAD: Record<FlaredShape, Record<SleeveFullness, number>> = {
  bell: { soft: 1.6, full: 2.2 },
  trumpet: { soft: 1.6, full: 2.2 },
};

/** A trumpet round the elbow, as a share of the bicep: as a fitted sleeve tapers there, so it follows the arm. */
export const TRUMPET_ELBOW = 0.86;

/** How far above the hem a trumpet's flare starts at the least, in cm: on a short three-quarter sleeve the elbow is
 *  near the hem, and a flare over less than this would read as a frill, not a trumpet. */
export const TRUMPET_FLARE_MIN = 8;

/** The hem a bell or trumpet is cut to, round, for a bicep `w` wide. */
export const flareHem = (shape: FlaredShape, fullness: SleeveFullness | undefined, w: number) => w * FLARE_SPREAD[shape][fullness ?? 'soft'];

/** How far a trumpet's underseam may swing out below the elbow, in radians from straight down. Spread further, over the
 *  short drop of a three-quarter sleeve, the flare stands out sideways like a frill: it gets the fullness this allows. */
const TRUMPET_SWING = 1.1;

/** A trumpet's flare: the sleeve below its elbow line slashed from the hem up to that line and spread, each strip turned
 *  about its top, the strips at the seams most, so every strip keeps its length down to the hem (the sewn sleeve hangs
 *  level) and the hem curves round as the cone it makes. Pulling the underseams straight out to the hem instead left the
 *  middle of the hem far below the sleeve's length (code review, Dec 7). `Eb`, `Ef`: the elbow line's ends, back and
 *  front; `L`: the hem's depth at the middle. Returns the hem from the front underseam to the back one. */
export function trumpetSpread(Eb: P, Ef: P, L: number, hemLength: number): P[] {
  const n = 48;
  const d = L - Ef.y;
  const e = (Ef.x - Eb.x) / 2;
  const mid = (Ef.x + Eb.x) / 2;
  const hemFor = (swing: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const x = Ef.x - ((Ef.x - Eb.x) * i) / n;
      const th = (swing * (x - mid)) / e;
      return p(x + d * Math.sin(th), Ef.y + d * Math.cos(th));
    });
  const lengthOf = (pts: P[]) => pts.slice(1).reduce((s, q, i) => s + len(sub(q, pts[i])), 0);
  let lo = 0;
  let hi = TRUMPET_SWING;
  if (lengthOf(hemFor(hi)) <= hemLength) lo = hi;
  else
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2;
      if (lengthOf(hemFor(m)) < hemLength) lo = m;
      else hi = m;
    }
  const hem = hemFor(lo);
  // The hem leaves each underseam square, so it runs on smoothly round the sewn sleeve.
  const square = (end: P, from: P, next: P) => {
    const t = unit(sub(end, from));
    const nn = p(-t.y, t.x);
    const inward = (next.x - end.x) * nn.x + (next.y - end.y) * nn.y > 0 ? nn : mul(nn, -1);
    return add(end, mul(inward, len(sub(next, end))));
  };
  hem[1] = square(hem[0], Ef, hem[1]);
  hem[n - 1] = square(hem[n], Eb, hem[n - 1]);
  return hem;
}
