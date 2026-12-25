import { useId } from 'react';
import { EXAMPLE_BODY, type Garment } from '../measurements';
import { choicesFlat, dressChoices } from '../collection';
import { DEFAULT_BODICE, DEFAULT_COAT_CHOICES, DEFAULT_JACKET_CHOICES, DEFAULT_LINGERIE_CHOICES, DEFAULT_TEE_CHOICES, DEFAULT_TROUSERS_CHOICES, type PatternChoices } from '../garments';
import { DEFAULT_HOODIE_CHOICES, DEFAULT_JUMPSUIT_CHOICES, DEFAULT_KNIT_DRESS_CHOICES } from '../garmentRange';
import { INITIAL } from '../savedWork';
import type { Flat, FlatView } from '../engine/flat';
import { MAKE_STARTS, isMakeStart, type MakeStart } from '../makeStarts';

// The drawing on each tile of "What would you like to make?" is the garment's own technical flat, drafted by the
// pattern engine on the example body (Cat's B House Flats, Nov 22). The hand-drawn icons before it looked like AI art
// (Cat, Nov 21); these are the real seams, darts and stitching of the pattern the tile starts, the same kind of drawing
// as the collection's. Each tile keeps its name as its words, so a screen reader and every test still find it by name.

/** What each tile starts as: the garment's plain first choices, as a new garment opens on Style. */
const START: Record<Garment, PatternChoices> = {
  skirt: { garment: 'skirt', ...INITIAL.choices } as PatternChoices,
  dress: dressChoices('regular', {}, {}),
  bodice: DEFAULT_BODICE,
  trousers: DEFAULT_TROUSERS_CHOICES,
  tee: DEFAULT_TEE_CHOICES,
  knit_dress: DEFAULT_KNIT_DRESS_CHOICES,
  hoodie: DEFAULT_HOODIE_CHOICES,
  jumpsuit: DEFAULT_JUMPSUIT_CHOICES,
  jacket: DEFAULT_JACKET_CHOICES,
  coat: DEFAULT_COAT_CHOICES,
  lingerie: DEFAULT_LINGERIE_CHOICES,
};

interface Pic {
  box: string;
  edges: string[];
  lines: { d: string; kind: string }[];
}

const path = (pts: { x: number; y: number }[], close = false) => pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join('') + (close ? 'Z' : '');

/** A point turned by `t` radians about `o`. */
const turn = (q: { x: number; y: number }, o: { x: number; y: number }, t: number) => {
  const [c, s] = [Math.cos(t), Math.sin(t)];
  return { x: o.x + (q.x - o.x) * c - (q.y - o.y) * s, y: o.y + (q.x - o.x) * s + (q.y - o.y) * c };
};

/** Whether `q` lies inside the closed outline `poly`. */
function inside(q: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** How far from straight down a tile's sleeves hang, in radians (about 12 degrees). */
const HANG = 0.21;

/**
 * The front view with its sleeves let down close to the body, as a fashion flat hangs them (Cat, Dec 25: "arms can
 * stick out so much", "shirt looks tiny"). Laid out at the pattern's angle, a long sleeve made the tile's drawing twice
 * as wide as the garment, so the shirt and jacket were drawn at half the size of the others. Each sleeve (and the
 * stitching and cuffs drawn on it) turns about its shoulder point; the outline itself is the pattern's.
 */
function hung(v: FlatView): FlatView {
  if (!v.sleeves?.length) return v;
  const sleeves = new Set(v.sleeves);
  const body = v.shapes.filter((_, i) => !sleeves.has(i)).flat();
  const mid = (Math.min(...body.map((q) => q.x)) + Math.max(...body.map((q) => q.x))) / 2;
  const shapes = v.shapes.map((sh) => sh);
  let lines = v.lines;
  // Left and right sleeves (a band belongs with the sleeve on its own side) each turn about the shoulder point: the
  // point of the sleeve nearest the neck's level, at its inner edge.
  for (const side of [-1, 1]) {
    const mine = v.sleeves.filter((i) => Math.sign(v.shapes[i].reduce((a, q) => a + q.x, 0) / v.shapes[i].length - mid) === side);
    if (!mine.length) continue;
    const pts = mine.flatMap((i) => v.shapes[i]);
    const top = Math.min(...pts.map((q) => q.y));
    const o = pts.filter((q) => q.y < top + 1).sort((a, b) => side * (a.x - b.x))[0];
    // The sleeve's line now: from the shoulder point to the middle of its far end.
    const far = [...pts].sort((a, b) => Math.hypot(b.x - o.x, b.y - o.y) - Math.hypot(a.x - o.x, a.y - o.y))[0];
    const now = Math.atan2(side * (far.x - o.x), far.y - o.y);
    if (now <= HANG) continue;
    const t = side * (now - HANG);
    const outlines = mine.map((i) => v.shapes[i]);
    for (const i of mine) shapes[i] = v.shapes[i].map((q) => turn(q, o, t));
    lines = lines.map((l) => {
      const m = l.pts[Math.floor(l.pts.length / 2)];
      return outlines.some((sh) => inside(m, sh)) ? { ...l, pts: l.pts.map((q) => turn(q, o, t)) } : l;
    });
  }
  return { ...v, shapes, lines };
}

/** The front view of a flat, with a box fitted round it. With `hang`, its sleeves let down (a tile's drawing). */
export function picOf(flat: Flat, hang = false): Pic {
  const v = hang ? hung(flat.views[0]) : flat.views[0];
  const pts = v.shapes.flat();
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = Math.max(x1 - x0, y1 - y0) * 0.04;
  // The body first and the sleeves over it, as the flats are drawn everywhere else; let down, the sleeves go behind,
  // so the body's armhole is the clean line where they meet and the crown no longer shows over the shoulder.
  const sleeves = new Set(v.sleeves ?? []);
  const order = v.shapes.map((_, i) => i).sort((a, b) => (hang ? -1 : 1) * (Number(sleeves.has(a)) - Number(sleeves.has(b))));
  return {
    box: [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map((n) => n.toFixed(1)).join(' '),
    edges: order.map((i) => path(v.shapes[i], true)),
    lines: v.lines.map((l) => ({ d: path(l.pts), kind: l.kind })),
  };
}

// Drafted once, the first time the list is shown, and kept: the example body never changes.
const made = new Map<Garment | MakeStart, Pic | null>();
function pic(g: Garment | MakeStart): Pic | null {
  if (!made.has(g)) {
    const flat = choicesFlat(isMakeStart(g) ? MAKE_STARTS[g].choices : START[g], EXAMPLE_BODY);
    made.set(g, flat ? picOf(flat, true) : null);
  }
  return made.get(g)!;
}

export function MakePic({ garment }: { garment: Garment | MakeStart }) {
  const p = pic(garment);
  // A garment the engine draws no flat for (lingerie, behind its flag) keeps an empty space the same size, so its
  // name sits level with the others.
  if (!p) return <svg className="make-pic" viewBox="0 0 40 48" aria-hidden="true" focusable="false" />;
  return <FlatPic p={p} className="make-pic" />;
}

/** One flat drawn small: the outline, then its seams and darts kept inside it. */
export function FlatPic({ p, className }: { p: Pic; className: string }) {
  const clip = `makepic${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg className={className} viewBox={p.box} aria-hidden="true" focusable="false">
      {/* The seams and darts kept inside the outline: a side dart starts on the side seam, and at this size its end
          showed past the edge. */}
      <defs>
        <clipPath id={clip}>
          {p.edges.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </clipPath>
      </defs>
      {p.edges.map((d, i) => (
        <path key={i} className="pic-edge" d={d} />
      ))}
      <g clipPath={`url(#${clip})`}>
        {p.lines.map((l, i) => (
          <path key={i} className={`pic-${l.kind}`} d={l.d} />
        ))}
      </g>
    </svg>
  );
}
