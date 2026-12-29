import { describe, expect, it } from 'vitest';
import { COLLECTION, lookChoices } from './collection';
import { drapeDesign } from './drapeSweep';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY } from './measurements';
import type { Saved } from './savedWork';

// The Black Pleated Skirt in the All round view. Its hem was redrawn to run nearly flat from the side seam to the
// centre, with the front cut shorter at the centre than the back (hemLift.ts), and the drawing then lost its pleats
// and hung the back below the front at the side seam: a release was held for it (Dec 23).
const look = COLLECTION.find((l) => l.id === 'black-pleated-skirt')!;
const values = withEstimates(EXAMPLE_BODY);
const d = drapeDesign({ garment: 'skirt', saved: { choices: lookChoices(look, values) as Saved['choices'] }, fibre: 'wool', crisp: true }, values);

describe('the Black Pleated Skirt, All round', () => {
  it('is sewn, not shown as its stand-in drawing', () => {
    expect(d.quality?.problems).toEqual([]);
  });

  it('draws the shadow inside the box pleats of both the front and the back', () => {
    for (const role of ['peplum-front', 'peplum-back']) {
      const k = d.panels.findIndex((p) => p.role === role);
      const end = k + 1 < d.panels.length ? d.panels[k + 1].base : d.pos.length / 3;
      let dark = 0;
      for (let i = d.panels[k].base; i < end; i++) if ((d.shade?.[i] ?? 0) > 0.4) dark++;
      // (With every pleat read as sitting on the side seam, none was shaded: a handful of points at most.)
      expect(dark, role).toBeGreaterThan(40);
    }
  });

  it('hangs its front and back hems at one level, so they meet at the side seam', () => {
    const hems = d.lines.filter((l) => l.kind === 'hem').map((l) => l.ids.map((i) => d.pos[i * 3 + 1]));
    expect(hems.length).toBe(2);
    const all = hems.flat();
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(0.2);
  });
});
