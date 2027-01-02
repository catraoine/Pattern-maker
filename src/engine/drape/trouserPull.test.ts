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
