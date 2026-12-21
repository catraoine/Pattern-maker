// Print's own pattern check (Dec 17 bug hunt) failed on the Black Pleated Skirt: on the back, the upper of the two hip
// notches was set along the seam below the hip, which leaves the hip in a slant for the flare, while the seam above
// the hip comes down straight. So that notch sat about 2 mm off the stitching line, and on a body where the flare
// leaves the hip steeply the check no longer read the two as one double notch.
import { describe, expect, it } from 'vitest';
import { COLLECTION, lookPatch } from './collection';
import { withEstimates } from './estimate';
import { printedPattern } from './patternSweep';
import { notchProblems } from './engine/patternGeometry';
import { randomValues } from './fitSweep';
import { EXAMPLE_BODY } from './measurements';
import type { MeasurementValues } from './measurements';
import type { Piece } from './engine/piece';

const look = COLLECTION.find((l) => l.id === 'black-pleated-skirt')!;

function pieces(body: MeasurementValues): Piece[] {
  const values = withEstimates(body);
  const { garment, ...saved } = lookPatch(look, values);
  return printedPattern({ garment, saved: saved as never }, values).made.pieces;
}

/** How far a point is from a piece's stitching line where it carries `tag`. */
function offSeam(pc: Piece, q: { x: number; y: number }, tag: string): number {
  const { pts, tags } = pc.outline.taggedPoints(48);
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    if (tags[i] !== tag) continue;
    const a = pts[i];
    const b = pts[i + 1];
    const ab = { x: b.x - a.x, y: b.y - a.y };
    const l2 = ab.x * ab.x + ab.y * ab.y;
    const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / l2));
    best = Math.min(best, Math.hypot(q.x - a.x - ab.x * t, q.y - a.y - ab.y * t));
  }
  return best;
}

describe('the Black Pleated Skirt hip notches', () => {
  // As printed the back's hip notch is one notch, as the front's is (matchedNotches.ts, Dec 21): the two it is drafted
  // as, joined where the front's sits. It is on the stitching line like them.
  it('puts the back hip notch on the side seam', () => {
    const backs = pieces(EXAMPLE_BODY as MeasurementValues).filter((pc) => /back/i.test(pc.name));
    const onSide = backs.flatMap((pc) => pc.notches.map(([q]) => ({ pc, q, d: offSeam(pc, q, 'side') })).filter((x) => x.d < 1));
    expect(onSide.length).toBe(1);
    for (const { d } of onSide) expect(d).toBeLessThan(0.05);
  });

  it('passes the notch check on bodies where the flare leaves the hip steeply', () => {
    let s = 20261217;
    const r = () => ((s = (s * 1103515245 + 12345) % 2147483648), s / 2147483648);
    const bodies: MeasurementValues[] = [];
    for (let i = 0; i < 300; i++) bodies.push(randomValues(r));
    // The two bodies of the 300 that failed Print's check on main.
    for (const i of [281, 295]) expect(notchProblems(pieces(bodies[i]))).toEqual([]);
  });
});
