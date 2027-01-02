import { describe, expect, it } from 'vitest';
import { drapeDesign } from '../../drapeSweep';
import { COLLECTION, lookPatch } from '../../collection';
import { EXAMPLE_BODY, EXAMPLE_VALUES } from '../../measurements';
import type { Saved } from '../../savedWork';
import { setKnob } from './knob';

// Jan 1: in All round the Chocolate Barrel Trouser's legs hung nearly straight, no wider at the knee than the thigh
// seen from the front, where its Front drawing and CLO's drape bow out to the knee and in to the hem.
describe('a barrel leg sewn in All round', () => {
  const m = { ...EXAMPLE_VALUES, ...EXAMPLE_BODY } as never;
  const look = COLLECTION.find((l) => l.id === 'chocolate-barrel')!;
  const saved = lookPatch(look, m) as Partial<Saved>;
  /** The leg's outside, the furthest out its cloth reaches, at each height (cm down from the waist). */
  const outside = (knobs: Record<string, number> = {}) => {
    for (const [k, v] of Object.entries(knobs)) setKnob(k, v);
    const d = drapeDesign({ garment: 'trousers', saved, fibre: 'cotton' }, m);
    for (const k of Object.keys(knobs)) setKnob(k, undefined);
    return (y: number) => {
      let x = -Infinity;
      for (const p of d.panels) if (!p.hidden && /peplum/.test(p.role)) for (let i = 0; i < p.uv.length / 2; i++) {
        const k = (p.base + i) * 3;
        if (Math.abs(d.pos[k + 1] - y) < 2) x = Math.max(x, d.pos[k]);
      }
      return x;
    };
  };
  const now = outside();
  it('swells out past the thigh to the knee', () => {
    expect(now(75) - now(35)).toBeGreaterThan(3);
  });
  it('curves back in to the hem', () => {
    expect(now(75) - now(120)).toBeGreaterThan(4);
  });
  it('is wider at the knee than the leg hung as a soft tube', () => {
    expect(now(75) - outside({ __noBarrelSwell: 1 })(75)).toBeGreaterThan(2.5);
  });
});
