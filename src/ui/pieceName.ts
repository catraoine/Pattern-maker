// A piece's name as Move points writes it inside the piece. At phone size the Dress block's "BODICE FRONT" ran wider than
// the piece and over the bodice back beside it (Cat, Dec 8, on a 360-wide screenshot): it is wrapped a word to a line,
// then made smaller, so it fits across the piece where it sits.
import type { P } from '../engine/geometry';

/** A mono letter's width with the label's 0.1em letter spacing, as a share of the font size. */
const EM = 0.72;

/** How wide the piece is across at height y, from its outline: the span between its leftmost and rightmost crossings. */
export function spanAt(pts: P[], y: number): number {
  const xs: number[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) xs.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
  });
  return xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : Infinity;
}

/** The name's lines and font size to fit `room` across (with a margin), from the usual size `size`: on one line if it
 *  fits, else a word to a line, shrunk to fit if it must be, but never below half the usual size. */
export function fitName(name: string, room: number, size: number): { lines: string[]; size: number } {
  const fit = room * 0.85;
  const width = (s: string, f: number) => s.length * f * EM;
  if (width(name, size) <= fit) return { lines: [name], size };
  const lines = name.split(/\s+/).filter(Boolean);
  const longest = Math.max(...lines.map((l) => l.length));
  return { lines, size: Math.max(size * 0.5, Math.min(size, fit / (longest * EM))) };
}
