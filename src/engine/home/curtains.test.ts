import { describe, expect, it } from 'vitest';
import { CURTAIN_DEFAULT, planCurtain, slope, topAt, widthCheck } from './curtains';

// The numbers cut_plan.py gives for the friend's window plan (Dec 5 2026), so the app and the plan she was sent agree.
describe('curtains on a sloped top', () => {
  it('matches cut_plan.py for a 120 by 120 slope under a 520 cm top', () => {
    const plan = planCurtain(slope(120, 120, 520));
    expect(plan.pleats).toHaveLength(12);
    expect(plan.fold).toBe(15);
    expect(plan.pleats.slice(0, 4).map((p) => [p.anchor, p.drop, p.cut])).toEqual([[510, 506, 533], [500, 496, 523], [490, 486, 513], [480, 476, 503]]);
    expect(plan.pleats[11].cut).toBeCloseTo(423);
  });

  it('matches cut_plan.py for a 125 by 90 slope, 12 cm pleats, plus the 5 cm it left off past the last pleat', () => {
    const plan = planCurtain(slope(125, 90, 480), { ...CURTAIN_DEFAULT, spacing: 12, fullness: 2 });
    // cut_plan.py: 240 cm flat, its last three points at 204, 216, 228. Ten pleats cover 120 of the 125 cm run, and the
    // 5 cm past the last one is now kept as a flat face, so everything moves 5 cm along.
    expect(Math.round(plan.flatWidth)).toBe(245);
    const tail = plan.cuttingLine.slice(-4, -1).map((c) => [c.across, Math.round(c.height * 10) / 10]);
    expect(tail).toEqual([[209, 485.7], [221, 494.4], [233, 494.4]]);
    expect(Math.min(...plan.pleats.map((p) => p.cut))).toBeCloseTo(416.6, 1);
  });

  it('cuts both edges to the top line\'s own height there, not the nearest pleat\'s', () => {
    const plan = planCurtain(slope(120, 120, 520));
    expect(plan.cuttingLine[0]).toMatchObject({ across: 0, height: 400 - 4 + 27 });
    expect(plan.cuttingLine[plan.cuttingLine.length - 1]).toMatchObject({ height: 520 - 4 + 27 });
  });

  it('refuses a window narrower than one pleat', () => {
    expect(() => planCurtain(slope(8, 5, 300))).toThrow();
  });

  it('cuts every fabric width to the tallest point it holds and says where the joins fall', () => {
    const plan = planCurtain(slope(120, 120, 520));
    expect(plan.drops).toHaveLength(Math.ceil(plan.flatWidth / 140));
    // The panel rises towards its high corner, so the last width is the tallest.
    expect(plan.drops[plan.drops.length - 1].length).toBeCloseTo(543);
    expect(plan.metres).toBeCloseTo(plan.drops.reduce((s, d) => s + d.length, 0) / 100);
    expect(plan.seams).toHaveLength(plan.drops.length - 1);
  });
});

describe('a straight top', () => {
  it('gives every pleat the same length', () => {
    const plan = planCurtain([{ x: 0, h: 250 }, { x: 200, h: 250 }]);
    expect(new Set(plan.pleats.map((p) => p.cut)).size).toBe(1);
    expect(plan.pleats[0].cut).toBe(250 - 3 - 1 + 2 + 20 + 5);
  });
});

describe('the top line', () => {
  it('reads between its points and stays level past its ends', () => {
    const top = [{ x: 0, h: 400 }, { x: 100, h: 500 }, { x: 300, h: 500 }, { x: 400, h: 400 }];
    expect(topAt(top, 50)).toBe(450);
    expect(topAt(top, 200)).toBe(500);
    expect(topAt(top, 350)).toBe(450);
    expect(topAt(top, 500)).toBe(400);
  });

  it('refuses a top line that doubles back', () => {
    expect(() => planCurtain([{ x: 0, h: 300 }, { x: 100, h: 280 }, { x: 50, h: 260 }])).toThrow();
  });

  it('flags a pointed window whose parts do not add up to its width', () => {
    expect(widthCheck(400, 120, 160, 120).ok).toBe(true);
    expect(widthCheck(400, 120, 155, 120)).toEqual({ off: 5, ok: false });
  });
});
