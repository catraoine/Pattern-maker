import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import type { Printable } from './screens/ExportScreen';
import { withEstimates } from './estimate';
import type { MeasurementValues } from './measurements';
import { seamSteps, stepFaults } from './stepCheck';

// Pre-check P7, run on every change (Cat's pick, Dec 25: "sewing steps checked by code on every change"): the printed
// pieces and the sewing steps of every look, on a small, a middle and a large body, read together. It judges what the
// words say about the pieces; whether the order reads well to a home sewist is still read by eye.
const BODIES: Record<string, MeasurementValues> = {
  small: { height: 162, waist: 66, full_bust: 84, high_bust: 81, underbust: 72, full_hip: 86, waist_to_hip: 19.5, waist_to_knee: 56, waist_to_floor: 100, nape_to_waist: 39.5, shoulder_width: 37, crotch_depth: 25.5, crotch_length: 62, arm_length: 57, upper_arm: 26, wrist: 15 },
  middle: { height: 166, waist: 83, full_bust: 100, high_bust: 93, underbust: 85, full_hip: 105, waist_to_hip: 21, waist_to_knee: 59, waist_to_floor: 103, nape_to_waist: 41, shoulder_width: 39.5, crotch_depth: 28, crotch_length: 73, arm_length: 59, upper_arm: 31.5, wrist: 16.5 },
  large: { height: 168, waist: 114, full_bust: 128, high_bust: 117, underbust: 111, full_hip: 136, waist_to_hip: 22.5, waist_to_knee: 60, waist_to_floor: 104, nape_to_waist: 42, shoulder_width: 42, crotch_depth: 31.5, crotch_length: 88, arm_length: 60, upper_arm: 41, wrist: 18.5 },
};

/** The five pieces the fit testers sew. */
const TESTER_PIECES = ['blush-shift', 'ice-peplum', 'chocolate-barrel', 'black-pleated-skirt', 'black-vest'];

/** A look's printed pattern as the app makes it (as in testerPieces.test.ts): its choices fitted to the body, in its cloth. */
function made(id: string, body: MeasurementValues): Printable {
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates(body);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) });
  if (!print) throw new Error(`${id} did not print`);
  return print;
}

const faults = (p: Printable) => stepFaults(p).map((f) => `[${f.check}] ${f.text}`);

describe.each(Object.entries(BODIES))('the tester pieces on a %s body', (_size, body) => {
  it.each(TESTER_PIECES)('sew from their steps as printed: %s', (id) => {
    expect(faults(made(id, body))).toEqual([]);
  });
});

describe.each(Object.entries(BODIES))('every collection look on a %s body', (_size, body) => {
  it.each(COLLECTION.map((l) => l.id).filter((id) => !TESTER_PIECES.includes(id)))('sews from its steps as printed: %s', (id) => {
    expect(faults(made(id, body))).toEqual([]);
  });
});

describe('the seams the check finds', () => {
  // The seams found by hand on Dec 23 (fit-check steps-vs-pieces, three bodies), and the step that sews each. If the
  // check stops seeing one, it stops checking it, so this holds it to what a pattern cutter reads.
  it.each([
    ['blush-shift', { 'dress shoulder': ['Close the shoulders'], 'dress side': ['Sew the side seams'], 'dress centre': ['Close the centre back'] }],
    ['black-vest', { 'vest shoulder': ['Sew the shoulders and side seams'], 'vest yoke': ['Sew the chest seam'], 'vest side': ['Sew the shoulders and side seams'], 'lining side': ['Make the lining'], 'lining shoulder': ['Make the lining'] }],
    ['black-pleated-skirt', { 'skirt panel': ['Join the side panels'], 'skirt centre': ['Close the centre back'], 'skirt side': ['Sew the side seams'] }],
    // The centre back of the top and the peplum is an opening, closed with buttons and loops, not a seam.
    ['ice-peplum', { 'top shoulder': ['Sew the shoulders'], 'top princess': ['Sew the princess seams'], 'top side': ['Sew the side seams'], 'top centre': [], 'peplum side': ['Make the peplum'], 'peplum centre': [], 'sleeve underarm': ['Sew the sleeve seams'] }],
    ['chocolate-barrel', { 'trousers side': ['Sew the side seams'], 'trousers inseam': ['Sew the inside legs'], 'trousers crotch': ['Sew the crotch seam'] }],
  ])('on %s', (id, expected) => {
    expect(seamSteps(made(id, BODIES.middle))).toEqual(expected);
  });
});

/** A printed pattern with its steps changed, to show the check sees the fault. */
function withSteps(p: Printable, change: (steps: Printable['guide']['steps']) => Printable['guide']['steps']): Printable {
  return { ...p, guide: { ...p.guide, steps: change(p.guide.steps.map((s) => ({ ...s }))) } };
}
const retitled = (p: Printable, title: string, from: string | RegExp, to: string) => withSteps(p, (ss) => ss.map((s) => (s.title === title ? { ...s, text: s.text.replace(from, to) } : s)));
const without = (p: Printable, title: string) => withSteps(p, (ss) => ss.filter((s) => s.title !== title));
/** The step moved to sit just before another. */
const moved = (p: Printable, title: string, before: string) =>
  withSteps(p, (ss) => {
    const s = ss.find((x) => x.title === title)!;
    const rest = ss.filter((x) => x !== s);
    rest.splice(rest.findIndex((x) => x.title === before), 0, s);
    return rest;
  });
const checks = (p: Printable) => stepFaults(p).map((f) => f.check);

describe('the check sees a fault', () => {
  const shift = made('blush-shift', BODIES.middle);
  const barrel = made('chocolate-barrel', BODIES.middle);
  const peplum = made('ice-peplum', BODIES.middle);
  const slip = made('ivory-slip', BODIES.middle);

  it('in a printed piece no step names (check 1)', () => {
    const extra = { ...shift.pieces[0], name: 'Pocket flap' };
    expect(faults({ ...shift, pieces: [...shift.pieces, extra] })).toContain('[1] Pocket flap is printed but no step names it');
  });

  it('in a seam left unsewn, or sewn twice (check 2)', () => {
    expect(faults(without(shift, 'Sew the side seams'))).toContain('[2] the dress side seam is sewn in no step');
    const twice = withSteps(barrel, (ss) => [...ss, { title: 'Sew the inside legs', text: 'Sew the inside legs again, 1.5 cm from the edge.' }]);
    expect(faults(twice)).toContain('[2] the trousers inseam seam is sewn in steps 13 and 23');
  });

  it('in an added piece no sewing step uses (check 3)', () => {
    expect(faults(without(barrel, 'Make the back welt pockets'))).toContain('[3] Back welt is cut, but no sewing step uses it');
    expect(faults(without(peplum, 'Make the rouleau loops'))).toContain('[3] the strips for the rouleau loops are cut in step 4, but no later step sews them');
  });

  it('in a bias cut not left to hang before its hem is levelled (check 4)', () => {
    const hang = slip.guide.steps.find((s) => s.title === 'Hem')!;
    expect(checks(retitled(slip, 'Hem', /Hang the dress up for a day before hemming[^.]*\./, ''))).toContain(4);
    expect(hang.text).toContain('Hang the dress up for a day before hemming');
  });

  it('in a number the steps quote that the pieces do not have (check 5)', () => {
    expect(faults(retitled(shift, 'Put in the zip', 'The 55 cm invisible zip', 'The 60 cm invisible zip'))).toContain('[5] the zip is given as 60 and 55 cm');
    expect(checks(retitled(shift, 'Close the shoulders', 'The back shoulder is 1 cm longer', 'The back shoulder is 3 cm longer'))).toContain(5);
    expect(faults(retitled(barrel, 'Sew the crotch seam', 'Sew it 1 cm from the edge', 'Sew it 1.5 cm from the edge'))).toContain('[5] step 14 sews the trousers crotch seam 1.5 cm from the edge, but its allowance is 1 cm');
    expect(checks(retitled(barrel, 'Make the belt loops', 'Cut it into 7 pieces', 'Cut it into 6 pieces'))).toContain(5);
    expect(checks(retitled(barrel, 'Pin the belt loops on', ', one halfway across each front and one halfway across each back', ' and one halfway across each front'))).toContain(5);
    expect(checks(retitled(peplum, 'Ease the sleeve heads', /by its ease, [\d.]+ cm at the front/, 'by its ease, 3 cm at the front'))).toContain(5);
    expect(checks(retitled(peplum, 'Cut out', /1 strip \d+ cm long for the neck/, '1 strip 30 cm long for the neck'))).toContain(5);
    expect(checks(retitled(peplum, 'Close the back with buttons and loops', /mark \d+ points/, 'mark 7 points'))).toContain(5);
  });

  it('in an order a sewist cannot follow (check 6)', () => {
    expect(faults(moved(shift, 'Hem the dress', 'Sew the side seams'))).toContain('[6] the dress side seam is sewn in step 9, after "Hem the dress" (step 8)');
    expect(checks(moved(shift, 'Sew the bust and waist darts', 'Hem the dress'))).toContain(6);
    expect(checks(moved(shift, 'Put in the zip', 'Hem the dress'))).toContain(6);
    expect(checks(moved(peplum, 'Make the ruffle', 'Bind the neckline'))).toContain(6);
  });

  it('and not in a hem of something the garment is not made of, sewn early', () => {
    const early = withSteps(shift, (ss) => [ss[0], { title: 'Hem the flutters', text: 'Press up 1 cm, then 1 cm more, and stitch.' }, ...ss.slice(1)]);
    expect(checks(early)).not.toContain(6);
  });
});
