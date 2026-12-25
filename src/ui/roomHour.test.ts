import { describe, expect, it } from 'vitest';
import { atHour, duskClass, isNight } from './roomHour';

describe('the Sew window follows the clock', () => {
  it('is day from 6 am to just before 6 pm', () => {
    expect(isNight(new Date(2026, 11, 25, 5, 59))).toBe(true);
    expect(isNight(new Date(2026, 11, 25, 6, 0))).toBe(false);
    expect(isNight(new Date(2026, 11, 25, 17, 59))).toBe(false);
    expect(isNight(new Date(2026, 11, 25, 18, 0))).toBe(true);
  });
  it('swaps only the Sew pictures for their night versions', () => {
    const night = new Date(2026, 11, 25, 22, 0);
    expect(atHour('/rooms/sew.webp', night)).toBe('/rooms/sew-night.webp');
    expect(atHour('/rooms/sew-wide.webp', night)).toBe('/rooms/sew-wide-night.webp');
    expect(atHour('/rooms/style.webp', night)).toBe('/rooms/style.webp');
    expect(atHour('/rooms/sew-tall.webp', new Date(2026, 11, 25, 12, 0))).toBe('/rooms/sew-tall.webp');
  });
  it('gives the rooms their dusk light from 5 pm until night comes at 6', () => {
    expect(duskClass(new Date(2026, 11, 25, 16, 59))).toBe('');
    expect(duskClass(new Date(2026, 11, 25, 17, 0))).toBe(' room-dusk');
    expect(duskClass(new Date(2026, 11, 25, 17, 59))).toBe(' room-dusk');
    expect(duskClass(new Date(2026, 11, 25, 18, 0))).toBe('');
  });
});
