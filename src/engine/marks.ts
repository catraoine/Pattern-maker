// Professional pattern markings worked out from a piece: drill holes and notches for darts, notch
// positions trimmed to the seam allowance, and edge labels naming each seam and its allowance.
import { P, add, len, lerp, mul, p, sub, unit } from './geometry';
import { Piece, cutLine } from './piece';

/** How deep a notch is cut into the seam allowance, the industry 6 mm. */
const NOTCH_DEPTH = 0.6;
/** A notch's snip into an edge with no allowance. */
const FOLD_SNIP = 0.4;
/** Drill holes sit 1 cm short of a dart point, inside the dart, so they never show on the garment. */
const DRILL_INSET = 1;

interface DartLine {
  near: P;
  tip: P;
  far: P;
}

/** Dart lines are drawn leg end, point, leg end; anything else (a bust point cross) is not a dart. */
export function dartsOf(pc: Piece): DartLine[] {
  return pc.lines
    .map((ln) => ln.points())
    .filter((pts) => pts.length === 3)
    .map(([near, tip, far]) => ({ near, tip, far }));
}

export function drillHoles(pc: Piece): P[] {
  const darts = dartsOf(pc).map(({ near, tip, far }) => add(tip, mul(unit(sub(lerp(near, far, 0.5), tip)), DRILL_INSET)));
  // Fish-eye darts (top, side, bottom, side, back to the top) get a drill hole inside each point.
  const fishEyes = pc.lines
    .map((ln) => ln.points())
    .filter((pts) => pts.length === 5 && len(sub(pts[0], pts[4])) < 1e-6)
    .flatMap(([top, , bottom]) => {
      const u = unit(sub(bottom, top));
      return [add(top, mul(u, DRILL_INSET)), sub(bottom, mul(u, DRILL_INSET))];
    });
  // Points marked on the piece itself, such as the point of a godet's slash.
  const marked = (pc.meta.drills as P[] | undefined) ?? [];
  return [...darts, ...fishEyes, ...marked];
}

/** Every notch on the piece: its own balance notches plus one at each dart leg, pointing out of the piece. */
export function allNotches(pc: Piece): [P, P][] {
  const legs = dartsOf(pc).flatMap(({ near, tip, far }): [P, P][] => [
    [near, unit(sub(near, tip))],
    [far, unit(sub(far, tip))],
  ]);
  return [...pc.notches, ...legs];
}

/** The seam allowance on the edge nearest a point of the stitching line. */
function allowanceAt(pc: Piece, at: P): number {
  const { pts, tags } = pc.outline.taggedPoints(12);
  let best = Infinity;
  let tag = '';
  for (let i = 0; i < tags.length; i++) {
    const d = distToSeg(at, pts[i], pts[i + 1]);
    if (d < best) {
      best = d;
      tag = tags[i];
    }
  }
  return pc.allowances[tag] ?? pc.seamAllowance;
}

/** A notch as a slit cut in from the cutting line, 6 mm deep (less on a narrow allowance). On an edge with no allowance
 *  (a fold, a belt loop strip, a ruffle's edge) it is a 4 mm snip into the piece: worked out inside the allowance, it
 *  had no length there and printed as nothing, so a step's "cut at the notches" pointed at marks nobody could see (a
 *  Chocolate Barrel tester, Dec 6). */
export function notchSlit(pc: Piece, at: P, dir: P): [P, P] {
  const sa = allowanceAt(pc, at);
  const u = unit(dir);
  if (sa < 0.05) return [add(at, mul(u, sa)), add(at, mul(u, sa - FOLD_SNIP))];
  const depth = sa - Math.max(sa - NOTCH_DEPTH, sa * 0.4);
  // The slit starts where it meets the cutting line. Stepping out by the allowance alone stops short wherever the
  // notch isn't square to the edge, or the cut edge bends out (a dart's shaped end): the Chocolate Barrel's zip notch
  // stopped 1.3 mm short of the cut edge and the Blush Shift's dart notches 7 to 12 mm, so nobody would snip them.
  // A notch placed a little off its edge is taken from the edge: the Chocolate Barrel's zip end sat 1 mm inside the
  // front where the zip runs past the hip onto the crotch curve, and the Black Pleated Skirt's side notch 2 mm.
  const { seam, cut } = cutOf(pc);
  const from = onEdge(seam, at, 0.5);
  // (Only a notch pointing out of the piece: one pointing in would meet the cutting line across the piece.)
  const outward = !insidePolygon(add(from, mul(u, 0.05)), seam);
  const out = (outward && rayToCut(cut, from, u, sa * 3 + 1)) || sa;
  return outward ? [add(from, mul(u, out)), add(from, mul(u, out - depth))] : [add(at, mul(u, sa)), add(at, mul(u, sa - depth))];
}

// Each piece's cutting line, worked out once: a sheet asks for it at every notch. (Kept only while the piece's outline,
// cut outline and allowances are the same objects, in case a piece is changed in place.)
interface Lines {
  from: unknown[];
  seam: P[];
  cut: P[];
}
const cuts = new WeakMap<Piece, Lines>();
function cutOf(pc: Piece): Lines {
  const from = [pc.outline, pc.cutOutline, pc.allowances, pc.seamAllowance];
  const had = cuts.get(pc);
  if (had && had.from.every((x, i) => x === from[i])) return had;
  const lines = { from, seam: pc.outline.points(), cut: cutLine(pc) };
  cuts.set(pc, lines);
  return lines;
}

/** The nearest point of a closed line to q, when it is within `most`; else q itself. */
function onEdge(pts: P[], q: P, most: number): P {
  let best = q;
  let d = most;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const ab = sub(pts[(i + 1) % pts.length], a);
    const l2 = ab.x * ab.x + ab.y * ab.y;
    const t = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / l2)) : 0;
    const c = add(a, mul(ab, t));
    if (len(sub(q, c)) < d) {
      d = len(sub(q, c));
      best = c;
    }
  }
  return best;
}

/** How far along a ray from a point of the stitching line it first meets the cutting line, within `most`. */
function rayToCut(cut: P[], at: P, u: P, most: number): number | undefined {
  let best: number | undefined;
  for (let i = 0; i < cut.length; i++) {
    const a = cut[i];
    const e = sub(cut[(i + 1) % cut.length], a);
    const den = u.x * e.y - u.y * e.x;
    if (Math.abs(den) < 1e-9) continue;
    const w = sub(a, at);
    const t = (w.x * e.y - w.y * e.x) / den;
    const s = (w.x * u.y - w.y * u.x) / den;
    if (t > 1e-6 && t <= most && s >= 0 && s <= 1 && (best === undefined || t < best)) best = t;
  }
  return best;
}

function distToSeg(q: P, a: P, b: P): number {
  const ab = sub(b, a);
  const l2 = ab.x * ab.x + ab.y * ab.y;
  const t = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / l2)) : 0;
  return len(sub(q, add(a, mul(ab, t))));
}

export function insidePolygon(q: P, pts: P[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

interface EdgeLabel {
  at: P;
  text: string;
  rotate: number; // degrees, clockwise
  /** The edge it names, so a label moved to make room stays beside it. */
  edge: P[];
}

const fmt = (v: number) => (Math.round(v * 10) / 10).toString();

/** Seam names written along the inside of each edge, with the allowance cut beyond it. */
export function edgeLabels(pc: Piece): EdgeLabel[] {
  const front = /front/i.test(pc.name);
  const names: Record<string, string> = {
    // A peplum sewn to a lowered bodice's lower edge joins it below the waist (pretend tester DM walk, Nov 19).
    waist: pc.meta.sewnTo === 'hem' ? 'PEPLUM SEAM' : 'WAIST',
    hem: (pc.meta.hemLabel as string | undefined) ?? 'HEM',
    side: 'SIDE SEAM',
    shoulder: 'SHOULDER',
    neck: 'NECKLINE',
    armhole: 'ARMHOLE',
    centre: (pc.meta.centreLabel as string | undefined) ?? (front ? 'CENTRE FRONT SEAM' : 'CENTRE BACK SEAM'),
    fold: (pc.meta.foldLabel as string | undefined) ?? (/gusset/i.test(pc.name) ? 'CENTRE' : front ? 'CENTRE FRONT' : 'CENTRE BACK'),
    facing: 'NEATEN THIS EDGE',
    flounce: 'FLOUNCE SEAM',
    tier: 'TIER SEAM',
    panel: 'PANEL SEAM',
    godet: 'GODET SEAM',
    'pocket-side': 'SIDE SEAM',
    'pocket-edge': 'POCKET OPENING',
    'pocket-waist': 'WAIST',
    leg: 'LEG OPENING',
    // Seams a tester sews that went unlabelled, with their allowance only in the title block, which can differ (the
    // vest's chest seam is 1 cm, the block said 1.5; pretend tester DM walk, Nov 19).
    princess: 'PRINCESS SEAM',
    crotch: 'CROTCH SEAM',
    inseam: 'INSIDE LEG SEAM',
    yoke: pc.meta.chestPart ? 'CHEST SEAM' : 'YOKE SEAM',
    // A jacket's front edge; a hoodie's kangaroo pocket tags its openings the same way.
    opening: /pocket/i.test(pc.name) ? 'POCKET OPENING' : 'FRONT EDGE',
    lapel: 'FRONT EDGE',
    lining: pc.kind === 'lining' ? 'FACING SEAM' : 'LINING SEAM',
    'sleeve-front': 'SLEEVE SEAM',
    'sleeve-back': 'SLEEVE SEAM',
  };
  // The gusset is too small for seam names; its shape says which end is which.
  if (pc.meta.lingerie === 'gusset') return [];
  const { pts, tags } = pc.outline.taggedPoints(24);
  // Longest unbroken run of each seam name. Edges with different tags but one name run on as one: the trouser pocket
  // facing printed SIDE SEAM twice, on the side seam and on the part of it the pocket bag shares (DM walk, Nov 19).
  const nameOf = (tag: string) => names[tag] ?? tag;
  const runs = new Map<string, [number, number, number, string]>(); // name -> [first edge, last edge, length, tag]
  let i = 0;
  while (i < tags.length) {
    let j = i;
    let l = 0;
    while (j < tags.length && nameOf(tags[j]) === nameOf(tags[i])) {
      l += len(sub(pts[j + 1], pts[j]));
      j++;
    }
    const prev = runs.get(nameOf(tags[i]));
    if (!prev || prev[2] < l) runs.set(nameOf(tags[i]), [i, j - 1, l, tags[i]]);
    i = j;
  }
  const out: EdgeLabel[] = [];
  for (const [, [a, b, l, tag]] of runs) {
    if (!names[tag] || l < 6) continue;
    // Centre lines carry the grain or fold arrow at their middle, so their label sits further along.
    const target = l * (tag === 'fold' || tag === 'centre' ? 0.18 : 0.5);
    let acc = 0;
    for (let k = a; k <= b; k++) {
      const seg = len(sub(pts[k + 1], pts[k]));
      if (acc + seg < target && k < b) {
        acc += seg;
        continue;
      }
      const mid = lerp(pts[k], pts[k + 1], seg ? (target - acc) / seg : 0);
      // Direction along the edge here, smoothed over the neighbouring points without crossing a corner.
      const u = unit(sub(pts[Math.min(k + 2, b + 1)], pts[Math.max(k - 1, a)]));
      let n = p(-u.y, u.x);
      if (!insidePolygon(add(mid, mul(n, 0.6)), pts)) n = mul(n, -1);
      let rotate = (Math.atan2(u.y, u.x) * 180) / Math.PI;
      if (rotate > 90) rotate -= 180;
      if (rotate <= -90) rotate += 180;
      const here = tags[k];
      const sa = here === 'fold' || here === 'facing' ? 0 : (pc.allowances[here] ?? pc.seamAllowance);
      // A lining bagged to the hem is sewn nearer its edge than it is cut, for the jump hem, so it says where to sew.
      const sew = here === 'hem' ? (pc.meta.hemSewCm as number | undefined) : undefined;
      out.push({ edge: pts.slice(a, b + 2), at: add(mid, mul(n, 1.1)), text: sew ? `${names[tag]} · SEW ${fmt(sew)} CM FROM THE EDGE` : sa ? `${names[tag]} · ${fmt(sa)} CM ALLOWANCE` : names[tag], rotate });
      break;
    }
  }
  return out;
}
