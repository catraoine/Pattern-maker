import { describe, expect, it } from 'vitest';
import { drapeDesign } from '../../drapeSweep';
import { COLLECTION, lookPatch } from '../../collection';
import { EXAMPLE_BODY, EXAMPLE_VALUES } from '../../measurements';

// Bug hunt, Dec 31: sewn trouser legs hung 15 to 20 cm longer than their cut (three times the light pull down the
// whole leg), past the form's feet, so every trouser's hem ran off the bottom of All round. Each leg now hangs within a
// few cm of its cut length, as a skirt does.
describe('sewn trouser legs hang near their cut length', () => {
  const m = { ...EXAMPLE_VALUES, ...EXAMPLE_BODY } as never;
  const cases: [string, Record<string, unknown>, 'cotton' | 'linen'][] = [
    ['Chocolate Barrel Trouser', lookPatch(COLLECTION.find((l) => l.id === 'chocolate-barrel')!, m), 'cotton'],
    ['plain trousers', {}, 'cotton'],
    ['plain trousers', {}, 'linen'],
  ];
  for (const [name, saved, fibre] of cases) {
    it(`${name} in ${fibre}`, () => {
      const d = drapeDesign({ garment: 'trousers', saved: saved as never, fibre }, m);
      expect(d.quality?.ok).toBe(true);
      for (const p of d.panels.filter((q) => /peplum/.test(q.role))) {
        // From the top of the leg piece to its hem, as cut (the pattern runs down in -v) and as sewn: the top edge's
        // mean height against the hem's lowest point.
        const v = (i: number) => p.uv[i * 2 + 1];
        const c = (i: number) => d.pos[(p.base + i) * 3 + 1];
        const ids = Array.from({ length: p.uv.length / 2 }, (_, i) => i);
        const top = Math.max(...ids.map(v));
        const low = Math.min(...ids.map(v));
        const tops = ids.filter((i) => v(i) > top - 1);
        const topC = tops.reduce((t, i) => t + c(i), 0) / tops.length;
        const lowC = Math.max(...ids.filter((i) => v(i) < low + 1).map(c));
        const stretch = (lowC - topC) / (top - low);
        expect(stretch, p.role).toBeLessThan(1.08);
      }
    }, 120_000);
  }
});

// The Gold Python Bermuda in its silk fell back to the drawing on the bug hunt walk's petite body the night the lighter
// leg pull went live (Jan 2): under the light pull its short front folded into a fin. A leg that short keeps the heavier
// pull. These are the measurements the app sewed that body with, as its drape job had them.
describe('a short leg keeps the heavier pull', () => {
  const PETITE = {
    waist: 64, full_bust: 82, full_hip: 88, waist_to_floor: 94, height: 152, waist_to_hip: 20.5, waist_to_knee: 52, crotch_depth: 27, crotch_length: 70, low_waist: 88, neck: 33.5,
    shoulder_length: 11.3, across_back: 31, across_front: 29, front_hps_to_waist: 41.5, bust_depth: 23.6, apex_separation: 15.6, armscye: 36.8,
  } as never;
  it('the Gold Python Bermuda sews in silk on a petite body', () => {
    const d = drapeDesign({ garment: 'trousers', saved: lookPatch(COLLECTION.find((l) => l.id === 'gold-shorts')!, PETITE) as never, fibre: 'silk' }, PETITE);
    expect(d.quality?.problems).toEqual([]);
  }, 120_000);
});
