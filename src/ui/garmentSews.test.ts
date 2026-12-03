import { describe, expect, it } from 'vitest';
import { looksNew, shapeOf } from './garmentSews';

// The garment sews itself only on a change you'd see across a room, never on a fit's few millimetres or a hem drag.
const body = (neck: number, hem: number, wide = 20) => [
  [
    { x: -wide, y: 10 },
    { x: 0, y: neck },
    { x: wide, y: 10 },
    { x: wide, y: hem },
    { x: -wide, y: hem },
  ],
];

describe('looksNew', () => {
  it('not for a fit, a small nudge or a new length', () => {
    expect(looksNew(shapeOf(body(14, 90, 21), undefined), shapeOf(body(14.5, 60, 19), undefined))).toBe(false);
    // Either side of where a rounding would have split them.
    expect(looksNew(shapeOf(body(20.9, 90), undefined), shapeOf(body(21.1, 90), undefined))).toBe(false);
  });
  it('for sleeves going on, short to long, a new neckline and another garment', () => {
    const base = shapeOf(body(14, 90), undefined);
    const short = shapeOf(body(14, 90), { lengthCm: 22, bicep: 30, hemCm: 30 });
    const long = shapeOf(body(14, 90), { lengthCm: 58, bicep: 30, hemCm: 24 });
    expect(looksNew(base, short)).toBe(true);
    expect(looksNew(short, long)).toBe(true);
    expect(looksNew(base, shapeOf(body(26, 90), undefined))).toBe(true);
    expect(looksNew(base, shapeOf(body(14, 90), undefined, 'tee'))).toBe(true);
  });
  it('never with nothing worn, so nothing sews', () => {
    expect(looksNew(undefined, shapeOf(undefined, undefined))).toBe(false);
  });
});
