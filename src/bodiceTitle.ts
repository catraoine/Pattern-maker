// The bodice's name as drafted for the person: the length it is actually cut to, and a house shirt let down past the
// longest top's hem named a dress. Style, the PDFs and the booklet all read it, so they say the same thing: the PDFs
// still said the Leopard Shirt Dress's asked 47 cm, and "top", under a table saying 39 (EP walk, Nov 29).
import { dropRange, hemDrop, type BodiceMeasurements } from './engine/bodice';
import { describeBodice, type BodiceChoices } from './garments';
import type { MeasurementValues } from './measurements';

/** Whether a house shirt is let down to a dress on these measurements (Cat, Nov 12: "Your shirt dress", not "top"). */
export const isShirtDress = (c: BodiceChoices, m: MeasurementValues) => c.shirtCut === 'house' && hemDrop(m as BodiceMeasurements, c) >= dropRange(m as BodiceMeasurements, c.length).max;

export function bodiceTitle(c: BodiceChoices, m?: MeasurementValues): string {
  if (!m) return describeBodice(c);
  return describeBodice(c, c.dropCm !== undefined ? hemDrop(m as BodiceMeasurements, c) : undefined, isShirtDress(c, m));
}
