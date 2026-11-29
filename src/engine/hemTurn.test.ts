import { describe, expect, it } from 'vitest';
import { P, p } from './geometry';
import { turnedUpHem } from './hemTurn';
import { cutLine } from './piece';
import { randomBody, randomCrotch, rng } from './randomBodies';
import { draftTrousers } from './trousers';

/** How wide a closed line is at this height. */
function widthAt(pts: P[], y: number) {
  const xs: number[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    if ((a.y - y) * (b.y - y) < 0) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  });
  return Math.max(...xs) - Math.min(...xs);
}

// A fit tester could only pin her barrel trouser hem (Nov 29): the turn-up kept narrowing below the hem line, so its edge
// was 5 to 6 cm short of the leg it folds onto.
describe('a hem that turns up', () => {
  it('mirrors a narrowing piece below its hem line, as deep as the hem allowance', () => {
    // A leg 30 wide at the top and 20 at its hem, 40 long: 1 cm narrower each side for every 8 cm down.
    const pts = [p(0, 0), p(30, 0), p(25, 40), p(5, 40)];
    const out = turnedUpHem(pts, ['waist', 'side', 'hem', 'inseam'], 4);
    const low = out.pts.filter((q) => q.y > 40.5);
    expect(low).toHaveLength(2);
    for (const q of low) expect(q.y).toBeCloseTo(44, 6);
    // Back out to the width the leg has 4 cm above the hem: 21.
    expect(Math.max(...low.map((q) => q.x)) - Math.min(...low.map((q) => q.x))).toBeCloseTo(21, 6);
    expect(out.tags.filter((t) => t === 'hem')).toHaveLength(0);
    expect(out.tags.filter((t) => t === 'hem-edge')).toHaveLength(1);
  });

  it('leaves a hem on a fold, a piece with no hem, and a seam too short to mirror, as they are', () => {
    const pts = [p(0, 0), p(30, 0), p(25, 40), p(0, 40)];
    expect(turnedUpHem(pts, ['waist', 'side', 'hem', 'fold'], 4).pts).toBe(pts);
    expect(turnedUpHem(pts, ['waist', 'side', 'side', 'fold'], 4).pts).toBe(pts);
    // Its side is only 2 cm long: mirroring 4 cm would run on round the corner into the waist.
    const stub = [p(0, 38), p(30, 38), p(29, 40), p(1, 40)];
    expect(turnedUpHem(stub, ['waist', 'side', 'hem', 'inseam'], 4).pts).toBe(stub);
  });

  it("cuts every trouser leg's turn-up to lie on the leg when folded up, on 30 random bodies, every leg shape and shorts", () => {
    const apart = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
    /** How far `q` is from the nearest point of a closed line. */
    const offLine = (q: P, line: P[]) =>
      Math.min(
        ...line.map((a, i) => {
          const b = line[(i + 1) % line.length];
          const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          const t = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / l2)) : 0;
          return apart(q, p(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
        }),
      );
    const styles = [...(['barrel', 'tapered', 'straight', 'wide', 'flare'] as const).map((leg) => ({ leg })), { leg: 'straight' as const, length: 'shorts' as const }];
    for (const style of styles) {
      for (let s = 1; s <= 30; s++) {
        const r = rng(s);
        const b = randomBody(r);
        const d = draftTrousers({ ...b, ...randomCrotch(b, r) }, style as Parameters<typeof draftTrousers>[1]);
        for (const pc of d.pieces.slice(0, 2)) {
          const name = `${style.leg} ${'length' in style ? style.length : ''} body ${s} ${pc.name}`;
          expect(pc.hemTurnsUp, name).toBe(true);
          const depth = pc.allowances.hem;
          let { pts, tags } = pc.outline.taggedPoints();
          if (apart(pts[0], pts[pts.length - 1]) < 1e-6) pts = pts.slice(0, -1);
          tags = tags.slice(0, pts.length);
          const first = tags.findIndex((t, i) => t === 'hem' && tags[(i - 1 + tags.length) % tags.length] !== 'hem');
          const last = (first + tags.filter((t) => t === 'hem').length) % pts.length;
          const [a, z] = [pts[first], pts[last]];
          const out = turnedUpHem(pts, tags, depth);
          const edge = out.pts.filter((_, i) => out.tags[i] === 'hem-edge' || out.tags[(i - 1 + out.tags.length) % out.tags.length] === 'hem-edge');
          // Fold the turn-up's two corners up about the hem line (worked out here, not by the code under test): each
          // lands on the leg's own seam, so the turn-up is exactly as wide as the leg it lies on.
          const ux = (z.x - a.x) / apart(a, z);
          const uy = (z.y - a.y) / apart(a, z);
          for (const corner of [edge[0], edge[edge.length - 1]]) {
            const along = (corner.x - a.x) * ux + (corner.y - a.y) * uy;
            const across = (corner.x - a.x) * -uy + (corner.y - a.y) * ux;
            expect(Math.abs(across), name).toBeCloseTo(depth, 3);
            const folded = p(a.x + ux * along + uy * across, a.y + uy * along - ux * across);
            expect(offLine(folded, pts), name).toBeLessThan(0.01);
          }
          // And the cutting line is drawn from it: where the leg narrows, wider below the hem line than a plain offset.
          const [shaped, plain] = [cutLine(pc), cutLine({ ...pc, hemTurnsUp: false })];
          const at = Math.max(a.y, z.y) + depth * 0.6;
          if (style.leg === 'barrel') expect(widthAt(shaped, at), name).toBeGreaterThan(widthAt(plain, at) + 0.8);
        }
      }
    }
  });

  it('leaves a ruffled leg alone: its hem is a seam the ruffle is gathered onto, not a turn-up', () => {
    const r = rng(3);
    const b = randomBody(r);
    const d = draftTrousers({ ...b, ...randomCrotch(b, r) }, { leg: 'flare', hem: 'ruffle' } as Parameters<typeof draftTrousers>[1]);
    for (const pc of d.pieces.slice(0, 2)) if (pc.meta.ruffleSeam) expect(pc.hemTurnsUp).toBe(false);
  });
});
