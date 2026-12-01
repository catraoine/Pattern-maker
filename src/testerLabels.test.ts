import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY, type MeasurementValues } from './measurements';
import { layout, pack, textCorners } from './engine/export';
import { bounds, cutLine } from './engine/piece';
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
  const info = { pattern: look.name, madeFor: 'Tester' };
  return { pieces: print.pieces, sheet: layout(print.pieces, look.name, print.notes, info, { paper: 'letter' }), upright: layout(print.pieces, look.name, print.notes, info, { upright: true }) };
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

// A piece the sheet lays end to end keeps its words the way up the piece is: Cindy cut out the Chocolate Barrel's back,
// held it waist up, and every word on it read upside down (fit testers, Dec 1; Cat picked "words turn with the piece").
describe('a turned piece keeps its words the right way up on the piece', () => {
  for (const id of IDS)
    it(id, () => {
      const wrong: string[] = [];
      let turnedSeen = 0;
      for (const scale of SCALES) {
        const { pieces, sheet, upright } = sheetFor(id, scale);
        const turned = pack(pieces.map((pc) => cutLine(pc)), pieces.map((pc) => bounds(pc)), 'letter').turned;
        const nameOf = (sh: typeof sheet, i: number) => sh.prims.find((pr) => pr.kind === 'text' && pr.piece === i && pr.text === pieces[i].name.toUpperCase());
        pieces.forEach((pc, i) => {
          const a = nameOf(sheet, i);
          const b = nameOf(upright, i);
          if (a?.kind !== 'text' || b?.kind !== 'text') return;
          if (turned[i]) turnedSeen++;
          const diff = (((a.rotate - b.rotate) % 360) + 360) % 360;
          if (Math.abs(diff - (turned[i] ? 180 : 0)) > 1) wrong.push(`${scale} ${pc.name}: turned ${turned[i]}, name at ${a.rotate} against ${b.rotate}`);
        });
      }
      expect(wrong).toEqual([]);
      // (The sizes are picked so the check meets turned pieces: the Barrel's back turns at the smallest.)
      if (id === 'chocolate-barrel') expect(turnedSeen).toBeGreaterThan(0);
    });
});
