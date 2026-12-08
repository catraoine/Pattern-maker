import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KidSize, kidBlocks, kidMeasurements } from './kidsBlocks';

// Ages 2, 3, 6 and 10 from CLO's kids table (toddler 2, 3 and 6, girl regular 10): the youngest, the middle and the
// oldest body the blocks are for.
const KID_2: KidSize = { height: 91.5, neck_base: 26.7, chest: 53.2, waist: 48.8, high_hip: 50.7, hip: 52.3, bicep: 17.1, wrist: 10.4, across_shoulder: 23.6, across_back: 19.9, across_front: 19.3, cb_neck_to_waist: 21.9, cf_neck_to_waist: 21.1, arm: 29.5, waist_to_hip: 11.2, total_rise: 44.9, waist_height: 53.9, inseam: 36.2 };
const KID_3: KidSize = { height: 99.0, neck_base: 27.5, chest: 54.8, waist: 50.5, high_hip: 52.8, hip: 54.1, bicep: 17.5, wrist: 10.7, across_shoulder: 25.1, across_back: 21.3, across_front: 20.5, cb_neck_to_waist: 23.6, cf_neck_to_waist: 22.1, arm: 32.6, waist_to_hip: 11.0, total_rise: 43.3, waist_height: 59.1, inseam: 42.5 };
const KID_6: KidSize = { height: 120.5, neck_base: 30.0, chest: 60.5, waist: 56.0, high_hip: 59.2, hip: 63.1, bicep: 19.0, wrist: 12.0, across_shoulder: 29.0, across_back: 25.2, across_front: 23.5, cb_neck_to_waist: 28.9, cf_neck_to_waist: 26.2, arm: 38.7, waist_to_hip: 13.0, total_rise: 51.7, waist_height: 73.3, inseam: 53.0 };
const GIRL_10: KidSize = { height: 144.8, neck_base: 33.0, chest: 75.0, waist: 64.8, high_hip: 73.0, hip: 79.3, bicep: 23.2, wrist: 14.0, across_shoulder: 34.1, across_back: 30.0, across_front: 28.9, cb_neck_to_waist: 34.8, cf_neck_to_waist: 31.0, arm: 47.1, waist_to_hip: 14.8, total_rise: 58.8, waist_height: 89.4, inseam: 67.5 };

describe('kids blocks', () => {
  for (const [name, k] of [['age 3', KID_3], ['age 6', KID_6], ['age 10', GIRL_10]] as const) {
    it(`drafts all four blocks for ${name}`, () => {
      const b = kidBlocks(k);
      expect(b.top.pieces.length).toBeGreaterThan(0);
      expect(b.skirt.pieces.length).toBeGreaterThan(0);
      expect(b.trouser.pieces.length).toBeGreaterThan(0);
      expect(b.dress.pieces.length).toBeGreaterThan(0);
      expect(b.sleeve.pieces.length).toBeGreaterThan(0);
    });
    it(`gives a crotch, knee and shoulder a child could have, ${name}`, () => {
      const m = kidMeasurements(k);
      expect(m.crotch_depth).toBeGreaterThan(14);
      expect(m.crotch_depth).toBeLessThan(25);
      expect(m.waist_to_knee).toBeGreaterThan(m.waist_to_hip);
      expect(m.shoulder_length).toBeGreaterThan(5);
      expect(m.shoulder_length).toBeLessThan(12);
    });
  }

  // CLO's size 2 crotch looks wrong (see kidsBlocks.ts); this fails, on purpose, until the size 2 numbers are checked
  // against a published chart, so nobody builds on an age 2 trouser by mistake.
  it('refuses age 2 trousers until the size 2 numbers are checked', () => {
    expect(() => kidBlocks(KID_2)).toThrow(/crotch depth/);
  });

  it('cuts a child\'s elastic 3 cm under the waist, not an adult\'s 6', () => {
    const b = kidBlocks(KID_6);
    expect(b.skirt.elastic?.finishedCm).toBe(53);
    expect(b.trouser.elastic?.finishedCm).toBe(53);
    expect(b.skirt.elastic!.cutCm - b.skirt.elastic!.finishedCm).toBe(2);
  });

  it('never puts a drawstring on a kids block', () => {
    const words = JSON.stringify(kidBlocks(KID_6)).toLowerCase();
    expect(words).not.toContain('drawstring');
    expect(readFileSync(new URL('./kidsBlocks.ts', import.meta.url), 'utf8')).not.toMatch(/drawstring\s*:/);
  });
});
