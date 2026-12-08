import { describe, expect, it } from 'vitest';
import { COLLECTION, lookPatch } from '../collection';
import { printedPattern } from '../patternSweep';
import { EXAMPLE_BODY, MeasurementValues } from '../measurements';
import { UNUSUAL_BODIES } from './unusualBodies';
import { allNotches, notchSlit } from './marks';
import { cutLine } from './piece';
import { P } from './geometry';

const toSeg = (q: P, a: P, b: P) => {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const l2 = ex * ex + ey * ey;
  const t = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * ex + (q.y - a.y) * ey) / l2)) : 0;
  return Math.hypot(q.x - a.x - ex * t, q.y - a.y - ey * t);
};
const fromCut = (cut: P[], q: P) => Math.min(...cut.map((c, i) => toSeg(q, c, cut[(i + 1) % cut.length])));

// A notch is only snipped if its slit starts on the cutting line. Slits used to step out from the stitching line by the
// allowance, which stops short wherever the notch isn't square to the edge or the cut edge bends out: on the FK walk
// (Dec 7) the Chocolate Barrel Trouser's zip notch stopped 1.3 mm short of the cut edge, and the Blush Shift's dart
// notches 7 to 12 mm short. The Lilac Lace Blouse's yoke notch had no direction at all, so it printed as nothing.
describe('every notch on the collection starts on the cutting line', () => {
  const bodies: [string, MeasurementValues][] = [['the example body', EXAMPLE_BODY], ...Object.entries(UNUSUAL_BODIES)];
  for (const look of COLLECTION)
    it(look.name, () => {
      for (const [who, v] of bodies) {
        const { garment, ...saved } = lookPatch(look, v);
        for (const pc of printedPattern({ garment, saved: saved as never }, v).made.pieces) {
          const cut = cutLine(pc);
          for (const [q, dir] of allNotches(pc)) {
            const [a, b] = notchSlit(pc, q, dir);
            const where = `${who}, ${pc.name} at (${q.x.toFixed(1)}, ${q.y.toFixed(1)})`;
            expect(fromCut(cut, a), where).toBeLessThan(0.02);
            expect(Math.hypot(a.x - b.x, a.y - b.y), where).toBeGreaterThan(0.2);
          }
        }
      }
    });
});
