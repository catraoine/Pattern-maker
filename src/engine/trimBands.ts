// Embroidery and trim bands (Cat, Dec 6: "the embroidery panels can be a feature on the lower half of sleeves"): a
// band of embroidery or trim placed on the garment, shown in Front, in All round and on the pattern pieces, with where
// to place it when cutting. The first one is the hemstitch band on Cat's white linen sheet: two rows of white hemstitch
// with the drawn threads open between them, a few cm above the sheet's own hem. A sleeve cut with its hem on the
// sheet's hem carries the band at the same height above the sleeve's hem, so the sheet's finished edge is the sleeve's.
// Coordinates are a piece's own: cm, y running down, so a sleeve's hem is its lowest edge.
import type { P } from './geometry';

/** The kinds of band. Hemstitch: two rows of white hemstitch with the drawn threads open between them. */
export type BandKind = 'hemstitch';

/** Where on the garment the band goes. Sleeves first; more places follow once the sleeve is fit-tested. */
export type BandPlace = 'sleeve';

/** A band on the garment: what it is, where it goes and how far above that piece's hem its lower edge sits, in cm. */
export interface TrimBand {
  kind: BandKind;
  place: BandPlace;
  /** From the piece's finished hem up to the band's lower edge, in cm. */
  above: number;
  /** The fabric's own finished edge is the hem (a sheet's hem, a selvedge): the piece is cut with its hem line on it,
   *  so it takes no hem allowance and needs no hemming. */
  onEdge?: boolean;
}

/** Each kind's rows, from its lower edge up, in cm: stitch rows and the open strip between them. */
export const BAND_ROWS: Record<BandKind, { label: string; rows: { kind: 'stitch' | 'open'; cm: number }[] }> = {
  hemstitch: { label: 'Hemstitch band', rows: [{ kind: 'stitch', cm: 0.7 }, { kind: 'open', cm: 0.9 }, { kind: 'stitch', cm: 0.7 }] },
};

/** How deep a band is, lower edge to upper, in cm. */
export const bandDepth = (kind: BandKind) => BAND_ROWS[kind].rows.reduce((s, r) => s + r.cm, 0);

/** The band as first placed: the hemstitch on the lower half of the sleeves, 2.5 cm above the hem, the sheet's hem on
 *  the sleeve's hem. */
export const DEFAULT_BAND: TrimBand = { kind: 'hemstitch', place: 'sleeve', above: 2.5, onEdge: true };

/**
 * A piece's hem line, read from its outline: for each x across the piece, the lowest point of the outline there. The
 * outline's points are sampled into `bins` across its width (a sleeve's hem runs across it, nearly level).
 */
export function hemLine(outline: P[], binCm = 4): (x: number) => number {
  const xs = outline.map((q) => q.x);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  // Bins wider than the points along the hem are apart, so each takes a point on the hem, not one above it.
  const bins = Math.max(2, Math.round((x1 - x0) / binCm));
  const w = (x1 - x0) / bins || 1;
  const low = new Array<number>(bins).fill(-Infinity);
  for (const q of outline) {
    const b = Math.min(bins - 1, Math.max(0, Math.floor((q.x - x0) / w)));
    low[b] = Math.max(low[b], q.y);
  }
  // Bins no outline point fell in take their neighbours' (a long straight hem has points only at its ends).
  for (let b = 0; b < bins; b++) {
    if (low[b] > -Infinity) continue;
    let l = b - 1;
    while (l >= 0 && low[l] === -Infinity) l--;
    let r = b + 1;
    while (r < bins && low[r] === -Infinity) r++;
    low[b] = l >= 0 && r < bins ? low[l] + ((low[r] - low[l]) * (b - l)) / (r - l) : l >= 0 ? low[l] : low[r];
  }
  return (x: number) => {
    const f = Math.min(bins - 1, Math.max(0, (x - x0) / w - 0.5));
    const b = Math.floor(f);
    const t = f - b;
    return low[b] + (low[Math.min(bins - 1, b + 1)] - low[b]) * t;
  };
}

/** The band's lower and upper edges on a piece, as lines across it parallel to its hem, inside the outline. */
function bandLines(outline: P[], band: TrimBand, steps = 24): { lower: P[]; upper: P[] } {
  const hem = hemLine(outline);
  const xs = outline.map((q) => q.x);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const line = (up: number) => {
    const pts: P[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      pts.push({ x, y: hem(x) - up });
    }
    // Tested a little above itself: a band set right on the hem lies on the outline's edge, and a point on an edge
    // reads as outside it, so every mark was dropped.
    return pts.filter((q) => inside(outline, { x: q.x, y: q.y - 0.3 }));
  };
  return { lower: line(band.above), upper: line(band.above + bandDepth(band.kind)) };
}

function inside(poly: P[], q: P): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/**
 * A sleeve piece with its band marked for cutting: a fine line along each edge of the band, labelled, so the band can be
 * lined up with them on the fabric. On a finished edge (a sheet's hem) the hem line is that edge: the piece takes no hem
 * allowance (left to the draft: `hemAllowance` 0) and its hem says so.
 */
export function markBand<T extends { name: string; outline: { points(): P[] }; allowances?: { hem?: number }; balance?: { pts: P[]; label: string }[]; meta?: Record<string, unknown> }>(pc: T, band: TrimBand): T {
  // (A lantern's hem is on its bottom piece.)
  if (pc.name !== 'Sleeve' && pc.name !== 'Sleeve bottom') return pc;
  const { lower, upper } = bandLines(pc.outline.points(), band);
  if (lower.length < 2 || upper.length < 2) return pc;
  // Only a hem that really takes no allowance goes on the finished edge: a gathered sleeve's hem is sewn to its band and
  // a flutter's is narrow-hemmed, so they keep theirs and are not cut on the edge.
  const onEdge = band.onEdge && !pc.allowances?.hem;
  // Said on the hem line itself, in place of HEM: as a label of its own it was pushed off the hem by the tiling marks
  // and printed inside the band, with the grain arrow running into it (FM walk, Dec 8).
  const meta = onEdge ? { meta: { ...pc.meta, hemLabel: FINISHED_EDGE } } : {};
  return { ...pc, ...meta, balance: [...(pc.balance ?? []), { pts: upper, label: 'BAND TOP' }, { pts: lower, label: 'BAND BOTTOM' }] };
}

/** What the hem of a sleeve cut on the fabric's finished edge is called on the pattern. */
export const FINISHED_EDGE = 'HEM ON THE FABRIC’S FINISHED EDGE';
