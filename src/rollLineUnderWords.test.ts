import { describe, expect, it } from 'vitest';
import { lookPatch } from './collection';
import { ERA_PIECES } from './eraLines';
import { withEstimates } from './estimate';
import { printedPattern } from './patternSweep';
import { layout, textCorners } from './engine/export';
import { breakUnder } from './engine/markBreaks';
import type { MeasurementValues } from './measurements';

// The Power blazer's small collar has no spot clear of its roll line, and the line printed straight through the
// collar's "PIECE 5/15 · CUT 2 ON FOLD" at every size (bug hunt, Dec 25). The Edwardian and Utility jackets' collars did
// the same. As on a printed pattern, a line drawn across a piece now breaks under the words it would run through.
const band = (hip: number, bust: number, waist: number, f: number, h: number): MeasurementValues => ({
  height: h, waist, full_hip: hip, waist_to_hip: 20.5, front_waist_to_hip: 20.5, back_waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: Math.round((104 * h) / 165),
  crotch_depth: Math.round(27 * f * 10) / 10, crotch_length: Math.round(70 * f), full_bust: bust, underbust: Math.round(bust - 12 - 4 * f), torso_loop: Math.round((152 * Math.sqrt(f) * h) / 165),
  high_bust: Math.round(bust - 5 - 3 * f), neck: Math.round(35 * Math.sqrt(f)), shoulder_width: Math.round(38 * Math.sqrt(f)), shoulder_length: 12, across_back: Math.round(35 * Math.sqrt(f)), across_front: Math.round(32 * Math.sqrt(f)),
  nape_to_waist: 41, front_hps_to_waist: Math.round((44 + 3 * (f - 1)) * 10) / 10, bust_depth: Math.round((26 + 6 * (f - 1)) * 10) / 10, apex_separation: Math.round(18 * Math.sqrt(f)), armscye: Math.round(40 * Math.sqrt(f)), arm_length: 59, upper_arm: Math.round(29 * f), wrist: Math.round(16 * Math.sqrt(f)),
  front_shoulder_slope: 43, back_shoulder_slope: 45,
});
type Q = { x: number; y: number };
const side = (a: Q, b: Q, c: Q) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const meet = (p1: Q, p2: Q, q1: Q, q2: Q) => side(p1, p2, q1) * side(p1, p2, q2) < 0 && side(q1, q2, p1) * side(q1, q2, p2) < 0;
const inside = (q: Q, c: Q[]) => c.every((a, i) => side(a, c[(i + 1) % 4], q) > 0) || c.every((a, i) => side(a, c[(i + 1) % 4], q) < 0);
const BODIES: [number, MeasurementValues][] = [
  [90, band(90, 82, 66, 0.88, 160)],
  [105, band(105, 96, 80, 1.03, 166)],
  [118, band(118, 108, 92, 1.15, 166)],
  [132, band(132, 120, 106, 1.3, 168)],
];

describe('a line drawn across a piece breaks under the piece name and cutting words', () => {
  for (const id of ['80-jacket', 'ed-jacket', '40-jacket'])
    for (const [hip, body] of BODIES)
      it(`${id}, hip ${hip}`, () => {
        const look = ERA_PIECES.find((l) => l.id === id)!;
        const values = withEstimates(body);
        const { garment, ...saved } = lookPatch(look, values);
        const { made } = printedPattern({ garment, saved: saved as never }, values);
        const sheet = layout(made.pieces, look.name, made.notes, { pattern: look.name });
        const through: string[] = [];
        for (const t of sheet.prims) {
          if (t.kind !== 'text' || !/^PIECE \d/.test(t.text)) continue;
          const c = textCorners(t);
          for (const ln of sheet.prims)
            if (ln.kind === 'poly' && ln.style === 'mark' && ln.piece === t.piece && ln.pts.some((q, i) => inside(q, c) || (i > 0 && c.some((a, k) => meet(ln.pts[i - 1], q, a, c[(k + 1) % 4])))))
              through.push(t.text);
        }
        expect(through).toEqual([]);
      });
});

describe('breakUnder', () => {
  const box = { c: { x: 0, y: 0 }, u: { x: 1, y: 0 }, n: { x: 0, y: 1 }, hw: 2, hh: 0.5 };
  it('leaves the line either side of the words', () => {
    expect(breakUnder([{ x: -5, y: 0 }, { x: 5, y: 0 }], box)).toEqual([
      [{ x: -5, y: 0 }, { x: -2, y: 0 }],
      [{ x: 2, y: 0 }, { x: 5, y: 0 }],
    ]);
  });
  it('keeps a line that misses the words whole', () => {
    const line = [{ x: -5, y: 1 }, { x: 0, y: 2 }, { x: 5, y: 1 }];
    expect(breakUnder(line, box)).toEqual([line]);
  });
  it('drops a speck left beside the words', () => {
    expect(breakUnder([{ x: -2.2, y: 0 }, { x: 5, y: 0 }], box)).toEqual([[{ x: 2, y: 0 }, { x: 5, y: 0 }]]);
  });
});
