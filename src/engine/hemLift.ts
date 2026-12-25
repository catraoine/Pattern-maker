// How far a flared skirt's hem is lifted at the side seam. The hem was drawn as one arc that meets the side seam
// square, which lifts the side by up to a quarter of the flaring length: 8 to 9 cm on the Black Pleated Skirt, where
// its side seam came out 3 to 4 cm shorter than its centre front. Draped on three bodies the side hems hung 17 to 40
// mm above the centre hems (CLO, Dec 22). A side seam as long as the centre below the hip needs far less lift, and
// draped, that went 7 to 11 mm past level; three quarters of the way there lands level.
import { P, p } from './geometry';

/** How much of the way the lift goes from the one-arc hem to a side seam as long as the centre below the hip. */
const TO_EQUAL = 0.75;

/** The lift of an A-line's hem at the side seam, and the seam's angle off straight down, given the flaring length
 *  `k` (hip to hem at the centre), the flare at the hem and the one-arc lift. The hem keeps its width. */
export function sideHemLift(k: number, flare: number, arcLift: number): { lift: number; angle: number } {
  // The lift that makes the straight seam from the hip to the hem's end exactly `k` long.
  const equal = k - Math.sqrt(Math.max(0, k * k - flare * flare));
  const lift = arcLift - TO_EQUAL * Math.max(0, arcLift - equal);
  return { lift, angle: Math.atan(flare / (k - lift)) };
}

/** The hem's two curve handles, from the side seam's end to the centre hem: it leaves the seam square for a short
 *  run, never falling below the centre hem, then runs flat to the centre. `t` is the seam's direction at the hem. */
export function hemHandles(hemSide: P, t: P, lift: number, arc: number, centreY: number): [P, P] {
  const run = Math.min(arc, (0.85 * lift) / Math.max(0.05, t.x));
  return [p(hemSide.x - t.y * run, hemSide.y + t.x * run), p(Math.max(arc, hemSide.x * 0.55), centreY)];
}

/** A low-rise skirt's hem, raised this much at the centre front and lowered as much at the centre back, to nothing at
 *  the side seams. Its band sits lower at the front than the back on the body, so cut level the front hem hangs low:
 *  36 to 66 mm below the back on three draped bodies once the sides were level (CLO, Dec 22), about 2 cm in the one
 *  sewn photo. A centimetre each way took 8 to 12 mm off that when draped; more waits for sewn skirts. */
export const LOW_RISE_BALANCE = 1;
