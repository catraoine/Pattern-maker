import { describe, expect, it } from 'vitest';
import { lengthRange } from '../engine/skirt';
import type { Choices } from '../savedWork';
import { dragLength } from './ShapeSketch';

// A body whose longest skirt does not fall on a half centimetre: 105.6 to the floor, so the longest is 103.6.
const m = { waist: 72, full_hip: 98, waist_to_hip: 16.1, waist_to_knee: 58, waist_to_floor: 105.6 };
const c = { length: 'midi' } as unknown as Choices;

describe('dragging the skirt hem to its ends', () => {
  const { min, max } = lengthRange(m);

  it('lands on the longest length itself, as the typed box names it', () => {
    expect(dragLength(m, c, 200).lengthCm).toBeCloseTo(max, 2);
  });

  it('lands on the shortest length itself, never below it', () => {
    expect(dragLength(m, c, 0).lengthCm).toBeCloseTo(min, 2);
  });

  it('keeps every drag inside the range', () => {
    for (let cm = min - 1; cm <= max + 1; cm += 0.07) {
      const at = dragLength(m, c, cm).lengthCm;
      if (at === undefined) continue;
      expect(at).toBeGreaterThanOrEqual(min - 1e-9);
      expect(at).toBeLessThanOrEqual(max + 1e-9);
    }
  });

  it('still keeps a drag in the middle to the half cm', () => {
    expect(dragLength(m, c, 40.3).lengthCm).toBe(40.5);
  });
});
