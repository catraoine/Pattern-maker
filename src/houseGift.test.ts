import { describe, expect, it } from 'vitest';
import { NEW_ACCOUNT, type Account } from './account';
import { giftEndsSoon, giftOn, keyShows, seasonOf, spotOf, tasteFor, type FoundGift } from './houseGift';

const withPatterns = (n: number, plan: Account['plan']): Account => ({
  ...NEW_ACCOUNT,
  plan,
  patterns: Array.from({ length: n }, (_, i) => ({ id: String(i) }) as unknown as Account['patterns'][number]),
});

describe('hidden gifts in the house', () => {
  it('a free member tastes Premium, a Premium member tastes Maker only after 3 printed patterns, Maker finds none', () => {
    expect(tasteFor(withPatterns(0, 'free'))).toBe('premium');
    expect(tasteFor(withPatterns(2, 'premium'))).toBe(null);
    expect(tasteFor(withPatterns(3, 'premium'))).toBe('maker');
    expect(tasteFor(withPatterns(9, 'maker'))).toBe(null);
  });

  it('one gift a season: December counts with the winter it ends in', () => {
    expect(seasonOf(new Date(2026, 11, 15))).toBe('2027-winter');
    expect(seasonOf(new Date(2027, 1, 28))).toBe('2027-winter');
    expect(seasonOf(new Date(2027, 2, 1))).toBe('2027-spring');
    const found: FoundGift = { season: '2027-winter', taste: 'premium', opened: 0 };
    expect(keyShows(NEW_ACCOUNT, found, new Date(2027, 0, 5))).toBe(false);
    expect(keyShows(NEW_ACCOUNT, found, new Date(2027, 3, 5))).toBe(true);
  });

  it('the key moves between the room and the house each season', () => {
    expect(spotOf('2027-winter')).not.toBe(spotOf('2027-spring'));
    expect(spotOf('2027-spring')).toBe(spotOf('2027-autumn'));
  });

  it('a gift runs 7 days and says so the day before it ends', () => {
    const day = 24 * 60 * 60 * 1000;
    const g: FoundGift = { season: '2027-winter', taste: 'premium', opened: 1000 };
    expect(giftOn(g, 1000 + 6 * day)).toBe(true);
    expect(giftEndsSoon(g, 1000 + 5 * day)).toBe(false);
    expect(giftEndsSoon(g, 1000 + 6.5 * day)).toBe(true);
    expect(giftOn(g, 1000 + 7 * day)).toBe(false);
  });
});
