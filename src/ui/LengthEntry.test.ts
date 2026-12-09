import { describe, expect, it } from 'vitest';
import { belowWords } from './LengthEntry';

// The peplum seam's box said "The peplum hangs about 21 cm below it", and 17 cm with the seam 12 cm down, which read
// backwards (pretend tester FP walk, Dec 9).
describe('the words under a peplum seam length', () => {
  const ask = (cm: number, depth: number) => ({ from: 'below the waist', cm, below: { what: 'The peplum', cm: depth } });
  it('names the seam, not "it", and says where the hem ends up', () => {
    const words = belowWords(ask(6, 21), 'cm');
    expect(words).not.toMatch(/\bit\.$/);
    expect(words).toBe('The peplum hangs about 21 cm below the seam, so its hem sits about 27 cm below the waist.');
  });
  it('reads forwards: a lower seam puts the hem lower, even as the peplum shortens', () => {
    const hem = (w: string) => Number(/sits about ([\d.]+) cm/.exec(w)![1]);
    expect(hem(belowWords(ask(12, 17), 'cm'))).toBeGreaterThan(hem(belowWords(ask(6, 21), 'cm')));
  });
  it('speaks inches to an inch sewist', () => {
    expect(belowWords(ask(6, 21), 'in')).toMatch(/in below the seam, so its hem sits about [\d¼½¾⅛⅜⅝⅞ ]+ in below the waist\.$/);
  });
});

// FQ walk (Dec 9): lowering the seam to lengthen the top barely moved the hem, and nothing said why.
describe('the reason a lower seam gives a shorter peplum', () => {
  it('is said after where the hem sits', () => {
    const words = belowWords({ from: 'below the waist', cm: 12, below: { what: 'The peplum', cm: 17, why: 'A lower seam makes a shorter peplum, so it still ends above your seat.' } }, 'cm');
    expect(words).toMatch(/below the waist\. A lower seam makes a shorter peplum, so it still ends above your seat\.$/);
  });
});
