/** How far below the waist the low waist is measured, in cm: where the lower edge of a low band sits (a low rise's
 *  6 cm, trousers.ts RISE_PICK_CM and skirt.ts LOW_RISE). */
export const LOW_WAIST_AT = 6;

interface Rounds {
  waist: number;
  full_hip: number;
  waist_to_hip: number;
  /** Round the body LOW_WAIST_AT cm below the waist, when it has been measured. */
  low_waist?: number;
}

/**
 * The body's round `drop` cm below the waist, from the low waist when it has been measured, or `guess` when it has
 * not. A low band has about 2 cm to spare, and the round there was only ever guessed from the waist and the hip: a
 * round 1 tester whose body is fullest just below her waist measured 112 cm where the guess said 95, and could not
 * wear her barrel trousers (Dec 2026). Measured, the round runs straight from the waist to the low waist, then eases
 * into the hip.
 */
export function roundBelowWaist(m: Rounds, drop: number, guess: number): number {
  const low = m.low_waist;
  if (low === undefined || drop <= 0) return guess;
  // A waist to hip shorter than the low waist's own drop: the low waist was taken at the hip, near enough.
  const at = Math.min(LOW_WAIST_AT, m.waist_to_hip);
  if (drop <= at) return m.waist + ((low - m.waist) * drop) / at;
  const t = Math.min(1, (drop - at) / Math.max(1e-6, m.waist_to_hip - at));
  return low + (m.full_hip - low) * Math.sin((Math.PI / 2) * t);
}
