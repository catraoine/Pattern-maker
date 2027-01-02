import { P, add, mul, sub } from './geometry';

/** A box on the sheet: its centre, its two directions, and half its width and height along them. */
interface Around {
  c: P;
  u: P;
  n: P;
  hw: number;
  hh: number;
}

const dot = (a: P, b: P) => a.x * b.x + a.y * b.y;

/**
 * A line drawn across a piece, broken where it passes under a box of words: what's left of it on either side, in order.
 * A printed pattern breaks its roll line under the piece's name when there is nowhere clear to put the name, so the
 * words read whole. The Power blazer's small collar has no spot clear of its roll line, which printed through "CUT 2 ON
 * FOLD" at every size (bug hunt, Dec 25).
 */
export function breakUnder(pts: P[], box: Around): P[][] {
  const local = (q: P) => ({ x: dot(sub(q, box.c), box.u), y: dot(sub(q, box.c), box.n) });
  const out: P[][] = [];
  let run: P[] = [];
  // What's left beside the words shorter than a few millimetres would print as a speck, so it goes too.
  const end = () => {
    if (run.length > 1 && run.reduce((len, q, i) => len + (i ? Math.hypot(q.x - run[i - 1].x, q.y - run[i - 1].y) : 0), 0) > 0.5) out.push(run);
    run = [];
  };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const A = local(a);
    const d = { x: local(b).x - A.x, y: local(b).y - A.y };
    // The part of this stretch inside the box (Liang-Barsky), as a fraction of the way from a to b.
    let t0 = 0;
    let t1 = 1;
    let inside = true;
    for (const [pk, qk] of [
      [-d.x, A.x + box.hw],
      [d.x, box.hw - A.x],
      [-d.y, A.y + box.hh],
      [d.y, box.hh - A.y],
    ]) {
      if (pk === 0) {
        if (qk < 0) inside = false;
        continue;
      }
      const r = qk / pk;
      if (pk < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
    }
    if (!inside || t0 >= t1) {
      if (!run.length) run.push(a);
      run.push(b);
      continue;
    }
    const at = (t: number) => add(a, mul(sub(b, a), t));
    if (t0 > 0) {
      if (!run.length) run.push(a);
      run.push(at(t0));
    }
    end();
    if (t1 < 1) run.push(at(t1), b);
  }
  end();
  return out;
}
