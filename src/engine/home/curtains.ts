// Pleated curtains and sheers drafted to the buyer's own window, made for the shapes a shop can't serve: a pointed or
// raked top, a sloped attic window, a straight top as the easy case (Product: Build the home collection, Dec 5 2026).
// It began as cut_plan.py for a friend's clipped-gable window and gives the same numbers for one slope.
//
// The window's top is a line of heights from the floor, read across the window from one end. A pleat sits every
// `spacing` cm along it, each hung from the top line where it sits, so on a slope every pleat is a different length.
// The fabric is cut flat with a shaped top: the cloth folded into each pleat keeps that pleat's height, and the face
// between two pleats rises or falls with the slope. Then the top is faced and pleated. All numbers in cm.

/** One point on the window's top line: `x` across from where the line starts, `h` up from the floor to where the
 * curtain hangs (the track, batten or ceiling line). */
type TopPoint = { x: number; h: number };

type CurtainMake = {
  /** Finished distance between pleats, measured across (not along the slope). */
  spacing: number;
  /** Flat fabric for each cm of finished curtain: 2.5 is a full sheer, 2 a lighter one. */
  fullness: number;
  /** Drop lost to the track's carrier or the batten. */
  hardware: number;
  /** Gap left above the floor. */
  floorGap: number;
  /** Double hem allowance. */
  hem: number;
  /** Extra length for linen to settle, trimmed when it has hung a week or two. */
  settle: number;
  /** Seam allowance at the top for the shaped facing. */
  topSa: number;
  /** Usable fabric width, selvedges off. */
  fabricWidth: number;
};

/** A linen-look sheer pleated every 10 cm at 2.5 times fullness on 140 cm fabric: the friend's window plan. */
export const CURTAIN_DEFAULT: CurtainMake = { spacing: 10, fullness: 2.5, hardware: 3, floorGap: 1, hem: 20, settle: 5, topSa: 2, fabricWidth: 140 };

type Pleat = {
  /** Numbered from where the top line starts. */
  n: number;
  /** Across from where the top line starts. */
  x: number;
  /** Height of the top line at this pleat. */
  anchor: number;
  /** Finished length, top line to hem. */
  drop: number;
  /** Cut length of the cloth in this pleat, allowances in. */
  cut: number;
};

/** A point on the flat cutting line: `across` the flat fabric from the panel's far edge, `height` of the cut top above
 * the raw hem edge. */
type CutPoint = { across: number; height: number; note: string };

type CurtainPlan = {
  pleats: Pleat[];
  /** Cloth hidden in each pleat. */
  fold: number;
  cuttingLine: CutPoint[];
  /** Flat width of the panel before side hems. */
  flatWidth: number;
  /** Fabric widths in the panel, each cut to the tallest point it holds. */
  drops: { from: number; to: number; length: number }[];
  /** Metres to buy for this panel, before any pattern repeat or spare. */
  metres: number;
  /** Where each join between fabric widths falls, and whether it lands hidden inside a pleat's fold. */
  seams: { across: number; inFold: boolean }[];
};

/** Height of the top line at `x`, read straight between its points (and level past either end). */
export function topAt(top: TopPoint[], x: number): number {
  if (x <= top[0].x) return top[0].h;
  for (let i = 1; i < top.length; i++) {
    const a = top[i - 1], b = top[i];
    if (x <= b.x) return b.x === a.x ? b.h : a.h + ((b.h - a.h) * (x - a.x)) / (b.x - a.x);
  }
  return top[top.length - 1].h;
}

/** One slope of a pointed or raked window, as measured from the floor: `run` across the slope, `rise` from its low
 * end to its high end, `high` from the floor to the high end. Read from the high corner outward, as the pleats are
 * numbered (numbering from the low end gave mirror-image drops in the first plan). */
export function slope(run: number, rise: number, high: number): TopPoint[] {
  return [{ x: 0, h: high }, { x: run, h: high - rise }];
}

/** A join needs this much fold either side of it to hide a French seam. */
const SEAM_IN_FOLD = 1;

export function planCurtain(top: TopPoint[], make: CurtainMake = CURTAIN_DEFAULT): CurtainPlan {
  if (top.length < 2) throw new Error('The top line needs at least two points');
  for (let i = 1; i < top.length; i++) if (top[i].x < top[i - 1].x) throw new Error('The top line must run one way across the window');
  const start = top[0].x, span = top[top.length - 1].x - start;
  const fold = make.spacing * (make.fullness - 1);
  if (span < make.spacing) throw new Error('The window is narrower than one pleat');
  const cutAt = (x: number) => topAt(top, start + x) - make.hardware - make.floorGap + make.topSa + make.hem + make.settle;
  const pleats: Pleat[] = [];
  for (let n = 1; n * make.spacing <= span + 1e-9; n++) {
    const x = n * make.spacing;
    const anchor = topAt(top, start + x);
    const drop = anchor - make.hardware - make.floorGap;
    pleats.push({ n, x, anchor, drop, cut: cutAt(x) });
  }
  // Laid flat from the far end back towards where the top line starts, as the friend's plan reads it. Both edges are
  // cut to the top line's own height there, and any width left past the last pleat stays as a flat face, so the panel
  // covers the whole window. (cut_plan.py cut the near edge at the first pleat's height, short on a slope, and left
  // that last bit off; fixed here Dec 5.)
  const leftover = span - pleats.length * make.spacing;
  const cuttingLine: CutPoint[] = [{ across: 0, height: cutAt(span), note: 'far edge' }];
  const folds: [number, number][] = [];
  let across = leftover;
  const back = [...pleats].reverse();
  back.forEach((pl, k) => {
    cuttingLine.push({ across, height: pl.cut, note: `P${pl.n} fold starts` });
    folds.push([across, across + fold]);
    across += fold;
    cuttingLine.push({ across, height: pl.cut, note: `P${pl.n} fold ends` });
    if (k + 1 < back.length) across += make.spacing;
  });
  const flatWidth = across + make.spacing;
  cuttingLine.push({ across: flatWidth, height: cutAt(0), note: 'near edge' });

  const tallestIn = (from: number, to: number) => {
    let h = cutHeight(cuttingLine, from);
    for (const c of cuttingLine) if (c.across > from && c.across < to) h = Math.max(h, c.height);
    return Math.max(h, cutHeight(cuttingLine, to));
  };
  const drops: CurtainPlan['drops'] = [];
  for (let from = 0; from < flatWidth - 1e-9; from += make.fabricWidth) {
    const to = Math.min(from + make.fabricWidth, flatWidth);
    drops.push({ from, to, length: tallestIn(from, to) });
  }
  const seams = drops.slice(1).map((d) => ({ across: d.from, inFold: folds.some(([a, b]) => d.from >= a + SEAM_IN_FOLD && d.from <= b - SEAM_IN_FOLD) }));
  const metres = drops.reduce((s, d) => s + d.length, 0) / 100;
  return { pleats, fold, cuttingLine, flatWidth, drops, metres, seams };
}

/** Height of the cutting line at `across`, read straight between its points. */
function cutHeight(line: CutPoint[], across: number): number {
  return topAt(line.map((c) => ({ x: c.across, h: c.height })), across);
}

/** The pointed window's width check: both slopes' runs and the flat top together should come within 1 cm of the
 * whole width, or one of the numbers was misread. Returns how far out it is. */
export function widthCheck(width: number, leftRun: number, flatTop: number, rightRun: number): { off: number; ok: boolean } {
  const off = width - (leftRun + flatTop + rightRun);
  return { off, ok: Math.abs(off) <= 1 };
}
