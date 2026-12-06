import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY, type MeasurementValues } from './measurements';
import { draftBodice, type BodiceDraft } from './engine/bodice';
import { bodiceFabricMetres, topStrips } from './fabricAmounts';
import type { SleeveDraft } from './engine/sleeve';
import { cutSingle } from './engine/specialFabrics';

// A fit tester bought the Ice Peplum's sheer by its fabric amount (fit form, Dec 5) and it left out the 2.5 cm bias
// strips the steps cut from the same sheer: the neck binding, the armhole and peplum seam bindings and the rouleau for the
// button loops. Every launch piece's cutting layout now holds every strip its steps cut from its own cloth.
const IN = 2.54;
const BODIES: Record<string, MeasurementValues> = {
  sample: EXAMPLE_BODY,
  larger: { ...EXAMPLE_BODY, height: 165, full_bust: 46 * IN, high_bust: 42 * IN, underbust: 37 * IN, waist: 39 * IN, full_hip: 44 * IN },
};

function made(id: string, body: MeasurementValues) {
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates(body);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  return { print, result, fabric, finish };
}

const span = (pts: { x: number; y: number }[]) => Math.max(...pts.map((q) => q.x)) - Math.min(...pts.map((q) => q.x));

describe('the bias strips cut from the cloth itself', () => {
  for (const [body, values] of Object.entries(BODIES))
    it(`are in the Ice Peplum's cutting layout and fabric amount, ${body}`, () => {
      const { print, result, fabric, finish } = made('ice-peplum', values);
      const { bodice: d, sleeve } = result as { bodice: BodiceDraft; sleeve?: SleeveDraft };
      const steps = print.guide.steps.map((s) => s.title);
      expect(steps).toEqual(expect.arrayContaining(['Bind the neckline', 'Finish the armhole seams', 'Attach the peplum', 'Make the rouleau loops']));
      const lay = print.lays.find((l) => l.fabric === 'self')!;
      const strips = lay.placements.filter((pl) => pl.name === 'Bias strip');
      // Laid at 45 degrees: as wide across the cloth as along it.
      for (const pl of strips) expect(Math.abs(span(pl.pts) - span(pl.pts.map((q) => ({ x: q.y, y: q.x }))))).toBeLessThan(0.6);
      // Long enough for the neck, both armholes, the peplum seam and the loops.
      const long = strips.reduce((t, pl) => t + (span(pl.pts) + span(pl.pts.map((q) => ({ x: q.y, y: q.x })))) / Math.SQRT2 - 2.5, 0);
      const loops = Number(print.guide.steps.find((s) => s.title === 'Make the rouleau loops')!.text.match(/(\d+) cm long/)![1]);
      expect(long).toBeGreaterThan(d.neck + 2 * d.armhole + d.finishedWaist + loops - 5);
      // The fabric to buy reads from that layout, and the Fabric card on the Style screen says the same.
      expect(print.guide.notions[0]).toMatch(new RegExp(`^${lay.metres.toFixed(1)} m of`));
      expect(bodiceFabricMetres(d, sleeve, cutSingle(fabric.special), topStrips(d, sleeve, fabric, finish))).toBe(lay.metres);
    });

  it('are not added to a top that binds its edges in bought binding', () => {
    const d = draftBodice(withEstimates(EXAMPLE_BODY) as never, { fit: 'regular' });
    expect(topStrips(d, undefined, { fibre: 'cotton' }, DEFAULT_FINISH)).toEqual([]);
  });

  for (const id of ['blush-shift', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest', 'ivory-slip'])
    it(`${id}: no step cuts a strip from its own cloth that its layout leaves out`, () => {
      const { print } = made(id, EXAMPLE_BODY);
      const own = print.guide.steps.filter((s) => /bias strips? (of|from) the same|from the same (sheer|cloth|fabric)/i.test(s.text));
      const laid = print.lays.some((l) => l.placements.some((pl) => pl.name === 'Bias strip'));
      expect(own.length === 0 || laid).toBe(true);
    });
});
