import { PDFPage } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY } from './measurements';
import { layout } from './engine/export';
import { toTiledPdf } from './engine/pdf';

// FN walk (Dec 8): the trouser booklet's page map named the big pieces but not the small ones. A narrow piece's name and
// its cutting share one line in its name block, and the map looked only above the cutting line for the name.
describe("the booklet's page map names every piece", () => {
  afterEach(() => vi.restoreAllMocks());
  const look = COLLECTION.find((l) => l.id === 'chocolate-barrel')!;
  const values = withEstimates(EXAMPLE_BODY);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  for (const paper of ['letter', 'a4'] as const)
    it(`on ${paper}, the trousers' fly pieces, welt and belt loops too`, async () => {
      const summary = { rows: print.spec.filter((r) => typeof r.finished === 'number'), checks: [], flat: print.flat, fabric: print.guide.fabric, lays: print.lays, madeFor: 'an example body', date: 'DEC 8, 2026', code: '0A0A-00-00-00-TEST' };
      const sheet = layout(print.pieces, `Maison Tracé: ${look.name}`, print.notes, { pattern: look.name, madeFor: 'an example body' });
      const pages = new Map<PDFPage, string[]>();
      const real = PDFPage.prototype.drawText;
      vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, text: string, o?: Parameters<PDFPage['drawText']>[1]) {
        pages.set(this, [...(pages.get(this) ?? []), text]);
        return real.call(this, text, o as never);
      });
      await toTiledPdf(sheet, paper, { title: look.name, guide: print.guide, summary, unit: 'cm', part: 'booklet' });
      const map = [...pages.values()].find((t) => t.includes('PAGE LAYOUT'))!.join(' ');
      for (const name of ['FLY FACING', 'FLY SHIELD', 'BACK WELT', 'BELT LOOPS', 'WAISTBAND, CURVED', 'POCKET LINING']) expect(map, name).toContain(name);
    });
});
