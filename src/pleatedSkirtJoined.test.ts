import { describe, expect, it, vi } from 'vitest';
import type { Mesh2D } from './engine/drape/mesh2d';
import type { Piece } from './engine/piece';

// The Black Pleated Skirt in the All round view showed see-through slits from the waist to the hem on four of the bug
// hunt's six bodies (Dec 25): the cloth is cut along each box pleat's lines so they draw crisp, and one half of each
// pleat's V was closed along its hem instead of up its far edge, so it had no points along that edge to join the cloth
// beside it, and the cloth parted there. Every cut is checked here to be joined, below the first few centimetres at
// the waist (where a pleat's lines all meet at its top and the slivers between them sit under the waistband).
const meshed: { piece: Piece; mesh: Mesh2D; cuts: number }[] = [];
vi.mock('./engine/drape/mesh2d', async (importOriginal) => {
  const o = await importOriginal<typeof import('./engine/drape/mesh2d')>();
  return {
    ...o,
    meshPiece: (...a: Parameters<typeof o.meshPiece>) => {
      const mesh = o.meshPiece(...a);
      meshed.push({ piece: a[0], mesh, cuts: (a[2]?.length ?? 0) + (a[4]?.length ?? 0) });
      return mesh;
    },
  };
});

const { COLLECTION, lookChoices } = await import('./collection');
const { drapeDesign } = await import('./drapeSweep');
const { withEstimates } = await import('./estimate');
const { EXAMPLE_BODY } = await import('./measurements');
type Saved = import('./savedWork').Saved;

/** How far a point is from the piece's outline, cm. */
function fromOutline(pc: Piece, q: { x: number; y: number }): number {
  const pts = pc.outline.taggedPoints(12).pts;
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(a.x + t * dx - q.x, a.y + t * dy - q.y));
  }
  return best;
}

/** Edges inside the piece that only one triangle has: the cloth is open there. */
function openCuts(pc: Piece, m: Mesh2D): { y: number; len: number }[] {
  const count = new Map<string, number>();
  for (const [a, b, c] of m.tris)
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const k = u < v ? `${u},${v}` : `${v},${u}`;
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  const out: { y: number; len: number }[] = [];
  for (const [k, n] of count) {
    if (n !== 1) continue;
    const [u, v] = k.split(',').map(Number);
    const mid = { x: (m.pts[u].x + m.pts[v].x) / 2, y: (m.pts[u].y + m.pts[v].y) / 2 };
    if (fromOutline(pc, mid) > 0.3) out.push({ y: mid.y, len: Math.hypot(m.pts[u].x - m.pts[v].x, m.pts[u].y - m.pts[v].y) });
  }
  return out;
}

const look = COLLECTION.find((l) => l.id === 'black-pleated-skirt')!;
// The bug hunt's bodies the slits showed on (petite, pear, fuller bust, larger), and the two they didn't.
const BODIES: Record<string, Record<string, number>> = {
  example: {},
  petite: { height: 152, waist: 64, full_hip: 88, waist_to_knee: 52, waist_to_floor: 94 },
  tall: { height: 180, waist: 72, full_hip: 98, waist_to_knee: 64, waist_to_floor: 116 },
  pear: { waist: 80, full_hip: 122 },
  'fuller bust': { waist: 86, full_hip: 110 },
  larger: { waist: 118, full_hip: 140 },
};

describe('the Black Pleated Skirt, All round: its cloth is joined along every pleat line', () => {
  for (const [name, change] of Object.entries(BODIES))
    it(name, () => {
      meshed.length = 0;
      const values = withEstimates({ ...EXAMPLE_BODY, ...change });
      drapeDesign({ garment: 'skirt', saved: { choices: lookChoices(look, values) as Saved['choices'] }, fibre: 'wool', crisp: true }, values);
      const cut = meshed.filter((m) => m.cuts > 0 && /skirt/i.test(m.piece.name));
      expect(cut.length).toBeGreaterThan(0);
      for (const { piece, mesh } of cut) {
        const open = openCuts(piece, mesh).filter((e) => e.y > 3);
        expect(open.reduce((t, e) => t + e.len, 0), piece.name).toBe(0);
      }
    });
});
