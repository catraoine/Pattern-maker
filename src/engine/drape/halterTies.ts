// A halter's neck ties drawn on the settled cloth. The draft gives them as strips to cut and sew to each strap end
// (corset.ts), not as pieces, so the drape sews only the front: with its strap laid on the neck (halterNeck.ts) All
// round showed the strap stopping short at the side of the neck, a point standing up each side with nothing behind
// (open findings ED5). Each tie is drawn from its strap's end round the back of the neck to the centre back, a
// ribbon of the tie's width a little off the neck; there a small knot, and its tail hanging down the back. Built in
// the drape's cm (x to the wearer's left, c down from the waist, z forward) as more points on the same arrays, the
// wearer's left one only: the view mirrors it to the right, as it does every panel, so the two tails hang side by side.
// (Laid on the body, not on the back's cloth: a halter's back is cut low, well below the neck, so nothing lies under
// them. A back cut up to the neck would need them laid over its settled cloth.)
import type { Draped } from './garment';
import type { Space } from './space';
import { knob } from './knob';

interface TieMesh {
  pos: number[];
  tris: number[][];
  uv: number[];
  /** For each point, the settled cloth point it hangs by (for its drawn scale). */
  ref: number[];
}

/** How far off the body the ties are drawn, at the least, cm: further on thick cloth, where the strap's end lies
 *  further off it (halterNeck.ts lays it a cloth's thickness and 0.1 off), so the tie runs on from it, not under it. */
const OFF = 0.3;

export function halterTies(d: Pick<Draped, 'panels' | 'pos'>, sp: Space, widthCm: number, tailCm: number): TieMesh | undefined {
  const p = d.panels.find((q) => !q.hidden && q.role === 'front' && q.pc.meta.halter);
  if (!p) return undefined;
  const pts = p.mesh.pts;
  // The strap's end: from the neck point (its top, in the flat) to its corner at the armhole.
  const y0 = Math.min(...pts.map((q) => q.y));
  const nk = pts.reduce((b, q, k) => (q.y < pts[b].y ? k : b), 0);
  const se = pts.reduce((b, q, k) => (q.y < y0 + 1.5 && q.x > pts[b].x ? k : b), nk);
  const at = (k: number) => [d.pos[(p.base + k) * 3], d.pos[(p.base + k) * 3 + 1], d.pos[(p.base + k) * 3 + 2]];
  const [A, B] = [at(nk), at(se)];
  if (![...A, ...B].every(Number.isFinite) || A[0] <= 0 || B[0] <= 0) return undefined;
  const ref = p.base + nk;
  const off = Math.max(OFF, (p.thick[nk] ?? 0) + 0.15);
  const a0 = Math.atan2((A[0] + B[0]) / 2, (A[2] + B[2]) / 2);
  const c0 = (A[1] + B[1]) / 2;
  const w0 = Math.max(widthCm, Math.abs(B[1] - A[1]));
  const out: TieMesh = { pos: [], tris: [], uv: [], ref: [] };
  const add = (a: number, c: number, u: number, v: number, lift = 0, at?: number) => {
    const R = (at ?? sp.bodyR(a, c)) + off + lift;
    out.pos.push(Math.sin(a) * R, c, Math.cos(a) * R);
    out.uv.push(u, v);
    out.ref.push(ref);
    return out.pos.length / 3 - 1;
  };
  const strip = (rows: [number, number][]) => {
    for (let k = 1; k < rows.length; k++) {
      const [a0, b0] = rows[k - 1];
      const [a1, b1] = rows[k];
      out.tris.push([a0, b0, a1], [a1, b0, b1]);
    }
  };
  // Round the back of the neck: from the strap's end to just short of the centre back, narrowing from the strap's end
  // to the tie's own width over its first few cm (the tie is gathered into the end as it is sewn). It rises with the
  // base of the neck as it goes round: laid level, its lower edge ran out onto the slope of the shoulders behind the
  // side of the neck and stood off it in a cone.
  // (Searched from 3 cm above the strap's top, surely on the neck; where the body doesn't widen within 12 cm below, no
  // base is found, and the tie keeps the strap end's height. It never rises more than 3 cm above it, nor drops more
  // than 4 cm. The base is where the body first widens 0.5 cm: at 1.5 the tie's lower edge lay out on the widening
  // behind the side of the neck, HQ1.)
  const neckBase = (a: number) => {
    const from = A[1] - 3;
    const r = sp.bodyR(a, from);
    for (let c = from; c < from + 12; c += 0.25) if (sp.bodyR(a, c) >= r + (knob('__tieNb') ?? 0.5)) return c;
    return undefined;
  };
  const nb0 = neckBase(a0);
  const centre = (a: number, w: number) => {
    const nb = neckBase(a);
    if (nb === undefined || nb0 === undefined) return c0;
    return Math.max(c0 - (knob('__tieRise') ?? 3), Math.min(c0 + 4, Math.min(c0 + nb - nb0, nb - 0.5 - w / 2)));
  };
  const aK = Math.PI - 0.12;
  const rN = sp.bodyR((a0 + aK) / 2, c0);
  const N = Math.max(6, Math.round(((aK - a0) * rN) / 1));
  const round: [number, number][] = [];
  let s = 0;
  let cK = c0;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const a = a0 + (aK - a0) * t;
    if (k) s += ((aK - a0) / N) * sp.bodyR(a, c0);
    const w = widthCm + (w0 - widthCm) * Math.max(0, 1 - s / 3);
    // (At the strap's end, exactly where the strap's end lies; the rise taken up over the first few cm.)
    const cc = k ? c0 + (centre(a, w) - c0) * Math.min(1, s / 3) : c0;
    cK = cc;
    // A tie pulled round the neck lies taut, straight across its width from edge to edge: each edge laid on the body
    // where it lies, the lower one ran out onto the widening at the base of the neck behind the side and the tie
    // stood off there in a cone, a ribbon standing out behind the neck seen from the front (HQ1). Both edges are laid
    // at the widest the body is across it.
    let Rw = 0;
    for (let j = 0; j <= 4; j++) Rw = Math.max(Rw, sp.bodyR(a, cc - w / 2 + (w * j) / 4));
    // (From the strap's end, where each edge lies on the body, over the first few cm, as the rise is.)
    const e = k ? Math.min(1, s / 3) : 0;
    const [r0, r1] = [sp.bodyR(a, cc - w / 2), sp.bodyR(a, cc + w / 2)];
    round.push([add(a, cc - w / 2, s, -w / 2, 0, r0 + (Rw - r0) * e), add(a, cc + w / 2, s, w / 2, 0, r1 + (Rw - r1) * e)]);
  }
  strip(round);
  // The knot at the centre back: a small rounded bundle standing a little off the neck (half of it, mirrored whole).
  const R = widthCm * 0.55;
  const NA = 8;
  const NB = 6;
  const rings: number[][] = [];
  for (let i = 0; i <= NB; i++) {
    const ph = (Math.PI * i) / NB;
    const row: number[] = [];
    for (let j = 0; j <= NA; j++) {
      // A quarter round each way, from its side to the centre back: the mirror gives the other half.
      const th = (Math.PI * j) / (2 * NA);
      const sa = (Math.sin(ph) * Math.cos(th) * R) / Math.max(1, sp.bodyR(Math.PI, cK));
      row.push(add(Math.PI - sa, cK + Math.cos(ph) * R * 0.8, s + j * 0.3, i * 0.3, Math.sin(ph) * Math.sin(th) * R * 0.9));
    }
    rings.push(row);
  }
  for (let i = 0; i < NB; i++) for (let j = 0; j < NA; j++) out.tris.push([rings[i][j], rings[i + 1][j], rings[i][j + 1]], [rings[i][j + 1], rings[i + 1][j], rings[i + 1][j + 1]]);
  // Its tail: hanging from the knot down the back, a little out from the centre back, cut on a slant at its end. Drawn
  // as a straight flat strip it read as stiff card: a tied tail is soft cloth, so it swings out and back a little as
  // it falls, turns part way onto its edge and back, and lifts off the back here and there.
  const NT = 24;
  const tail: [number, number][] = [];
  for (let k = 0; k <= NT; k++) {
    const t = k / NT;
    const c = cK + R * 0.6 + tailCm * 0.9 * t;
    const rb = Math.max(1, sp.bodyR(Math.PI, c));
    const mid = (widthCm * 0.6 + 1.6 * Math.sin(t * Math.PI * 0.8) + 0.6 * t * t) / rb;
    const w = widthCm * (t > 0.9 ? Math.max(0.15, 1 - (t - 0.9) * 8) : 1);
    const ph = 0.6 * Math.sin(t * Math.PI * 1.3);
    const half = (w / 2) * Math.cos(ph);
    const rise = (w / 2) * Math.sin(ph);
    const lift = 0.2 + 0.5 * Math.sin(t * Math.PI) ** 2;
    tail.push([add(Math.PI - mid - half / rb, c, s + tailCm * t, 10 - w / 2, Math.max(0, lift - rise)), add(Math.PI - mid + half / rb, c, s + tailCm * t, 10 + w / 2, lift + rise)]);
  }
  strip(tail);
  return out.pos.every(Number.isFinite) ? out : undefined;
}
