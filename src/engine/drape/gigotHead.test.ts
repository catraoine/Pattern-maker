import { describe, expect, it } from 'vitest';
import { gatherHeadOnly, gigotHeadStiff } from './gigotHead';

describe("a gigot's head", () => {
  it('is gathered over the top only: the cap below the notches sews to the armhole one to one', () => {
    // A cap half 40 cm round, into an armhole half 20 cm round.
    const cap = { ids: [0, 1, 2, 3, 4, 5], s: [0, 10, 20, 31, 35, 40] };
    const g = gatherHeadOnly(cap, 20);
    // (The lower 9 cm, 0.45 of the armhole, plain: from 31 cm down the cap, each cm of cap is a cm of armhole; the 31 cm
    // above it gathered into the armhole's other 11.)
    expect(g.s[5]).toBeCloseTo(20);
    expect(g.s[3]).toBeCloseTo(11);
    expect(g.s[5] - g.s[4]).toBeCloseTo(5);
    expect(g.s[0]).toBe(0);
    for (let i = 1; i < g.s.length; i++) expect(g.s[i]).toBeGreaterThan(g.s[i - 1]);
  });
  it('leaves a cap no longer than its armhole as it is', () => {
    const cap = { ids: [0, 1], s: [0, 18] };
    expect(gatherHeadOnly(cap, 20)).toBe(cap);
  });
  it('is stiffer down to the elbow, as its interlining is, and plain below', () => {
    const meta = { gigotElbow: 40 };
    expect(gigotHeadStiff(meta, 10)).toBeGreaterThan(1);
    expect(gigotHeadStiff(meta, 50)).toBe(1);
    expect(gigotHeadStiff({}, 10)).toBe(1);
  });
});
