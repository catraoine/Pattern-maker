import { describe, expect, it } from 'vitest';
import { checkPattern } from './qc';
import { batches, randomArms, randomBody, rng, sweep } from './randomBodies';
import { taggedLength } from './geometry';
import { OUTER_EASE, OUTER_LENGTHS, OuterKind, draftOuter, outerEase } from './outerwear';
import { outerFlat } from './flat';
import { outerGuide } from './outerGuide';
import { EXAMPLE_VALUES } from '../measurements';
import { DROP } from './sleeveCut';
import { cutLine } from './piece';

const r1 = (v: number) => Math.round(v * 10) / 10;

const m = EXAMPLE_VALUES as Parameters<typeof draftOuter>[0];

describe('jackets and coats', () => {
  it('drafts a jacket with its collar, facings, pockets and lining', () => {
    const d = draftOuter(m, { kind: 'jacket' });
    const names = d.pieces.map((pc) => pc.name);
    expect(names).toEqual(['Jacket front', 'Jacket back', 'Top sleeve', 'Under sleeve', 'Collar', 'Front facing', 'Patch pocket', 'Front lining', 'Back lining', 'Top sleeve lining', 'Under sleeve lining']);
    expect(d.finishedBust).toBe(m.full_bust! + OUTER_EASE.jacket.regular);
    expect(d.lapel).toBeDefined();
    expect(d.buttons.at.length).toBeGreaterThanOrEqual(2);
    // The collar's neck edge is the back neck and the front neck seam to the gorge.
    const collar = d.pieces.find((pc) => pc.name === 'Collar')!;
    const back = d.pieces.find((pc) => pc.name === 'Jacket back')!;
    const front = d.pieces.find((pc) => pc.name === 'Jacket front')!;
    expect(taggedLength(collar.outline, 'neck')).toBeCloseTo(taggedLength(back.outline, 'neck') + taggedLength(front.outline, 'neck'), 0);
    // The gorge sews collar to lapel: the same length on both.
    expect(taggedLength(collar.outline, 'gorge')).toBeCloseTo(taggedLength(front.outline, 'gorge'), 1);
  });

  it('cuts the notched collar on the fold at the centre back, its cutting line close round it', () => {
    // A tag one short put the fold on the collar's last outer stretch: the centre back took a seam allowance, and on
    // the SS27 vest the near-straight corner mitred out 3 m, printing a line over 37 copy-shop sheets (Nov 13).
    for (const kind of ['jacket', 'coat'] as const)
      for (const front of ['single', 'double'] as const)
        for (const lapel of ['classic', 'wide', 'plunge', 'high'] as const) {
          const d = draftOuter(m, { kind, front, lapel, collar: 'notched' });
          const collar = d.pieces.find((pc) => pc.name === 'Collar')!;
          const at = `${kind} ${front} ${lapel}`;
          const { pts, tags } = collar.outline.taggedPoints();
          const fold = pts.filter((_, i) => tags[i] === 'fold');
          expect(fold.length, at).toBe(1);
          expect(fold[0].x, at).toBeCloseTo(0, 6);
          const cut = cutLine(collar);
          const xs = pts.map((q) => q.x);
          expect(Math.min(...cut.map((q) => q.x)), at).toBeGreaterThan(-0.01);
          expect(Math.max(...cut.map((q) => q.x)), at).toBeLessThan(Math.max(...xs) + 3);
        }
  });

  it('cuts the facing and the lining to meet along one line', () => {
    const d = draftOuter(m, { kind: 'jacket' });
    const facing = d.pieces.find((pc) => pc.name === 'Front facing')!;
    const lining = d.pieces.find((pc) => pc.name === 'Front lining')!;
    expect(taggedLength(facing.outline, 'lining')).toBeCloseTo(taggedLength(lining.outline, 'lining'), 0);
  });

  it('makes a coat longer than its jacket, and flares an A-line', () => {
    const jacket = draftOuter(m, { kind: 'jacket', length: 'hip' });
    const coat = draftOuter(m, { kind: 'coat', length: 'knee', flare: 'straight' });
    const swing = draftOuter(m, { kind: 'coat', length: 'knee', flare: 'a_line' });
    expect(coat.lengthCm).toBeGreaterThan(jacket.lengthCm + 30);
    expect(swing.finishedHem).toBeGreaterThan(coat.finishedHem + 8);
  });

  it('cuts a two-piece sleeve whose seams match and whose crown fits the armhole', () => {
    const one = draftOuter(m, { kind: 'jacket', sleeve: 'fitted' });
    const two = draftOuter(m, { kind: 'jacket', sleeve: 'tailored' });
    const [top, under] = two.sleeve.pieces;
    expect([top.name, under.name]).toEqual(['Top sleeve', 'Under sleeve']);
    for (const seam of ['front-seam', 'back-seam']) expect(taggedLength(top.outline, seam)).toBeCloseTo(taggedLength(under.outline, seam), 1);
    // The two crowns together are the one-piece crown: the armhole and its ease are unchanged.
    expect(taggedLength(top.outline, 'armhole') + taggedLength(under.outline, 'armhole')).toBeCloseTo(taggedLength(one.sleeve.pieces[0].outline, 'armhole'), 0);
    expect(two.sleeve.elbowDart).toBeUndefined();
  });

  it('raises the shoulders and the sleeve crown for shoulder pads', () => {
    const none = draftOuter(m, { kind: 'jacket', pads: 'none' });
    const pads = draftOuter(m, { kind: 'jacket', pads: 'structured' });
    expect(pads.pads).toBe(1.2);
    // The shoulder points rise by the pad, front and back; the underarm stays where it was.
    expect(pads.base.armhole - none.base.armhole).toBeGreaterThan(1.6);
    expect(pads.base.armhole - none.base.armhole).toBeLessThan(3.2);
    expect(pads.sleeve.capHeight).toBeGreaterThan(none.sleeve.capHeight + 0.8);
  });

  it('gives an unpadded jacket or coat sleeve no more than 2 cm of crown ease, and a padded one the full amount', () => {
    const crown = (d: ReturnType<typeof draftOuter>) => d.sleeve.crownEase.front + d.sleeve.crownEase.back;
    for (const kind of ['jacket', 'coat'] as const) {
      for (const fit of ['fitted', 'regular', 'relaxed'] as const) {
        expect(crown(draftOuter(m, { kind, fit, pads: 'none' }))).toBeLessThanOrEqual(2.05);
        expect(crown(draftOuter(m, { kind, fit, pads: 'soft' }))).toBeGreaterThan(2.4);
      }
    }
  });

  it('cuts a vented back as a pair, with its lining to match, and no vent on a cropped jacket', () => {
    const d = draftOuter(m, { kind: 'coat', vent: 'centre' });
    const back = d.pieces.find((pc) => pc.name === 'Coat centre back')!;
    const lining = d.pieces.find((pc) => pc.name === 'Back lining')!;
    expect(back.cut).toBe('Cut 2 (1 pair)');
    expect(back.fold).toBeUndefined();
    expect(d.vent!.length).toBeGreaterThan(25);
    expect(taggedLength(lining.outline, 'vent')).toBeCloseTo(taggedLength(back.outline, 'vent'), 1);
    expect(lining.alternate?.label).toBe('RIGHT BACK LINING');
    expect(draftOuter(m, { kind: 'jacket', length: 'cropped', vent: 'centre' }).vent).toBeUndefined();
    expect(draftOuter(m, { kind: 'coat', vent: 'none' }).pieces.find((pc) => pc.name === 'Coat centre back')!.fold).toBeDefined();
  });

  // The vest's You will need read "1.8 m of 115 cm wide fabric", naming no cloth, and "1.4 m of lining" with no width
  // (FR walk, Dec 9).
  it('names the cloth and gives the lining its width', () => {
    const d = draftOuter(m, { kind: 'jacket' });
    const notions = outerGuide(d, 1.8, { width: 115, liningM: 1.4 }).notions;
    expect(notions).toContain('1.8 m of woven fabric, 115 cm wide');
    expect(notions).toContain('1.4 m of lining, 115 cm wide');
  });

  it('makes welt pockets with their welt, facing and bags', () => {
    const d = draftOuter(m, { kind: 'jacket', pockets: 'welt' });
    const names = d.pieces.map((pc) => pc.name);
    expect(names).toEqual(expect.arrayContaining(['Welt', 'Pocket facing', 'Pocket bag']));
    expect(names).not.toContain('Patch pocket');
    expect(d.pocket?.kind).toBe('welt');
    const welt = d.pieces.find((pc) => pc.name === 'Welt')!;
    expect(taggedLength(welt.outline, 'welt') / 2).toBeCloseTo(d.pocket!.w, 1);
    expect(outerGuide(d, 2).steps.some((st) => st.title === 'Make the welt pockets')).toBe(true);
  });

  it('asks for the knee before making a coat', () => {
    const { waist_to_knee: _k, ...rest } = m;
    void _k;
    expect(() => draftOuter(rest, { kind: 'coat' })).toThrow(/waist to knee/);
  });

  it('cuts an oversized jacket or coat big and straight, its shoulders dropped and its lapel wider and lower, on 30 bodies', () => {
    const failures: string[] = [];
    for (let seed = 1; seed <= sweep(30); seed++) {
      const r = rng(seed);
      const body = randomBody(r);
      const b = { ...body, ...randomArms(body, r), waist_to_knee: body.waist_to_knee ?? 58 };
      for (const kind of ['jacket', 'coat'] as OuterKind[])
        for (const front of ['single', 'double'] as const)
          for (const collar of ['notched', 'collarless'] as const)
            for (const sleeve of ['straight', 'tailored'] as const) {
              const length = OUTER_LENGTHS[kind][seed % 3];
              const style = { kind, fit: 'oversized' as const, shaping: 'darts' as const, pads: 'structured' as const, front, collar, length, sleeve, pockets: 'welt' as const, vent: 'none' as const };
              const tag = `${seed} ${JSON.stringify(style)}`;
              let d;
              try {
                d = draftOuter(b, style);
              } catch (e) {
                failures.push(`${tag}: ${(e as Error).message}`);
                continue;
              }
              if (Math.abs(d.finishedBust - (b.full_bust! + outerEase(kind, 'oversized', b.full_bust!))) > 0.1) failures.push(`${tag}: bust ${d.finishedBust}`);
              // Straight: no waist shaping and no pads, whatever was asked.
              if (!(d.finishedWaist >= d.finishedBust - 0.5)) failures.push(`${tag}: waist ${d.finishedWaist} under the bust ${d.finishedBust}`);
              if (d.pieces.some((pc) => /top sleeve|under sleeve/i.test(pc.name) && !pc.kind)) failures.push(`${tag}: kept the two-piece sleeve`);
              // The dropped shoulder's seam goes round the arm with room, on the biggest bodies too (on a 145 cm bust it
              // came out shorter than the arm's own armhole).
              if (d.base.armhole < b.armscye! + DROP.room - 0.1) failures.push(`${tag}: armhole ${d.base.armhole} for an armhole of ${r1(b.armscye!)}`);
              const bad = checkPattern(d.pieces.filter((pc) => !pc.kind || pc.kind === 'collar')).filter((c) => !c.ok);
              if (bad.length) failures.push(`${tag}: ${bad.map((c) => `${c.label} ${c.detail ?? ''}`).join('; ')}`);
              for (const pc of d.pieces) if (pc.outline.points().some((q) => !Number.isFinite(q.x + q.y))) failures.push(`${tag} ${pc.name} not finite`);
              if (seed <= 3) {
                expect(outerFlat(d).views).toHaveLength(2);
                expect(outerGuide(d, 2).steps.length).toBeGreaterThan(10);
              }
            }
    }
    expect(failures.slice(0, 6)).toEqual([]);
    // The lapel is wider and breaks lower than a relaxed one's.
    const big = draftOuter(m, { kind: 'jacket', fit: 'oversized' });
    const relaxed = draftOuter(m, { kind: 'jacket', fit: 'relaxed', shaping: 'boxy' });
    expect(big.lapel!.breakPt.y).toBeGreaterThan(relaxed.lapel!.breakPt.y + 4);
    expect(big.finishedBust).toBeGreaterThan(relaxed.finishedBust + 10);
  });

  for (const [from, to, which] of batches(sweep(30), 6)) it(`drafts every style for 30 random bodies, passing every pattern check${which}`, () => {
    const failures: string[] = [];
    for (let seed = from; seed <= to; seed++) {
      const r = rng(seed);
      const body = randomBody(r);
      const b = { ...body, ...randomArms(body, r), waist_to_knee: body.waist_to_knee ?? 58 };
      for (const kind of ['jacket', 'coat'] as OuterKind[]) {
        for (const fit of ['fitted', 'regular', 'relaxed'] as const) {
          for (const shaping of ['darts', 'princess', 'boxy'] as const) {
            for (const front of ['single', 'double'] as const) {
              for (const collar of ['notched', 'stand', 'collarless'] as const) {
                const length = OUTER_LENGTHS[kind][(seed + collar.length) % 3];
                const k = seed + fit.length + shaping.length + front.length;
                const sleeve = (['tailored', 'fitted', 'straight'] as const)[k % 3];
                const pads = (['none', 'soft', 'structured'] as const)[(k + collar.length) % 3];
                const pockets = (['patch', 'welt', 'none'] as const)[(seed + collar.length + front.length) % 3];
                const vent = (['centre', 'none'] as const)[(seed + shaping.length) % 2];
                const style = { kind, fit, shaping, front, collar, length, sleeve, pads, pockets, vent };
                let d;
                try {
                  d = draftOuter(b, style);
                } catch (e) {
                  failures.push(`${seed} ${JSON.stringify(style)}: ${(e as Error).message}`);
                  continue;
                }
                const bad = checkPattern(d.pieces.filter((pc) => !pc.kind || pc.kind === 'collar')).filter((c) => !c.ok);
                if (bad.length) failures.push(`${seed} ${JSON.stringify(style)}: ${bad.map((c) => `${c.label} ${c.detail ?? ''}`).join('; ')}`);
                for (const pc of d.pieces) if (pc.outline.points().some((q) => !Number.isFinite(q.x + q.y))) failures.push(`${seed} ${pc.name} not finite`);
                if (sleeve === 'tailored') {
                  const [top, under] = d.sleeve.pieces;
                  for (const seam of ['front-seam', 'back-seam'])
                    if (Math.abs(taggedLength(top.outline, seam) - taggedLength(under.outline, seam)) > 0.1) failures.push(`${seed} ${JSON.stringify(style)}: sleeve ${seam} differs`);
                }
                if (d.vent) {
                  const back = d.pieces.find((pc) => pc.meta.vent)!;
                  const lining = d.pieces.find((pc) => pc.name === 'Back lining')!;
                  if (Math.abs(taggedLength(back.outline, 'vent') - taggedLength(lining.outline, 'vent')) > 0.1) failures.push(`${seed} ${JSON.stringify(style)}: vent lining differs`);
                }
                if (seed <= 5) {
                  expect(outerFlat(d).views).toHaveLength(2);
                  expect(outerGuide(d, 2).steps.length).toBeGreaterThan(10);
                }
              }
            }
          }
        }
      }
    }
    expect(failures.slice(0, 10)).toEqual([]);
  });
});

describe('wide sleeves', () => {
  // Cat asked for a slightly wider sleeve on the boxy camo coat (Dec 5). A dropped shoulder's armhole goes lower so the
  // sleeve takes the full 8 cm; a set-in crown comes down no more than 2 cm (CLO: a much flatter one folded the back).
  it('cuts a wide straight sleeve fuller at the bicep and near straight to a roomy hem, set-in or dropped', () => {
    for (const [style, most, least] of [
      [{ kind: 'coat', sleeve: 'straight' }, 9.5, 3],
      [{ kind: 'jacket', sleeve: 'straight' }, 9.5, 3],
      [{ kind: 'coat', sleeve: 'straight', fit: 'oversized', shaping: 'boxy', pads: 'none', easeCm: 30 }, 9.5, 6.5],
    ] as const) {
      const standard = draftOuter(m, style);
      const wide = draftOuter(m, { ...style, sleeveWidth: 'wide' });
      expect(wide.sleeve.bicep - standard.sleeve.bicep).toBeGreaterThan(least);
      expect(wide.sleeve.bicep - standard.sleeve.bicep).toBeLessThan(most);
      expect(standard.sleeve.capHeight - wide.sleeve.capHeight).toBeLessThan(2.2);
      expect(wide.sleeve.hemCm - standard.sleeve.hemCm).toBeGreaterThan(4);
      expect(wide.sleeve.hemCm / wide.sleeve.bicep).toBeGreaterThan(0.95);
      // The crown still eases into the armhole, a little and not gathered, and the pieces still check out.
      for (const e of [wide.sleeve.crownEase.front, wide.sleeve.crownEase.back]) expect(Math.abs(e)).toBeLessThan(3);
      expect(checkPattern(wide.pieces.filter((pc) => !pc.kind || pc.kind === 'collar')).filter((c) => !c.ok)).toEqual([]);
    }
  });

  it('leaves a tailored sleeve, and saves without a width, as they were', () => {
    const tailored = draftOuter(m, { kind: 'coat', sleeve: 'tailored' });
    expect(draftOuter(m, { kind: 'coat', sleeve: 'tailored', sleeveWidth: 'wide' }).sleeve.bicep).toBe(tailored.sleeve.bicep);
    expect(draftOuter(m, { kind: 'coat', sleeve: 'straight', sleeveWidth: 'standard' }).sleeve.bicep).toBe(draftOuter(m, { kind: 'coat', sleeve: 'straight' }).sleeve.bicep);
  });
});
