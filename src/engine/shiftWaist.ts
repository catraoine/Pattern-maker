// A shift shaped at the waist: an optional fish-eye dart under each bust point and a deeper one each side of the back,
// for a maker who wants the straight shift to follow her waist a little.
// (A Blush Shift fit tester, Nov 27: her dress fitted as drafted and she scored it 3 of 5, "quite loose around the
// waist", asking for optional vertical waist darts.)

/** Each dart is at most this wide, and together they never leave the dress with less than `room` round the waist:
 *  it still slips on and hangs as a shift, never a sheath. A dart narrower than `least` is not worth sewing, so a shift
 *  already that close at the waist keeps hanging straight. */
export const SHIFT_WAIST = { dart: 2.5, room: 10, least: 1 };

/** How wide each of the four darts is, in cm, on a dress `round` cm round at the waist over a waist of `waist` cm. */
export function shiftWaistDart(round: number, waist: number): number {
  const dart = Math.min(SHIFT_WAIST.dart, (round - waist - SHIFT_WAIST.room) / 4);
  return dart < SHIFT_WAIST.least ? 0 : dart;
}
