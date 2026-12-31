import { describe, expect, it } from 'vitest';
import { drapeDesign, optionDesigns } from '../../drapeSweep';

// The gigot sleeve's close forearm folded through itself and showed the cloth's inside from elbow to wrist, on designs
// the score let turn in All round (weekly eye check, Dec 30, 2026).
describe('All round: a sleeve drawn inside out is turned back', () => {
  const checks = (key: string) => drapeDesign(optionDesigns().find((o) => o.key === key)!.design).quality!.problems.map((q) => q.check);

  it('a gigot showing its inside down the forearm does not turn', () => {
    expect(checks('dress sleeveShape=gigot')).toContain('insideOut');
  }, 240_000);

  it('a plain long sleeve, and a bishop with its soft folds, still turn', () => {
    expect(checks('dress sleeve=long')).not.toContain('insideOut');
    expect(checks('dress sleeveShape=bishop')).not.toContain('insideOut');
  }, 240_000);
});
