import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import type { MeasurementValues } from './measurements';
import { FRAME_SETS, framesFor, stepFrames } from './engine/stepFrames';
import { stepLines } from './engine/stepLines';

// The close-up drawings for the trickier steps (a tester's ask, Nov 27) are picked by the words of each sentence. A step
// reworded later must still reach every one of its drawings in order, or a drawing would show the wrong action.
const BODY: MeasurementValues = { height: 166, waist: 83, full_bust: 100, high_bust: 93, underbust: 85, full_hip: 105, waist_to_hip: 21, waist_to_knee: 59, waist_to_floor: 103, nape_to_waist: 41, shoulder_width: 39.5, crotch_depth: 28, crotch_length: 73, arm_length: 59, upper_arm: 31.5, wrist: 16.5 };

function steps(id: string) {
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates(BODY);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  const print = printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) });
  return print!.guide.steps;
}

// The pieces testers are sewing now, and the steps in each that have drawings.
const DRAWN: Record<string, string[]> = {
  'chocolate-barrel': ['Fold the front pleat', 'Make the back welt pockets', 'Make the slant pockets', 'Sew the crotch seam', 'Put in the fly zip', 'Make the belt loops', 'Attach the waistband', 'Finish the waistband', 'Hem'],
  'blush-shift': ['Sew the bust and waist darts', 'Put in the zip', 'Line the neck and armholes', 'Finish the lining at the zip', 'Hem the dress', 'Hem the lining'],
  'black-pleated-skirt': ['Put in the zip', 'Fold and press the pleats', 'Stitch the pleats down'],
  'ice-peplum': ['Sew French seams', 'Make the rouleau loops', 'Close the back with buttons and loops'],
  // Drawn Dec 29 (vestSlipFrames.ts).
  'black-vest': ['Make the welt pockets'],
  'ivory-slip': ['Stay the neckline and armholes', 'Bind the neckline', 'Hem'],
};

describe('close-up drawings follow the words', () => {
  for (const [id, titles] of Object.entries(DRAWN))
    it(`${id}: every drawing is reached, in order`, () => {
      const all = steps(id);
      for (const title of titles) {
        const st = all.find((s) => s.title === title);
        expect(st, `${id} has a step "${title}"`).toBeDefined();
        const lines = stepLines(st!.text);
        const shown = stepFrames(st!.title, lines);
        // A title with more than one set (one more sentence on some garments) shows one of them whole.
        const set = FRAME_SETS.filter((s) => s.title.test(st!.title)).find((s) => s.frames.length === shown.length && s.frames.every((f) => shown.includes(f.dg)));
        expect(set, `${id}: ${title} shows a whole set of drawings`).toBeDefined();
        expect(shown.map((d) => d.caption), `${id}: ${title}`).toEqual(set!.frames.map((f) => f.dg.caption));
        // A drawing never goes back as you tick down the step.
        const each = framesFor(st!.title, lines)!.map((d) => set!.frames.findIndex((f) => f.dg === d));
        expect(each).toEqual([...each].sort((a, b) => a - b));
      }
    });

  // Other garments share these step names but sew them another way: drawn for box pleats, two shoulders, a back welt
  // and a centre back zip, they would show the wrong thing, so these keep their usual picture (code review, Nov 27).
  it('another way of sewing a step of the same name keeps its usual picture', () => {
    const knife = 'Work from the right side on the ironing board. At each pleat, fold along the solid line and bring the fold over to its dashed line, the way the arrow points. Pin at the waist and hem, and baste down each fold through all the layers. Press through a damp press cloth from the waist to the hem.';
    expect(framesFor('Fold and press the pleats', stepLines(knife))).toBeUndefined();
    expect(framesFor('Put in the zip', ['Sew a 20 cm invisible zip into the left side seam, front and back.'])).toBeUndefined();
    expect(framesFor('Line the neck and armholes', ['Pin the lining to the dress, right sides together.', 'Press so the lining rolls just inside.'])).toBeUndefined();
    expect(framesFor('Make the welt pockets', ['Fold each welt in half lengthwise, right side out, and press.'])).toBeUndefined();
    // Trousers line their legs and hem the lining their own way; a jacket or couture dart step has no fish-eye darts.
    expect(framesFor('Hem the lining', stepLines("Turn the lining's hem under 1 cm and then 1 cm again, and stitch: it hangs 2 cm above the trousers' hem. At each side seam and inside leg, join the lining to the trousers with a 3 cm thread chain, so it stays put without pulling."))).toBeUndefined();
    expect(framesFor('Sew the bust and waist darts', ['Fold each dart with right sides together and stitch from the edge to the point.', 'Press the darts toward the centre.'])).toBeUndefined();
  });

  it('a lined dress with a waist seam draws its lining waist edge too', () => {
    const lines = ['Turn the lining centre back edges under and slip-stitch them to the zip tape, clear of the teeth.', "Turn the lining's waist edge under and slip-stitch it over the waist seam inside."];
    const shown = framesFor('Finish the lining at the zip', lines)!;
    expect(shown).toHaveLength(2);
    expect(shown[1].caption).toMatch(/waist edge/);
  });

  // Darts come and go with the body (this one's barrel trousers have none), so their drawings are checked on the words
  // trousers, skirts and dresses share.
  it('a dart step reaches its three drawings, whatever the count in its name', () => {
    const lines = stepLines('Fold each dart with right sides together so the dart lines meet. Stitch from the waist to the point, running off the fold, and knot the threads. Press front darts toward the centre front and back darts toward the centre back.');
    for (const title of ['Sew the 4 darts', 'Sew the 2 darts', 'Sew the 1 dart']) expect(stepFrames(title, lines), title).toHaveLength(3);
  });

  // Other trousers word these steps a little differently (code review, Dec 5): each still gets drawings that fit it.
  it('trousers closed at the side, with other seam allowances or without belt loops get drawings that fit', () => {
    const side = stepLines('Turn one leg right side out and slip it inside the other, so they are right sides together. Match the inside leg seams and pin the crotch seam from the centre front waist, round under, and up to the centre back waist. Sew it 1 cm from the edge. Then sew the curve a second time, just inside the first row, so the seam is strong where it takes the strain. Clip the curve below the hip and press the upper parts open.');
    const crotch = stepFrames('Sew the crotch seam', side);
    expect(crotch).toHaveLength(5);
    expect(crotch.map((d) => d.notes?.map((n) => n.text).join(' ')).join(' ')).not.toMatch(/ZIP ENDS/);
    const industry = stepLines("Pin the outer band's longer, lower edge to the trousers waist, right sides together, matching the notches to the side seams and the centre back seam. Sew 1 cm from the edge and press the seam up into the band.");
    expect(stepFrames('Attach the waistband', industry)).toHaveLength(2);
    const noLoops = stepLines("Pin the facing to the outer band along their shorter, top edges, right sides together, and sew 1 cm from the edge, then across each end 1 cm in. Trim, clip the curve and the corners, and turn it right side out. Understitch the facing to the seam allowance so it rolls to the inside, and press over a ham to keep the curve. Press under 1 cm on the facing's lower edge, then hand-stitch it over the seam inside.");
    expect(stepFrames('Finish the waistband', noLoops)).toHaveLength(3);
    const two = stepLines('On each front, fold along the chalked fold lines with wrong sides together and bring the fold over to its placement notch, so the fold points toward the centre front, the pleat nearer the crease first. Pin, then stitch each pleat down just inside the fold, for the first 4 cm below the waist edge, and baste across the top inside the seam allowance so it stays put under the waistband. Press the folded part flat toward the centre front; below the stitching the pleat hangs free.');
    expect(stepFrames('Fold the front pleats', two)).toHaveLength(3);
  });

  it('a step with no drawings keeps its usual picture', () => {
    expect(framesFor('Hem the skirt', ['Press up 1 cm, then 1 cm more.'])).toBeUndefined();
    expect(framesFor('Make the back welt pockets', ['Something else entirely.'])).toBeUndefined();
  });
});

// FO walk (Dec 8): STOP SHORT, ended under the stitching's end mark, ran its T into the mark. A word ended beside a short
// upright mark keeps clear of it.
describe('the close-up drawings keep their words off the short end marks', () => {
  // About a drawing unit a letter, as the booklet draws them (STOP SHORT is about 10.8 units across a 40-unit drawing).
  const LETTER = 1;
  for (const set of FRAME_SETS)
    for (const { dg } of set.frames)
      it(`${set.title.source}: ${dg.caption.slice(0, 50)}`, () => {
        const ticks = dg.parts.filter((pt) => pt.kind === 'edge' && pt.pts.length === 2 && Math.abs(pt.pts[0].x - pt.pts[1].x) < 0.01 && Math.abs(pt.pts[0].y - pt.pts[1].y) < 3);
        for (const n of (dg.notes ?? []).filter((n) => n.end)) {
          const [x0, x1, y0, y1] = [n.at.x - n.text.length * LETTER, n.at.x, n.at.y - 0.9, n.at.y];
          for (const t of ticks) {
            const [ty0, ty1] = [Math.min(t.pts[0].y, t.pts[1].y), Math.max(t.pts[0].y, t.pts[1].y)];
            const meets = t.pts[0].x > x0 - 0.3 && t.pts[0].x < x1 + 0.3 && ty1 > y0 - 0.6 && ty0 < y1;
            expect(meets, `${n.text} meets the mark at x ${t.pts[0].x}`).toBe(false);
          }
        }
      });
});
