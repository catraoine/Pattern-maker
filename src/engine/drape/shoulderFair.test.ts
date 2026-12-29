import { afterEach, expect, it } from 'vitest';
import { drapeDesign } from '../../drapeSweep';
import { COLLECTION, lookChoices } from '../../collection';
import { setKnob } from './knob';

// Bug hunt, Dec 11: the Blush Shift on the walk's pear body fell back to its flat drawing in All round. Its neck corners,
// slid down off the neck's hollow, stepped over the shoulder point by point and left a tooth in each shoulder seam.
const PEAR = { waist: 80, full_bust: 92, full_hip: 122, waist_to_floor: 104, height: 165, waist_to_hip: 20.5, waist_to_knee: 58, high_bust: 86, shoulder_width: 38, nape_to_waist: 41, front_hps_to_waist: 44, bust_depth: 26, neck: 36, shoulder_length: 12.8, across_back: 33.2, across_front: 31.2, apex_separation: 16.6, armscye: 39.8 };

afterEach(() => setKnob('__noShFair', undefined));

it('a sleeveless shift on a pear body keeps its shoulder seams smooth', () => {
  const shift = COLLECTION.find((l) => l.name === 'Blush Shift')!;
  const look = lookChoices(shift, PEAR as never) as { bodice: { neckLower?: number } };
  // The shift as it was on Dec 11, its crew at the house depth: the look's neck is cut 1 cm lower since Dec 28, and
  // with that neck the unfaired seam no longer steps, so the old neck stays here as the case the fairing was made for.
  const houseNeck = { ...look, bodice: { ...look.bodice, neckLower: undefined } };
  const sew = (dress: unknown) => drapeDesign({ garment: 'dress', saved: { dress } as never, fibre: 'wool' }, PEAR as never).quality?.problems ?? [];
  expect(sew(look)).toEqual([]);
  expect(sew(houseNeck)).toEqual([]);
  // (Without the seam faired along itself, it is jagged, as it was.)
  setKnob('__noShFair', 1);
  expect(sew(houseNeck).map((p) => `${p.check} ${p.part}`)).toContain('jagged Dress front shoulder');
}, 240_000);
