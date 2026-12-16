import { describe, expect, it } from 'vitest';
import { articles, fmtLength, inCm, fmtMeasure, inInches, measureInches, toFeetInches, toInches, toYards, typedLength } from './units';

describe('inches', () => {
  // A pattern code ending in a digit and M printed as yards in an inch file (pretend tester DN walk, Nov 20).
  it('leaves a pattern code alone, whatever it ends in', () => {
    for (const code of ['276F-97-90-0-3G3M', '276F-97-90-0-A23M', '276F-97-90-0-AB2M', '276F-97-90-0-23CM', '276F-97-90-0-22IN', '276F-97-90-0-A2YD', '276F-97-90-0-A2MM', 'DEV-105-100-93-2345'])
      expect(inInches(`CODE ${code} · 1.5 CM ALLOWANCE · 2 M`), code).toBe(`CODE ${code} · ⅝ IN ALLOWANCE · 2¼ YD`);
  });
  it('rounds to the nearest eighth', () => {
    expect(toInches(2.54)).toBe('1 in');
    expect(toInches(1.5)).toBe('⅝ in');
    expect(toInches(1)).toBe('⅜ in');
    expect(toInches(12)).toBe('4¾ in');
    expect(toInches(0)).toBe('0 in');
    expect(toInches(90)).toBe('35⅜ in');
  });
  it('rounds fabric up to the next eighth of a yard', () => {
    expect(toYards(0.9144)).toBe('1 yd');
    expect(toYards(1.5)).toBe('1¾ yd');
    expect(toYards(2)).toBe('2¼ yd');
  });
  it('formats in the chosen unit', () => {
    expect(fmtLength(12, 'cm')).toBe('12 cm');
    expect(fmtLength(12, 'in')).toBe('4¾ in');
  });
  // "a" or "an" follows the number said after it, in cm and in inches (DI walk, Nov 19: "a 18 cm invisible zip").
  it('says "an" before eight, eleven and eighteen', () => {
    expect(articles('Sew a 18 cm invisible zip. A 18 cm fly zip, a 1.5 cm strip, a 80 cm band.')).toBe('Sew an 18 cm invisible zip. An 18 cm fly zip, a 1.5 cm strip, an 80 cm band.');
    // (A zip is named by the inch size to buy, below; a strip keeps its exact length.)
    expect(inInches('Cut a 18 cm strip.')).toBe('Cut a 7⅛ in strip.');
    expect(inInches('Cut a 20.3 cm strip.')).toBe('Cut an 8 in strip.');
    // A capital A inside a sentence names a piece, not "a".
    expect(articles('Cut Piece A 8 cm from the edge.')).toBe('Cut Piece A 8 cm from the edge.');
  });

  it('rewrites prose, pairs and metres', () => {
    expect(inInches('Press a 1.5 cm hem, then cut a 30 × 20 cm pocket bag from 1.6 m of cloth.')).toBe('Press a ⅝ in hem, then cut an 11¾ × 7⅞ in pocket bag from 1¾ yd of cloth.');
    expect(inInches('Measure the test square: it should be exactly 10 cm.')).toBe('Measure the test square: it should be exactly 10 cm (3.94 in).');
    expect(inInches('measure the 10 cm test square on page A2')).toBe('measure the 10 cm (3.94 in) test square on page A2');
    expect(inInches('10 CM')).toBe('10 CM · 3.94 IN');
    // The link under Print's square said 3⅞ in under a step that says 3.94 in (FN walk, Dec 8).
    expect(inInches('Square not 10 cm?')).toBe('Square not 10 cm (3.94 in)?');
    expect(inInches(inInches('Square not 10 cm?'))).toBe('Square not 10 cm (3.94 in)?');
    // Seam labels on the pieces are in capitals (Nov 17: they stayed in cm in an inch PDF).
    expect(inInches('SHOULDER · 1.5 CM ALLOWANCE')).toBe('SHOULDER · ⅝ IN ALLOWANCE');
    expect(inInches('HEM · 4 CM ALLOWANCE')).toBe('HEM · 1⅝ IN ALLOWANCE');
    // A bracket that isn't the length's own inches doesn't stop it ("neckline 19.5 cm (half)" stayed in cm), and the
    // cover's capital metres turn into yards.
    expect(inInches('collar 18 cm, neckline 19.5 cm (half), identical')).toBe('collar 7⅛ in, neckline 7⅝ in (half), identical');
    expect(inInches('2.4 M OF 140 CM FABRIC')).toBe('2⅝ YD OF 55⅛ IN FABRIC');
    // Millimetres go to sixteenths, and "1 cm in" doesn't read "3/8 in in".
    expect(inInches('Trim 3 mm off, then edge-stitch 2 mm from its edge, within 1 mm and 5 mm.')).toBe('Trim ⅛ in off, then edge-stitch 1/16 in from its edge, within 1/16 in and 3/16 in.');
    expect(inInches('stitch the sides 1 cm in. Turn it')).toBe('stitch the sides ⅜ in from the edge. Turn it');
    expect(inInches('a casing 1.5 cm in from the seam line')).toBe('a casing ⅝ in from the seam line');
    expect(inInches('stay-stitch 1 cm in as soon as they are cut')).toBe('stay-stitch ⅜ in from the edge as soon as they are cut');
    expect(inInches('trim to 1 cm in length')).toBe('trim to ⅜ in in length');
    // An iron's heat in Fahrenheit, to the nearest 10 (pretend tester, Nov 18).
    expect(inInches('Wool setting (about 150°C) with steam.')).toBe('Wool setting (about 300°F) with steam.');
    expect(inInches('About 150 C with a little steam.')).toBe('About 300°F with a little steam.');
    expect(inInches('About 150°C with a little steam.')).toBe('About 300°F with a little steam.');
    expect(inCm('Set the iron to wool (about 150 C) with steam.')).toBe('Set the iron to wool (about 150°C) with steam.');
    expect(inCm('About 150 C, then sew a 18 cm zip.')).toBe('About 150°C, then sew an 18 cm zip.');
    expect(inInches('Set the iron to wool (about 150°C) with steam.')).toBe('Set the iron to wool (about 300°F) with steam.');
    expect(inInches('10 cm (3.94 in) test square')).toBe('10 cm (3.94 in) test square');
    expect(inInches('cm or in')).toBe('cm or in');
    expect(inInches('Page 2 of 4')).toBe('Page 2 of 4');
  });
});

describe('heights in feet and inches', () => {
  it('reads a height back the way people know it', () => {
    expect(toFeetInches(165)).toBe('5 ft 5 in');
    expect(toFeetInches(182.9)).toBe('6 ft 0 in');
    expect(toFeetInches(66.25 * 2.54)).toBe('5 ft 6¼ in');
    expect(fmtMeasure('height', 165, 'in')).toBe('5 ft 5 in');
    expect(fmtMeasure('height', 165, 'cm')).toBe('165 cm');
    expect(fmtMeasure('waist', 76, 'in')).toBe('29.9 in');
  });

  it('gives back a tape\'s quarter inches as typed, though kept to a tenth of a cm', () => {
    // As stored from 37.75, 15.25 and 30.5 in typed; and 37.3 and 37.4 typed stay tenths.
    expect(fmtMeasure('full_bust', 95.9, 'in')).toBe('37¾ in');
    expect(fmtMeasure('upper_arm', 38.7, 'in')).toBe('15¼ in');
    expect(fmtMeasure('waist', 77.5, 'in')).toBe('30½ in');
    expect(fmtMeasure('waist', 94.7, 'in')).toBe('37.3 in');
    expect(fmtMeasure('waist', 95, 'in')).toBe('37.4 in');
    // Written as a fraction, as the pages and files write it, not "7.75" (pretend tester, Nov 18).
    expect(fmtMeasure('bust_depth', 19.7, 'in')).toBe('7¾ in');
  });

  it('gives back every typed tenth as typed, and a cm entry as a tenth', () => {
    // Typed in inches, kept to a tenth of a cm as the measuring pages keep it.
    for (let t = 100; t <= 800; t++) expect(measureInches(Math.round((t / 10) * 2.54 * 10) / 10)).toBe(t / 10);
    expect(fmtMeasure('waist', 95.6, 'in')).toBe('37.6 in');
  });
});

// Pasted or typed lengths (bug hunt's paste check, Nov 15): the unit written wins, and a tape's fractions count.
describe('typedLength', () => {
  it('reads the number in the screen unit when no unit is written', () => {
    expect(typedLength('84', 'cm')).toBe(84);
    expect(typedLength(' 84,5 \n', 'cm')).toBe(84.5);
    expect(typedLength('33', 'in')).toBeCloseTo(83.82);
  });

  it('takes the unit someone writes over the screen unit', () => {
    expect(typedLength('33 in', 'cm')).toBeCloseTo(83.82);
    expect(typedLength('33"', 'cm')).toBeCloseTo(83.82);
    expect(typedLength('33 inches', 'cm')).toBeCloseTo(83.82);
    expect(typedLength('84.5cm', 'in')).toBe(84.5);
    expect(typedLength('845 mm', 'in')).toBe(84.5);
  });

  it('counts a tape fraction', () => {
    expect(typedLength('33 1/2', 'in')).toBeCloseTo(85.09);
    expect(typedLength('33½ in', 'cm')).toBeCloseTo(85.09);
    expect(typedLength('12/2', 'cm')).toBe(6);
    expect(typedLength('33-1/2', 'in')).toBeCloseTo(85.09);
    expect(typedLength('33 in.', 'cm')).toBeCloseTo(83.82);
    expect(typedLength('84,5 cm,', 'in')).toBe(84.5);
  });

  it('gives NaN when there is no number, and keeps reading a number followed by other words', () => {
    expect(typedLength('', 'cm')).toBeNaN();
    expect(typedLength('abc', 'cm')).toBeNaN();
    expect(typedLength('1/0', 'cm')).toBeNaN();
    expect(typedLength('84 about', 'cm')).toBe(84);
  });
});

describe('the finished measurement marks in inches (pretend tester, Nov 17)', () => {
  it('rewrites the note under each mark, not only its title', () => {
    expect(inInches('YOU 99.1 CM · EASE +2.5 CM')).toBe('YOU 39 IN · EASE +1 IN');
  });
  it('keeps a typed inch length when it is kept to the hundredth of a cm', () => {
    expect(toInches(Math.round(typedLength('20', 'in') * 100) / 100)).toBe('20 in');
    expect(toInches(Math.round(typedLength('20 1/2', 'in') * 100) / 100)).toBe('20½ in');
  });
});

// The inch Print page told testers the square "must measure 3⅞ in" while the PDF says 3.94 in (pretend-tester walk,
// Nov 17): the square's line on screen keeps the exact figure, like the PDF. Help said "If it isn't 3⅞ in" too (EN walk, Nov 28).
describe('the test square on screen in inches', () => {
  it('reads 3.94 in, never 3⅞', () => {
    for (const t of ['The test square on page A2 must measure exactly 10 cm before you cut.', 'Lay a ruler across the square. Each side should be exactly 10 cm.', 'Measure the 10 cm test square on page A2. If it isn’t exactly 10 cm, print again at 100%.']) {
      expect(inInches(t)).toContain('10 cm (3.94 in)');
      expect(inInches(t)).not.toContain('⅞');
    }
  });
});

// Inch files asked for a 21⅝ in invisible zip on the shift, 7⅛ in on the skirt and 6¾ in on the trouser, sizes no inch
// shop sells (FR walk, Dec 9): an inch sewist reads the zip to buy, in whole inches.
describe('zips in inches', () => {
  it('names a zip an inch shop sells', () => {
    expect(inInches('55 cm invisible zip')).toBe('22 in invisible zip');
    expect(inInches('An 18 cm invisible zip')).toBe('A 7 in invisible zip');
    expect(inInches('A 17 cm trouser zip')).toBe('A 7 in trouser zip');
    expect(inInches('a 60 cm open-ended zip')).toBe('a 24 in open-ended zip');
  });
  it('takes the next size up, to shorten, rather than stop well short of the notch', () => {
    expect(inInches('The 25 cm invisible zip goes into the centre back')).toBe('The 12 in invisible zip goes into the centre back');
  });
  it('leaves other lengths near a zip as lengths', () => {
    expect(inInches('leaving 5 cm free each side of the zip')).toBe('leaving 2 in free each side of the zip');
  });
});
