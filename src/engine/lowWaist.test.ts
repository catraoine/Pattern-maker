import { describe, expect, it } from 'vitest';
import { LOW_WAIST_AT, roundBelowWaist } from './lowWaist';
import { draftTrousers, risen } from './trousers';
import { lowered } from './skirt';
import { EXAMPLE_BODY } from '../measurements';

const body = { waist: 90, full_hip: 110, waist_to_hip: 24 };

describe('the low waist, measured where a low band sits', () => {
  it('keeps the guess when it has not been measured', () => {
    expect(roundBelowWaist(body, 6, 96)).toBe(96);
  });

  it('is the round at its own level, runs straight from the waist above it and eases into the hip below', () => {
    const m = { ...body, low_waist: 108 };
    expect(roundBelowWaist(m, LOW_WAIST_AT, 96)).toBeCloseTo(108, 6);
    expect(roundBelowWaist(m, 3, 96)).toBeCloseTo(99, 6);
    expect(roundBelowWaist(m, 0, 90)).toBe(90);
    expect(roundBelowWaist(m, 24, 0)).toBeCloseTo(110, 6);
    const between = roundBelowWaist(m, 15, 0);
    expect(between).toBeGreaterThan(108);
    expect(between).toBeLessThan(110);
  });

  // The Dec 2026 tester: fullest just below the waist, fuller there than at the hip.
  it('takes a body fuller below the waist than at the hip', () => {
    const m = { ...body, low_waist: 112 };
    expect(roundBelowWaist(m, 6, 96)).toBeCloseTo(112, 6);
    expect(roundBelowWaist(m, 24, 0)).toBeCloseTo(110, 6);
  });

  it('sizes low trousers and a low skirt from it, and leaves them as they were without it', () => {
    // A long enough waist to hip that the low rise sits its full 6 cm down, where the low waist is measured.
    const m = { ...EXAMPLE_BODY, waist_to_hip: 26 } as never as Parameters<typeof risen>[0];
    const guess = risen(m, -6).waist;
    expect(risen({ ...m, low_waist: guess + 10 }, -6).waist).toBeCloseTo(guess + 10, 6);
    expect(risen({ ...m, low_waist: guess + 10 }, 0).waist).toBe(m.waist);
    const s = { ...EXAMPLE_BODY, waist_to_hip: 26 } as never as Parameters<typeof lowered>[0];
    const skirtGuess = lowered(s, 6).waist;
    expect(lowered({ ...s, low_waist: skirtGuess + 8 }, 6).waist).toBeCloseTo(skirtGuess + 8, 6);
    // The band follows: as much longer as the body is fuller there.
    const style = { fit: 'regular', leg: 'barrel', length: 'full', rise: 'low' } as const;
    const was = draftTrousers(m, style);
    const now = draftTrousers({ ...m, low_waist: guess + 10 }, style);
    expect(now.finishedWaist - was.finishedWaist).toBeCloseTo(10, 1);
    // And its top edge follows the measured slope past the guess's 4 cm cap, never past the rise.
    const steep = draftTrousers({ ...m, low_waist: m.waist + 20 }, style);
    expect(steep.finishedWaist - steep.bandTop!).toBeGreaterThan(4);
    expect(steep.finishedWaist - steep.bandTop!).toBeLessThanOrEqual(6.05);
    expect(was.finishedWaist - was.bandTop!).toBeLessThanOrEqual(4.05);
    // A natural waist takes nothing from it.
    expect(draftTrousers({ ...m, low_waist: guess + 10 }, { ...style, rise: 'mid' }).finishedWaist).toBe(draftTrousers(m, { ...style, rise: 'mid' }).finishedWaist);
  });

  // Code review, Dec 30: a low waist far over the hip stopped low trousers with words about the waist, which was fine.
  it('says so of the low waist, not the waist, when low trousers cannot follow it', () => {
    const m = { ...EXAMPLE_BODY, waist_to_hip: 26 } as never as Parameters<typeof risen>[0];
    const style = { fit: 'regular', leg: 'barrel', length: 'full', rise: 'low' } as const;
    expect(() => draftTrousers({ ...m, low_waist: m.full_hip + 30 }, style)).toThrow(/low waist/);
    expect(() => draftTrousers({ ...m, low_waist: m.full_hip + 30 }, { ...style, rise: 'mid' })).not.toThrow();
    // Over the hip by a little, as the Dec 2026 tester is, still drafts.
    expect(() => draftTrousers({ ...m, low_waist: m.full_hip + 3 }, style)).not.toThrow();
  });
});
