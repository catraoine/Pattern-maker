// Lantern sleeves (from a slash-and-spread drawing of bishop, bell and lantern sleeves, Dec 7 2026; every option on the
// sheet was asked for). The straight sleeve is cut across at the lantern line, halfway between the underarm and the
// hem. The top is slashed from that line up to the crown and spread, as a bell is, so the crown keeps its length and
// its ease; the bottom is the same seam turned over, narrowing to a hem close round the arm. Sewn together, the sleeve
// swells to the seam and stands out round the arm like a paper lantern. Soft and full come from Sleeve fullness.
// Kept apart from sleeve.ts, which drafts the top and calls this for the bottom.
import { P, Path, add, len, mul, p, sub, unit } from './geometry';
import type { Piece } from './piece';
import type { SleeveFullness, SleeveLength } from './sleeve';

/** Where the lantern seam lies, as a share of the way from the underarm to the hem. */
export const LANTERN_AT = 0.5;

/** Round the sleeve at the lantern seam, as a share of the bicep, by fullness. */
const LANTERN_SPREAD: Record<SleeveFullness, number> = { soft: 1.5, full: 2 };

/** The lantern seam's round, for a bicep `w` wide. */
export const lanternRound = (fullness: SleeveFullness | undefined, w: number) => w * LANTERN_SPREAD[fullness ?? 'soft'];

/** The lantern's hem round: close to the arm, as a straight sleeve narrows, but always wide enough for the hand to pass,
 *  since it has no opening. */
export const lanternHem = (length: SleeveLength, w: number, wrist: number, hand: number) =>
  length === 'long' ? Math.max(wrist + 6, hand + 2) : length === 'three_quarter' ? Math.max(w * 0.8, hand + 2) : w * 0.9;

/** The lantern's bottom piece. `edge` is the top's lower edge as spread, from the front underseam to the back; `Y` the
 *  lantern line before spreading; `L` the sleeve's length; `hem` round its hem. The bottom's top edge is the top's edge
 *  turned over the lantern line, so the two sew edge to edge, notch to notch at `mid`. */
export function lanternBottom(edge: P[], Y: number, L: number, hem: number, mid: P, s: { seamAllowance: number; hemAllowance: number }): Piece {
  const top = edge.map((q) => p(q.x, 2 * Y - q.y));
  const F = top[0];
  const B = top[top.length - 1];
  // Centred so the two underseams come out the same length, and sew together.
  let lo = Math.min(F.x, B.x);
  let hi = Math.max(F.x, B.x);
  for (let k = 0; k < 30; k++) {
    const mx = (lo + hi) / 2;
    if (len(sub(p(mx + hem / 2, L), F)) > len(sub(p(mx - hem / 2, L), B))) lo = mx;
    else hi = mx;
  }
  const mx = (lo + hi) / 2;
  const Hf = p(mx + hem / 2, L);
  const Hb = p(mx - hem / 2, L);
  // The hem leaves each underseam square, so it runs on smoothly round the sewn sleeve.
  const dF = unit(sub(Hf, F));
  const dB = unit(sub(Hb, B));
  const span = len(sub(Hf, Hb));
  const outline = new Path(F);
  top.slice(1).forEach((q) => outline.line(q, 'lantern'));
  outline
    .line(Hb, 'sleeve-back')
    .curve(add(Hb, mul(p(-dB.y, dB.x), -span * 0.3)), add(Hf, mul(p(dF.y, -dF.x), -span * 0.3)), Hf, 'hem')
    .line(F, 'sleeve-front');
  outline.closed = true;
  const cut = 'Cut 2 (1 pair)';
  const at = Y + (L - Y) * 0.45;
  return {
    name: 'Sleeve bottom',
    outline,
    lines: [],
    grain: [p(mx, Y + 3), p(mx, L - 3)],
    notches: [[p(mid.x, 2 * Y - mid.y), p(0, -1)]],
    balance: [],
    labels: [
      { at: p(mx, at), text: 'SLEEVE BOTTOM', size: 1.2 },
      { at: p(mx, at + 2), text: cut, size: 0.9 },
    ],
    cut,
    seamAllowance: s.seamAllowance,
    allowances: { hem: s.hemAllowance },
    meta: { lantern: 'bottom' },
  };
}
