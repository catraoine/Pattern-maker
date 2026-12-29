import { describe, expect, it } from 'vitest';
import { ERA_DETAILS, amountNow, amountsOf, detailsFor, startAmount, withDetail, withoutDetail } from './eraDetails';
import { BodiceChoices, DEFAULT_BODICE, DressChoices, sleeveOf, validDetails } from './garments';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import type { MeasurementValues } from './measurements';

// Details from history (Cat's era picks 2A and 3A, Dec 25 2026): every detail, at every amount, onto a plain modern top
// and dress, made and printed the way the app makes them, on a small, a middle and a large body.
const BODIES: Record<string, MeasurementValues> = {
  small: { height: 162, waist: 66, full_bust: 84, high_bust: 81, underbust: 72, full_hip: 86, waist_to_hip: 19.5, waist_to_knee: 56, waist_to_floor: 100, nape_to_waist: 39.5, shoulder_width: 37, crotch_depth: 25.5, crotch_length: 62, arm_length: 57, upper_arm: 26, wrist: 15 },
  middle: { height: 166, waist: 83, full_bust: 100, high_bust: 93, underbust: 85, full_hip: 105, waist_to_hip: 21, waist_to_knee: 59, waist_to_floor: 103, nape_to_waist: 41, shoulder_width: 39.5, crotch_depth: 28, crotch_length: 73, arm_length: 59, upper_arm: 31.5, wrist: 16.5 },
  large: { height: 168, waist: 114, full_bust: 128, high_bust: 117, underbust: 111, full_hip: 136, waist_to_hip: 22.5, waist_to_knee: 60, waist_to_floor: 104, nape_to_waist: 42, shoulder_width: 42, crotch_depth: 31.5, crotch_length: 88, arm_length: 60, upper_arm: 41, wrist: 18.5 },
};

const valid = (c: BodiceChoices, garment: 'bodice' | 'dress') => {
  const v = validDetails(garment === 'dress' ? { ...c, length: 'waist', closure: c.closure ?? 'back_zip' } : c, garment);
  return { ...v, sleeveShape: sleeveOf(v).shape };
};

function print(garment: 'bodice' | 'dress', bodice: BodiceChoices, body: MeasurementValues) {
  const values = withEstimates(body);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH } as Finish;
  const dress = garment === 'dress' ? ({ ...dressOf(INITIAL as Saved), bodice } as DressChoices) : undefined;
  const saved = { ...INITIAL, garment, finish, ...(dress ? { dress } : { bodice }) } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric: undefined };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  return printableFor({ result, values, finish, fabric: undefined, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) });
}

describe('details from history', () => {
  for (const garment of ['bodice', 'dress'] as const)
    for (const d of detailsFor(garment))
      it(`${d.name} goes onto a plain ${garment === 'bodice' ? 'top' : 'dress'} at every amount, drafts on every body, and comes off again`, () => {
        const plain = garment === 'dress' ? dressOf(INITIAL as Saved).bodice : DEFAULT_BODICE;
        for (const [a] of amountsOf(d)) {
          const on = valid(withDetail(plain, d, a), garment);
          expect(d.on(on), `${a}`).toBe(true);
          expect(amountNow(d, on), `${a}`).toBe(a);
          for (const [name, body] of Object.entries(BODIES)) {
            const p = print(garment, on, body);
            expect(p, `${a} ${name}`).toBeTruthy();
          }
        }
        const off = valid(withoutDetail(valid(withDetail(plain, d, startAmount(d)), garment), d), garment);
        expect(d.on(off)).toBe(false);
      });
  // A gigot's head is held up from inside by a strip of stiff net, as in the 1890s (open findings ED1, Dec 29): CLO stood
  // the head up over the shoulder only with its head stiffened.
  it('holds up a gigot head with stiff net, on the shopping list and in the steps, top and dress', () => {
    const gigot = ERA_DETAILS.find((d) => d.id === 'gigot')!;
    for (const garment of ['bodice', 'dress'] as const) {
      const plain = garment === 'dress' ? dressOf(INITIAL as Saved).bodice : DEFAULT_BODICE;
      const g = print(garment, valid(withDetail(plain, gigot, 'era'), garment), BODIES.middle)!.guide!;
      expect(g.notions.some((n) => /stiff dress net/.test(n)), garment).toBe(true);
      const titles = g.steps.map((s) => s.title);
      expect(titles.indexOf('Support the sleeve heads'), garment).toBe(titles.indexOf('Gather the sleeve heads') + 1);
      // (A plain puff has none.)
      const puff = print(garment, valid({ ...plain, sleeve: 'short', sleeveShape: 'puff' }, garment), BODIES.middle)!.guide!;
      expect(puff.steps.map((s) => s.title), garment).not.toContain('Support the sleeve heads');
    }
  });
  it('keeps the rest of a design as it was', () => {
    const modern: BodiceChoices = { ...DEFAULT_BODICE, fit: 'relaxed', neckline: 'v', length: 'hip', sleeve: 'long', sleeveShape: 'straight' };
    const gigot = ERA_DETAILS.find((d) => d.id === 'gigot')!;
    const on = withDetail(modern, gigot, 'runway');
    expect(on).toMatchObject({ fit: 'relaxed', neckline: 'v', length: 'hip', sleeve: 'long', sleeveShape: 'gigot', sleeveVolume: 2.8 });
  });
  it('puts a sleeve on a sleeveless design for a sleeve detail', () => {
    const on = withDetail(DEFAULT_BODICE, ERA_DETAILS.find((d) => d.id === 'puff')!, 'era');
    expect(on.sleeve).toBe('short');
  });
});
