import { expect, it } from 'vitest';
import { EXAMPLE_BODY, checkMeasurements } from './measurements';

// A barrel trouser tester with a 97 cm waist and a 120.5 cm hip said the app thought her hip length was wrong, and it
// wasn't (fit form, Dec 5). A fuller hip often sits low: a waist to hip up to 30 cm, and a crotch depth a little
// shorter than it, are not asked about again.
it('a low, full hip is not questioned', () => {
  const v = { ...EXAMPLE_BODY, waist: 97, full_hip: 120.5, waist_to_hip: 28, crotch_depth: 26.5 };
  const asked = checkMeasurements(v, 'cm', 'trousers').filter((c) => c.id === 'waist_to_hip' || c.id === 'crotch_depth');
  expect(asked).toEqual([]);
});

it('a waist to hip far past the usual is still asked about once', () => {
  const v = { ...EXAMPLE_BODY, waist_to_hip: 32 };
  expect(checkMeasurements(v, 'cm', 'trousers').some((c) => c.id === 'waist_to_hip' && c.level === 'warning')).toBe(true);
});
