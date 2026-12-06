import { PDFFont, PDFPage } from 'pdf-lib';
import { afterEach, expect, it, vi } from 'vitest';
import { layout } from './export';
import { labelRoom, toTiledPdf } from './pdf';
import { draftSkirt } from './skirt';

// On the barrel trouser's A4 page A6, "UNDER B6" and an "OVER A5" moved off the pattern's lines still touched a solid
// cutting line (release walk, Dec 5): a label counted as clear with only 1 pt between its letters and a line, less than
// the line's own half width. The room it keeps clear now reaches 2 pt past its letters on every side.
afterEach(() => vi.restoreAllMocks());

it("the room a taping label keeps clear reaches 2 pt past its letters on every side", async () => {
  const labels: { text: string; size: number; font: PDFFont }[] = [];
  const real = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, t: string, o?: Parameters<PDFPage['drawText']>[1]) {
    if (/^(OVER|UNDER) [A-Z]\d+$/.test(t) && o?.font && o.size) labels.push({ text: t, size: o.size, font: o.font });
    return real.call(this, t, o as never);
  });
  const draft = draftSkirt({ waist: 70, full_hip: 96, waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 104 });
  await toTiledPdf(layout(draft.pieces, 'Knee a-line skirt', []), 'a4');
  expect(labels.length).toBeGreaterThan(0);
  for (const { text, size, font } of labels) {
    const w = font.widthOfTextAtSize(text, size);
    // The capitals' height, from the font itself.
    const face = (font as unknown as { embedder: { font: { capHeight: number; unitsPerEm: number } } }).embedder.font;
    const cap = (face.capHeight / face.unitsPerEm) * size;
    const at = { x: 100, y: 200 };
    const b = labelRoom(at, w, size);
    expect(b.x).toBeLessThanOrEqual(at.x - 2);
    expect(b.x + b.w).toBeGreaterThanOrEqual(at.x + w + 2);
    expect(b.y).toBeLessThanOrEqual(at.y - 2);
    expect(b.y + b.h).toBeGreaterThanOrEqual(at.y + cap + 2);
  }
});
