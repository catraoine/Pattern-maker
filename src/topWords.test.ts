import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY } from './measurements';
import { checkPattern } from './engine/qc';

// The garment is a Top in the app, but its pieces printed "BODICE FRONT" and its steps said "the bodice" (Cat picked
// "Tops say Top, dresses keep Bodice", Dec 5).
function printed(id: string, edit: (s: Saved) => Saved = (s) => s) {
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates({ ...EXAMPLE_BODY });
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = edit({ ...INITIAL, ...next, garment, finish } as Saved);
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[saved.garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment: saved.garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  const words = [
    ...print.pieces.flatMap((pc) => [pc.name, ...pc.labels.map((l) => l.text)]),
    ...print.lays.flatMap((l) => l.placements.map((p) => p.name)),
    ...print.notes,
    ...print.guide.steps.flatMap((st) => [st.title, st.text]),
  ];
  return { print, words, drawn: Object.values(result).flatMap((d) => (d && 'pieces' in d ? (d.pieces as { labels: { text: string }[] }[]).flatMap((pc) => pc.labels.map((l) => l.text)) : [])) };
}

describe('a top says top', () => {
  for (const id of ['ice-peplum', 'lilac-lace'])
    it(`${id}: no "bodice" on its pieces, its cutting layout, its notes or its steps`, () => {
      const { print, words, drawn } = printed(id);
      expect(words.filter((w) => /bodice/i.test(w))).toEqual([]);
      expect(drawn.filter((w) => /bodice/i.test(w))).toEqual([]);
      expect(print.pieces.some((pc) => /^Top /.test(pc.name))).toBe(true);
    });

  it("the Print page's seam checks still sew the Ice Peplum's top to its peplum, and say top", () => {
    const { print } = printed('ice-peplum');
    const checks = checkPattern(print.pieces.filter((pc) => !pc.kind || pc.kind === 'collar' || pc.kind === 'pocket'));
    expect(checks.filter((c) => /^(Waist|Peplum) seam, top (front|back) to peplum (front|back)$/.test(c.label))).toHaveLength(2);
    expect(checks.filter((c) => /bodice/i.test(`${c.label} ${c.detail}`))).toEqual([]);
  });

  // Its pieces printed "SIDE FRONT" alone, so the piece, the page map and the cutting layout didn't say whose side front
  // it was (Cat picked "Add Top on the pieces", Dec 6).
  it("the Ice Peplum's top pieces print their whole name, Top and all", () => {
    const { print } = printed('ice-peplum');
    const tops = print.pieces.filter((pc) => /^Top /.test(pc.name));
    expect(tops.length).toBeGreaterThan(2);
    for (const pc of tops) expect(pc.labels.map((l) => l.text)).toContain(pc.name.toUpperCase());
    expect(print.pieces.flatMap((pc) => pc.labels.map((l) => l.text))).not.toContain('SIDE FRONT');
  });

  it('the leopard shirt dress says dress', () => {
    const { print, words } = printed('leopard-shirt-dress');
    expect(words.filter((w) => /bodice/i.test(w))).toEqual([]);
    expect(print.pieces.map((pc) => pc.name)).toContain('Dress front');
  });

  it('a dress with a waist seam keeps its bodice, to tell it from the skirt', () => {
    const { print } = printed('ice-peplum', (s) => ({ ...s, garment: 'dress' }));
    expect(print.pieces.some((pc) => /^Bodice /.test(pc.name))).toBe(true);
    expect(print.pieces.some((pc) => /^Skirt /.test(pc.name))).toBe(true);
  });
});
