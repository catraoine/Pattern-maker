// A trim band's picture, one repeat along it (trimBands.ts): drawn on a canvas for Front and All round to lay along the
// band's place on the garment. Lower edge at the bottom of the canvas. Its top and bottom rows are left clear, so a
// surface that reads past the band's edges (a texture clamped at its edge) shows nothing there.
import { BAND_ROWS, type BandKind, bandDepth } from '../engine/trimBands';

/** Pixels to a cm on the tile. */
const PX = 64;
/** How long one repeat is, along the band, in cm. */
export const BAND_REPEAT = 4;

/** The band's picture: one repeat along it, its full depth up it, with a clear row above and below. */
export function bandTile(kind: BandKind): HTMLCanvasElement {
  const depth = bandDepth(kind);
  const w = BAND_REPEAT * PX;
  const h = Math.round(depth * PX) + 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;
  let y = h - 1;
  for (const row of BAND_ROWS[kind].rows) {
    const rh = row.cm * PX;
    const top = y - rh;
    if (row.kind === 'open') openThreads(g, w, top, rh);
    else stitchRow(g, w, top, rh);
    y = top;
  }
  return c;
}

/** The drawn threads between the rows: left as the cloth (no dark fill, which read as a grey stripe), with the threads
 *  left in bundles. */
function openThreads(g: CanvasRenderingContext2D, w: number, top: number, h: number) {
  // A bundle of threads every 2.5 mm, gathered by the hemstitch at each side.
  const step = 0.25 * PX;
  for (let x = step / 2; x < w; x += step) {
    g.strokeStyle = 'rgba(236, 230, 216, 0.75)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x - 1.5, top);
    g.lineTo(x, top + h / 2);
    g.lineTo(x - 1.5, top + h);
    g.stroke();
  }
}

/** A row of hemstitch: close slanted bars of white thread, each a little rounded, over a fine line along the row. */
function stitchRow(g: CanvasRenderingContext2D, w: number, top: number, h: number) {
  const step = 0.25 * PX;
  for (let x = 0; x < w + step; x += step) {
    g.fillStyle = 'rgba(252, 251, 246, 0.97)';
    g.strokeStyle = 'rgba(150, 140, 125, 0.55)';
    g.lineWidth = 1;
    g.beginPath();
    const lean = h * 0.18;
    const bw = step * 0.62;
    g.moveTo(x, top + h);
    g.lineTo(x + lean, top);
    g.lineTo(x + lean + bw, top);
    g.lineTo(x + bw, top + h);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.strokeStyle = 'rgba(252, 251, 246, 0.9)';
  g.lineWidth = 2;
  for (const yy of [top + 1, top + h - 1]) {
    g.beginPath();
    g.moveTo(0, yy);
    g.lineTo(w, yy);
    g.stroke();
  }
}

/** The band photographed: Cat's own white linen sheet's hemstitch (Oct 30 clips), straightened and cut to one repeat,
 *  the linen around it and the open strip between the rows taken out so the garment's cloth shows, its stitches made
 *  white over a faint shadow. How long one repeat is along the band, in cm. */
const BAND_PHOTOS: Partial<Record<BandKind, { href: string; repeat: number }>> = { hemstitch: { href: 'bands/hemstitch.png', repeat: 6.16 } };

/** The band's photo, where it has one: All round shows it from the photo (Cat picked B "Your sheet", Dec 6) and draws
 *  it only for a band with none. */
export const bandPhoto = (kind: BandKind) => BAND_PHOTOS[kind];
