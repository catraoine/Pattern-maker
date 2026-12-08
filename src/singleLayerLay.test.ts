import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY } from './measurements';
import { bodiceFabricMetres, topStrips } from './fabricAmounts';
import { cutSingle } from './engine/specialFabrics';
import { pickFabric } from './ui/FabricFill';
import type { BodiceDraft } from './engine/bodice';
import type { SleeveDraft } from './engine/sleeve';

// The release walk of Dec 4, on the Ice Peplum in sheer, laid out in one layer since the day before.
describe('a sheer laid out in one layer', () => {
  const look = COLLECTION.find((l) => l.id === 'ice-peplum')!;
  const values = withEstimates(EXAMPLE_BODY);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined) as unknown as { bodice: BodiceDraft; sleeve?: SleeveDraft };
  const print = printableFor({ result: result as never, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  const self = print.lays.find((l) => l.fabric === 'self')!;

  // The Style page's fabric card said 2.0 m, from a folded layout, over the booklet's 1.8 m.
  it('asks on the Style page for the fabric its booklet lays out', () => {
    expect(cutSingle(fabric?.special)).toBe(true);
    // As the Style page asks it: with the bias strips the steps cut from the sheer (fit form, Dec 5).
    expect(bodiceFabricMetres(result.bodice, result.sleeve, true, topStrips(result.bodice, result.sleeve, fabric, finish)).toFixed(1)).toBe(self.metres.toFixed(1));
  });

  // A line ran down the middle of each piece opened out from the fold, through its name: the fold, drawn there and back.
  it('draws a piece opened out from the fold without its fold line', () => {
    const opened = self.placements.filter((pl) => /centre front|centre back/i.test(pl.name));
    expect(opened.length).toBeGreaterThan(0);
    for (const pl of opened) {
      const xs = pl.pts.map((q) => q.x);
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      // No edge runs along the middle, from top to bottom, as the fold did.
      const along = pl.pts.filter((q, i) => {
        const r = pl.pts[(i + 1) % pl.pts.length];
        return Math.abs(q.x - mid) < 0.05 && Math.abs(r.x - mid) < 0.05 && Math.abs(r.y - q.y) > 1;
      });
      expect(along, pl.name).toEqual([]);
    }
  });

  // Tapped again, the chosen Sheer card switched the cloth to Silk, the fibre the look's sheer was made of.
  it('takes the cloth off, fibre and all, when its chosen card is tapped again', () => {
    const off = pickFabric(finish, 'sheer').fabric;
    expect(off?.special).toBeUndefined();
    expect(off?.fibre).toBeUndefined();
  });
});
