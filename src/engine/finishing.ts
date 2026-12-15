// The pieces that finish a garment beyond its block: a printed waistband, lining and facings.
import { P, Path, add, intersect, len, lerp, mul, p, sub, unit, unlooped } from './geometry';
import { Piece } from './piece';
import { insidePolygon } from './marks';
import { BUTTON_CM, EXTENSION_CM } from './collar';
import { WAISTBAND_CM } from './skirt';
import type { SkirtDraft } from './skirt';
import { SLIP_FACING } from './slip';
import { waistFacings as topFacings } from './skirtWaist';

const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * The waistband as a printed piece, standing upright: the long edge on the right is sewn to the skirt,
 * the one on the left turns under inside, and it folds along the middle. It runs from centre back to
 * centre back, ending flush with the invisible zip, and is cut on the lengthwise grain so it won't stretch.
 */
/**
 * A low rise's band, cut curved (Fable check of the Look 02 skirt, Nov 11): an arc whose lower edge is the finished
 * waist sewn to the skirt and whose top edge is the shorter round of the body WAISTBAND_CM higher, so it lies on the
 * body's cone instead of standing off it at the top. Not folded: an outer band and its facing, each cut once. Drawn
 * along the y axis like the straight band, the lower (sewn) edge at x = 0 in the middle.
 */
function curvedBand(draft: SkirtDraft, sa: number): Piece {
  const W = WAISTBAND_CM;
  const L = draft.finishedWaist;
  const T = draft.bandTop!;
  const theta = (L - T) / W;
  const Ro = L / theta;
  const Ri = Ro - W;
  const backQ = draft.waistband.sideMark - sa;
  const at = (rad: number, s: number) => {
    const phi = s / rad - theta / 2;
    return p(Ro - rad * Math.cos(phi), rad * Math.sin(phi) + Ro * Math.sin(theta / 2));
  };
  const N = 48;
  const lower = Array.from({ length: N + 1 }, (_, i) => at(Ro, (L * i) / N));
  const upper = Array.from({ length: N + 1 }, (_, i) => at(Ri, (T * (N - i)) / N));
  const outline = new Path(lower[0]);
  for (const q of lower.slice(1)) outline.line(q, 'waist');
  outline.line(upper[0], 'end');
  for (const q of upper.slice(1)) outline.line(q, 'band');
  outline.line(lower[0], 'end');
  outline.closed = true;
  const marks = [backQ, L / 2, L - backQ];
  const notches: [P, P][] = marks.flatMap((y): [P, P][] => {
    const a = at(Ro, y);
    const b = at(Ri, (y * T) / L);
    const out = unit(sub(a, b));
    return [
      [a, out],
      [b, mul(out, -1)],
    ];
  });
  const mid = at(Ro - W / 2, L * 0.62);
  const tag = (s0: number, text: string) => ({ at: at(Ro - W * 0.75, s0), text, size: 0.55, rotate: 90 });
  // The interfacing is on the fabric line ("Self + interfacing"): said in the cut too, it read twice (pretend tester
  // DO walk, Nov 20).
  const cut = 'Cut 2 (band and facing)';
  return {
    name: 'Waistband',
    kind: 'waistband',
    outline,
    lines: [],
    // (The grain along the band at the centre front, where the band runs straight.)
    grain: [add(at(Ro - W / 2, L / 2), p(0, -4)), add(at(Ro - W / 2, L / 2), p(0, 4))],
    notches,
    labels: [
      { at: mid, text: 'WAISTBAND, CURVED', size: 0.8, rotate: 90 },
      { at: at(Ro - W / 2, L * 0.75), text: cut, size: 0.5, rotate: 90 },
      tag(L / 2 - 3, 'CENTRE FRONT'),
      tag(backQ + 2.6, 'SIDE SEAM'),
      tag(L - backQ - 2.6, 'SIDE SEAM'),
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: sa,
    allowances: {},
    meta: { finishedWidth: W, lengthCm: r1(L), topCm: r1(T), curved: true },
  };
}

/** Added to the interfacing on the list when a curved band, `edgeCm` along its longer edge before the seam allowances at
 *  its ends, is longer than most fusible interfacing is wide (90 cm, a little less between its selvedges): the band is
 *  cut as one long curve, so the 0.3 m bought can't cover it in one piece (tester pattern review, Nov 13). */
export const longBandInterfacing = (edgeCm: number): string => (edgeCm + 3 > 88 ? ' (if it is narrower than the band is long, cut the band\'s interfacing in two and butt the ends together at a side seam notch)' : '');

/** Whether the skirt's band is cut curved (a low rise), as two pieces: band and facing, not folded. */
export const curvedBandOf = (draft: SkirtDraft): boolean => !draft.elastic && !draft.wrap && !draft.buttons && !!draft.bandTop && draft.opening !== 'left_side';

export function waistbandPiece(draft: SkirtDraft, sa: number): Piece {
  const W = 2 * WAISTBAND_CM;
  const L = draft.finishedWaist;
  const backQ = draft.waistband.sideMark - sa;
  if (draft.elastic) return casingPiece(L, [[backQ, 'SIDE SEAM'], [L / 2, 'CENTRE FRONT'], [L - backQ, 'SIDE SEAM']], sa);
  if (draft.wrap?.ties) return wrapBand(draft.finishedWaist, draft.wrap.frontWaist, sa);
  if (draft.buttons) return buttonBand(draft, sa);
  if (curvedBandOf(draft)) return curvedBand(draft, sa);
  const outline = new Path(p(0, 0)).line(p(W, 0), 'end').line(p(W, L), 'waist').line(p(0, L), 'end').line(p(0, 0), 'band');
  outline.closed = true;
  const marks = [backQ, L / 2, L - backQ];
  const notches: [P, P][] = marks.flatMap((y): [P, P][] => [
    [p(W, y), p(1, 0)],
    [p(0, y), p(-1, 0)],
  ]);
  // Hook and eye positions, on the outer half at each end, just clear of the zip.
  const cross = (at: P) => [new Path(add(at, p(-0.4, 0))).line(add(at, p(0.4, 0))), new Path(add(at, p(0, -0.4))).line(add(at, p(0, 0.4)))];
  const hook = p(W * 0.75, 1.2);
  const eye = p(W * 0.75, L - 1.2);
  const tag = (at: P, text: string) => ({ at, text, size: 0.55, rotate: 90 });
  const cut = 'Cut 1';
  return {
    name: 'Waistband',
    kind: 'waistband',
    outline,
    lines: [...cross(hook), ...cross(eye)],
    grain: [p(W * 0.25, 5.5), p(W * 0.25, Math.max(10, backQ - 4))],
    notches,
    balance: [{ pts: [p(W / 2, 0), p(W / 2, L)], label: 'FOLD LINE' }],
    labels: [
      // Name between the centre front and the second side seam; seam marks along the inner edge.
      { at: p(W * 0.62, (L / 2 + L - backQ) / 2), text: 'WAISTBAND', size: 1.0, rotate: 90 },
      { at: p(W * 0.5, (L / 2 + L - backQ) / 2), text: cut, size: 0.6, rotate: 90 },
      tag(p(W * 0.2, L / 2 - 3), 'CENTRE FRONT'),
      tag(p(W * 0.2, backQ + 2.6), 'SIDE SEAM'),
      tag(p(W * 0.2, L - backQ - 2.6), 'SIDE SEAM'),
      tag(add(hook, p(-0.9, 1.8)), 'HOOK'),
      tag(add(eye, p(-0.9, -1.4)), 'EYE'),
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: sa,
    allowances: {},
    meta: { finishedWidth: WAISTBAND_CM, lengthCm: r1(L) },
  };
}

/**
 * A button front's waistband: from one front edge round to the other, so it runs on across both
 * extensions. A buttonhole on the end that laps on top, a button at the other end's centre front.
 */
function buttonBand(draft: SkirtDraft, sa: number): Piece {
  const W = 2 * WAISTBAND_CM;
  const L = draft.finishedWaist + 2 * EXTENSION_CM;
  const frontQ = draft.waistband.sideMark - sa - EXTENSION_CM;
  const backQ = draft.finishedWaist / 2 - frontQ;
  const outline = new Path(p(0, 0)).line(p(W, 0), 'end').line(p(W, L), 'waist').line(p(0, L), 'end').line(p(0, 0), 'band');
  outline.closed = true;
  const marks: [number, string][] = [
    [EXTENSION_CM, 'CENTRE FRONT'],
    [EXTENSION_CM + frontQ, 'SIDE SEAM'],
    [EXTENSION_CM + frontQ + backQ, 'CENTRE BACK'],
    [EXTENSION_CM + frontQ + 2 * backQ, 'SIDE SEAM'],
    [L - EXTENSION_CM, 'CENTRE FRONT'],
  ];
  const tag = (at: P, text: string) => ({ at, text, size: 0.55, rotate: 90 });
  const button = p(W * 0.75, L - EXTENSION_CM);
  const cut = 'Cut 1';
  return {
    name: 'Waistband',
    kind: 'waistband',
    outline,
    lines: [
      new Path(p(W * 0.75, EXTENSION_CM - 0.3)).line(p(W * 0.75, EXTENSION_CM + BUTTON_CM)),
      new Path(add(button, p(-0.4, 0))).line(add(button, p(0.4, 0))),
      new Path(add(button, p(0, -0.4))).line(add(button, p(0, 0.4))),
    ],
    grain: [p(W * 0.25, 5.5), p(W * 0.25, Math.max(10, frontQ - 2))],
    notches: marks.flatMap(([y]): [P, P][] => [
      [p(W, y), p(1, 0)],
      [p(0, y), p(-1, 0)],
    ]),
    balance: [{ pts: [p(W / 2, 0), p(W / 2, L)], label: 'FOLD LINE' }],
    labels: [
      { at: p(W * 0.62, L / 2 + backQ / 2), text: 'WAISTBAND', size: 1.0, rotate: 90 },
      { at: p(W * 0.5, L / 2 + backQ / 2), text: cut, size: 0.6, rotate: 90 },
      ...marks.slice(1, -1).map(([y, text]) => tag(p(W * 0.2, y - 3), text)),
      tag(p(W * 0.75 - 0.9, EXTENSION_CM + BUTTON_CM + 4.2), 'BUTTONHOLE'),
      tag(add(button, p(-0.9, -1.4)), 'BUTTON'),
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: sa,
    allowances: {},
    // Its two extensions run past the centre front, one each side of the opening: not sewn to the waist seam.
    meta: { finishedWidth: WAISTBAND_CM, lengthCm: r1(L), extensionCm: 2 * EXTENSION_CM },
  };
}

/**
 * A wrap skirt's waistband: once round the body and across the front again, from the top front's free
 * edge, over its own side seam, round the back, over the other side seam and across the under front to
 * its free edge. A tie goes in each end; the inner tie comes out through a buttonhole at the first side
 * seam mark.
 */
function wrapBand(waist: number, front: number, sa: number): Piece {
  const W = 2 * WAISTBAND_CM;
  const L = waist + front;
  const outline = new Path(p(0, 0)).line(p(W, 0), 'end').line(p(W, L), 'waist').line(p(0, L), 'end').line(p(0, 0), 'band');
  outline.closed = true;
  const marks: [number, string][] = [
    [front / 2, 'CENTRE FRONT'],
    [front, 'SIDE SEAM'],
    [L - front, 'SIDE SEAM'],
    [L - front / 2, 'CENTRE FRONT'],
  ];
  const tag = (at: P, text: string) => ({ at, text, size: 0.55, rotate: 90 });
  const cut = 'Cut 1';
  return {
    name: 'Waistband',
    kind: 'waistband',
    outline,
    lines: [new Path(p(W * 0.75, front - 1.4)).line(p(W * 0.75, front + 1.4))],
    grain: [p(W * 0.25, 5.5), p(W * 0.25, Math.max(10, front - 4))],
    notches: marks.flatMap(([y]): [P, P][] => [
      [p(W, y), p(1, 0)],
      [p(0, y), p(-1, 0)],
    ]),
    balance: [{ pts: [p(W / 2, 0), p(W / 2, L)], label: 'FOLD LINE' }],
    labels: [
      { at: p(W * 0.62, (L - front + L) / 2 - 6), text: 'WAISTBAND', size: 1.0, rotate: 90 },
      { at: p(W * 0.5, (L - front + L) / 2 - 6), text: cut, size: 0.6, rotate: 90 },
      ...marks.map(([y, text]) => tag(p(W * 0.2, y - 3), text)),
      tag(p(W * 0.2, 1.5), 'LONG TIE'),
      tag(p(W * 0.2, L - 7), 'SHORT TIE'),
      tag(p(W * 0.95, front + 2), 'TIE HOLE'),
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: sa,
    allowances: {},
    // The wrap's front waist runs on past the skirt's own waist to tie: not sewn to the waist seam.
    meta: { finishedWidth: WAISTBAND_CM, lengthCm: r1(L), extensionCm: r1(front) },
  };
}

/**
 * How a skirt's waist is finished: its waistband, ending at the zip in the centre back or, on a skirt
 * cut whole, in the left side seam; or for a bias slip, a narrow facing in place of a band.
 */
export function waistPieces(draft: SkirtDraft, sa: number): Piece[] {
  if (draft.faced) return waistFacings(draft);
  // A faced or high waist: facings traced from the skirt's own top, its darts closed (see skirtWaist.ts).
  if (draft.waistFinish) return topFacings(draft.pieces.slice(0, 2), draft.waistFinish === 'high');
  const band = waistbandPiece(draft, sa);
  if (draft.opening !== 'left_side') return [band];
  // From the left side seam round by the front: centre front, right side seam, centre back.
  const W = 2 * WAISTBAND_CM;
  const L = draft.finishedWaist;
  const backQ = draft.waistband.sideMark - sa;
  const frontQ = L / 2 - backQ;
  const marks = [frontQ, 2 * frontQ, 2 * frontQ + backQ];
  const tag = (y: number, text: string) => ({ at: p(W * 0.2, y), text, size: 0.55, rotate: 90 });
  return [
    {
      ...band,
      notches: marks.flatMap((y): [P, P][] => [
        [p(W, y), p(1, 0)],
        [p(0, y), p(-1, 0)],
      ]),
      labels: [
        ...band.labels.filter((l) => !['CENTRE FRONT', 'SIDE SEAM'].includes(l.text)),
        tag(frontQ - 3, 'CENTRE FRONT'),
        tag(2 * frontQ - 2.6, 'SIDE SEAM'),
        tag(2 * frontQ + backQ - 3, 'CENTRE BACK'),
      ],
      meta: { ...band.meta, opening: 'left_side' },
    },
  ];
}

/**
 * The slip's waist facings, front and back, each cut whole like the skirt and 5 cm deep. They are cut
 * on the straight grain and interfaced, so they hold the bias waist to its size.
 */
function waistFacings(draft: SkirtDraft): Piece[] {
  return draft.pieces.flatMap((pc) => {
    const name = /back/i.test(pc.name) ? 'Back waist facing' : 'Front waist facing';
    const f = facing(pc, 'waist', SLIP_FACING, name);
    if (!f) return [];
    const cut = 'Cut 1, straight grain';
    const mid = f.grain ? lerp(f.grain[0], f.grain[1], 0.5) : f.labels[0].at;
    return [
      {
        ...f,
        cut,
        grain: [add(mid, p(0, -1.6)), add(mid, p(0, 1.6))] as [P, P],
        labels: f.labels.map((l, i) => (i === 1 ? { ...l, text: cut } : l)),
        meta: { ...f.meta, straightGrain: true },
      },
    ];
  });
}

/**
 * The waistband of a pull-on elastic waist: a casing as long as the garment's waist, so it pulls on
 * over the hips, joined into a loop at the centre back and folded over the elastic. No interfacing:
 * it has to gather. `marks` are cm from the centre back end, with what each marks.
 */
export function casingPiece(length: number, marks: [number, string][], sa: number): Piece {
  const W = 2 * WAISTBAND_CM;
  const L = length;
  const outline = new Path(p(0, 0)).line(p(W, 0), 'end').line(p(W, L), 'waist').line(p(0, L), 'end').line(p(0, 0), 'band');
  outline.closed = true;
  const notches: [P, P][] = marks.flatMap(([y]): [P, P][] => [
    [p(W, y), p(1, 0)],
    [p(0, y), p(-1, 0)],
  ]);
  const tag = (at: P, text: string) => ({ at, text, size: 0.55, rotate: 90 });
  const cut = 'Cut 1';
  const mid = (marks[0][0] + marks[1][0]) / 2;
  return {
    name: 'Waistband',
    kind: 'waistband',
    outline,
    lines: [],
    grain: [p(W * 0.25, 5.5), p(W * 0.25, Math.max(10, marks[0][0] - 4))],
    notches,
    balance: [{ pts: [p(W / 2, 0), p(W / 2, L)], label: 'FOLD LINE' }],
    labels: [
      { at: p(W * 0.62, mid), text: 'WAISTBAND', size: 1.0, rotate: 90 },
      { at: p(W * 0.5, mid), text: cut, size: 0.6, rotate: 90 },
      ...marks.map(([y, t]) => tag(p(W * 0.2, y + 2.6), t)),
      tag(p(W * 0.75, 3.2), 'CENTRE BACK'),
      tag(p(W * 0.2, Math.min(mid + 9, L - 4)), 'ELASTIC CASING'),
    ],
    cut,
    seamAllowance: sa,
    allowances: {},
    meta: { finishedWidth: WAISTBAND_CM, lengthCm: r1(L), casing: true },
  };
}

/** Lining for a skirt, drafted 2.5 cm shorter so it never shows below the hem, with a narrow hem.
 * The darts are sewn as tucks, which gives the lining the ease to move over the skirt. */
export function liningPieces(lining: SkirtDraft): Piece[] {
  return lining.pieces.filter((pc) => !pc.kind).map((pc) => {
    const name = pc.name.replace(/^Skirt/, 'Lining');
    return {
      ...pc,
      name,
      kind: 'lining' as const,
      fabric: 'Lining',
      allowances: { ...pc.allowances, hem: Math.min(pc.allowances.hem ?? 2, 2) },
      labels: [
        ...pc.labels.map((l) => (l.text === pc.name.toUpperCase() ? { ...l, text: name.toUpperCase() } : l)),
        ...(pc.lines.length ? [{ at: add(pc.labels[0].at, p(0, -2.6)), text: 'SEW DARTS AS TUCKS', size: 0.6 }] : []),
      ],
      draft: undefined,
    };
  });
}

/** The longest unbroken run of edges carrying `tag`, as indices into a closed polyline's edges. */
function longestRun(tags: string[], tag: string): [number, number] | undefined {
  const n = tags.length;
  let best: [number, number] | undefined;
  for (let i = 0; i < n; i++) {
    if (tags[i] !== tag || tags[(i - 1 + n) % n] === tag) continue;
    let j = i;
    while (tags[(j + 1) % n] === tag && j - i < n) j++;
    if (!best || j - i > best[1] - best[0]) best = [i, j];
  }
  return best;
}

/**
 * A facing: a band following one edge of a piece (a neckline or armhole) inward by `width`, ending on
 * the seams either side, so it sews to the neighbouring facing the way the garment's seams sew. The
 * inner edge is neatened rather than seamed.
 */
export function facing(pc: Piece, tag: string, width: number, name: string): Piece | undefined {
  let { pts, tags } = pc.outline.taggedPoints(24);
  if (len(sub(pts[0], pts[pts.length - 1])) < 1e-6) pts = pts.slice(0, -1);
  // Drop zero-length edges, so every direction is defined.
  const P2: P[] = [];
  const T2: string[] = [];
  pts.forEach((q, i) => {
    if (len(sub(pts[(i + 1) % pts.length], q)) > 1e-6) {
      P2.push(q);
      T2.push(tags[i] ?? tags[tags.length - 1]);
    }
  });
  const n = P2.length;
  const run = longestRun(T2, tag);
  if (!run) return undefined;
  const [a, b] = run;
  const at = (i: number) => P2[((i % n) + n) % n];
  const edge: P[] = [];
  for (let i = a; i <= b + 1; i++) edge.push(at(i));
  const before = T2[(a - 1 + n) % n];
  const after = T2[(b + 1) % n];

  // Offset each point square to the edge, into the piece: to the left of the outline's direction when
  // it runs anticlockwise (positive area), to the right otherwise.
  let area = 0;
  for (let i = 0; i < n; i++) area += P2[i].x * at(i + 1).y - at(i + 1).x * P2[i].y;
  const side = area > 0 ? 1 : -1;
  const inner = edge.map((q, i) => {
    const t = unit(sub(edge[Math.min(i + 1, edge.length - 1)], edge[Math.max(i - 1, 0)]));
    return add(q, mul(p(-t.y * side, t.x * side), width));
  });
  // End the inner edge on the seams either side (the shoulder, the fold, the side seam).
  const snap = (end: P, next: P, from: P, along: P) => {
    const hit = intersect(end, unit(sub(end, next)), from, along);
    return hit && len(sub(hit, end)) < width ? hit : end;
  };
  const m = inner.length - 1;
  inner[0] = snap(inner[0], inner[1], edge[0], unit(sub(at(a - 1), at(a))));
  inner[m] = snap(inner[m], inner[m - 1], edge[m], unit(sub(at(b + 2), at(b + 1))));

  // Follow the garment's own seam (it may curve, like a side seam swinging out to the bust) for as far
  // as the band reaches, so the facings sew together exactly as the garment does.
  const walk = (from: number, dir: 1 | -1, dist: number): P[] => {
    const out: P[] = [];
    let acc = 0;
    for (let i = from, k = 0; k < n; i += dir, k++) {
      const q0 = at(i);
      const q1 = at(i + dir);
      const l = len(sub(q1, q0));
      if (acc + l >= dist) {
        out.push(lerp(q0, q1, l ? (dist - acc) / l : 0));
        break;
      }
      out.push(q1);
      acc += l;
    }
    return out;
  };
  const tail = walk(b + 1, 1, len(sub(inner[m], edge[m])));
  const head = walk(a, -1, len(sub(inner[0], edge[0])));
  inner[m] = tail[tail.length - 1];
  inner[0] = head[head.length - 1];

  // The band can't reach past the seams it ends on. Square to a top edge that slopes a little, the inner edge's
  // points near a seam that leans the other way (a high waist's side seam, swinging out above the waist) land
  // beyond it; those are left out, so the inner edge runs straight to its end on the seam instead of crossing it.
  // Where the edge has a small kink (a dart closed along it), the inner edge offset from it folds over itself in a
  // tiny loop, cut out too.
  const trimmed = inner.filter((q, i) => i === 0 || i === m || insidePolygon(q, P2));
  // A piece narrower than the band (a strap) would lose the whole inner edge to the trim; it keeps its own.
  const innerLine = unlooped(trimmed.length > 2 ? trimmed : inner);
  const outline = new Path(edge[0]);
  edge.slice(1).forEach((q) => outline.line(q, tag));
  tail.forEach((q) => outline.line(q, after));
  [...innerLine].reverse().slice(1).forEach((q) => outline.line(q, 'facing'));
  [...head].reverse().slice(1).forEach((q) => outline.line(q, before));
  outline.line(edge[0], before);
  outline.closed = true;

  // Name in the middle of the band, the grain arrow a quarter of the way along, clear of it.
  const along: number[] = [0];
  for (let i = 1; i < edge.length; i++) along.push(along[i - 1] + len(sub(edge[i], edge[i - 1])));
  const atShare = (f: number) => Math.max(1, Math.min(m - 1, along.findIndex((d) => d >= f * along[m])));
  // Keep the grain arrow away from a fold or centre seam end, where the fold marking goes.
  const fromCentre = before === 'fold' || before === 'centre';
  const mid = atShare(fromCentre ? 0.45 : 0.55);
  const centre = mul(add(edge[mid], inner[mid]), 0.5);
  const qi = atShare(fromCentre ? 0.88 : 0.15);
  const grainAt = mul(add(edge[qi], inner[qi]), 0.5);
  const t = unit(sub(edge[Math.min(mid + 1, m)], edge[Math.max(mid - 1, 0)]));
  let rotate = (Math.atan2(t.y, t.x) * 180) / Math.PI;
  if (rotate > 90) rotate -= 180;
  if (rotate <= -90) rotate += 180;
  const onFold = before === 'fold' || after === 'fold';
  const cut = onFold ? 'Cut 1 on fold' : 'Cut 2 (1 pair)';
  const foldAt = before === 'fold' ? [edge[0], inner[0]] : [edge[m], inner[m]];
  const near = (q: P) => edge.some((e, i) => i < m && distToSeg(q, e, edge[i + 1]) < 0.05);
  // Grain runs the same way as the garment piece's.
  const g = pc.grain ? unit(sub(pc.grain[1], pc.grain[0])) : p(0, 1);
  const gl = Math.min(4, width * 0.7);
  return {
    name,
    kind: 'facing',
    outline,
    lines: [],
    grain: [sub(grainAt, mul(g, gl / 2)), add(grainAt, mul(g, gl / 2))],
    fold: onFold ? ([foldAt[0], foldAt[1]].sort((u, v) => u.y - v.y) as [P, P]) : undefined,
    notches: pc.notches.filter(([q]) => near(q)),
    labels: [
      // Name above the middle of the band, the information line below it (see layout).
      { at: add(centre, mul(p(Math.sin((rotate * Math.PI) / 180), -Math.cos((rotate * Math.PI) / 180)), 0.4)), text: name.toUpperCase(), size: 0.65, rotate },
      { at: centre, text: cut, size: 0.5, rotate },
    ],
    cut,
    fabric: 'Self + interfacing',
    seamAllowance: pc.seamAllowance,
    allowances: { ...pc.allowances, facing: 0 },
    meta: {},
  };
}

function distToSeg(q: P, a: P, b: P): number {
  const ab = sub(b, a);
  const l2 = ab.x * ab.x + ab.y * ab.y;
  const t = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / l2)) : 0;
  return len(sub(q, add(a, mul(ab, t))));
}

/** Neck and armhole facings: 5 cm at the neck, 4 cm at the armholes. With sleeves, the neck facings
 * only; without the neck ones where a band collar or a button front's facings finish the neck. */
export function bodiceFacings(front: Piece, back: Piece, armholes = true, neck = true): Piece[] {
  return [
    ...(neck ? [facing(front, 'neck', 5, 'Front neck facing'), facing(back, 'neck', 5, 'Back neck facing')] : []),
    ...(armholes ? [facing(front, 'armhole', 4, 'Front armhole facing'), facing(back, 'armhole', 4, 'Back armhole facing')] : []),
  ].filter((pc): pc is Piece => !!pc);
}
