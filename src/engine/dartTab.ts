// Words beside a dart's tab on the screen's Pattern view. A dart that opens into a seam (the Blush Shift's French dart)
// is cut with its tab: the seam runs out to a point past the side, so the dart, folded down, lies flat inside the seam.
// Drawn bare, the point read as a spike past the side seam and a fault (tools walk TW23, Dec 29); Fit checked it is the
// right shape. The printed pattern is left as it is: a cutter knows the shape, and tester pieces print unchanged.
import { P, len, sub } from './geometry';
import { insidePolygon } from './marks';
import type { Piece } from './piece';

/** Two short lines, to fit between the grain line and the seam. */
export const DART_TAB_WORDS = ['DART TAB', 'FOLDS INTO THE SEAM'];
/** The words' size, in cm: a small label's. */
export const DART_TAB_SIZE = 0.7;

/** Where the words' first line goes on the piece (its middle, upright), beside each dart whose tab stands out past its seam. */
export function dartTabWords(pc: Piece): P[] {
  const { pts, tags } = pc.outline.taggedPoints();
  const n = pts.length;
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    // A seam, the dart's two points (the first leg's end, the tab's point), then the seam again at the other leg's end.
    const [a, b, c] = [(i + 1) % n, (i + 2) % n, (i + 3) % n];
    if (tags[i] !== 'side' || tags[a] !== 'dart' || tags[b] !== 'dart' || tags[c] === 'dart') continue;
    const tip = pts[b];
    const lower = pts[a].y > pts[c].y ? pts[a] : pts[c];
    // Only a tab that stands out: its point lies outside the piece once the tab is cut off along the two legs' ends.
    const without = pts.filter((_, k) => k !== b);
    if (insidePolygon(tip, without) || len(sub(tip, lower)) < 1) continue;
    // Just inside the piece, under the dart's lower leg, clear of the seam.
    out.push({ x: lower.x - Math.sign(tip.x - lower.x || 1) * 6, y: lower.y + 1.8 });
  }
  return out;
}
