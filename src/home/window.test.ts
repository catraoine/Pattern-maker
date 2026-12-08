import { describe, expect, it } from 'vitest';
import { WINDOW_EMPTY, windowOutline, windowPanels, windowProblems } from './window';

const POINTED = { ...WINDOW_EMPTY, width: 400, leftRun: 120, flat: 160, rightRun: 120, high: 520, low: 400, lowRight: 410 };

describe('a window measured for curtains', () => {
  it('asks for every number before it plans', () => {
    expect(windowProblems('straight', WINDOW_EMPTY)).toEqual(['Width is still to measure.', 'Height is still to measure.']);
    expect(windowProblems('pointed', POINTED)).toEqual([]);
  });

  it('catches a pointed window whose parts miss its width, and corners higher than the top', () => {
    expect(windowProblems('pointed', { ...POINTED, flat: 150 })[0]).toMatch(/10\.0 cm less than the whole width/);
    expect(windowProblems('raked', { ...WINDOW_EMPTY, width: 200, high: 250, low: 260 })[0]).toMatch(/low side should be lower/);
  });

  it('refuses a part too narrow to hold a pleat', () => {
    expect(windowProblems('pointed', { ...POINTED, leftRun: 5, flat: 275 })[0]).toMatch(/at least 10 cm/);
  });

  it('makes a pointed window as a panel on each slope and the level middle, each slope its own height', () => {
    const panels = windowPanels('pointed', POINTED);
    expect(panels.map((p) => p.name)).toEqual(['Left slope', 'Middle', 'Right slope']);
    // The left slope falls 120 cm, the right 110, so their lowest pleats differ by 10.
    const lowest = (i: number) => Math.min(...panels[i].plan.pleats.map((p) => p.cut));
    expect(lowest(2) - lowest(0)).toBeCloseTo(10);
    expect(new Set(panels[1].plan.pleats.map((p) => p.cut)).size).toBe(1);
  });

  it('draws the top line across from the left', () => {
    expect(windowOutline('pointed', POINTED)).toEqual([{ x: 0, h: 400 }, { x: 120, h: 520 }, { x: 280, h: 520 }, { x: 400, h: 410 }]);
  });
});
