import { describe, expect, it } from 'vitest';
import { drapeDesign } from '../../drapeSweep';
import { setKnob } from './knob';

// A halter's strap stood up behind the neck as a flap on every halter (open findings ED5): laid round the neck now, and
// the quality check catches it if it stands off again.
const halter = (fit: string, silhouette: string, length: string, fibre: string) => ({ garment: 'dress' as const, saved: { dress: { garment: 'dress', fit, bodice: { garment: 'bodice', fit, neckline: 'halter', length: 'waist', darts: 'bust_waist', sleeve: 'none', sleeveShape: 'straight' }, skirt: { fit, silhouette, length }, waistSeam: 'natural' } } as never, fibre: fibre as never });

describe('a halter strap', () => {
  it('lies round the neck, in silk and in cotton', () => {
    for (const d of [halter('fitted', 'trumpet', 'maxi', 'silk'), halter('regular', 'a_line', 'knee', 'cotton')]) expect(drapeDesign(d).quality?.problems ?? []).toEqual([]);
  });
  it('is caught by the quality check when it stands off the neck', () => {
    setKnob('__noHalterLay', 1);
    try {
      const problems = drapeDesign(halter('fitted', 'trumpet', 'maxi', 'silk')).quality?.problems ?? [];
      expect(problems.map((p) => p.check)).toContain('strap');
    } finally {
      setKnob('__noHalterLay', undefined);
    }
  });
  it('turns its end round to the side of the neck, not up the front of it', () => {
    // (It stood up the front of the neck as a thin strip, about 0.5 of a right angle round from the centre front.)
    const d = drapeDesign(halter('fitted', 'trumpet', 'maxi', 'silk')) as unknown as { panels: { role: string; base: number; uv: number[] }[]; pos: Float64Array };
    const p = d.panels.find((q) => q.role === 'front')!;
    const top = [...Array(p.uv.length / 2).keys()].reduce((b, i) => (p.uv[2 * i + 1] > p.uv[2 * b + 1] ? i : b), 0);
    const I = (p.base + top) * 3;
    expect(Math.atan2(d.pos[I], d.pos[I + 2])).toBeGreaterThan(1.1);
  });
  it('has its ties drawn round the back of the neck to a knot at the centre back, and hanging down the back', () => {
    const d = drapeDesign(halter('regular', 'a_line', 'knee', 'cotton')) as unknown as { panels: { role: string; base: number; uv: number[] }[]; pos: Float64Array };
    const tie = d.panels.find((q) => q.role === 'tie');
    expect(tie).toBeDefined();
    const pts = [...Array(tie!.uv.length / 2).keys()].map((i) => [d.pos[(tie!.base + i) * 3], d.pos[(tie!.base + i) * 3 + 1], d.pos[(tie!.base + i) * 3 + 2]]);
    expect(pts.some(([x, , z]) => x < 1 && z < 0)).toBe(true);
    const cs = pts.map((q) => q[1]);
    expect(Math.max(...cs) - Math.min(...cs)).toBeGreaterThan(20);
  });
  it('bridges evenly across the centre front, with no ridge down the fold', () => {
    // (The fold stood up to 2 cm proud of the cloth 1.6 cm either side, drawn as a wavy line.)
    const d = drapeDesign(halter('fitted', 'trumpet', 'maxi', 'silk')) as unknown as { panels: { role: string; base: number; uv: number[] }[]; pos: Float64Array };
    const p = d.panels.find((q) => q.role === 'front')!;
    const at = [...Array(p.uv.length / 2).keys()].map((i) => ({ x: p.uv[2 * i], y: -p.uv[2 * i + 1], z: d.pos[(p.base + i) * 3 + 2] }));
    const y0 = Math.min(...at.map((q) => q.y));
    for (const c of at.filter((q) => q.x < 0.05 && q.y > y0 + 10 && q.y < y0 + 16)) {
      const near = at.filter((q) => Math.abs(q.x - 1.6) < 0.3 && Math.abs(q.y - c.y) < 1.5);
      for (const q of near) expect(c.z - q.z).toBeLessThan(1);
    }
  });
});
