import { describe, expect, it } from 'vitest';
import { p } from '../engine/geometry';
import { fitName, spanAt } from './pieceName';

describe('piece names in Move points', () => {
  it('keeps a name that fits on one line at its size', () => {
    expect(fitName('SKIRT BACK', 40, 2)).toEqual({ lines: ['SKIRT BACK'], size: 2 });
  });
  it('wraps a name too wide for the piece, word by word, and shrinks only as far as it must', () => {
    const { lines, size } = fitName('BODICE FRONT', 10, 2);
    expect(lines).toEqual(['BODICE', 'FRONT']);
    expect(size).toBeLessThanOrEqual(2);
    expect(6 * size * 0.72).toBeLessThanOrEqual(10 * 0.85 + 1e-9);
  });
  it('measures the width of a piece at a height', () => {
    const square = [p(0, 0), p(10, 0), p(10, 10), p(0, 10)];
    expect(spanAt(square, 5)).toBeCloseTo(10);
    expect(spanAt(square, 20)).toBe(Infinity);
  });
});
