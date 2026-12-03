import { describe, expect, it } from 'vitest';
import { shapeSign } from './garmentSews';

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

describe('shapeSign', () => {
  it('stays the same for a fit, a small nudge and a new length', () => {
    expect(shapeSign(body(14, 90, 21), undefined)).toBe(shapeSign(body(14.5, 60, 19), undefined));
  });
  it('changes when sleeves go on, from short to long, and for a new neckline', () => {
    const base = shapeSign(body(14, 90), undefined);
    const short = shapeSign(body(14, 90), { lengthCm: 22, bicep: 30, hemCm: 30 });
    const long = shapeSign(body(14, 90), { lengthCm: 58, bicep: 30, hemCm: 24 });
    expect(new Set([base, short, long]).size).toBe(3);
    expect(shapeSign(body(26, 90), undefined)).not.toBe(base);
  });
  it('is empty with nothing worn, so nothing sews', () => {
    expect(shapeSign(undefined, undefined)).toBe('');
  });
});
