import type { DressChoices } from './garments';
import { EXAMPLE_BODY, MeasurementValues } from './measurements';

/** How much a slip's scoop and armhole rise on a fuller bust. The Ivory Slip is drawn for a small bust (Cat, Nov 29
 *  2026: a nineties slip), so its low armhole and bust-level scoop stay there and
 *  come up 1 cm for every 6 cm of bust over the example body, at most 6 cm: 3 cm on a 100 bust, which closed the side
 *  of the armhole in CLO where a tuck into the dart did not, and 6 from a 118 bust. (Was 1 per 10, at most 4: CLO at
 *  hip 138, Nov 15, Cat chose it Nov 16.) */
const SLIP_RISE = { per: 6, most: 6 };

/** The rise for this bust, in half centimetres; none at or under the example body's bust. */
export function slipRise(m: MeasurementValues): number {
  const over = (m.full_bust ?? 0) - (EXAMPLE_BODY.full_bust ?? 0);
  if (!m.full_bust || over <= 0) return 0;
  return Math.min(SLIP_RISE.most, Math.round((over / SLIP_RISE.per) * 2) / 2);
}

/** A slip dress (a drawn neck with a strap, sleeveless) with its scoop and armhole raised for the bust. Other dresses
 *  come back as they are. */
export function withSlipRise(c: DressChoices, m: MeasurementValues): DressChoices {
  const b = c.bodice;
  if (b.neck?.strap === undefined || (b.sleeve && b.sleeve !== 'none')) return c;
  const rise = slipRise(m);
  if (!rise) return c;
  return { ...c, bodice: { ...b, armholeLower: (b.armholeLower ?? 0) - rise, neck: { ...b.neck, rise } } };
}
