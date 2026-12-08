import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs } from './garmentDrafts';
import { INITIAL, Saved } from './savedWork';
import { withEstimates } from './estimate';
import { taggedLength } from './engine/geometry';
import type { MeasurementValues } from './measurements';
import type { BodiceDraft } from './engine/bodice';
import type { SleeveDraft } from './engine/sleeve';

// The Ice Peplum Top after round 1 of fit testing (5 of 8 testers scored the fit 2 or less: tight across the bust and
// the upper chest, the back binding when reaching): more room at the bust, a little across the chest and the shoulder
// blades, the side front curved over the bust, and a wider sleeve with a lower head (Cat's pick, Dec 8).
const BODIES: Record<string, MeasurementValues> = {
  small: { height: 162, waist: 66, full_bust: 84, high_bust: 81, underbust: 72, full_hip: 86, waist_to_hip: 19.5, waist_to_knee: 56, waist_to_floor: 100, nape_to_waist: 39.5, shoulder_width: 37, arm_length: 57, upper_arm: 26, wrist: 15 },
  middle: { height: 166, waist: 83, full_bust: 100, high_bust: 93, underbust: 85, full_hip: 105, waist_to_hip: 21, waist_to_knee: 59, waist_to_floor: 103, nape_to_waist: 41, shoulder_width: 39.5, arm_length: 59, upper_arm: 31.5, wrist: 16.5 },
  large: { height: 168, waist: 114, full_bust: 128, high_bust: 117, underbust: 111, full_hip: 136, waist_to_hip: 22.5, waist_to_knee: 60, waist_to_floor: 104, nape_to_waist: 42, shoulder_width: 42, arm_length: 60, upper_arm: 41, wrist: 18.5 },
};

function peplum(body: MeasurementValues, change: Record<string, unknown> = {}) {
  const look = COLLECTION.find((l) => l.id === 'ice-peplum')!;
  const values = withEstimates(body);
  const { garment, ...next } = lookPatch(look, values);
  const saved = { ...INITIAL, ...next, garment } as Saved;
  if (Object.keys(change).length) saved.bodice = { ...saved.bodice, ...change } as Saved['bodice'];
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric: lookFabric(look.fabric) };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined) as unknown as { bodice: BodiceDraft; sleeve: SleeveDraft };
  return { ...result, values };
}
const edge = (d: BodiceDraft, piece: string, tag: string) => taggedLength(d.pieces.find((pc) => pc.name === piece)!.outline, tag);
/** How sharply an edge turns at its sharpest, in degrees, between one short step along it and the next. */
function sharpest(d: BodiceDraft, piece: string, tag: string): number {
  const { pts, tags } = d.pieces.find((pc) => pc.name === piece)!.outline.taggedPoints();
  let most = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    if (tags[i] !== tag || tags[i - 1] !== tag) continue;
    const a = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const b = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
    const turn = Math.abs(b - a) * (180 / Math.PI);
    most = Math.max(most, turn > 180 ? 360 - turn : turn);
  }
  return most;
}
const asBefore = { bustEase: undefined, acrossEase: undefined, softBust: undefined, sleeveEase: undefined };

describe('the Ice Peplum Top after round 1', () => {
  for (const [name, body] of Object.entries(BODIES)) {
    it(`has 6 cm of room at the bust, ${name} body`, () => {
      const { bodice, values } = peplum(body);
      expect(bodice.finishedBust - values.full_bust!).toBeCloseTo(6, 1);
    });
    it(`still sews together, ${name} body`, () => {
      const { bodice } = peplum(body);
      expect(Math.abs(edge(bodice, 'Bodice side front', 'side') - edge(bodice, 'Bodice side back', 'side'))).toBeLessThan(0.1);
      expect(Math.abs(edge(bodice, 'Bodice centre back', 'princess') - edge(bodice, 'Bodice side back', 'princess'))).toBeLessThan(0.1);
      // The side front may run a hair longer than the centre front: it is eased in over the bust.
      const over = edge(bodice, 'Bodice side front', 'princess') - edge(bodice, 'Bodice centre front', 'princess');
      expect(over).toBeGreaterThan(-0.05);
      expect(over).toBeLessThan(0.3);
    });
    it(`curves the side front over the bust more gently than before, ${name} body`, () => {
      expect(sharpest(peplum(body).bodice, 'Bodice side front', 'princess')).toBeLessThan(sharpest(peplum(body, asBefore).bodice, 'Bodice side front', 'princess'));
    });
    it(`sets a lower sleeve head with less to ease in, ${name} body`, () => {
      const now = peplum(body).sleeve;
      const before = peplum(body, asBefore).sleeve;
      expect(now.capHeight).toBeLessThan(before.capHeight - 1);
      expect(now.crownEase.front + now.crownEase.back).toBeLessThanOrEqual(2.05);
    });
  }
  it('cuts the back wider across the shoulder blades, and the front across the chest', () => {
    const now = peplum(BODIES.middle, { princess: 'none' }).bodice;
    const before = peplum(BODIES.middle, { ...asBefore, bustEase: 6, princess: 'none' }).bodice;
    const hollow = (d: BodiceDraft, piece: string) => {
      const { pts, tags } = d.pieces.find((pc) => pc.name === piece)!.outline.taggedPoints();
      return Math.min(...pts.filter((_, i) => tags[i] === 'armhole').map((q) => Math.abs(q.x)));
    };
    expect(hollow(now, 'Bodice back') - hollow(before, 'Bodice back')).toBeCloseTo(0.75, 1);
    expect(hollow(now, 'Bodice front') - hollow(before, 'Bodice front')).toBeCloseTo(0.5, 1);
  });
  it('leaves a top without the look settings as it was', () => {
    const plain = peplum(BODIES.middle, asBefore);
    expect(plain.bodice.finishedBust - plain.values.full_bust!).toBeCloseTo(4, 1);
  });
});
