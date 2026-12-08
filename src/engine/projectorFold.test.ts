import { describe, expect, it } from 'vitest';
import { mirrorAcross, openRing } from './projectorFold';

// A half front, centre front on the fold at x = 0, drawn going round from the top of the fold.
const half = [
  { x: 0, y: 0 },
  { x: 12, y: 0 },
  { x: 14, y: 30 },
  { x: 0, y: 30 },
];
const fold: [{ x: number; y: number }, { x: number; y: number }] = [
  { x: 0, y: 2 },
  { x: 0, y: 28 },
];

describe('opening out a piece cut on the fold', () => {
  it('mirrors a point across a slanted line', () => {
    const q = mirrorAcross({ x: 2, y: 0 }, [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);
    expect(q.x).toBeCloseTo(0, 9);
    expect(q.y).toBeCloseTo(2, 9);
  });

  it('opens a half into one ring round the whole piece, with no line down the fold', () => {
    const ring = openRing(half, fold)!;
    expect(ring).toEqual([
      { x: 0, y: 0 },
      { x: 12, y: 0 },
      { x: 14, y: 30 },
      { x: 0, y: 30 },
      { x: -14, y: 30 },
      { x: -12, y: 0 },
    ]);
    // No edge of the ring runs along the fold: the fold points are joined only to points off it.
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      expect(a.x === 0 && b.x === 0).toBe(false);
    }
  });

  it('opens the same whichever point the outline starts from', () => {
    const turned = [half[2], half[3], half[0], half[1]];
    const ring = openRing(turned, fold)!;
    expect(ring).toHaveLength(6);
    expect(ring.map((q) => Math.abs(q.x)).sort((a, b) => a - b)).toEqual([0, 0, 12, 12, 14, 14]);
  });

  it('keeps every point on the fold line, however many lie along it', () => {
    const withMid = [half[0], half[1], half[2], half[3], { x: 0, y: 15 }];
    expect(openRing(withMid, fold)).toHaveLength(6);
  });

  it('gives up when the outline leaves the fold more than once, or never meets it', () => {
    const twice = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
      { x: 10, y: 20 },
      { x: 0, y: 30 },
      { x: -5, y: 15 },
    ];
    expect(openRing(twice, fold)).toBeUndefined();
    // Only one corner on the fold line: a point, not an edge.
    const corner = [
      { x: 0, y: 0 },
      { x: 12, y: 0 },
      { x: 14, y: 30 },
      { x: 2, y: 30 },
    ];
    expect(openRing(corner, fold)).toBeUndefined();
    expect(
      openRing(
        half.map((q) => ({ x: q.x + 5, y: q.y })),
        fold,
      ),
    ).toBeUndefined();
  });
});
