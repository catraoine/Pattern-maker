import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY, type MeasurementValues } from './measurements';
import { layout, textCorners } from './engine/export';
import { insidePolygon } from './engine/marks';

// Every word printed on a tester piece stays on the piece once it is cut out. Testers cut words in half: "CENTRE FRONT"
// ran past the end of the Chocolate Barrel's waistband (Letter page E8), and "SHOULDER" on the Ice Peplum's neck ruffle
// sat beyond its cutting line (fit testers, Dec 1). Checked on bodies across the size range, because the pieces are laid
// out (and some turned end to end) differently on each.
const IDS = ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'];
const SCALES = [0.85, 1, 1.16, 1.35];

function sheetFor(id: string, scale: number) {
  const body = Object.fromEntries(Object.entries(EXAMPLE_BODY).map(([k, v]) => [k, typeof v === 'number' && k !== 'height' ? v * scale : v])) as MeasurementValues;
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates(body);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!;
  return { pieces: print.pieces, sheet: layout(print.pieces, look.name, print.notes, { pattern: look.name, madeFor: 'Tester' }, { paper: 'letter' }) };
}

describe('words on the tester pieces stay on the piece', () => {
  for (const id of IDS)
    it(id, () => {
      const off: string[] = [];
      for (const scale of SCALES) {
        const { pieces, sheet } = sheetFor(id, scale);
        pieces.forEach((pc, i) => {
          const cut = sheet.prims.find((pr) => pr.kind === 'poly' && pr.piece === i && pr.style === 'cut');
          if (!cut || cut.kind !== 'poly') return;
          for (const pr of sheet.prims)
            if (pr.kind === 'text' && pr.piece === i && !textCorners(pr).every((q) => insidePolygon(q, cut.pts))) off.push(`${scale} ${pc.name}: ${pr.text}`);
        });
      }
      expect([...new Set(off)]).toEqual([]);
    });
});
