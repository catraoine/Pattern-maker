import type { Flat, FlatView } from '../engine/flat';
import type { P } from '../engine/geometry';

// On a hanger a garment's sleeves fall down beside it, not out as a flat lays them (Cat, Dec 8, on the saved closet:
// "Can the sleeves hang down more"). Each sleeve, with its cuff and the lines drawn on it, is turned about its shoulder
// point until it hangs this far off straight down; the body's own lines under it are left out, as the sleeve covers them.

/** How far off straight down a hanging sleeve lies, in radians: a little out, so it still reads as a sleeve. */
const HANG = 0.16;

function inside(q: P, poly: P[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

const mid = (pts: P[]): P => ({ x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length });

function hangView(v: FlatView): FlatView {
  const ids = v.sleeves?.filter((i) => v.shapes[i].length > 2) ?? [];
  if (!ids.length) return v;
  // A sleeve and its cuff turn together, about the shoulder point (where the sleeve's outline starts), each side its own way.
  const sides = new Map<number, { pivot: P; turn: number }>();
  for (const i of ids) {
    const s = v.shapes[i];
    const side = Math.sign(mid(s).x - v.origin.x) || 1;
    if (sides.has(side)) continue;
    const pivot = s[0];
    const far = s.reduce((best, q) => (Math.hypot(q.x - pivot.x, q.y - pivot.y) > Math.hypot(best.x - pivot.x, best.y - pivot.y) ? q : best), pivot);
    const off = Math.atan2(Math.abs(far.x - pivot.x), far.y - pivot.y);
    sides.set(side, { pivot, turn: Math.max(0, off - HANG) * side });
  }
  const sideOf = (pts: P[]) => sides.get(Math.sign(mid(pts).x - v.origin.x) || 1);
  const turn = (q: P, o: { pivot: P; turn: number }) => {
    const c = Math.cos(o.turn);
    const s = Math.sin(o.turn);
    const x = q.x - o.pivot.x;
    const y = q.y - o.pivot.y;
    return { x: o.pivot.x + x * c - y * s, y: o.pivot.y + x * s + y * c };
  };
  const before = ids.map((i) => v.shapes[i]);
  const onSleeve = (pts: P[]) => before.some((s) => inside(mid(pts), s));
  const shapes = v.shapes.map((s, i) => {
    const o = ids.includes(i) ? sideOf(s) : undefined;
    return o ? s.map((q) => turn(q, o)) : s;
  });
  const after = ids.map((i) => shapes[i]);
  const lines: FlatView['lines'] = [];
  for (const l of v.lines) {
    const o = onSleeve(l.pts) ? sideOf(l.pts) : undefined;
    if (o) {
      lines.push({ ...l, pts: l.pts.map((q) => turn(q, o)) });
      continue;
    }
    // A body line runs on where no sleeve lies over it, in pieces.
    let run: P[] = [];
    const end = () => {
      if (run.length > 1) lines.push({ ...l, pts: run });
      run = [];
    };
    l.pts.forEach((q, k) => {
      const hidden = after.some((s) => inside(q, s));
      if (hidden) end();
      else run.push(q);
      if (k === l.pts.length - 1) end();
    });
  }
  // The sleeves are already drawn after the body, so they lie over it; a collar drawn after them stays on top.
  return { ...v, shapes, lines };
}

/** A flat as it hangs on a hanger: sleeves down beside the body. */
export function hangSleeves(flat: Flat): Flat {
  return { ...flat, views: flat.views.map(hangView) };
}
