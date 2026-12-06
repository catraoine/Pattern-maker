import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY } from './measurements';
import { layout, toSvg } from './engine/export';
import { inInches } from './units';

// No middle dots anywhere (Cat, Nov 22), and the printed patterns still had them on every piece's information line,
// seam labels and page footers (Print clip, Dec 6). Every launch piece's sheet is read in cm and in inches.
const IDS = ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest', 'ivory-slip'];

describe('the printed patterns have no middle dots', () => {
  for (const id of IDS.filter((i) => COLLECTION.some((l) => l.id === i)))
    it(id, () => {
      const look = COLLECTION.find((l) => l.id === id)!;
      const values = withEstimates(EXAMPLE_BODY);
      const { garment, ...next } = lookPatch(look, values);
      const fabric = lookFabric(look.fabric);
      const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
      const saved = { ...INITIAL, ...next, garment, finish } as Saved;
      const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
      const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
      const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
      const sheet = layout(print.pieces, look.name, print.notes, { pattern: look.name, madeFor: 'Me', date: '6 DEC 2026', edition: 'EDITION 1' });
      const words = sheet.prims.flatMap((pr) => (pr.kind === 'text' ? [pr.text, inInches(pr.text)] : []));
      expect(words.filter((w) => w.includes('·'))).toEqual([]);
      expect(toSvg(sheet)).not.toContain('·');
    });
});
