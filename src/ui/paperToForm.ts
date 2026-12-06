import { CALICO_FORM, FORM_SEAM, WALL_INK } from './palette';

// The opening's paper piece and how it becomes the welcome's calico form (Cat, Dec 6: "the line of the pattern, and then
// the piece of pattern paper turning into the form", the paper the form's own colour, the turn smooth).
// The pen drafts half a front, the way a pattern is cut on the fold. The paper opens along its centre front into a whole
// front, its two waist darts close and nip the waist in, as sewing them would, and the front takes the body's shape: the
// sides ease to the form's, the neck rises, the hips draw down, and the fold and the darts stay on as the form's seams.
// The piece is kept as level rows from neck to waist, each with its edges, so every shape between paper and form is a
// clean silhouette, where moving the outline point by point made lumps part way.

type Pt = [number, number];

/** One level row of the half front, in the piece's own units (0 at the centre front, about 1 at the side seam). */
type Row = { v: number; xi: number; xo: number; da: number; db: number };

const ROWS = 110;
/** The dart's point, as far down the piece as it sits. */
const APEX = 0.7;
/** The body level the top of the paper goes to, at the base of the neck; its waist goes to the form's (0.1). */
const NECK = -1.42;
const WAIST = 0.1;
/** The form's own top and the lowest level the welcome can show before its hem has faded into the wall. */
const FORM_TOP = -1.66;
const FORM_END = 1.9;
/** The form's depth to its width, as ContourForm draws its seams round the body. */
const DEPTH = 0.16;
const PRINCESS = 0.62;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outC = (t: number) => 1 - Math.pow(1 - t, 3);

/** The half front as rows: where a level line crosses its outline. */
export function rowsOf(outline: Pt[]): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i <= ROWS; i++) {
    const v = 0.002 + (0.996 * i) / ROWS;
    const xs: number[] = [];
    for (let j = 0; j < outline.length; j++) {
      const [x1, y1] = outline[j], [x2, y2] = outline[(j + 1) % outline.length];
      if (y1 <= v !== y2 <= v) xs.push(x1 + ((v - y1) / (y2 - y1)) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    if (xs.length >= 4) rows.push({ v, xi: xs[0], da: xs[1], db: xs[2], xo: xs[xs.length - 1] });
    else if (xs.length >= 2) rows.push({ v, xi: xs[0], xo: xs[xs.length - 1], da: NaN, db: NaN });
  }
  // Above the dart's point its line carries straight on up, for the seam it becomes.
  const first = rows.find((r) => !Number.isNaN(r.da));
  const apexX = first ? (first.da + first.db) / 2 : 0.5;
  for (const r of rows) if (Number.isNaN(r.da)) r.da = r.db = apexX;
  return rows;
}

/** The whole front as one pen stroke: round the right half from the neck, across the waist, and back up the left. */
export function wholeFront(outline: Pt[]): Pt[] {
  // The half's outline starts at the centre front neck and ends back there up the centre front edge, which the
  // whole front doesn't have.
  const end = outline.findIndex(([x, y], i) => i > outline.length / 2 && x === 0 && y === 1);
  const right = outline.slice(0, end + 1);
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]): Pt => [-x, y])];
}

export type Paper = { hx: number; y0: number; bw: number; bh: number };
export type Body = { S: number; cx: number; Y: (y: number) => number; side: (y: number) => number };
export type Stage = {
  /** How far the paper has opened on its fold: 0 folded, 1 a whole front. */
  open: number;
  /** How far the darts have closed. */
  dart: number;
  /** How far the paper has taken the body's shape. */
  body: number;
  /** How much the paper's own marks (the grain line) show. */
  marks: number;
  /** Ink on the paper's edge: 0 the pen's light line on the wall, 1 the form's ink outline. */
  ink: number;
  /** The calico fill, 0 to 1. */
  fill: number;
  /** How far round the body is turned as the paper wraps it (radians), for its seams; 0 is face on. */
  spin?: number;
};

type Level = { row: Row; yf: number; flat: number };

/** Every level of the shape, top to bottom: the form's neck above the paper, the paper's rows, the hips below it. */
function levels(rows: Row[]): Level[] {
  const top = rows[0], last = rows[rows.length - 1];
  const out: Level[] = [];
  for (let i = 0; i < 14; i++) out.push({ row: { ...top, xi: top.xo }, yf: mixN(FORM_TOP, NECK, i / 14), flat: 0 });
  for (const r of rows) out.push({ row: r, yf: mixN(NECK, WAIST, r.v), flat: r.v });
  for (let i = 1; i <= 60; i++) out.push({ row: last, yf: mixN(WAIST, FORM_END, i / 60), flat: 1 });
  return out;
}

/**
 * Paints the paper at a stage of its way to the form. `g` is the loading screen's canvas; `lw` is the outline's width.
 */
export function paintPaper(g: CanvasRenderingContext2D, rows: Row[], paper: Paper, body: Body | null, st: Stage, lw: number) {
  const all = levels(rows);
  const b = body ? st.body : 0;
  const bx = inOut(b);
  // The neck hole closes early, so the neck rises as one column, not as two points.
  const bi = inOut(clamp(b * 2.4, 0, 1));
  const d = inOut(st.dart);
  const fold = Math.cos(Math.PI * inOut(st.open));
  const lift = Math.sin(Math.PI * inOut(st.open));
  const midY = paper.y0 + paper.bh / 2;

  // Where a point of a level is on screen: `x` in the piece's units, on side `sx` (1 the drafted half, -1 the half that
  // opens out from the fold).
  const at = (l: Level, x: number, sx: number, xo: number, inner = false): Pt => {
    const turn = sx < 0 ? fold : 1;
    // The opening half swings towards the eye as it comes over, so its far edge grows a little, then lies flat.
    const near = sx < 0 ? 1 + 0.16 * lift * x : 1;
    const px = paper.hx + x * paper.bw * turn;
    const py = midY + (paper.y0 + l.flat * paper.bh - midY) * near;
    if (!body || b <= 0) return [px, py];
    const fx = inner ? body.cx : body.cx + sx * (x / (xo || 1)) * body.side(l.yf) * body.S;
    const k = inner ? bi : bx;
    return [mixN(px, fx, k), mixN(py, body.Y(l.yf), bx)];
  };
  const shape = (l: Level) => {
    const gap = (l.row.db - l.row.da) * (1 - d);
    const xo = l.row.xo - (l.row.db - l.row.da) * d;
    return { xi: l.row.xi, da: l.row.da, db: l.row.da + gap, xo };
  };

  const lastI = all.length - 1;
  const half = (sx: number) => {
    const outer: Pt[] = [], inner: Pt[] = [], dartA: Pt[] = [], dartB: Pt[] = [];
    all.forEach((l) => {
      const s = shape(l);
      outer.push(at(l, s.xo, sx, s.xo));
      inner.push(at(l, s.xi, sx, s.xo, true));
      if (l.flat >= APEX - 0.02 && s.db - s.da > 1e-4) {
        dartA.push(at(l, s.da, sx, s.xo));
        dartB.push(at(l, s.db, sx, s.xo));
      }
    });
    return { outer, inner, dartA, dartB };
  };

  const sides = st.open > 0 || b > 0 ? [1, -1] : [1];
  const parts = sides.map((sx) => ({ sx, ...half(sx) }));

  // The calico, each half one filled shape: down its outer edge, back along the waist round the dart, up the middle.
  if (st.fill > 0) {
    for (const p of parts) {
      g.save();
      g.globalAlpha = st.fill;
      // The underside of the opening half is a shade deeper until it lies flat.
      const under = p.sx < 0 ? 0.1 * lift + (fold > 0 ? 0.05 : 0) : 0;
      g.fillStyle = under > 0 ? shade(CALICO_FORM.groundRgb, under) : CALICO_FORM.ground;
      g.beginPath();
      p.outer.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (p.dartB.length) {
        for (let i = p.dartB.length - 1; i >= 0; i--) g.lineTo(p.dartB[i][0], p.dartB[i][1]);
        p.dartA.forEach(([x, y]) => g.lineTo(x, y));
      }
      // A hair past the middle, so no seam of wall shows between the two halves.
      const over = p.sx * -0.6;
      for (let i = lastI; i >= 0; i--) g.lineTo(p.inner[i][0] + (all[i].row.xi === 0 || bi > 0 ? over : 0), p.inner[i][1]);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  // The roundness as the paper wraps: its sides shade, most part way, and not at all once it is the form (which is flat
  // calico; the wall behind is never touched).
  if (body && b > 0 && b < 1) {
    const curl = Math.sin(Math.PI * bx) * 0.2;
    const xs = parts.flatMap((p) => p.outer.map((q) => q[0]));
    const x1 = Math.min(...xs), x2 = Math.max(...xs);
    const side = g.createLinearGradient(x1, 0, x2, 0);
    side.addColorStop(0, `rgba(60,48,34,${curl})`);
    side.addColorStop(0.28, 'rgba(60,48,34,0)');
    side.addColorStop(0.72, 'rgba(60,48,34,0)');
    side.addColorStop(1, `rgba(60,48,34,${curl})`);
    g.save();
    g.beginPath();
    for (const p of parts) {
      p.outer.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      for (let i = lastI; i >= 0; i--) g.lineTo(p.inner[i][0], p.inner[i][1]);
      g.closePath();
    }
    g.clip();
    g.fillStyle = side;
    g.fillRect(x1, 0, x2 - x1, g.canvas.clientHeight);
    g.restore();
  }

  // The edge: the pen's light line while it is a drawing on the wall, the form's ink once it is paper.
  const edge = st.ink <= 0 ? WALL_INK : st.ink >= 1 ? CALICO_FORM.gild : blend(WALL_INK, CALICO_FORM.gild, st.ink);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const run = (pts: Pt[], alpha: number, width: number, colour: string) => {
    if (alpha <= 0 || pts.length < 2) return;
    g.globalAlpha = alpha;
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const paperOnly = 1 - bx;
  for (const p of parts) {
    run(p.outer, 1, lw, edge);
    // The neckline and the waist edge are the paper's: the form has neither.
    const neck = p.inner.filter((_, i) => all[i].row.xi > 0 && all[i].flat > 0);
    run(neck, paperOnly, lw, edge);
    const wi = all.findIndex((l) => l.flat >= 1 - 0.003);
    const hem: Pt[] = [p.outer[wi], ...[...p.dartB].reverse(), ...p.dartA, p.inner[wi]];
    run(hem, 1 - clamp(b * 5, 0, 1), lw, edge);
  }
  // The fold, where the two halves meet: on the form it is the centre front seam.
  if (st.open > 0.5 || b > 0) {
    const th = Math.PI / 2 - (st.spin ?? 0);
    const centre = all.filter((l) => l.row.xi === 0 || bi >= 1).map((l): Pt => {
      const [x, y] = at(l, 0, 1, 1, true);
      const r = body ? body.side(Math.min(l.yf, 1.3)) * body.S * bx : 0;
      return [x + Math.cos(th) * r, y + Math.sin(th) * r * DEPTH];
    });
    // A seam turned round to the back of the body is out of sight.
    run(centre, 0.7 * clamp((st.open - 0.5) * 2 + b, 0, 1) * (b > 0 ? clamp(Math.sin(th) * 5, 0, 1) : 1), 0.75, FORM_SEAM);
  }
  // The closed darts: each stays as a line, and runs on up and down the body as a princess seam.
  if (d > 0.5) {
    const up = all.findIndex((l) => l.flat >= APEX);
    const from = Math.round(mixN(up, 0, outC(b)));
    for (const p of parts) {
      const th = Math.PI / 2 - p.sx * PRINCESS - (st.spin ?? 0);
      const u = Math.cos(th), drop = Math.sin(th);
      const seam = all.slice(from).map((l): Pt => {
        const s = shape(l);
        // Up the shoulder and the neck the piece is narrower than the dart's line: the seam keeps inside the edge.
        const [px, py] = at(l, Math.min(s.da, s.xo * 0.58), p.sx, s.xo);
        if (!body || b <= 0) return [px, py];
        const fx = body.cx + u * body.side(Math.min(l.yf, 1.3)) * body.S;
        const fy = body.Y(l.yf) + drop * body.side(Math.min(l.yf, 1.3)) * body.S * DEPTH;
        // `at` has already taken it part of the way; the seam's own place on the round body takes over.
        return [mixN(px, fx, bx * bx), mixN(py, fy, bx * bx)];
      });
      run(seam, 0.7 * clamp((d - 0.5) * 2, 0, 1) * (b > 0 ? clamp(drop * 5, 0, 1) : 1), 0.75, FORM_SEAM);
    }
  }
  // The grain line: a pattern piece's own mark, gone before the paper opens.
  if (st.marks > 0) {
    const x = paper.hx + paper.bw * 0.24, a = paper.y0 + paper.bh * 0.34, e = paper.y0 + paper.bh * 0.82, k = paper.bw * 0.035;
    g.globalAlpha = st.marks * 0.75;
    g.strokeStyle = FORM_SEAM;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(x, a); g.lineTo(x, e);
    g.moveTo(x - k, a + k * 1.7); g.lineTo(x, a); g.lineTo(x + k, a + k * 1.7);
    g.moveTo(x - k, e - k * 1.7); g.lineTo(x, e); g.lineTo(x + k, e - k * 1.7);
    g.stroke();
  }
  g.globalAlpha = 1;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function blend(a: string, b: string, k: number) {
  const p = rgb(a), q = rgb(b);
  return `rgb(${p.map((v, i) => Math.round(mixN(v, q[i], k))).join(',')})`;
}
function shade(groundRgb: string, k: number) {
  return `rgb(${groundRgb.split(',').map((v) => Math.round(Number(v) * (1 - k))).join(',')})`;
}
