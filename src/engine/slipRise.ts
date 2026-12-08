/** How much a slip's scoop and armhole rise on a fuller bust. The Ivory Slip is drawn for a small bust (Cat, Nov 29
 *  2026: a nineties slip), so its low armhole and bust-level scoop stay there and come up 1 cm for every 6 cm of bust
 *  over the example body's (`from`), at most 6 cm: 3 cm on a 100 bust, which closed the side of the armhole in CLO where
 *  a tuck into the dart did not, and 6 from a 118 bust.
 *  It is worked out from the bust each time the pattern is drafted, never saved with the look's choices: saved there, a
 *  bust corrected later kept the old rise, and opening the look twice raised the armhole twice. */
export const SLIP_RISE = { per: 6, most: 6, from: 82 };

/** The rise for this bust, in half centimetres; none at or under the example body's bust. */
export function slipRise(fullBust: number | undefined): number {
  const over = (fullBust ?? 0) - SLIP_RISE.from;
  if (!fullBust || over <= 0) return 0;
  return Math.min(SLIP_RISE.most, Math.round((over / SLIP_RISE.per) * 2) / 2);
}
