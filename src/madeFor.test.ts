import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY } from './measurements';
import { layout, textWidth } from './engine/export';
import { madeForOf } from './madeFor';

// The example body's PDFs said "MADE FOR ME" and "DRAFTED TO YOU" under the app's warning that the example won't fit
// you (ER walk, Nov 29): printed from the example, they name the example body.
describe('who the pattern says it is made for', () => {
  it('is the example body when the example is printed, and the person otherwise', () => {
    expect(madeForOf('Me', true)).toBe('an example body');
    expect(madeForOf('Me')).toBe('Me');
    expect(madeForOf('Sam', false)).toBe('Sam');
  });

  // The title card on page 1 still holds its whole line with the longer words (as pageOneCode.test.ts checks for "Me").
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`${id}: "MADE FOR AN EXAMPLE BODY" fits in the title card`, () => {
      const look = COLLECTION.find((l) => l.id === id)!;
      const values = withEstimates(EXAMPLE_BODY);
      const { garment, ...next } = lookPatch(look, values);
      const fabric = lookFabric(look.fabric);
      const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
      const saved = { ...INITIAL, ...next, garment, finish } as Saved;
      const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
      const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
      const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
      const sheet = layout(print.pieces, `Maison Tracé: ${look.name}`, print.notes, { pattern: look.name, name: look.name, madeFor: madeForOf('Me', true), date: '29 NOV 2026', edition: 'EDITION 1', code: '1234-100-90-0-AB12' });
      const said = sheet.prims.filter((pr) => pr.kind === 'text' && pr.text.includes('MADE FOR AN EXAMPLE BODY'));
      expect(said.length).toBeGreaterThan(0);
      for (const pr of sheet.prims)
        if (pr.kind === 'text' && pr.piece === undefined && Math.abs(pr.at.x - 32.2) < 0.01) expect(pr.at.x + textWidth(pr.text, pr.size, pr.tracking ?? 0), pr.text).toBeLessThanOrEqual(59);
    });
});
