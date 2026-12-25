import type { BodiceStyle } from './bodice';
import type { NoSeam, SkirtStyle } from './skirt';
import { BUTTONS_STOP_ABOVE_HEM } from './skirtFront';

/**
 * A shift cut in one that buttons down the centre front, like a loose shirt dress: the shift's front opened from the
 * neck to the hem, buttons on down toward the hem, and the back on the fold with no zip. Only a shift: a sheath is
 * shaped close and wants its zip, and a bias slip has no opening at all (seam test set, Dec 23: the reader read a denim
 * shirt dress and a T-shirt dress right as shifts, and the app could only draw them with a waist seam).
 *
 * It is asked for by name (shiftButtons) as well as by the button closure: before it existed a shift could be saved with
 * a button closure and drafted with its back zip, and that saved pattern must not change under the maker.
 */
export const buttonShiftAllowed = (b: Partial<BodiceStyle>, s: Pick<Partial<SkirtStyle>, 'noSeam' | 'shiftButtons'>) =>
  s.noSeam === 'shift' && !!s.shiftButtons && b.closure === 'front_buttons';

/** Whether a dress cut this way in one can close as asked: a back zip always, buttons only on a shift. */
export const cutInOneCloses = (b: Partial<BodiceStyle>, cut: NoSeam) =>
  b.closure === undefined || b.closure === 'back_zip' || (cut === 'shift' && b.closure === 'front_buttons');

/**
 * Where the last button of a button-front shift may sit, down the centre front: 15 cm above the hem, as on a shirt dress
 * with a waist seam, and never below the knee. A shirt stops 8 cm above its hem because it is tucked in or sits on the
 * hip; on a dress the open front below the last button is what lets the wearer stride and sit, and a shift has less
 * sweep at its hem than a skirt, so it needs at least as much opening. On a midi the knee is the higher of the two, so
 * it can still be walked in (Fit: Launch pieces fit audit, Dec 25; not yet sewn or checked in CLO).
 */
export const shiftLastButton = (foot: number, waist: number, kneeBelowWaist: number) =>
  Math.min(foot - BUTTONS_STOP_ABOVE_HEM, waist + kneeBelowWaist);
