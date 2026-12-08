import { PDFPage } from 'pdf-lib';
import { afterEach, expect, it, vi } from 'vitest';
import type { Sheet } from './export';
import { toTiledPdf } from './pdf';

// FJ walk, Dec 7: on an Ice Peplum A4 page, "OVER E4" printed on the piece's MADE FOR YOU line. The piece's information
// ran down the page just beside the diamond, filling every place the words were tried, so they printed over it (on a
// white halo). Now they step on out, up to 3 cm, before printing over anything.
afterEach(() => vi.restoreAllMocks());

it('a diamond\'s words step past a block of words beside it rather than print over it', async () => {
  const white: string[] = [];
  const real = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, t: string, o?: Parameters<PDFPage['drawText']>[1]) {
    const c = o?.color as { red?: number } | undefined;
    if (/^(OVER|UNDER) [A-Z]\d+$/.test(t) && c?.red === 1) white.push(t);
    return real.call(this, t, o as never);
  });
  // Two A4 pages side by side; four lines of words run down the second page from just right of the join, past its upper
  // diamond (17.2 cm down), as a piece's information block does when the piece lies along the join.
  const line = 'PIECE 4 OF 9 · CUT 2 (1 PAIR) · SELF FABRIC';
  const sheet: Sheet = {
    width: 34,
    height: 25,
    prims: [
      // A piece's cutting line across both pages, so both print.
      { kind: 'poly', pts: [{ x: 4, y: 4 }, { x: 30, y: 4 }, { x: 30, y: 22 }, { x: 4, y: 22 }], style: 'cut', closed: true, piece: 0 },
      ...[19.3, 19.9, 20.5, 21.1].map((x) => ({ kind: 'text', at: { x, y: 17 }, text: line, size: 0.5, rotate: 90, anchor: 'middle', face: 'label', piece: 0 }) as const),
    ],
  };
  await toTiledPdf(sheet, 'a4');
  expect(white).toEqual([]);
});
