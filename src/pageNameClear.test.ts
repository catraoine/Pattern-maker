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
import { OVERLAP, PAGE_MARGIN, TEST_SQUARE_X, layout } from './engine/export';
import { toTiledPdf } from './engine/pdf';

// FP walk (Dec 9): on the pleated skirt's Letter pattern in inches, page A2's big faint name sat across the foot of the
// 10 cm test square. Page 1's name already went below its code card; every page the title block crosses does now.
const CM = 72 / 2.54;
describe("a page's big name keeps off the test square", () => {
  afterEach(() => vi.restoreAllMocks());
  for (const id of ['black-pleated-skirt', 'blush-shift', 'chocolate-barrel'])
    for (const paper of ['letter', 'a4'] as const)
      for (const unit of ['in', 'cm'] as const)
        it(`${id}, ${paper}, ${unit}`, async () => {
          const look = COLLECTION.find((l) => l.id === id)!;
          const values = withEstimates(EXAMPLE_BODY);
          const { garment, ...next } = lookPatch(look, values);
          const fabric = lookFabric(look.fabric);
          const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
          const saved = { ...INITIAL, ...next, garment, finish } as Saved;
          const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
          const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
          const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
          const sheet = layout(print.pieces, `Maison Tracé: ${look.name}`, print.notes, { pattern: look.name, madeFor: 'an example body' });
          const names: { page: PDFPage; text: string; y: number; size: number }[] = [];
          const real = PDFPage.prototype.drawText;
          vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, text: string, o?: Parameters<PDFPage['drawText']>[1]) {
            if (/^[A-Z]\d+$/.test(text) && (o?.size ?? 0) >= 60) names.push({ page: this, text, y: o?.y ?? 0, size: o?.size ?? 0 });
            return real.call(this, text, o as never);
          });
          await toTiledPdf(sheet, paper, { title: look.name, unit, part: 'pattern' });
          vi.restoreAllMocks();
          const a2 = names.find((n) => n.text === 'A2');
          expect(a2, 'page A2 is printed').toBeDefined();
          for (const n of names.filter((q) => q.text.startsWith('A'))) {
            const { width: pw, height: ph } = n.page.getSize();
            const ox = (Number(n.text.slice(1)) - 1) * (pw / CM - 2 * PAGE_MARGIN - OVERLAP);
            // The square on this page, in points from the page's foot, and the name's letters (about 0.75 of its size tall).
            const left = (PAGE_MARGIN + TEST_SQUARE_X - ox) * CM;
            const right = left + 10 * CM;
            const foot = ph - (PAGE_MARGIN + 3 + 10) * CM;
            const across = left < pw / 2 + 3 * CM && right > pw / 2 - 3 * CM;
            if (across) expect(n.y + 0.75 * n.size, `${n.text} is under the square`).toBeLessThan(foot);
          }
        });
});
