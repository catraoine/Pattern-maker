import { describe, expect, it } from 'vitest';
import { roundNeckCorners } from './FormSketch';

// A scoop's corner beside the neck is drawn round (Cat's F3, Dec 1); corners lower down, a V's point, a hem's, stay sharp.
describe('roundNeckCorners', () => {
  const neckY = 0;
  // A bodice's top: neck point (8, 0), shoulder to (18, 3), down the side to the hem and back up the centre.
  const piece = [
    { x: 0, y: 10 },
    { x: 8, y: 0 },
    { x: 18, y: 3 },
    { x: 18, y: 40 },
    { x: 0, y: 40 },
  ];
  it('rounds the sharp corner where the neckline meets the shoulder', () => {
    const out = roundNeckCorners(piece, neckY);
    expect(out.some((q) => q.x === 8 && q.y === 0)).toBe(false);
    // Rounded within about 2 cm of where it was, no higher than it was.
    const near = out.filter((q) => Math.hypot(q.x - 8, q.y) < 2.3);
    expect(near.length).toBeGreaterThan(2);
    expect(Math.min(...out.map((q) => q.y))).toBeGreaterThanOrEqual(0);
  });
  it('leaves corners more than 7 cm below the neck point sharp', () => {
    const out = roundNeckCorners(piece, neckY);
    expect(out).toContainEqual({ x: 18, y: 40 });
    expect(out).toContainEqual({ x: 0, y: 40 });
  });
  it("leaves a shallow V's point and a square neck's corners sharp, near the neck as they are", () => {
    // Whole fronts, both halves: a V 4 cm deep, and a square neck 5 cm deep.
    const v = [{ x: -4, y: 0 }, { x: 0, y: 4 }, { x: 4, y: 0 }, { x: 18, y: 3 }, { x: 18, y: 40 }, { x: -18, y: 40 }, { x: -18, y: 3 }];
    expect(roundNeckCorners(v, neckY)).toContainEqual({ x: 0, y: 4 });
    const sq = [{ x: -7, y: 0 }, { x: -6, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 0 }, { x: 18, y: 3 }, { x: 18, y: 40 }, { x: -18, y: 40 }, { x: -18, y: 3 }];
    const out = roundNeckCorners(sq, neckY);
    expect(out).toContainEqual({ x: -6, y: 5 });
    expect(out).toContainEqual({ x: 6, y: 5 });
    // The neck points beside them still round, either way the piece runs.
    expect(out.some((q) => q.x === 7 && q.y === 0)).toBe(false);
    expect(roundNeckCorners([...sq].reverse(), neckY).some((q) => q.x === 7 && q.y === 0)).toBe(false);
  });
  it('leaves a piece alone on a form without a neck', () => {
    expect(roundNeckCorners(piece, undefined)).toBe(piece);
  });
});
