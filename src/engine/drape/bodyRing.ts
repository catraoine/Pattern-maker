// Where a point lies round the body: the arc from the centre back at a height, and a ring of points that far off the
// body. Used to place each piece near where it is worn before it is sewn. Moved out of garment.ts unchanged (Dec 2026).
import { P, sub } from '../geometry';
import { Space } from './space';
import type { V3 } from './drapeTypes';

/** The ring of the body at level c, out by `off` cm: the point `arc` cm round from the centre front (or back), toward the wearer's left. */
/** Half the body's ring at a level, from the centre back round to the centre front. */
export function halfRing(sp: Space, c: number): number {
  return arcFromBack(sp, 0, c) || 1;
}

/** How far round the body's ring at a level a point at this angle lies, from the centre back (the inverse of ringAt). */
export function arcFromBack(sp: Space, angle: number, c: number, rOf: (a: number, c: number) => number = (a, c) => sp.bodyR(a, c)): number {
  const a1 = Math.abs(angle);
  let t = 0;
  let [px, pz] = [0, -rOf(Math.PI, c)];
  const n = Math.max(1, Math.ceil((Math.PI - a1) / 0.01));
  for (let k = 1; k <= n; k++) {
    const a = Math.PI - ((Math.PI - a1) * k) / n;
    const r = rOf(a, c);
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    t += Math.hypot(x - px, z - pz);
    [px, pz] = [x, z];
  }
  return t;
}

export function ringAt(sp: Space, arc: number, c: number, back: boolean, off: number, rOf: (a: number, c: number) => number = (a, c) => sp.bodyR(a, c)): V3 {
  const sign = arc < 0 ? -1 : 1;
  let left = Math.abs(arc);
  const da = 0.01;
  let a = back ? Math.PI : 0;
  const dir = back ? -1 : 1;
  const pt = (aa: number): [number, number] => {
    const r = rOf(aa, c) + off;
    return [Math.sin(aa) * r, Math.cos(aa) * r];
  };
  let [px, pz] = pt(a);
  for (let k = 0; k < 800 && left > 0; k++) {
    const na = a + dir * da;
    const [nx, nz] = pt(na);
    const step = Math.hypot(nx - px, nz - pz);
    if (step >= left) {
      const u = left / step;
      px += (nx - px) * u;
      pz += (nz - pz) * u;
      left = 0;
      break;
    }
    left -= step;
    a = na;
    px = nx;
    pz = nz;
  }
  // Past half way round, carry on round the far side.
  return [px * sign, c, pz];
}

/** How far a point lies from the line through a and b. */
export function distLine(q: P, l: [P, P]): number {
  const [a, b] = l;
  const L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9;
  return Math.abs((b.x - a.x) * (a.y - q.y) - (a.x - q.x) * (b.y - a.y)) / L;
}

export function reflect(q: P, a: P, b: P): P {
  const d = sub(b, a);
  const l2 = d.x * d.x + d.y * d.y;
  const t = ((q.x - a.x) * d.x + (q.y - a.y) * d.y) / l2;
  const fx = a.x + d.x * t;
  const fy = a.y + d.y * t;
  return { x: 2 * fx - q.x, y: 2 * fy - q.y };
}
