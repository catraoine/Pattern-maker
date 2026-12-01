import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { Sheet } from './export';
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
