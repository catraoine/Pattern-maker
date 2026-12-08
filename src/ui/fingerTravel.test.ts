import { describe, expect, it } from 'vitest';
import { fingerTravel } from './HemMarks';

// A drawing at `pxPerCm` screen pixels to the centimetre.
const svg = (pxPerCm: number) => ({ getScreenCTM: () => ({ d: pxPerCm }) }) as unknown as SVGSVGElement;

// EQ walk, Nov 29: on a phone a finger's 40 px moved the hem far more than on a laptop.
describe('a finger dragging a hem', () => {
  it('moves it finely at first on a phone-sized drawing, about a centimetre for 12 px', () => {
    const phone = svg(3.6);
    expect(fingerTravel(40 / 3.6, true, phone)).toBeLessThan(4);
    expect(fingerTravel(-40 / 3.6, true, phone)).toBeGreaterThan(-4);
  });

  it('still runs from the shortest length to the longest in one drag', () => {
    const phone = svg(3.6);
    expect(fingerTravel(400 / 3.6, true, phone)).toBeGreaterThan(80);
  });

  it('moves smoothly, with no jump where the fine part ends', () => {
    const phone = svg(3.6);
    const at = (px: number) => fingerTravel(px / 3.6, true, phone);
    expect(at(120.5) - at(119.5)).toBeLessThan(0.5);
  });

  it('follows a mouse exactly', () => {
    expect(fingerTravel(10, false, svg(3.6))).toBe(10);
  });
});
