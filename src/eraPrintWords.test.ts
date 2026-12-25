import { describe, expect, it } from 'vitest';
import { lookPatch } from './collection';
import { ERA_PIECES } from './eraLines';
import { withEstimates } from './estimate';
import { printedPattern } from './patternSweep';
import { labelCollisions, layout } from './engine/export';
import type { MeasurementValues } from './measurements';

// Two era looks printed one word over another on home paper (bug hunt's check of every look's printed words, Dec 22):
// the Eighties slouch top's BICEP LINE over the sleeve's FRONT, and the Power blazer's ROLL LINE over its collar's
// name, every near spot being taken by a joining diamond or the piece's edge. The word now goes to the nearest clear
// spot further off.
const band = (hip: number, bust: number, waist: number, f: number, h: number): MeasurementValues => ({
  height: h, waist, full_hip: hip, waist_to_hip: 20.5, front_waist_to_hip: 20.5, back_waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: Math.round((104 * h) / 165),
  crotch_depth: Math.round(27 * f * 10) / 10, crotch_length: Math.round(70 * f), full_bust: bust, underbust: Math.round(bust - 12 - 4 * f), torso_loop: Math.round((152 * Math.sqrt(f) * h) / 165),
  high_bust: Math.round(bust - 5 - 3 * f), neck: Math.round(35 * Math.sqrt(f)), shoulder_width: Math.round(38 * Math.sqrt(f)), shoulder_length: 12, across_back: Math.round(35 * Math.sqrt(f)), across_front: Math.round(32 * Math.sqrt(f)),
  nape_to_waist: 41, front_hps_to_waist: Math.round((44 + 3 * (f - 1)) * 10) / 10, bust_depth: Math.round((26 + 6 * (f - 1)) * 10) / 10, apex_separation: Math.round(18 * Math.sqrt(f)), armscye: Math.round(40 * Math.sqrt(f)), arm_length: 59, upper_arm: Math.round(29 * f), wrist: Math.round(16 * Math.sqrt(f)),
  front_shoulder_slope: 43, back_shoulder_slope: 45,
});

describe('the era looks printed on home paper', () => {
  for (const [name, body] of [['Eighties slouch top', band(105, 96, 80, 1.03, 166)], ['Power blazer', band(90, 82, 66, 0.88, 160)]] as const)
    it(`keep the ${name}'s words off each other`, () => {
      const look = ERA_PIECES.find((l) => l.name === name)!;
      const values = withEstimates(body);
      const { garment, ...saved } = lookPatch(look, values);
      const { made } = printedPattern({ garment, saved: saved as never }, values);
      expect(labelCollisions(layout(made.pieces, look.name, made.notes, { pattern: look.name }))).toEqual([]);
    });
});
