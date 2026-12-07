import { describe, expect, it } from 'vitest';
import { BODICE } from './LoadingScreen';
import { rowsOf } from './paperToForm';

describe('loading screen bodice', () => {
  it('is one closed stroke inside its box', () => {
    const [first, last] = [BODICE[0], BODICE[BODICE.length - 1]];
    expect(last[0]).toBeCloseTo(first[0]);
    expect(last[1]).toBeCloseTo(first[1]);
    for (const [x, y] of BODICE) {
      expect(x).toBeGreaterThanOrEqual(-1e-9);
      expect(x).toBeLessThanOrEqual(1 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(-1e-9);
      expect(y).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});

describe('paper to form', () => {
  it('reads the half front as level rows, each a clean run from centre front to side', () => {
    const rows = rowsOf(BODICE);
    expect(rows.length).toBeGreaterThan(100);
    for (const r of rows) {
      expect(r.xi).toBeLessThanOrEqual(r.xo + 1e-9);
      expect(r.da).toBeLessThanOrEqual(r.db + 1e-9);
      // Where the dart is open it lies inside the piece (above its point its line only marks the seam to come).
      if (r.db - r.da > 1e-6) expect(r.db).toBeLessThanOrEqual(r.xo + 1e-9);
    }
  });

  it('has an open dart at the waist and none above its point', () => {
    const rows = rowsOf(BODICE);
    const waist = rows[rows.length - 1], chest = rows.find((r) => r.v > 0.5)!;
    expect(waist.db - waist.da).toBeGreaterThan(0.08);
    expect(chest.db - chest.da).toBeCloseTo(0);
  });
});
