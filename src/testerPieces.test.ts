import { PDFPage } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { layWords } from './engine/layplan';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { taggedLength } from './engine/geometry';
import type { MeasurementValues } from './measurements';
import { MARK_TEXT, type Piece } from './engine/piece';
import { cutCollisions, diamondCollisions, footerCollisions, grainCollisions, labelCollisions, layout, textCorners, textWidth } from './engine/export';
import { crossings } from './engine/easeMap';
import { edgeLabels } from './engine/marks';
import { checkPattern } from './engine/qc';
import { inInches } from './units';
import { toTiledPdf } from './engine/pdf';

// The five pieces the fit testers sew (Blush Shift, Ice Peplum Top, Black Pleated Skirt, Chocolate Barrel Trouser and the
// Black Vest), made the way the app makes a look, in its own cloth, on a small, a middle and a large body, and read as a
// pattern cutter reads a pattern before it is cut (tester pattern review, 2026-11-13): what the first page and the steps
// say has to be what the pieces are.
const BODIES: Record<string, MeasurementValues> = {
  small: { height: 162, waist: 66, full_bust: 84, high_bust: 81, underbust: 72, full_hip: 86, waist_to_hip: 19.5, waist_to_knee: 56, waist_to_floor: 100, nape_to_waist: 39.5, shoulder_width: 37, crotch_depth: 25.5, crotch_length: 62, arm_length: 57, upper_arm: 26, wrist: 15 },
  middle: { height: 166, waist: 83, full_bust: 100, high_bust: 93, underbust: 85, full_hip: 105, waist_to_hip: 21, waist_to_knee: 59, waist_to_floor: 103, nape_to_waist: 41, shoulder_width: 39.5, crotch_depth: 28, crotch_length: 73, arm_length: 59, upper_arm: 31.5, wrist: 16.5 },
  large: { height: 168, waist: 114, full_bust: 128, high_bust: 117, underbust: 111, full_hip: 136, waist_to_hip: 22.5, waist_to_knee: 60, waist_to_floor: 104, nape_to_waist: 42, shoulder_width: 42, crotch_depth: 31.5, crotch_length: 88, arm_length: 60, upper_arm: 41, wrist: 18.5 },
};

/** A look's printed pattern as the app makes it: its choices fitted to the body, in the cloth it is named for. */
function made(id: string, body: MeasurementValues) {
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

const piece = (pieces: Piece[], name: string) => pieces.find((pc) => pc.name === name)!;
const step = (p: ReturnType<typeof made>, title: string) => p.guide.steps.find((s) => s.title === title)!.text;
/** The two ends of a piece's side seam, top first. */
function sideEnds(pc: Piece) {
  const { pts, tags } = pc.outline.taggedPoints(24);
  const on = pts.filter((_, i) => tags[i] === 'side' || tags[i - 1] === 'side');
  return on[0].y < on[on.length - 1].y ? [on[0], on[on.length - 1]] : [on[on.length - 1], on[0]];
}

describe.each(Object.entries(BODIES))('the Ice Peplum Top on a %s body', (_size, body) => {
  const p = made('ice-peplum', body);

  it('cuts the bodice edge and the sleeve edge with the seam allowance their steps sew, not the sheer hem', () => {
    for (const name of ['Top centre front', 'Top side front', 'Top centre back', 'Top side back', 'Sleeve']) expect(piece(p.pieces, name).allowances.hem, name).toBe(1.5);
    expect(step(p, 'Attach the peplum')).toContain('Sew 1.5 cm from the edge');
    expect(step(p, 'Attach the sleeve bands')).toContain('sew 1.5 cm from the edge');
    // The peplum's own hem is the sheer's narrow one, and the first page says so.
    expect(piece(p.pieces, 'Peplum front').allowances.hem).toBe(1);
    expect(p.notes.join(' ')).toContain('1 cm at the hem');
    expect(p.notes.join(' ')).not.toContain('2.5 cm at the hem');
  });

  it('asks for no more loops than fit down the back, and the same number everywhere', () => {
    const n = Number(/(\d+) small buttons and loops/.exec(p.notes.join(' '))![1]);
    const back = taggedLength(piece(p.pieces, 'Top centre back').outline, 'centre');
    // The first loop is 1 cm below the neck, the rest 2.5 cm apart, the last at least 1 cm above the peplum seam.
    expect(1 + (n - 1) * 2.5).toBeLessThanOrEqual(back - 1 + 1e-6);
    expect(step(p, 'Close the back with buttons and loops')).toContain(`mark ${n} points`);
    expect(step(p, 'Make the rouleau loops')).toContain(`into ${n} loops`);
    expect(p.guide.notions.join(' | ')).toContain(`${n} covered buttons`);
    expect(p.spec.find((r) => /centre back$/.test(r.label))).toEqual({ label: 'Buttons and loops, centre back', finished: `${n}` });
  });

  it('spells the French seam out once, then gives it in one line with its numbers', () => {
    // "Set out the rules once at the start, then each step can be short" (peplum fit form, Dec 5).
    const all = p.guide.steps.map((s) => s.text);
    expect(all.filter((t) => t.includes('Fold the pieces right sides together along the stitching')).length).toBe(1);
    expect(step(p, 'Sew the side seams')).toContain('Sew each one in two rows as before: 0.9 cm from the cut edges with wrong sides together, trim to 0.3 cm, then 0.6 cm from the fold with right sides together.');
  });

  it('cuts the back loops long enough to cross the folded edge and go round the button', () => {
    // At 3 cm they sat level with the allowance (three peplum testers, Dec 4 to 6).
    expect(step(p, 'Make the rouleau loops')).toContain('each 4.5 cm long');
    expect(step(p, 'Close the back with buttons and loops')).toContain('the loops flip out past the fold with their ends shut inside');
  });

  it("finishes the peplum's open edges on the centre back line, as the bodice's are", () => {
    // As halves of the allowance, not lengths: 0.75 cm read as 1/4 in each time in the inch booklet, 1/2 in of a 5/8 in
    // allowance, so the edges overlapped (pretend tester DX walk, Nov 22).
    expect(step(p, 'Close the back with buttons and loops')).toContain('Press the first half of the 1.5 cm allowance to the wrong side');
    expect(step(p, 'Close the back with buttons and loops')).toContain("Turn the left back's allowance under twice the same way, half of it each time");
    expect(step(p, 'Hem the peplum')).toContain('Turn the open edges in twice, half the 1.5 cm allowance each time');
    expect(inInches(step(p, 'Close the back with buttons and loops'))).toContain('Press the first half of the ⅝ in allowance to the wrong side');
    expect(inInches(step(p, 'Close the back with buttons and loops'))).not.toContain('¼ in');
  });

  it('labels the centre back an opening, as the booklet sews it, never a seam (DX walk, Nov 22)', () => {
    for (const name of ['Top centre back', 'Peplum back']) {
      const pc = p.pieces.find((x) => x.name.startsWith(name));
      expect(pc, name).toBeDefined();
      const words = edgeLabels(pc!).map((l) => l.text).join(' | ');
      expect(words, name).toContain('CENTRE BACK OPENING');
      expect(words, name).not.toContain('CENTRE BACK SEAM');
    }
  });

  it('says the whole sleeve hem drawn up to the band, and the crown ease front and back, with no total to disagree with them in inches', () => {
    const band = step(p, 'Attach the sleeve bands');
    const [hem, cuff] = /the ([\d.]+) cm sleeve hem is drawn up to the ([\d.]+) cm band/.exec(band)!.slice(1).map(Number);
    // A bishop sleeve: its hem much fuller than the band it is gathered into.
    expect(hem).toBeGreaterThan(cuff * 1.5);
    const crown = step(p, 'Ease the sleeve heads');
    expect(crown).toMatch(/longer than the armhole by its ease, [\d.]+ cm at the front and [\d.]+ cm at the back/);
    expect(crown).not.toMatch(/The crown is [\d.]+ cm longer/);
  });

  it('says the back shoulder ease is split between its two panels', () => {
    expect(step(p, 'Sew the shoulders')).toContain('1 cm longer, half of it on each of its two panels');
  });

  it('lists no interfacing, which no step uses, and says the sheer is cut single layer in place of folding', () => {
    expect(p.guide.notions.join(' | ')).not.toMatch(/interfacing/);
    expect(p.guide.steps.some((s) => /interfac/i.test(s.text))).toBe(false);
    expect(step(p, 'How to cut the sheer')).toContain('Trace each piece marked "on fold" out whole first');
  });

  // The release walk (Dec 2): the sheer's step said to cut it in a single layer, and the next one to fold it in half.
  it('never asks for the sheer folded once it is cut single layer', () => {
    const at = p.guide.steps.findIndex((s) => s.title === 'How to cut the sheer');
    for (const s of p.guide.steps.slice(at + 1)) expect(s.text, s.title).not.toMatch(/\bfold the (rest of the )?fabric\b/i);
    expect(step(p, 'Cut out')).toMatch(/^Keep the fabric single layer, as in the step before/);
    // Nor does it place pieces on a fold or on both layers (release walk, Dec 3).
    expect(step(p, 'Cut out')).not.toMatch(/\bon the fold\b|\bboth layers\b/i);
    expect(step(p, 'How to cut the sheer')).not.toMatch(/\bon the fold\b|\bboth layers\b/i);
    // Its layout is drawn opened out, with words for a single layer: drawn folded, it showed a FOLD and said "Fold the
    // fabric in half", in the app and the booklet (release walk, Dec 3).
    const self = p.lays.find((l) => l.fabric === 'self')!;
    expect(self.folded).toBe(false);
    expect(layWords(self)).toMatch(/^Open the fabric out to a single layer/);
    expect(layWords(self)).not.toMatch(/\bon the fold\b|\bboth layers\b|fold the fabric/i);
  });

  // (Until Dec 31 the top ran on 6 cm below the waist to the peplum seam, and this also checked that the front and back
  // side seams left the waist alike. Cat moved the seam up to the waist, so the side seams end there.)
  it('cuts the front and back side seams the same length, ending at the waist', () => {
    for (const name of ['Top side front', 'Top side back']) {
      const pc = piece(p.pieces, name);
      const waistY = pc.draft!.points.find((d) => /^Side waist\b/.test(d.note))!.at.y;
      expect(Math.abs(Math.max(...sideEnds(pc).map((q) => q.y)) - waistY), name).toBeLessThan(0.05);
    }
    expect(taggedLength(piece(p.pieces, 'Top side front').outline, 'side')).toBeCloseTo(taggedLength(piece(p.pieces, 'Top side back').outline, 'side'), 1);
  });
});

describe.each(Object.entries(BODIES))('the other tester pieces on a %s body', (_size, body) => {
  it("gives the Blush Shift's table the hip its pieces and first page have", () => {
    const p = made('blush-shift', body);
    const hip = p.spec.find((r) => r.label === 'Hip')!;
    expect(p.notes[0]).toContain(`hip ${hip.finished} cm`);
    expect(hip.ease).toBe(5);
    const lining = step(p, 'Line the neck and armholes');
    expect(lining).toContain('stop each line of stitching 3 cm before the shoulder edge, so the shoulders can be sewn after');
    // Read before the stitching it stops, not after it (FJ walk, Dec 7; Cat picked "note first").
    expect(lining.indexOf('The shoulders are still open')).toBeLessThan(lining.indexOf('Sew the neckline'));
  });

  it("sets the Blush Shift's back dart about halfway across the body's back waist, not out past the shoulder blade", () => {
    // Placed from the roomy back piece, the dart sat 13 cm from the centre back at a 109 hip (Cat, CLO, Nov 14).
    const xs = piece(made('blush-shift', body).pieces, 'Dress back').lines.flatMap((l) => l.taggedPoints(8).pts.map((q) => q.x));
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
    const half = body.waist! / 8;
    expect(middle).toBeGreaterThan(half);
    expect(middle).toBeLessThan(half + 2);
  });

  it("writes the Black Pleated Skirt's waist to the millimetre, no finer", () => {
    expect(made('black-pleated-skirt', body).notes[0]).toMatch(/^Finished waist \d+(\.\d)? cm,/);
  });

  it('puts the Barrel Trouser buttonhole in the end that laps over and the button on the underlap', () => {
    const p = made('chocolate-barrel', body);
    expect(step(p, 'Finish')).toContain('buttonhole in the end of the waistband on the left front');
    expect(step(p, 'Finish')).toContain('button to the extension marked UNDERLAP on the right front');
    expect(piece(p.pieces, 'Waistband').labels.map((l) => l.text)).toContain('UNDERLAP');
    expect(step(p, 'Put in the fly zip')).toContain("stitch the zip's free tape to the fly facing only");
  });

  it('describes no sleeve on the sleeveless Black Vest, and finishes the foot of its facings', () => {
    const p = made('black-vest', body);
    expect(p.pieces.some((pc) => /sleeve/i.test(pc.name))).toBe(false);
    expect(p.notes.join(' ')).not.toMatch(/Sleeve: bicep/);
    expect(step(p, 'Hem the vest')).toContain('Leave the front facings unfolded at the hem for now');
    expect(step(p, 'Finish the front facings')).toContain('Finish the foot of each front facing');
    // The front and back side seams are still one length.
    const [ft, fb] = sideEnds(piece(p.pieces, 'Vest front'));
    const [bt, bb] = sideEnds(piece(p.pieces, 'Vest back'));
    expect(Math.hypot(fb.x - ft.x, fb.y - ft.y)).toBeCloseTo(Math.hypot(bb.x - bt.x, bb.y - bt.y), 1);
  });

  // Fit-test walk, Nov 15: the vest was called a jacket on its pieces, and asked for arm measurements it doesn't use.
  it('calls the Black Vest a vest, and prints the same with or without arm measurements', () => {
    const { arm_length: _a, upper_arm: _u, ...noArms } = body;
    const print = (v: MeasurementValues) => made('black-vest', v);
    const all = (p: ReturnType<typeof made>) => JSON.stringify([p.pieces.map((pc) => [pc.name, pc.labels.map((l) => l.text), pc.outline.taggedPoints(24).pts.map((q) => [q.x.toFixed(3), q.y.toFixed(3)])]), p.notes, p.guide.steps]);
    const without = all(print(noArms));
    expect(without).not.toMatch(/jacket/i);
    expect(print(noArms).pieces.map((pc) => pc.name)).toContain('Vest front');
    expect(all(print({ ...noArms, arm_length: 50, upper_arm: 36 }))).toBe(without);
    expect(all(print({ ...noArms, arm_length: 64, upper_arm: 26 }))).toBe(without);
  });
});

// A joining diamond printed over "WAIST · 5/8 IN ALLOWANCE" on the skirt's first Letter page (pretend tester DJ walk,
// Nov 19): on every tester piece, on every body, the labels keep off the diamonds of both home papers. A waistband is
// the one exception: a long, narrow band laid along a page join has a diamond every few cm, with no gap for its name.
// DR walk, Nov 20: the band cleared under each page's footer cut the labels in that row short ("SIDE SEA", "PANE").
describe('the page footers', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`have no piece words in their row on ${id}`, () => {
      for (const values of Object.values(BODIES)) {
        const print = made(id, values);
        const hit = footerCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id }));
        // The labels that move out of the way: the seam names and the finished measurement words.
        expect(hit.filter((h) => /ALLOWANCE|^FINISHED |^YOU /.test(h.text)).map((h) => `${print.pieces[h.piece].name}: ${h.text}`)).toEqual([]);
      }
    });
});

describe('the grain and fold words', () => {
  // DS walk, Nov 21: "FOLD" sat on "PAGE D9". They keep out of the footer row where they can: 35 sat in it across these
  // pieces and bodies, and the 8 left would land on a diamond if pushed out.
  it('are seldom in the footer row', () => {
    const hit = ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'].flatMap((id) =>
      Object.values(BODIES).flatMap((values) => {
        const print = made(id, values);
        return footerCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id })).filter((h) => /^(GRAIN|FOLD|PLACE ON FOLD|CREASE LINE ON GRAIN)$/.test(h.text));
      }),
    );
    expect(hit.length).toBeLessThanOrEqual(8);
  });
});

describe('the page cut lines', () => {
  // DR walk, Nov 20: "ALLOWANCE" ran across skirt page A2's cut line, so half of it was cut away with the strip. The
  // seam names and the finished measurement words keep off the cut lines where they have room: 74 of them crossed one
  // across these pieces and bodies, and the 37 left have nowhere else to go on their seam, or would land on a diamond
  // (taped, they read whole). 40 since the Ice Peplum's darts were left open at its peplum seam: its pieces moved a few mm
  // and 4 more words landed on a page join on the small body (Cat chose "Allow 40", Nov 24). 43 since seam names stay
  // beside their seams: 3 that escaped a join by drifting far from their seam now sit across it (Cat chose "Allow 43",
  // Nov 28). 45 since a turned piece's words turn with it: 2 words on turned pieces now land on a join (Cat chose
  // "Allow 45", Dec 1). 46 since the Chocolate Barrel Trouser's round 1 fit fix: its pieces sit a few mm differently on
  // the pages and 3 of its words cross a join where 2 did (Cat chose "Allow 46", Dec 8).
  // 47 since the Blush Shift's hip is shared evenly front and back: the middle body's front shoulder name, on a shoulder
  // barely longer than its words, now sits across a join (Cat chose "Allow 47", Dec 9).
  // 49 since the Chocolate Barrel Trouser's back welt is cut as wide as its facing and bags: the wider piece moves its
  // neighbours on the pages and 2 more words cross a join (Cat chose "Apply and allow 49", Dec 21).
  it('have few piece words across them', () => {
    const hit = ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'].flatMap((id) =>
      Object.values(BODIES).flatMap((values) => {
        const print = made(id, values);
        return cutCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id })).filter((h) => /ALLOWANCE|^FINISHED |^YOU /.test(h.text));
      }),
    );
    expect(hit.length).toBeLessThanOrEqual(49);
  });
});

describe('the grain arrows', () => {
  // DR walk, Nov 20: the Ice Peplum neck ruffle's "NECKLINE · 1 CM ALLOWANCE" ran through its grain arrow's head.
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`have no seam name on them on ${id}`, () => {
      for (const values of Object.values(BODIES)) {
        const print = made(id, values);
        const hit = grainCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id }));
        expect(hit.filter((h) => /ALLOWANCE/.test(h.text)).map((h) => `${print.pieces[h.piece].name}: ${h.text}`)).toEqual([]);
      }
    });
});

// DU walk, Nov 21: the skirt's curved waistband printed its name and cutting over the grain arrow, and the vest collar's
// GRAIN sat on its FOLD. Only the words that belong on or beside the arrow touch it: the crease line, the pleat
// instructions that run across it, and its own word.
describe('the grain arrows, with the name block', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`have no name, cutting or fold word on them on ${id}`, () => {
      for (const values of Object.values(BODIES)) {
        const print = made(id, values);
        const sheet = layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id, name: id, madeFor: 'Tester', date: '21 Nov 2026', code: 'MT-EXAMPLE' });
        const hit = grainCollisions(sheet).filter((h) => !/^GRAIN$|CREASE LINE|^BRING EACH PAIR/.test(h.text));
        expect(hit.map((h) => `${print.pieces[h.piece].name}: ${h.text}`)).toEqual([]);
      }
    });
});

// DV walk, Nov 21: back and front length typed as 12 in each, the Ice Peplum can't be drafted, and its message quoted the
// front length as 12⅜ in, the length it was drafted with, so the tester couldn't tell which number it meant.
it('quotes the front length as typed when the top cannot be drafted', () => {
  expect(() => made('ice-peplum', { ...BODIES.middle, nape_to_waist: 30.48, front_hps_to_waist: 30.48, bust_depth: 30 })).toThrow(/front length \(neck to waist, 30\.5 cm, which should be longer than your back length, 30\.5 cm\)/);
});

// EN walk, Nov 28: the Ice Peplum side front's "PEPLUM SEAM" was moved to make room until it printed above the waist
// bullseye, a few cm from the seam it names, so the waist looked as if it sat under the peplum seam. A seam name may move
// along its edge, but stays beside it.
describe('the seam names', () => {
  const near = (q: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
    const d = { x: b.x - a.x, y: b.y - a.y };
    const l2 = d.x * d.x + d.y * d.y;
    const t = l2 ? Math.min(1, Math.max(0, ((q.x - a.x) * d.x + (q.y - a.y) * d.y) / l2)) : 0;
    return Math.hypot(q.x - a.x - d.x * t, q.y - a.y - d.y * t);
  };
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`stay beside the edge they name on ${id}`, () => {
      for (const [size, values] of Object.entries(BODIES)) {
        const print = made(id, values);
        const sheet = layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id });
        const far: string[] = [];
        print.pieces.forEach((pc, i) => {
          // The piece as placed on the sheet: moved, or turned round in its place.
          const flat = pc.outline.points();
          const drawn = sheet.prims.find((pr) => pr.kind === 'poly' && pr.piece === i && pr.style === 'stitch' && pr.pts.length === flat.length);
          if (!drawn || drawn.kind !== 'poly') return;
          const [a, b] = [flat[0], drawn.pts[0]];
          const turned = Math.hypot(drawn.pts[1].x - flat[1].x - (b.x - a.x), drawn.pts[1].y - flat[1].y - (b.y - a.y)) > 1e-6;
          const at = (q: { x: number; y: number }) => (turned ? { x: a.x + b.x - q.x, y: a.y + b.y - q.y } : { x: q.x + b.x - a.x, y: q.y + b.y - a.y });
          // (Not a name the piece also prints elsewhere, beside a balance line or as its own label.)
          const elsewhere = new Set([...(pc.balance ?? []).map((b) => b.label), ...pc.labels.map((x) => x.text)]);
          for (const l of edgeLabels(pc).filter((x) => !elsewhere.has(x.text))) {
            const pr = sheet.prims.find((x) => x.kind === 'text' && x.piece === i && x.text === l.text);
            if (!pr || pr.kind !== 'text') continue;
            const c = textCorners(pr).reduce((s, q) => ({ x: s.x + q.x / 4, y: s.y + q.y / 4 }), { x: 0, y: 0 });
            const edge = l.edge.map(at);
            const d = Math.min(...edge.slice(1).map((q, k) => near(c, edge[k], q)));
            if (d > 3.6) far.push(`${size} ${pc.name}: ${l.text} ${d.toFixed(1)} cm from its edge`);
          }
        });
        expect(far).toEqual([]);
      }
    });
});

describe('the joining diamonds', () => {
  // DQ walk, Nov 20: "OVER D4" printed on the Ice Peplum's "ARMHOLE · 1 CM ALLOWANCE".
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`keep the seam names off their OVER and UNDER words on ${id}`, () => {
      for (const values of Object.values(BODIES)) {
        const print = made(id, values);
        const hit = diamondCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id }), true);
        expect(hit.filter((h) => /ALLOWANCE/.test(h.text)).map((h) => `${print.pieces[h.piece].name}: ${h.text}`)).toEqual([]);
      }
    });

  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    for (const [body, values] of Object.entries(BODIES))
      it(`print over no label on ${id}, ${body} body`, () => {
        const print = made(id, values);
        const hit = diamondCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id }));
        expect(hit.filter((h) => print.pieces[h.piece].kind !== 'waistband' || /ALLOWANCE/.test(h.text)).map((h) => `${print.pieces[h.piece].name}: ${h.text}`)).toEqual([]);
      });
});

// The Ice Peplum's bodice pieces and both waistbands printed their big name with no piece number or cutting under it,
// since their name label is shorter than the piece's name (pretend tester DM walk, Nov 19). Every tester piece says
// which piece it is and how many to cut.
describe('every piece', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`says its number and how many to cut on ${id}`, () => {
      const print = made(id, BODIES.middle);
      const sheet = layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id });
      print.pieces.forEach((pc, i) => {
        const words = sheet.prims.filter((pr) => pr.kind === 'text' && pr.piece === i).map((pr) => (pr.kind === 'text' ? pr.text : '')).join(' ');
        expect(words, pc.name).toMatch(new RegExp(`PIECE ${i + 1}( OF |/)${print.pieces.length}`));
        expect(words, pc.name).toContain(pc.cut.toUpperCase().split(' (')[0]);
      });
    });
});

// The booklets are written for each look's own cloth, and the testers sew in muslin (calico): every tester booklet
// says what changes in muslin (DM walk, Nov 19; Cat, Nov 20).
describe('sewing in muslin', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`is in the ${id} booklet`, () => {
      expect(made(id, BODIES.middle).guide.fabric?.some((l) => l.startsWith('Sewing in muslin (calico): '))).toBe(true);
    });
  it("leaves out the Ice Peplum's tissue paper, French seams and horsehair braid", () => {
    const line = made('ice-peplum', BODIES.middle).guide.fabric!.find((l) => l.startsWith('Sewing in muslin'))!;
    for (const w of ['tissue paper', 'French seams', 'horsehair braid', 'universal 80/12']) expect(line).toContain(w);
  });
  // Cat, Nov 20: the lining, welt pockets and loops may be left out of a muslin or sewn, either way.
  it('says the lining, welt pockets and loops may be left out, where the booklet has them', () => {
    const line = (id: string) => made(id, BODIES.middle).guide.fabric!.find((l) => l.startsWith('Sewing in muslin'))!;
    const may = (id: string) => /If you like, you can also leave out (.*): either way is fine for the fit test\.$/.exec(line(id))?.[1] ?? '';
    expect(may('blush-shift')).toMatch(/^the lining /);
    expect(may('ice-peplum')).toMatch(/^the rouleau loops and buttons /);
    expect(may('chocolate-barrel')).toMatch(/^the welt pockets .*, the belt loops, /);
    expect(may('black-vest')).toMatch(/^the lining .*, the welt pockets /);
    // And the interfacing, the zip and the buttons, where the steps use them, with what to do instead (DO walk, Nov 20).
    expect(may('black-pleated-skirt')).toMatch(/the interfacing and the zip \(pin or baste the opening closed/);
    expect(may('black-vest')).toContain('the buttonholes and buttons (pin the fronts closed');
  });
  // DQ walk, Nov 20: stay tape named on a skirt and trouser that have none, "pin the fronts closed" for the trouser's
  // one button, and the press cloth left out where the skirt's pleats are pressed through a damp one.
  it('names only what each booklet uses, and says how to press without the cloth', () => {
    const line = (id: string) => made(id, BODIES.middle).guide.fabric!.find((l) => l.startsWith('Sewing in muslin'))!;
    const steps = (id: string) => made(id, BODIES.middle).guide.steps.map((st) => st.text).join(' ');
    for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest']) if (!/stay tape/i.test(steps(id))) expect(line(id), id).not.toContain('stay tape');
    expect(line('chocolate-barrel')).not.toContain('pin the fronts closed');
    expect(line('chocolate-barrel')).toContain('the buttonhole and button (pin the opening closed where it buttons)');
    expect(line('black-vest')).not.toContain('the buttonhole and button (');
    if (/press cloth/i.test(steps('black-pleated-skirt'))) expect(line('black-pleated-skirt')).toContain('eave out the press cloth: press the muslin directly, with steam.');
  });
  // Two lengths that add up in cm needn't in inches (1 cm then 3 cm read 3/8 + 1-1/8 on a 1-5/8 in allowance): the hems
  // turn up the rest of the allowance, or halves of it (DO walk, Nov 20).
  it('turns hems up by the allowance, not by lengths that must add up', () => {
    const hem = step(made('chocolate-barrel', BODIES.middle), 'Hem');
    expect(hem).toMatch(/Press up 1 cm, then turn up the rest of the [\d.]+ cm hem allowance/);
    expect(made('ice-peplum', BODIES.middle).guide.fabric!.join(' ')).toContain('turn the hem allowance up by half, then again');
  });
  // The cutting layout lays an unlined trouser's back pocket bags in the fabric, and the step says so (DO walk, Nov 20).
  it("says the trouser's back pocket bags may come from the fabric, as the layout lays them", () => {
    const p = made('chocolate-barrel', BODIES.middle);
    // The small pieces are cut in a step of their own since the long steps were split (fit week, Dec 8).
    expect(step(p, 'Cut the small pieces')).toContain('the four back pocket bags from lining or pocketing, or from the fabric itself: the cutting layout leaves room for them.');
    expect(p.lays?.find((l) => l.fabric === 'self')?.placements.some((pl) => pl.name === 'Back pocket bag')).toBe(true);
  });
  // The trouser's first step says wash the cloth: the line doesn't say it says not to (DO walk, Nov 20).
  it('says the first step says not to wash only where it does', () => {
    const line = (id: string) => made(id, BODIES.middle).guide.fabric!.find((l) => l.startsWith('Sewing in muslin'))!;
    // Worded as which cloth isn't washed since the cold tester walks (Dec 23).
    expect(line('chocolate-barrel')).not.toContain('"Do not wash it" is for the fabric above');
    expect(line('black-vest')).toContain('"Do not wash it" is for the fabric above, not the muslin');
    for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest']) expect(line(id)).toContain('long machine stitch');
  });
  // The steps say take it in or let it out, and testers are asked not to alter: the line says so wherever a step does
  // (DU walk, Nov 21).
  it('tells testers to leave the seams as drafted wherever a step says take in or let out', () => {
    for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest']) {
      const p = made(id, BODIES.middle);
      const line = p.guide.fabric!.find((l) => l.startsWith('Sewing in muslin'))!;
      expect(line.includes('leave the seams as they are'), id).toBe(p.guide.steps.some((st) => /take (it |them )?in or let (it |them )?out/i.test(st.text)));
    }
    expect(made('black-pleated-skirt', BODIES.middle).guide.fabric!.find((l) => l.startsWith('Sewing in muslin'))).toContain('leave the seams as they are');
  });
  // Every tester piece has a try-on before its seams are finished: the trouser and the vest had none (FP walk, Dec 9).
  it('has a try-on in every tester piece, and says what a toile is', () => {
    for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest']) {
      const p = made(id, BODIES.middle);
      expect(p.guide.steps.some((st) => /take (it |them )?in or let (it |them )?out/i.test(st.text)), id).toBe(true);
      expect(p.guide.fabric!.find((l) => l.startsWith('Sewing in muslin')), id).toContain('for a toile, a test garment sewn to check the fit,');
    }
  });
  // The peplum's fabric notes promised "a 1 cm hem rolled narrow" that no step sews, and said a sheer "needs a lining"
  // on a top with none; the shift's table gave its length twice (FP walk, Dec 9).
  it("keeps the peplum's fabric notes and the shift's table to what the pattern has", () => {
    const peplum = made('ice-peplum', BODIES.middle).guide.fabric!.join(' ');
    expect(peplum).toContain('French seams on the 1.5 cm allowance, and the peplum hem on horsehair braid.');
    expect(peplum).not.toMatch(/rolled narrow|needs a lining/);
    const shift = made('blush-shift', BODIES.middle).spec;
    expect(shift.filter((r) => typeof r.finished === 'number' && /length/i.test(r.label) && r.finished === shift.find((x) => x.label === 'Length, nape to hem')!.finished).map((r) => r.label)).toEqual(['Length, nape to hem']);
  });
});

// The Ice Peplum's bodice is sewn to its peplum at its lower edge, and its sleeve to its band, and both were labelled
// "HEM · 1.5 CM ALLOWANCE": a tester might turn them up (pretend tester DL walk, Nov 19). No tester piece names an edge
// that is sewn to another piece a hem.
describe('a sewn-on edge', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    for (const [body, values] of Object.entries(BODIES))
      it(`is not labelled a hem on ${id}, ${body} body`, () => {
        for (const pc of made(id, values).pieces.filter((q) => q.meta.joinedHem)) expect(edgeLabels(pc).map((l) => l.text).filter((t) => t.startsWith('HEM')), pc.name).toEqual([]);
      });
  // The Black Vest's lining was labelled "HEM · 1.5 CM ALLOWANCE", but it is bagged to the vest's hem allowance 1 cm
  // from its edge (pretend tester DM walk, Nov 19): no lining on a tester piece is labelled a hem, and each says where
  // its step sews it.
  it('names the Black Vest lining edges for the step that bags them', () => {
    for (const [body, values] of Object.entries(BODIES)) {
      const p = made('black-vest', values);
      const sews = /sew the lining to the hem allowance of the vest all round, (\d+(?:\.\d+)?) cm from the lining's edge/.exec(step(p, 'Bag the lining'))![1];
      for (const pc of p.pieces.filter((q) => q.kind === 'lining' && q.allowances.hem !== undefined)) {
        const words = edgeLabels(pc).map((l) => l.text);
        expect(words.filter((t) => t.startsWith('HEM')), `${pc.name}, ${body}`).toEqual([]);
        expect(words, `${pc.name}, ${body}`).toContain(`JOINS THE HEM ALLOWANCE · SEW ${sews} CM FROM THE EDGE`);
      }
    }
  });
  it('labels the seams the steps sew, with the allowance the steps use', () => {
    const words = (id: string) => made(id, BODIES.middle).pieces.flatMap((pc) => edgeLabels(pc).map((l) => `${pc.name}: ${l.text}`));
    const vest = words('black-vest');
    expect(vest).toContain('Vest front: CHEST SEAM · 1 CM ALLOWANCE');
    expect(vest).toContain('Vest front yoke: CHEST SEAM · 1 CM ALLOWANCE');
    const trousers = words('chocolate-barrel');
    for (const side of ['front', 'back']) {
      expect(trousers).toContain(`Trousers ${side}: CROTCH SEAM · 1 CM ALLOWANCE`);
      expect(trousers).toContain(`Trousers ${side}: INSIDE LEG SEAM · 1.5 CM ALLOWANCE`);
    }
    expect(trousers.filter((w) => w.startsWith('Pocket facing: SIDE SEAM'))).toHaveLength(1);
  });
  it('names the Ice Peplum bodice and sleeve edges as their seams', () => {
    const words = made('ice-peplum', BODIES.middle).pieces.flatMap((pc) => edgeLabels(pc).map((l) => `${pc.name}: ${l.text}`));
    // (The peplum is sewn at the waist since Dec 31, so the edge is the waist seam, with its seam allowance.)
    expect(words.filter((w) => /^Top .*: WAIST · 1\.5 CM ALLOWANCE/.test(w)).length).toBe(4);
    expect(words.some((w) => /^Top .*: HEM/.test(w))).toBe(false);
    expect(words.some((w) => /^Sleeve: BAND SEAM/.test(w))).toBe(true);
  });
});

// The Ice Peplum's centre front is too narrow at the bust for the finished-bust words, which were printed over PLACE ON
// FOLD and its princess seam label (pretend tester DO walk, Nov 20). On every tester piece, the finished measurement
// words keep clear of the other words.
describe('the finished measurement words on each tester piece', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    for (const [body, values] of Object.entries(BODIES))
      it(`keep clear on ${id}, ${body} body`, () => {
        const sheet = layout(made(id, values).pieces, id, [], { pattern: id, madeFor: 'Me', date: '20 Nov 2026' });
        expect(labelCollisions(sheet).filter((pair) => pair.some((t) => /^(FINISHED |YOU )/.test(t)))).toEqual([]);
      });
  // And each sits where its words fit across the piece, clear of the seam names along the edges and the fold bracket.
  for (const [body, values] of Object.entries(BODIES))
    it(`has room for the words on the Ice Peplum, ${body} body`, () => {
      for (const pc of made('ice-peplum', values).pieces)
        for (const f of pc.finished ?? []) {
          const edge = crossings(pc.outline.points(), f.at.y);
          const half = textWidth(f.title, MARK_TEXT, 0.12) / 2;
          expect(f.at.x - half, `${pc.name}: ${f.title}`).toBeGreaterThanOrEqual(edge[0] + (pc.fold ? 3.4 : 1));
          expect(f.at.x + half, `${pc.name}: ${f.title}`).toBeLessThanOrEqual(edge[edge.length - 1] - 1);
        }
    });
});

// The curved waistband's name block printed over its CENTRE FRONT (Black Pleated Skirt, every size, A4 and A0) and its
// CENTRE BACK (Chocolate Barrel Trouser) on the tester sheets, so the words that say which notch is which couldn't be
// read (bug hunt, Dec 21). The band's own words keep clear of its name, on both papers.
describe('the curved waistband on the tester pieces', () => {
  for (const id of ['black-pleated-skirt', 'chocolate-barrel'])
    for (const [body, values] of Object.entries(BODIES))
      for (const paper of ['a4', 'a0'] as const)
        it(`keeps its name off its centre and side seam words on ${id}, ${body} body, ${paper}`, () => {
          const sheet = layout(made(id, values).pieces, id, [], { pattern: id, madeFor: 'Me', date: '20 Nov 2026' }, paper === 'a0' ? { paper: 'a0' } : undefined);
          expect(labelCollisions(sheet).filter((pair) => pair.some((t) => /^WAISTBAND/.test(t)))).toEqual([]);
        });
});

// On the Chocolate Barrel Trouser's small pieces the words printed over each other on two of the bug hunt's six bodies:
// the back welt's GRAIN on its name, and the fly shield's PLACE ON FOLD on its name and cutting (bug hunt, Dec 21).
const HUNT_BODIES: Record<string, MeasurementValues> = {
  'hip 98': { height: 165, waist: 72, full_hip: 98, waist_to_hip: 20.5, front_waist_to_hip: 20.5, back_waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 104, crotch_depth: 25.9, crotch_length: 67, full_bust: 88, underbust: 72, torso_loop: 149, high_bust: 80, neck: 34, shoulder_width: 37, shoulder_length: 12, across_back: 34, across_front: 31, nape_to_waist: 41, front_hps_to_waist: 43.9, bust_depth: 25.8, apex_separation: 18, armscye: 39, arm_length: 59, upper_arm: 28, wrist: 16, front_shoulder_slope: 43, back_shoulder_slope: 45 },
  'hip 105': { height: 166, waist: 80, full_hip: 105, waist_to_hip: 20.5, front_waist_to_hip: 20.5, back_waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 105, crotch_depth: 27.8, crotch_length: 72, full_bust: 96, underbust: 80, torso_loop: 155, high_bust: 88, neck: 36, shoulder_width: 39, shoulder_length: 12, across_back: 36, across_front: 32, nape_to_waist: 41, front_hps_to_waist: 44.1, bust_depth: 26.2, apex_separation: 18, armscye: 41, arm_length: 59, upper_arm: 30, wrist: 16, front_shoulder_slope: 43, back_shoulder_slope: 45 },
};
describe('the words on the Chocolate Barrel Trouser', () => {
  for (const [body, values] of Object.entries({ ...BODIES, ...HUNT_BODIES }))
    for (const paper of ['a4', 'a0'] as const)
      it(`keep clear of each other on the ${body} body, ${paper}`, () => {
        const sheet = layout(made('chocolate-barrel', values).pieces, 'chocolate-barrel', [], { pattern: 'chocolate-barrel', madeFor: 'Me', date: '20 Nov 2026' }, paper === 'a0' ? { paper: 'a0' } : undefined);
        expect(labelCollisions(sheet)).toEqual([]);
        expect(grainCollisions(sheet).filter((h) => !/^GRAIN$|CREASE LINE/.test(h.text))).toEqual([]);
      });
});

// DP walk, Nov 20: the Black Vest's seam check listed "Yoke seam square at centre back" and "Neckline square at centre
// back" twice, and its first page left the 1 cm chest seam off the allowances it named.
describe('the Black Vest first page and seam check', () => {
  it('names each check once, and the chest seam among the 1 cm allowances', () => {
    const vest = made('black-vest', BODIES.middle);
    const pieces = vest.pieces.filter((pc) => !pc.kind || pc.kind === 'collar' || pc.kind === 'pocket');
    const labels = checkPattern(pieces).map((c) => c.label);
    expect(labels.filter((l, i) => labels.indexOf(l) !== i)).toEqual([]);
    expect(vest.notes.join(' ')).toMatch(/1 cm at [^.]*chest seam/);
  });
});

// DQ walk, Nov 20: the pleated skirt's seam check said "with darts closed", and it has no darts.
describe('the seam check words', () => {
  it('says darts closed only where there are darts', () => {
    const skirt = made('black-pleated-skirt', BODIES.middle);
    const checks = checkPattern(skirt.pieces.filter((pc) => !pc.kind || pc.kind === 'collar' || pc.kind === 'pocket'), { finishedWaist: 80 });
    expect(checks.some((c) => /waist seam to finished waist/i.test(c.label))).toBe(true);
    expect(checks.map((c) => c.detail).join(' ')).not.toContain('darts closed');
  });
});

// DR walk, Nov 20: the Ice Peplum's description broke as "PEPLUM, 7.6" / "CM BELOW THE WAIST", and each printed line is
// turned into inches on its own, so an inch file kept the cm.
describe('a wrapped length', () => {
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`keeps its number and unit on one line on ${id}`, () => {
      const print = made(id, BODIES.middle);
      // The look's description as the app titles it, with its length in it.
      const info = { pattern: 'Ruffled crew neck princess top with long bishop sleeves and a big flared peplum, 7.6 cm below the waist', madeFor: 'Me', date: '21 Nov 2026' };
      const sheet = layout(print.pieces, `Maison Tracé: ${id}`, print.notes, info);
      const texts = sheet.prims.flatMap((pr) => (pr.kind === 'text' ? [pr.text] : []));
      expect(texts.filter((t) => /^(cm|mm|in|yd)\b/i.test(t))).toEqual([]);
    });
});

describe("the Blush Shift's front side seam above its dart", () => {
  it('runs from the underarm to the dart as one near-straight line, never a dip in and back out, on a full bust', () => {
    // Left square to the armhole while the line to the dart leaned away, it dropped straight, swung past the line and
    // eased back: nearly 1 cm off straight on this body, and a fit tester saw it on her print (Nov 27).
    const full: MeasurementValues = { height: 166, full_bust: 118, high_bust: 104, underbust: 98, waist: 96, full_hip: 124, high_hip: 110, waist_to_hip: 26, nape_to_waist: 46, front_hps_to_waist: 55, bust_depth: 35, apex_separation: 19.1, shoulder_width: 39.5, crotch_depth: 34, crotch_length: 90, arm_length: 58, upper_arm: 36.5, wrist: 16.5, waist_to_knee: 58, waist_to_floor: 103 };
    for (const body of [full, ...Object.values(BODIES)]) {
      const { pts, tags } = piece(made('blush-shift', body).pieces, 'Dress front').outline.taggedPoints(0.25);
      const from = tags.indexOf('side');
      let to = from;
      while (tags[to] === 'side') to++;
      const [a, b] = [pts[from], pts[to]];
      const off = pts.slice(from, to + 1).map((q) => Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y));
      expect(Math.max(...off)).toBeLessThan(0.5);
    }
  });
});

// The pleated skirt's panel seams join the front and back to the side panels: the neaten step named only the side and
// centre back edges, so the front panel's were left raw (DZ pretend-tester walk, Nov 21; Cat: "Fix it now").
describe('the Black Pleated Skirt neatens every seam it joins', () => {
  it('names the panel seam edges in Neaten the edges', () => {
    const p = made('black-pleated-skirt', BODIES.middle);
    expect(p.guide.steps.some((s) => s.title === 'Join the side panels')).toBe(true);
    expect(step(p, 'Neaten the edges')).toContain('Neaten the panel seam edges as well, on the front, the back and each side panel.');
  });
});

describe('tester pieces: the maker pack table', () => {
  it("a curved waistband's row gives the band as it is cut: twice, 6 cm wide, not the folded straight band's 9", () => {
    for (const id of ['black-pleated-skirt', 'chocolate-barrel'])
      for (const body of Object.values(BODIES)) {
        const p = made(id, body);
        const band = piece(p.pieces, 'Waistband');
        const rows = p.spec.filter((r) => /^Waistband/.test(r.label));
        expect(rows).toHaveLength(1);
        if (band.meta.curved) {
          // The piece is the finished width plus a seam allowance on each long edge.
          const wide = (band.meta.finishedWidth as number) + 2 * band.seamAllowance;
          expect(band.cut).toMatch(/^Cut 2/);
          expect(rows[0].label).toBe('Waistband, curved (finished width 3)');
          expect(rows[0].finished).toMatch(/^cut 2, band and facing, each [\d.]+ at the waist seam x [\d.]+$/);
          expect(Number(String(rows[0].finished).split(' x ')[1])).toBe(wide);
        } else {
          // Folded: twice the finished width, plus a seam allowance on each long edge.
          expect(rows[0].finished).toMatch(/^cut [\d.]+ x [\d.]+$/);
          expect(Number(String(rows[0].finished).split(' x ')[1])).toBe(2 * 3 + 2 * band.seamAllowance);
        }
      }
    // The test would prove nothing if no tester piece had a curved band.
    expect(piece(made('chocolate-barrel', BODIES.middle).pieces, 'Waistband').meta.curved).toBe(true);
  });

  it('the slant pocket row says centimetres, so "4 in" is not read as inches', () => {
    for (const body of Object.values(BODIES)) expect(made('chocolate-barrel', body).spec.find((r) => r.label === 'Slant pockets')!.finished).toBe('opening 4 cm in from the side seam, 17 cm down');
  });
});

// The steps read for clarity, sewing terms and ease of use (sewing instructions review, 2026-11-28).
describe('tester pieces: how the steps read', () => {
  const body = BODIES.middle;

  it('says how a dart ends before the darts are sewn, and how an invisible zip goes in', () => {
    const p = made('blush-shift', body);
    expect(step(p, 'Sew the bust and waist darts')).toMatch(/^At the point of every dart, run the stitching off the fold/);
    const zip = step(p, 'Put in the zip');
    expect(zip).toContain('press its coils flat');
    expect(zip).toContain('invisible zip foot');
    expect(zip).not.toMatch(/\bSew a \d/);
  });

  it("leaves the pleated skirt's panel seams as sewn, where they are the inside fold of a pleat, and opens them only in the hem", () => {
    const p = made('black-pleated-skirt', body);
    expect(step(p, 'Join the side panels')).toContain('press each seam flat as it was sewn');
    expect(step(p, 'Join the side panels')).not.toContain('press the seams open');
    expect(step(p, 'Hem the skirt')).toContain('press the seam open below the clip only');
  });

  it('binds the slip neckline all the way round, there being no opening, and lays the satin one way up in both cutting steps', () => {
    const p = made('ivory-slip', body);
    expect(step(p, 'Bind the neckline')).toContain('starting at a shoulder seam, all the way round');
    expect(step(p, 'Bind the neckline')).not.toContain('extra at each end');
    expect(step(p, 'How to cut the satin')).toContain('right side up');
    expect(step(p, 'Cut out')).toContain('right side up');
    expect(step(p, 'How to cut the satin')).not.toContain('side down');
  });

  it("says left and right on the trousers are as worn, and stitches the front pleat for its first centimetres, not at a distance", () => {
    const p = made('chocolate-barrel', body);
    expect(step(p, 'Put in the fly zip')).toMatch(/^The left and the right here are as you wear the trousers\./);
    expect(step(p, 'Fold the front pleat')).toContain('for the first 4 cm below the waist edge');
  });
});

// EM walk, Nov 28: the grain arrow ran through the Ice Peplum's "FINISHED BUST 37-1/2 IN" and "FINISHED WAIST 31 IN",
// the words settled onto it round a page join. Across bodies from the small to the large, on every tester piece, the
// finished measurement words keep off it.
describe('the finished measurement words', () => {
  const sweep = Array.from({ length: 11 }, (_, k) => {
    const [S, L] = [BODIES.small, BODIES.large] as unknown as Record<string, number>[];
    return Object.fromEntries(Object.keys(S).map((key) => [key, Math.round((S[key] + ((L[key] - S[key]) * k) / 10) * 10) / 10])) as unknown as MeasurementValues;
  });
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`keep off the grain arrow on ${id}`, () => {
      const hit = sweep.flatMap((values, k) => {
        const print = made(id, values);
        return grainCollisions(layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id }))
          .filter((h) => /^FINISHED |^YOU /.test(h.text))
          .map((h) => `body ${k}, ${print.pieces[h.piece].name}: ${h.text}`);
      });
      expect(hit).toEqual([]);
    });
});

// FL walk, Dec 8: on the Chocolate Barrel Trouser's A4 pages, "OVER A6" slid in from a left-edge diamond and printed
// across "UNDER B7", slid up from the diamond below. A page's taping words now keep clear of each other.
describe("the A4 pages' taping words", () => {
  const walk = { ...BODIES.small, height: 166, full_bust: 92, waist: 72, full_hip: 99, waist_to_floor: 104, waist_to_hip: 20, waist_to_knee: 58, crotch_depth: 27, crotch_length: 72 };
  for (const id of ['blush-shift', 'ice-peplum', 'black-pleated-skirt', 'chocolate-barrel', 'black-vest'])
    it(`never print on top of each other on ${id}`, async () => {
      for (const body of [walk, ...Object.values(BODIES)]) {
        const print = made(id, body);
        const sheet = layout(print.pieces, `Maison Tracé: ${id}`, print.notes, { pattern: id, name: id, madeFor: 'Tester', date: '8 Dec 2026', code: 'MT-EXAMPLE' });
        const pages = new Map<PDFPage, { t: string; x: number; y: number; w: number; h: number }[]>();
        const real = PDFPage.prototype.drawText;
        const spy = vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, t: string, o?: Parameters<PDFPage['drawText']>[1]) {
          const white = (o?.color as { red?: number } | undefined)?.red === 1;
          if (/^(OVER|UNDER) [A-Z]\d+$/.test(t) && !white && o?.font && o.size) pages.set(this, [...(pages.get(this) ?? []), { t, x: o.x!, y: o.y!, w: o.font.widthOfTextAtSize(t, o.size), h: 0.72 * o.size }]);
          return real.call(this, t, o as never);
        });
        try {
          await toTiledPdf(sheet, 'a4');
        } finally {
          spy.mockRestore();
        }
        const hits = [...pages.values()].flatMap((l) => l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).map((b) => `${a.t} on ${b.t}`)));
        expect(hits).toEqual([]);
      }
    }, 120000);
});
