import { describe, expect, it } from 'vitest';
import { labelSpot } from './pdf';

// The release walk (Dec 4): an Ice Peplum front opened out from its fold is a half ring, and its name, centred in the
// ring's box, sat over the inner curve.
describe('a cutting layout name', () => {
  const ring = [
    ...Array.from({ length: 41 }, (_, i) => ({ x: 100 + 60 * Math.cos((Math.PI * i) / 40), y: 60 * Math.sin((Math.PI * i) / 40) })),
    ...Array.from({ length: 41 }, (_, i) => ({ x: 100 + 30 * Math.cos(Math.PI - (Math.PI * i) / 40), y: 30 * Math.sin(Math.PI - (Math.PI * i) / 40) })),
  ];
  const mid = { x: 100, y: 30 };
  const inRing = (p: { x: number; y: number }) => {
    const r = Math.hypot(p.x - 100, p.y);
    return r > 30 && r < 60 && p.y > 0;
  };

  it('moves off a curve that runs through the middle of its box', () => {
    const w = 30;
    const h = 7;
    const at = labelSpot(ring, w, h, mid)!;
    expect(at).toBeDefined();
    for (const dx of [-w / 2, 0, w / 2]) for (const dy of [-h / 2, h / 2]) expect(inRing({ x: at.x + dx, y: at.y + dy })).toBe(true);
  });

  it('stays in the middle of a plain box', () => {
    const box = [{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 40 }, { x: 0, y: 40 }];
    expect(labelSpot(box, 30, 7, { x: 40, y: 20 })).toEqual({ x: 40, y: 20 });
  });

  it('gives up on a piece too small for it', () => {
    const box = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }, { x: 0, y: 5 }];
    expect(labelSpot(box, 30, 7, { x: 5, y: 2.5 })).toBeUndefined();
  });
});
