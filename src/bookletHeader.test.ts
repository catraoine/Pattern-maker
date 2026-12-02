import { PDFPage, type PDFFont } from 'pdf-lib';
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


  // A tester's own tape measurements, in inches, with a long front length for her bust depth.

// ES walk, Nov 29: on the example body's Blush Shift A4 booklet, page 2's line "MAISON TRACÉ · MADE FOR AN EXAMPLE BODY ·
// date · CODE ..." ran off the page's right edge and cut the pattern code's last letter, the code the fit form asks for.
// A long name for whom it was made did the same. The line now goes onto a second, the code whole.
describe('the booklet header keeps to the page', () => {
  afterEach(() => vi.restoreAllMocks());
  const look = COLLECTION.find((l) => l.id === 'blush-shift')!;
  const values = withEstimates(EXAMPLE_BODY);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  const code = '0A0A-00-00-00-TEST';
  for (const madeFor of ['an example body', 'Me', 'Marie-Christine Van der Berg'])
    for (const paper of ['a4', 'letter'] as const)
      it(`made for ${madeFor}, ${paper}: every word of it on the page, the code whole`, async () => {
        const summary = { rows: print.spec.filter((r) => typeof r.finished === 'number'), checks: [], flat: print.flat, fabric: print.guide.fabric, lays: print.lays, madeFor, date: 'NOV 29, 2026', code };
        const sheet = layout(print.pieces, `Maison Tracé: ${look.name}`, print.notes, { pattern: look.name, madeFor });
        const out: { text: string; x1: number; pw: number }[] = [];
        const real = PDFPage.prototype.drawText;
        vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, text: string, o?: { x?: number; size?: number; font?: PDFFont }) {
          // Character spacing is set apart from drawText: 0.3 of the size, as the header uses.
          if (text.startsWith('MAISON TRAC') || text.startsWith('CODE ') || text.includes(code)) out.push({ text, x1: (o?.x ?? 0) + (o?.font && o.size ? o.font.widthOfTextAtSize(text, o.size) + 0.3 * o.size * (text.length - 1) : 0), pw: this.getWidth() });
          return real.call(this, text, o as never);
        });
        await toTiledPdf(sheet, paper, { title: look.name, guide: print.guide, summary, unit: 'cm', part: 'booklet' });
        const header = out.filter((l) => /^MAISON TRAC|^CODE |MADE FOR|NOV 29/.test(l.text) && !/DRAFTED/.test(l.text));
        expect(header.some((l) => l.text.includes(`CODE ${code}`))).toBe(true);
        // The account's own person reads "MADE FOR YOU", as the cover's "DRAFTED TO YOU" (ES walk, Nov 29).
        if (madeFor === 'Me') expect(header.map((l) => l.text).join(' ')).toContain('MADE FOR YOU');
        // Inside the page's 2 cm margin.
        for (const l of header) expect(l.x1, l.text).toBeLessThanOrEqual(l.pw - (2 * 72) / 2.54 + 0.5);
      });
});
