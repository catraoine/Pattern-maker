// Half and mirrored pieces: All round sews one half of the body and mirrors it, so a piece cut whole or on the fold is
// turned into the half that is sewn, and a cowl front is laid as its half. Moved out of garment.ts unchanged (Dec 2026).
import { P, Path, p as pt } from '../geometry';
import { Piece } from '../piece';
import { knob } from './knob';

/** A wrap front's own half (x >= 0) as the half the drape sews, cut down the centre line (tagged as a fold): the far
 *  half, which laps over the other front, lies where the other front's mirror is drawn, so the drawing needs only
 *  this half and its mirror. (Sewn whole, both halves and their mirrors lay four deep over the chest and the form
 *  showed through the fighting layers; All round quality, 2026-11-03.) */
export function ownHalf(pc: Piece): Piece {
  // (With a little of the far half kept past the centre, lapping over the other front as a buttoned front's extension
  // does: cut on the centre line itself, the front edge met the cut at a hair's angle below the cross and the mesh
  // left a keyhole there.)
  const X0 = -(knob('__wrapOver') ?? 2.5);
  const { pts, tags } = pc.outline.taggedPoints(12);
  const n = tags.length;
  const out: P[] = [];
  const outTags: string[] = [];
  const hit = (a: P, b: P): P => pt(X0, a.y + ((b.y - a.y) * (X0 - a.x)) / (b.x - a.x));
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ia = a.x >= X0;
    const ib = b.x >= X0;
    if (ia) {
      out.push(a);
      outTags.push(tags[i]);
      if (!ib) {
        out.push(hit(a, b));
        outTags.push('wrap');
      }
    } else if (ib) {
      out.push(hit(a, b));
      outTags.push(tags[i]);
    }
  }
  // (Points within a hair of each other are one point.)
  const ring: { pts: P[]; tags: string[] } = { pts: [], tags: [] };
  out.forEach((q, i) => {
    const last = ring.pts[ring.pts.length - 1];
    if (last && Math.hypot(last.x - q.x, last.y - q.y) < 1e-6) {
      ring.tags[ring.tags.length - 1] = outTags[i];
      return;
    }
    ring.pts.push(q);
    ring.tags.push(outTags[i]);
  });
  if (ring.pts.length > 1 && Math.hypot(ring.pts[0].x - ring.pts[ring.pts.length - 1].x, ring.pts[0].y - ring.pts[ring.pts.length - 1].y) < 1e-6) {
    ring.pts.pop();
    ring.tags.pop();
  }
  const path = new Path(ring.pts[0]);
  for (let i = 0; i < ring.pts.length; i++) path.line(ring.pts[(i + 1) % ring.pts.length], ring.tags[i]);
  path.closed = true;
  return { ...pc, outline: path, lines: pc.lines.filter((l) => l.points(2).every((q) => q.x >= X0 - 0.01)), meta: { ...pc.meta, whole: false } };
}

/** A piece cut whole (a bias slip) as the half the drape sews: its first half, closed down the centre line. */
export function halfPiece(pc: Piece): Piece {
  if (!pc.meta.whole) return pc;
  const o = pc.outline;
  const n = o.segs.length / 2;
  if (!Number.isInteger(n)) return pc;
  const out = new Path(o.start);
  for (let i = 0; i < n; i++) {
    out.segs.push({ ...o.segs[i] });
    out.tags.push(o.tags[i]);
  }
  out.line(o.start, 'fold');
  out.closed = true;
  const right = out.taggedPoints(4).pts.reduce((t, q) => t + q.x, 0) >= 0;
  if (!right) {
    // The half drawn first lies left of the centre: turn it over.
    const m = new Path(pt(-o.start.x, o.start.y));
    for (let i = 0; i < out.segs.length; i++) {
      const sg = out.segs[i] as { kind: string; to: P; c1: P; c2: P };
      if (sg.kind === 'L') m.line(pt(-sg.to.x, sg.to.y), out.tags[i]);
      else m.curve(pt(-sg.c1.x, sg.c1.y), pt(-sg.c2.x, sg.c2.y), pt(-sg.to.x, sg.to.y), out.tags[i]);
    }
    m.closed = true;
    return { ...pc, outline: m, lines: [], meta: { ...pc.meta, whole: false } };
  }
  return { ...pc, outline: out, lines: pc.lines.filter((l) => l.points(2).every((q) => q.x >= -0.01)), meta: { ...pc.meta, whole: false } };
}

/** A piece turned over (x for -x). A back cut whole lies right side up with the wearer's left at x < 0, seen from
 *  behind; the drape places every piece with the wearer's left at x > 0, so a whole back is turned over first. */
export function mirrorPiece(pc: Piece): Piece {
  const o = pc.outline;
  const m = new Path(pt(-o.start.x, o.start.y));
  for (let i = 0; i < o.segs.length; i++) {
    const sg = o.segs[i] as { kind: string; to: P; c1: P; c2: P };
    if (sg.kind === 'L') m.line(pt(-sg.to.x, sg.to.y), o.tags[i]);
    else m.curve(pt(-sg.c1.x, sg.c1.y), pt(-sg.c2.x, sg.c2.y), pt(-sg.to.x, sg.to.y), o.tags[i]);
  }
  m.closed = o.closed;
  const ml = (l: Path) => {
    const q = new Path(pt(-l.start.x, l.start.y));
    for (let i = 0; i < l.segs.length; i++) {
      const sg = l.segs[i] as { kind: string; to: P; c1: P; c2: P };
      if (sg.kind === 'L') q.line(pt(-sg.to.x, sg.to.y), l.tags[i]);
      else q.curve(pt(-sg.c1.x, sg.c1.y), pt(-sg.c2.x, sg.c2.y), pt(-sg.to.x, sg.to.y), l.tags[i]);
    }
    q.closed = l.closed;
    return q;
  };
  return { ...pc, outline: m, lines: pc.lines.map(ml) };
}

/** A cowl front (cut whole on the bias, its grown-on facing above the fold) as the half the drape sews: its right half,
 *  cut off at the fold line, so the top edge is the cowl's fold from the centre front out to the neck point. The
 *  cloth above the bust is wider than the body by the spread the cowl was opened with: `meta.cowl` says how wide the
 *  top is (L, the neck point's distance from the centre), where the fold is (top) and where the body's lie begins
 *  (bustY), and the drape hangs that spare width in the cowl's own fall (see the placing in drape()). (Sewn whole,
 *  both halves lay four deep over the chest and hung as a rag, All round quality 2026-11-04.) */
export function cowlFront(pc: Piece, bustY: number): Piece {
  const half = halfPiece(pc);
  const { pts, tags } = half.outline.taggedPoints(12);
  const iN = tags.indexOf('shoulder');
  if (iN < 0) return half;
  const N = pts[iN];
  const Y0 = N.y;
  const n = pts.length;
  const out: P[] = [];
  const outTags: string[] = [];
  const hit = (a: P, b: P): P => pt(a.x + ((b.x - a.x) * (Y0 - a.y)) / (b.y - a.y), Y0);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const ia = a.y >= Y0 - 1e-6;
    const ib = b.y >= Y0 - 1e-6;
    if (ia) {
      out.push(a);
      outTags.push(tags[i]);
      if (!ib) {
        out.push(hit(a, b));
        outTags.push('neck');
      }
    } else if (ib) {
      out.push(hit(a, b));
      outTags.push(tags[i]);
    }
  }
  const ring: { pts: P[]; tags: string[] } = { pts: [], tags: [] };
  out.forEach((q, i) => {
    const last = ring.pts[ring.pts.length - 1];
    if (last && Math.hypot(last.x - q.x, last.y - q.y) < 1e-6) {
      ring.tags[ring.tags.length - 1] = outTags[i];
      return;
    }
    ring.pts.push(q);
    ring.tags.push(outTags[i]);
  });
  if (ring.pts.length > 1 && Math.hypot(ring.pts[0].x - ring.pts[ring.pts.length - 1].x, ring.pts[0].y - ring.pts[ring.pts.length - 1].y) < 1e-6) {
    ring.pts.pop();
    ring.tags.pop();
  }
  // (The edge along the fold itself, from the shoulder's neck end in to the centre, is the cowl's top edge.)
  ring.tags = ring.tags.map((t, i) => (Math.abs(ring.pts[i].y - Y0) < 1e-6 && Math.abs(ring.pts[(i + 1) % ring.pts.length].y - Y0) < 1e-6 ? 'neck' : t));
  const path = new Path(ring.pts[0]);
  for (let i = 0; i < ring.pts.length; i++) path.line(ring.pts[(i + 1) % ring.pts.length], ring.tags[i]);
  path.closed = true;
  return { ...half, outline: path, lines: half.lines.filter((l) => l.points(2).every((q) => q.y >= Y0 - 0.01)), meta: { ...half.meta, cowl: { L: N.x, top: Y0, bustY } } };
}
