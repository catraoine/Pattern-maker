import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../collection';
import type { DressChoices } from '../garments';
import { draftDress } from './dress';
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

  it('runs a fold straight on below the hem, and mirrors the seam at the other end', () => {
    // A dress front cut on the fold, flaring 1 cm for every 8 down: the turn-up comes back in to the width 4 cm up.
    const pts = [p(0, 0), p(20, 0), p(25, 40), p(0, 40)];
    const out = turnedUpHem(pts, ['neck', 'side', 'hem', 'fold'], 4);
    const low = out.pts.filter((q) => q.y > 40.5);
    for (const q of low) expect(q.y).toBeCloseTo(44, 6);
    expect(Math.min(...low.map((q) => q.x))).toBeCloseTo(0, 6);
    expect(Math.max(...low.map((q) => q.x))).toBeCloseTo(24.5, 6);
    // The fold stays one straight line with no allowance, the lower edge takes none either.
    expect(out.tags.filter((t) => t === 'fold').length).toBeGreaterThan(0);
    expect(out.tags.filter((t) => t === 'hem')).toHaveLength(0);
  });

  it('draws a curved hem on a flaring piece in evenly between its corners, with no step back out', () => {
    // The same dress front with its hem drawn in three steps, rising 0.3 cm to the side seam.
    const pts = [p(0, 0), p(20, 0), p(25, 39.7), p(16, 40), p(8, 40), p(0, 40)];
    const out = turnedUpHem(pts, ['neck', 'side', 'hem', 'hem', 'hem', 'fold'], 4);
    const edge = out.pts.filter((_, i) => out.tags[i] === 'hem-edge' || out.tags[(i - 1 + out.tags.length) % out.tags.length] === 'hem-edge');
    expect(edge).toHaveLength(4);
    // From the side seam's corner to the fold, each point further in than the last, and the corner inside the hem's end.
    edge.forEach((q, i) => i && expect(q.x).toBeLessThan(edge[i - 1].x));
    expect(edge[0].x).toBeLessThan(24.7);
    expect(edge[edge.length - 1].x).toBeCloseTo(0, 1);
  });

  it('leaves a piece with no hem, and a seam too short to mirror, as they are', () => {
    const pts = [p(0, 0), p(30, 0), p(25, 40), p(0, 40)];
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

  // A fit tester's Blush Shift hem fluted (Dec 2): the dress flares, and its 4 cm allowance kept flaring below the hem
  // line, so the turned-up edge was longer than the dress it was stitched to.
  it("cuts a one-piece dress's turn-up no longer than the dress it folds onto, on 30 random bodies, shift and slip", () => {
    const slipLook = COLLECTION.find((l) => l.id === 'ivory-slip')!.choices as DressChoices;
    const drafts = {
      shift: (m: Parameters<typeof draftDress>[0]) => draftDress(m, { fit: 'regular', neckline: 'crew', sleeve: 'none', darts: 'bust', bustDart: 'french', bustEase: 5, shiftBack: 'shaped' }, { silhouette: 'straight', length: 'mini', noSeam: 'shift', flareCm: 4 }),
      slip: (m: Parameters<typeof draftDress>[0]) => draftDress(m, slipLook.bodice, slipLook.skirt),
    };
    const run = (pts: P[]) => pts.reduce((t, q, i) => t + (i ? Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) : 0), 0);
    for (const [kind, draft] of Object.entries(drafts)) {
      for (let s = 1; s <= 30; s++) {
        const d = draft(randomBody(rng(s)));
        for (const pc of ['Dress front', 'Dress back'].map((n) => d.pieces.find((x) => x.name === n)!)) {
          const name = `${kind} body ${s} ${pc.name}`;
          expect(pc.hemTurnsUp, name).toBe(true);
          let { pts, tags } = pc.outline.taggedPoints();
          if (Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-6) pts = pts.slice(0, -1);
          tags = tags.slice(0, pts.length);
          const out = turnedUpHem(pts, tags, pc.allowances.hem);
          expect(out.pts, name).not.toBe(pts);
          const hem = pts.filter((_, i) => tags[i] === 'hem' || tags[(i - 1 + tags.length) % tags.length] === 'hem');
          const edge = out.pts.filter((_, i) => out.tags[i] === 'hem-edge' || out.tags[(i - 1 + out.tags.length) % out.tags.length] === 'hem-edge');
          // Shorter than the hem line by what the dress narrows over the hem's depth, never longer; and one clean run.
          expect(run(edge), name).toBeLessThan(run(hem) - 0.3);
          expect(run(edge), name).toBeGreaterThan(run(hem) - 4);
          const [a, z] = [edge[0], edge[edge.length - 1]];
          const along = edge.map((q) => (q.x - a.x) * (z.x - a.x) + (q.y - a.y) * (z.y - a.y));
          along.forEach((v, i) => i && expect(v, name).toBeGreaterThan(along[i - 1]));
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
