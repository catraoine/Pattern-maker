// Bell and trumpet sleeves (Cat, Dec 7 2026, from a slash-and-spread drawing of bishop, bell and lantern sleeves; she
// asked for every option on the sheet). A bell is the straight sleeve slashed from the hem up to the crown and spread
// at the hem, the same cut as a flutter, but at elbow length or longer: the crown keeps its length and its ease, and
// the hem swings out. A trumpet keeps close to the arm down to the elbow and flares from there. Both have a soft and
// a full cut, under Sleeve fullness, as the puff and bishop do. Kept apart from sleeve.ts, which draws them.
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
