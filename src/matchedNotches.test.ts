import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_BODY, type MeasurementValues } from './measurements';
import { notchesAlong } from './engine/pockets';
import { notchProblems } from './engine/patternGeometry';
import { withMatchedNotches } from './engine/matchedNotches';
import type { Piece } from './engine/piece';

// Two testers took the Ice Peplum's side seam notches for a fault: one on the front, two on the back, on edges sewn
// to each other (Dec 5 and 6). As printed, a seam sewn front to back has the same single notch on both pieces, at the
// same place; and a sleeve gathered into a band has the notch at the middle of its hem that the step sends the band's
// middle notch to. Double notches stay where they tell back from front on one piece.
const IN = 2.54;
const BODIES: Record<string, MeasurementValues> = {
  sample: EXAMPLE_BODY,
  'hand-measured': { ...EXAMPLE_BODY, height: 165, full_bust: 46 * IN, high_bust: 42 * IN, underbust: 37 * IN, waist: 39 * IN, nape_to_waist: 17.5 * IN, front_hps_to_waist: 21 * IN, bust_depth: 12 * IN, apex_separation: 10 * IN, full_hip: 44 * IN, waist_to_hip: 20 },
};

function printed(id: string, body: MeasurementValues): Piece[] {
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates(body);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  return printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!.pieces;
}

/** How many of a seam's notches have another within 1.25 cm: the two of a double notch. */
const paired = (along: number[]) => along.filter((v, i) => along.some((w, j) => j !== i && Math.abs(w - v) < 1.25)).length;
const named = (pieces: Piece[], name: string) => pieces.find((pc) => pc.name === name)!;

describe('the printed notches match across the seams sewn front to back', () => {
  it('Chocolate Barrel Trouser: a hip notch level with the foot of the pocket mouth is not called unmatched', () => {
    // On this body the back's hip notch falls 1 mm above the top of the front's side seam, where the pocket facing
    // ends: the facing carries its partner, and the check used to look for it on the front (cold tester walks, Dec 23).
    const body = { height: 168, waist: 114, full_bust: 128, high_bust: 117, underbust: 111, full_hip: 136, waist_to_hip: 22.5, waist_to_knee: 60, waist_to_floor: 104, nape_to_waist: 42, shoulder_width: 42, crotch_depth: 31.5, crotch_length: 88, arm_length: 60, upper_arm: 41, wrist: 18.5 };
    const pieces = printed('chocolate-barrel', body);
    const back = notchesAlong(named(pieces, 'Trousers back'), 'side');
    const facing = notchesAlong(named(pieces, 'Pocket facing'), 'side');
    expect(back.length).toBeGreaterThan(0);
    expect(facing.some((v) => Math.abs(v - Math.min(...back)) < 0.3)).toBe(true);
    expect(notchProblems(pieces)).toEqual([]);
  });
  for (const [bodyName, body] of Object.entries(BODIES)) {
    it(`Ice Peplum Top, ${bodyName}: one notch each side of the peplum's side seam, at the same place`, () => {
      const pieces = printed('ice-peplum', body);
      const front = notchesAlong(named(pieces, 'Peplum front'), 'side');
      const back = notchesAlong(named(pieces, 'Peplum back'), 'side');
      expect(front).toHaveLength(1);
      expect(back).toHaveLength(1);
      expect(notchProblems(pieces)).toEqual([]);
    });
    it(`Ice Peplum Top, ${bodyName}: the back armhole keeps its double notch`, () => {
      expect(paired(notchesAlong(named(printed('ice-peplum', body), 'Top side back'), 'armhole'))).toBe(2);
    });
    it(`Ice Peplum Top, ${bodyName}: the sleeve's hem is notched at its middle for the band`, () => {
      const pieces = printed('ice-peplum', body);
      const sleeve = named(pieces, 'Sleeve');
      const { pts, tags } = sleeve.outline.taggedPoints(24);
      const hem = tags.reduce((s, t, i) => (t === 'hem' && pts[i + 1] ? s + Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y) : s), 0);
      const at = notchesAlong(sleeve, 'hem');
      expect(at).toHaveLength(1);
      expect(Math.abs(at[0] - hem / 2)).toBeLessThan(0.05);
      // The band's own notch is at its middle too.
      const band = named(pieces, 'Sleeve band');
      expect(band.notches.map(([q]) => q.y)).toEqual([(band.meta.lengthCm as number) / 2, (band.meta.lengthCm as number) / 2].map((v) => expect.closeTo(v, 1)));
    });
    for (const [id, back] of [['chocolate-barrel', 'Trousers back'], ['black-pleated-skirt', /^Skirt (side )?back$/]] as const)
      it(`${id}, ${bodyName}: no double notch on the back's side seam, and every notch still meets its partner`, () => {
        const pieces = printed(id, body);
        const backs = pieces.filter((pc) => (typeof back === 'string' ? pc.name === back : back.test(pc.name)) && notchesAlong(pc, 'side').length);
        expect(backs.length).toBeGreaterThan(0);
        for (const pc of backs) expect(paired(notchesAlong(pc, 'side'))).toBe(0);
        expect(notchProblems(pieces)).toEqual([]);
      });
    it(`chocolate-barrel, ${bodyName}: the pocket facing keeps both its marks, the hip notch and the pocket's mouth`, () => {
      const pieces = printed('chocolate-barrel', body);
      const facing = named(pieces, 'Pocket facing');
      // Matching them again changes nothing: the pass has no pair left to join, on the facing or anywhere.
      expect(withMatchedNotches(pieces).map((pc) => pc.notches.length)).toEqual(pieces.map((pc) => pc.notches.length));
      expect(facing.notches.length).toBeGreaterThanOrEqual(1);
      // A front or facing piece is never changed, whatever sits near its hip notch.
      const near: Piece = { ...facing, notches: [...facing.notches, [{ x: facing.notches[0][0].x, y: facing.notches[0][0].y + 1 }, facing.notches[0][1]]] };
      expect(withMatchedNotches([near])[0].notches).toHaveLength(near.notches.length);
    });
  }
});
