import { describe, expect, it } from 'vitest';
import { lightness, sideFills } from './diagramColour';
import { DIAGRAMS, keyFor } from './diagrams';
import { FRAME_SETS } from './stepFrames';

describe('sewing drawings in colour by side', () => {
  it("tints the right side in the garment's own colour, lifted on dark cloth and deepened on near-white", () => {
    const blush = sideFills('#e2b5aa');
    // Blush stays pink: more red than blue, and clearly darker than the pale wrong side.
    const [r, , b] = [1, 3, 5].map((i) => parseInt(blush.right.slice(i, i + 2), 16));
    expect(r - b).toBeGreaterThan(30);
    expect(lightness(blush.wrong) - lightness(blush.right)).toBeGreaterThan(0.08);
    // Chocolate is lifted so ink lines and labels read on it.
    expect(lightness(sideFills('#3d2418').right)).toBeGreaterThan(0.45);
    // Ivory still stands apart from the wrong side.
    const ivory = sideFills('#f2ecdc');
    expect(lightness(ivory.wrong) - lightness(ivory.right)).toBeGreaterThan(0.08);
    // Red stitching still shows on rust and red cloth.
    for (const c of ['#a2482a', '#b3202a']) expect(lightness(sideFills(c).right) - lightness('#a4412a')).toBeGreaterThan(0.25);
    // The wrong side is never the plain cloth a shape with no side keeps.
    expect(sideFills('#e2b5aa').wrong).not.toBe('#f6f2ea');
    // No colour, or a print: a warm stone, the same apart.
    expect(sideFills(undefined).right).toBe(sideFills('not a colour').right);
  });

  it('keys each side only on drawings that show it', () => {
    const lining = FRAME_SETS.find((s) => s.title.test('Line the neck and armholes'))!.frames[0].dg;
    expect(keyFor(lining)).toEqual(['Coloured: right side of the fabric', 'Sage: lining', 'Shaded: a second layer, or turned back']);
    // A plain drawing with no side keeps the old key.
    expect(keyFor(DIAGRAMS.staystitch)).toEqual(['Red dashes: machine stitching']);
  });

  it('never marks a line as a side, only filled cloth', () => {
    for (const set of FRAME_SETS) for (const f of set.frames) for (const pt of f.dg.parts) if (pt.side) expect(['cloth', 'fold']).toContain(pt.kind);
  });
});
