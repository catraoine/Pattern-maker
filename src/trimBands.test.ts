import { describe, expect, it } from 'vitest';
import { GARMENT_DRAFTING } from './garmentDrafts';
import { INITIAL, type Saved } from './savedWork';
import { COLLECTION } from './collection';
import { isBodice } from './garments';
import { EXAMPLE_BODY } from './measurements';
import { DEFAULT_BAND, bandDepth, hemLine, markBand } from './engine/trimBands';

// The embroidery band (Cat, Dec 6): her linen sheet's hemstitch on the lower half of the Leopard Shirt Dress's sleeves,
// the sheet's hem on the sleeve's hem.
const look = COLLECTION.find((l) => l.id === 'leopard-shirt-dress')!;
const sleeveOf = (band: typeof DEFAULT_BAND | null = DEFAULT_BAND, sleeveCuff?: 'turnback') => {
  if (!isBodice(look.choices)) throw new Error('the leopard shirt dress is a top carried to a mini');
  const saved = { ...INITIAL, bodice: { ...INITIAL.bodice, ...look.choices, sleeve: 'short', ...(sleeveCuff ? { sleeveCuff } : { sleeveCuff: 'none' }) } } as Saved;
  const r = GARMENT_DRAFTING.bodice.draft(EXAMPLE_BODY, { saved, form: 'womenswear', fabric: band ? { band } : undefined }, undefined);
  return r.sleeve;
};

describe('a hem line read from an outline', () => {
  it('follows the lowest edge across the piece', () => {
    const hem = hemLine([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }, { x: 10, y: 12 }, { x: 0, y: 10 }]);
    expect(hem(0)).toBeCloseTo(10, 0);
    expect(hem(10)).toBeGreaterThan(10.5);
    expect(hem(20)).toBeCloseTo(10, 0);
  });
});

describe('the band on the sleeve piece', () => {
  it('marks the band top and bottom, parallel to the hem at its height above it', () => {
    const pc = sleeveOf()!.pieces.find((p) => p.name === 'Sleeve')!;
    const top = pc.balance!.find((b) => b.label === 'BAND TOP')!;
    const bottom = pc.balance!.find((b) => b.label === 'BAND BOTTOM')!;
    const hem = hemLine(pc.outline.points());
    for (const q of bottom.pts) expect(hem(q.x) - q.y).toBeCloseTo(DEFAULT_BAND.above, 5);
    for (const q of top.pts) expect(hem(q.x) - q.y).toBeCloseTo(DEFAULT_BAND.above + bandDepth('hemstitch'), 5);
    expect(pc.labels.map((l) => l.text)).toContain('HEM ON THE FABRIC’S FINISHED EDGE');
  });

  it("takes no hem allowance and no cuff: the sheet's hem is the sleeve's hem", () => {
    const plain = sleeveOf(null)!.pieces.find((p) => p.name === 'Sleeve')!;
    const banded = sleeveOf()!.pieces.find((p) => p.name === 'Sleeve')!;
    expect(plain.allowances.hem).toBeGreaterThan(0);
    expect(banded.allowances.hem ?? 0).toBe(0);
    const cuffed = sleeveOf(DEFAULT_BAND, 'turnback')!;
    expect(cuffed.cuff).toBeUndefined();
    expect(sleeveOf(null, 'turnback')!.cuff).toBeDefined();
  });

  it('marks a band set above the hem on a cuffed sleeve too, keeping the cuff', () => {
    const r = sleeveOf({ ...DEFAULT_BAND, onEdge: false }, 'turnback')!;
    expect(r.cuff).toBeDefined();
    const labels = r.pieces.find((p) => p.name === 'Sleeve')!.balance?.map((b) => b.label) ?? [];
    expect(labels).toEqual(expect.arrayContaining(['BAND TOP', 'BAND BOTTOM']));
  });

  it('leaves every other piece alone', () => {
    const pc = { name: 'Bodice front', outline: { points: () => [] }, labels: [] };
    expect(markBand(pc, DEFAULT_BAND)).toBe(pc);
  });
});
