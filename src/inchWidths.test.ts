import { describe, expect, it } from 'vitest';
import { FABRIC_WIDTHS, INCH_FABRIC_WIDTHS, layPlans, widthFor, widthWords, widthsLike } from './engine/layplan';
import { inInches } from './units';
import { draftSkirt } from './engine/skirt';
import { waistbandPiece } from './engine/finishing';

// Inch files said "55⅛ in fabric", a width no inch shop sells (FQ walk, Dec 9). Cat picked 45, 54 and 60 in cloth, with
// the cutting layouts worked out on those exact widths.
describe('inch fabric widths', () => {
  it('are the widths inch shops sell, read back as whole inches', () => {
    expect(INCH_FABRIC_WIDTHS.map(widthWords)).toEqual(['45 in', '54 in', '60 in']);
    expect(FABRIC_WIDTHS.map(widthWords)).toEqual(['115 cm', '140 cm', '150 cm']);
    expect(INCH_FABRIC_WIDTHS.map((w) => inInches(`2.4 m of woven fabric, ${w} cm wide`))).toEqual(INCH_FABRIC_WIDTHS.map((_, i) => `2⅝ yd of woven fabric, ${[45, 54, 60][i]} in wide`));
  });

  it('keep the narrow, middle or wide choice when the unit changes, and saved cm work opens on the inch width', () => {
    expect(FABRIC_WIDTHS.map((w) => widthFor(w, 'in'))).toEqual([...INCH_FABRIC_WIDTHS]);
    expect(INCH_FABRIC_WIDTHS.map((w) => widthFor(w, 'cm'))).toEqual([...FABRIC_WIDTHS]);
    expect(widthFor(140, 'cm')).toBe(140);
    expect(widthFor(137.16, 'in')).toBe(137.16);
    expect(widthsLike(137.16)).toEqual(INCH_FABRIC_WIDTHS);
    expect(widthsLike(140)).toEqual(FABRIC_WIDTHS);
  });

  it('lay the pieces out on the inch cloth itself', () => {
    const d = draftSkirt({ waist: 70, full_hip: 96, waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 104 });
    const pieces = [...d.pieces, waistbandPiece(d, 1.5)];
    for (const [i, w] of INCH_FABRIC_WIDTHS.entries()) {
      const lay = layPlans(pieces, w)[0];
      expect(lay.width).toBe(w);
      expect(lay.across).toBeLessThan(layPlans(pieces, FABRIC_WIDTHS[i])[0].across + (w > FABRIC_WIDTHS[i] ? 2 : 0));
      expect(lay.placements.every((pl) => pl.pts.every((q) => q.x <= lay.across + 0.01))).toBe(true);
    }
  });
});
