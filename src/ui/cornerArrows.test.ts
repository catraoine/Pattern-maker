import { expect, it } from 'vitest';
import { asText } from './CornerReadout';

// An iPhone drew the length's "↕" as a blue emoji button (barrel tester's screenshot, Dec 5): each arrow carries the
// text-style selector, once.
it('the corner arrows stay plain text marks', () => {
  expect(asText('↕ Length 98.5 cm')).toBe('↕︎ Length 98.5 cm');
  expect(asText('↔ Width +10 cm')).toBe('↔︎ Width +10 cm');
  expect(asText(asText('↕ Full length'))).toBe('↕︎ Full length');
});
