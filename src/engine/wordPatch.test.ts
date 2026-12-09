import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { Sheet } from './export';
import { grownWords, textCorners } from './export';
import { toProjectorPdf } from './pdf';

// EV walk, Dec 1: the Black Pleated Skirt's pleat lines ran through its name and piece line, too close together for the
// name to sit between them. A piece's words sit on a patch of paper drawn over the lines, so a line stops short of them.
const sheet = (piece: number | undefined): Sheet => ({
  width: 20,
  height: 20,
  prims: [
    { kind: 'text', at: { x: 10, y: 10 }, text: 'SKIRT FRONT', size: 1.6, rotate: 0, anchor: 'middle', face: 'label', piece },
    { kind: 'poly', pts: [{ x: 10, y: 2 }, { x: 10, y: 18 }], style: 'mark', closed: false, piece },
  ],
});

async function ops(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  const contents = doc.getPage(doc.getPageCount() - 1).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
  return streams.map((s) => new TextDecoder().decode(decodePDFRawStream(s as PDFRawStream).decode())).join('\n');
}

describe("a piece's words", () => {
  it('sit on a patch of paper drawn after the lines, then the words', async () => {
    const text = await ops(await toProjectorPdf(sheet(0), { dark: false }));
    const line = text.indexOf('\nS\n');
    const patch = text.search(/1 1 1 rg[\s\S]*?\nf\n/);
    const words = text.indexOf('BT', patch);
    expect(line).toBeGreaterThan(-1);
    expect(patch).toBeGreaterThan(line);
    expect(words).toBeGreaterThan(patch);
  });

  it('take the paper of a black projector page', async () => {
    const text = await ops(await toProjectorPdf(sheet(0), { dark: true }));
    const line = text.indexOf('\nS\n');
    expect(line).toBeGreaterThan(-1);
    expect(text.slice(line)).toMatch(/0 0 0 rg[\s\S]*?\nf\n[\s\S]*BT/);
  });

  it('only on a piece: the sheet’s own words are left as they were', async () => {
    expect(await ops(await toProjectorPdf(sheet(undefined), { dark: false }))).not.toMatch(/1 1 1 rg[\s\S]*?\nf\n/);
  });
});

// A wide leg tester found the projector's words hard to read on the cloth, the waistband's FOLD LINE among them (Dec 6):
// on the paper they're a soft grey, which projected light washes out. On a projector page every word is full strength.
describe('words on a projector page', () => {
  const grey: Sheet = { width: 20, height: 20, prims: [{ kind: 'text', at: { x: 10, y: 10 }, text: 'FOLD LINE', size: 0.5, rotate: 0, anchor: 'middle', face: 'label', grey: 0.35 }] };
  it('are black on a light page, not grey', async () => {
    const text = await ops(await toProjectorPdf(grey, { dark: false }));
    expect(text).toMatch(/BT\n0 0 0 rg/);
    expect(text).not.toMatch(/0\.35 0\.35 0\.35 rg/);
  });
  it('are white on a black page', async () => {
    expect(await ops(await toProjectorPdf(grey, { dark: true }))).toMatch(/BT\n1 1 1 rg/);
  });
});

// FK walk (Dec 7): projected onto fabric, the projector file's words were 2 to 3 mm tall and its stitching line a grey
// dash 0.1 mm wide, faint on the cloth. Cat picked bolder: lines at least 1 pt, words at least 0.7 cm, every line black.
describe('a projector page is bold enough to see on cloth', () => {
  const small: Sheet = {
    width: 20,
    height: 20,
    prims: [
      { kind: 'text', at: { x: 10, y: 5 }, text: 'SIDE SEAM', size: 0.3, rotate: 0, anchor: 'middle', face: 'label', piece: 0 },
      { kind: 'poly', pts: [{ x: 2, y: 10 }, { x: 18, y: 10 }], style: 'stitch', closed: false, piece: 0 },
    ],
  };
  // At 1 pt the lines still read thin on fabric (FM walk, Dec 8): a projector's pixel is about 1 mm on the cloth.
  it('draws lines at least 1 mm wide, black', async () => {
    const text = await ops(await toProjectorPdf(small, { dark: false }));
    const widths = [...text.matchAll(/([\d.]+) w\n/g)].map((m) => Number(m[1]));
    expect(widths.length).toBeGreaterThan(0);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual((0.1 * 72) / 2.54 - 0.01);
    expect(text).not.toMatch(/0\.35 0\.35 0\.35 RG/);
  });
  it('grows a small word with room round it to 0.7 cm', async () => {
    const text = await ops(await toProjectorPdf(small, { dark: false }));
    const sizes = [...text.matchAll(/ ([\d.]+) Tf\n/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeCloseTo((0.7 * 72) / 2.54, 0);
  });
  it('grows a word only as far as it crosses no line it was clear of', () => {
    // SIDE SEAM sits between two lines 0.6 cm apart: at 0.7 cm it would cross them, so it grows only as far as fits.
    const tight: Sheet = { ...small, prims: [small.prims[0], ...[4.5, 5.1].map((y): Sheet['prims'][number] => ({ kind: 'poly', pts: [{ x: 2, y }, { x: 18, y }], style: 'stitch', closed: false, piece: 0 }))] };
    const [word] = grownWords(tight, 0.7 / 0.85).prims as Extract<Sheet['prims'][number], { kind: 'text' }>[];
    expect(word.size).toBeLessThan(0.7 / 0.85);
    expect(word.size).toBeGreaterThan(0.3);
    for (const q of textCorners(word)) expect(q.y > 4.5 && q.y < 5.1).toBe(true);
    const [roomy] = grownWords(small, 0.7 / 0.85).prims as Extract<Sheet['prims'][number], { kind: 'text' }>[];
    expect(roomy.size).toBeCloseTo(0.7 / 0.85, 5);
  });
});
