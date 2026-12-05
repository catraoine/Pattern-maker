import { PDFPage } from 'pdf-lib';
import { afterEach, expect, it, vi } from 'vitest';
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

// A barrel trouser tester taped her copy-shop A0 sheets and found the diamond labels didn't coincide (fit form, Dec 4):
// each diamond's "OVER A1" names the sheet it meets, but an A0 sheet said its own name only in the small print at its
// foot. Each sheet now carries its name large, as home pages do, and the diamonds' words are big enough to read from
// standing. The pairs are checked too: every "UNDER B1" on A1 has an "OVER A1" on B1.
afterEach(() => vi.restoreAllMocks());

it('each A0 sheet says its name large, and its diamonds pair with the sheet they name', async () => {
  const look = COLLECTION.find((l) => l.id === 'chocolate-barrel')!;
  // A fuller body, whose trousers take three A0 sheets.
  const values = withEstimates({ ...EXAMPLE_BODY, full_bust: 125, high_bust: 119, waist: 115, full_hip: 138 });
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  const sheet = layout(print.pieces, look.name, print.notes, { pattern: look.name, madeFor: 'Tester' }, { paper: 'a0' });
  const pages = new Map<PDFPage, { name?: string; big: string[]; marks: { text: string; size: number }[] }>();
  const real = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, text: string, o?: Parameters<PDFPage['drawText']>[1]) {
    if (!pages.has(this)) pages.set(this, { big: [], marks: [] });
    const pg = pages.get(this)!;
    const own = text.match(/^PAGE ([A-Z]\d+)$/);
    if (own) pg.name = own[1];
    if ((o?.size ?? 0) >= 200) pg.big.push(text);
    // The white edge drawn round a label on a busy spot is the same words again; only the black ones count.
    if (/^(OVER|UNDER) [A-Z]\d+$/.test(text) && !(o?.color && 'red' in o.color && o.color.red === 1)) pg.marks.push({ text, size: o?.size ?? 0 });
    return real.call(this, text, o as never);
  });
  await toTiledPdf(sheet, 'a0', { title: look.name, unit: 'cm', part: 'pattern' });
  const all = [...pages.values()];
  expect(all.length).toBeGreaterThan(1);
  for (const pg of all) {
    expect(pg.big, `sheet ${pg.name}`).toEqual([pg.name]);
    expect(pg.marks.length, `sheet ${pg.name}`).toBeGreaterThan(0);
    for (const m of pg.marks) {
      expect(m.size).toBeGreaterThanOrEqual(12);
      const [way, other] = m.text.split(' ');
      const there = all.find((q) => q.name === other);
      const back = `${way === 'UNDER' ? 'OVER' : 'UNDER'} ${pg.name}`;
      expect(there?.marks.filter((q) => q.text === back).length, `${pg.name} says ${m.text}`).toBe(pg.marks.filter((q) => q.text === m.text).length);
    }
  }
});
