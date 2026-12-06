// The close-up drawings in colour by side (Cat picked B, Dec 5): the right side of the fabric in a tint of the garment's
// own colour, the wrong side pale, the lining a soft sage, and the stitching in thread red. The colour says which side
// faces up, the question a beginner's sewing step hangs on, as sewing books do. Shared by the screen and the PDF.
import type { Side } from './diagrams';

/** The drawing's ground cloth, what both sides are mixed toward. */
const CALICO = '#efe6d2';
/** The wrong side: the pale cloth the drawings had before, so it reads as "the back of it" next to the colour. */
const WRONG = '#f6f2ea';
const LINING = '#c9d1cb';
/** With no fabric picked, or a print, a warm stone in place of the garment's colour. */
const STONE = '#c9b38a';
/** Stitching, so "sew here" stands apart from the black outlines. */
export const STITCH = '#a4412a';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
/** `t` of a and the rest of b. */
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return toHex(x.map((v, i) => v * t + y[i] * (1 - t)));
};
/** How light a colour looks, 0 (black) to 1 (white). */
export const lightness = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const isHex = (c: string | undefined): c is string => !!c && /^#[0-9a-f]{6}$/i.test(c);

/**
 * The fills for each side, for a garment in `colour`. A dark cloth (chocolate) is lifted well toward the calico so the
 * ink lines and small capitals still read on it; a near-white one (ivory) is taken halfway to stone, so its right side
 * still stands apart from the pale wrong side. Anything between (blush) keeps its own colour.
 */
export function sideFills(colour?: string): Record<Side, string> {
  const base = isHex(colour) ? colour : STONE;
  const tint = mix(base, CALICO, lightness(base) < 0.2 ? 0.3 : 0.55);
  const right = lightness(tint) > 0.86 ? mix(tint, STONE, 0.5) : tint;
  return { right, wrong: WRONG, lining: LINING };
}
