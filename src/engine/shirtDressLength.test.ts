import { describe, expect, it } from 'vitest';
import { draftBodice, hemDrop } from './bodice';
import type { BodiceMeasurements } from './bodice';
import { COLLECTION } from '../collection';
import { describeBodice, isBodice, validDetails } from '../garments';
import { EXAMPLE_VALUES } from '../measurements';
import { bodiceTitle } from '../bodiceTitle';

// The Leopard Shirt Dress asks for 47 cm below the waist, and the draft stops it where the house shirt can go on the
// body. The Style text said the asked 47 above a measurements table saying the drafted length (Nov 29), so the text now
// says the length the pattern is cut to.
const look = COLLECTION.find((l) => l.id === 'leopard-shirt-dress')!;

describe('Leopard Shirt Dress length words', () => {
  it('says the drafted drop below the waist, not the look\'s asked one', () => {
    if (!isBodice(look.choices)) throw new Error('the leopard shirt dress is a top carried to a mini');
    const choices = validDetails(look.choices);
    const m = EXAMPLE_VALUES as BodiceMeasurements;
    const drop = hemDrop(m, choices);
    expect(drop).toBeLessThan(choices.dropCm!);
    expect(draftBodice(m, choices).drop).toBeCloseTo(drop, 1);
    const words = describeBodice(choices, drop);
    expect(words).toContain(`, ${Math.round(drop * 10) / 10} cm below the waist`);
    expect(words).not.toContain(`${choices.dropCm} cm below the waist`);
  });

  it('still says the asked drop when no drafted one is given', () => {
    if (!isBodice(look.choices)) throw new Error('the leopard shirt dress is a top carried to a mini');
    expect(describeBodice(validDetails(look.choices))).toContain(`${look.choices.dropCm} cm below the waist`);
  });

  // The PDFs and the booklet still said the asked 47 cm, and "top", under a table saying the drafted length (EP walk,
  // Nov 29): they read the same title as Style.
  it('is named a dress at its drafted length wherever its title is read', () => {
    if (!isBodice(look.choices)) throw new Error('the leopard shirt dress is a top carried to a mini');
    const choices = validDetails(look.choices);
    const drop = hemDrop(EXAMPLE_VALUES as BodiceMeasurements, choices);
    const title = bodiceTitle(choices, EXAMPLE_VALUES);
    expect(title).toContain(`${Math.round(drop * 10) / 10} cm below the waist`);
    expect(title).toMatch(/ dress\b/);
    expect(title).not.toMatch(/ top\b/);
  });
});
