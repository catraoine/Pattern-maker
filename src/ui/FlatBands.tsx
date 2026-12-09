// A trim band on the technical flat (trimBands.ts): the Flat view on Style and the small drawings on Print. Without it
// the band showed on Front and All round but not on Print (the From above film's recording, Dec 6). In a flat each
// sleeve lies turned out at an angle and its hem is one straight edge, so each row is a line parallel to that edge, at
// its height above it, cut to the sleeve. Drawn the same as on Front (BandStrip).
import { useId } from 'react';
import type { P } from '../engine/geometry';
import type { TrimBand } from '../engine/trimBands';
import { BandStrip, bandRows } from './FormBands';

/** The band across each sleeve of one flat view. `shapes` are the view's shapes; `sleeves` says which are sleeves. */
export function FlatBands({ band, shapes, sleeves, d }: { band: TrimBand; shapes: P[][]; sleeves: number[]; d: (pts: P[], close?: boolean) => string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (band.place !== 'sleeve') return null;
  const rows = bandRows(band);
  const hems = sleeves.map((i) => ({ i, hem: hemEdge(shapes[i]) })).filter((h): h is { i: number; hem: [P, P] } => !!h.hem);
  // A gathered sleeve is drawn as the sleeve and its band below it: the band goes on the lower of the two, not both.
  const lowest = hems.filter((h) => !hems.some((o) => o !== h && near(o.hem, h.hem) && mid(o.hem).y > mid(h.hem).y));
  return (
    <g className="trim-band" pointerEvents="none">
      {lowest.map(({ i, hem: [a, b] }) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const n = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        // Up the sleeve: square to the hem, toward the shoulder.
        const up = n.x >= 0 ? { x: n.y, y: -n.x } : { x: -n.y, y: n.x };
        const at = (q: P, t: number, h: number) => ({ x: q.x + n.x * t + up.x * h, y: q.y + n.y * t + up.y * h });
        return (
          <BandStrip key={i} clip={`flatband${uid}${i}`} outline={d(shapes[i], true)} rows={rows.map((r) => ({ ...r, d: d([at(a, -len, r.mid), at(b, len, r.mid)]) }))} />
        );
      })}
    </g>
  );
}

/** A flat sleeve's hem. A plain sleeve is drawn with three straight edges in a row, its outer fold, its hem and its
 *  underseam (flat.ts sleeveSide), every other edge a short step along a curve: the hem is the middle one. (Not the
 *  edge lowest on the page: on a short sleeve turned out, the underseam lies lower, and the band ran along the arm.) A
 *  gathered sleeve's band has no such run: there, the edge lowest on the page. */
function hemEdge(s: P[] | undefined): [P, P] | undefined {
  if (!s || s.length < 3) return undefined;
  const at = (j: number) => s[((j % s.length) + s.length) % s.length];
  const edge = (j: number) => Math.hypot(at(j + 1).x - at(j).x, at(j + 1).y - at(j).y);
  let best = 0;
  let score = -1;
  s.forEach((_, j) => {
    const m = Math.min(edge(j - 1), edge(j), edge(j + 1));
    if (m > score) {
      score = m;
      best = j;
    }
  });
  if (score < 2) {
    let y = -Infinity;
    s.forEach((q, j) => {
      if ((q.y + at(j + 1).y) / 2 > y) {
        y = (q.y + at(j + 1).y) / 2;
        best = j;
      }
    });
  }
  return [at(best), at(best + 1)];
}

const mid = ([a, b]: [P, P]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
/** Two hems of the same sleeve: within a few cm of each other across the page. */
const near = (a: [P, P], b: [P, P]) => Math.abs(mid(a).x - mid(b).x) < 6 && Math.abs(mid(a).y - mid(b).y) < 8;
