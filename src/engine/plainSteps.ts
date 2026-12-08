// The last pass over a garment's steps, for a beginner reading them cold (fit week, Dec 8). Round 1 testers scored the
// steps 1 to 2 out of 5 for a beginner: sewing words used with no explanation, a pressing direction lost at the tail of
// a long sentence, a try-on asked for before the skirt was its real size. These run last, on the finished steps, so
// every rewrite that finds a step by its sentences still finds them as they were written.
import type { SewStep } from './instructions';
import { stepLines } from './stepLines';

// Each sewing word, the first time a garment's steps use it. Every line starts with "The", so Sewing mode shows it as a
// note beside the step and not as a job to tick.
const WORDS: [RegExp, string][] = [
  [/\bselvedges?\b/i, 'The selvedge is the firm woven edge down each side of the cloth.'],
  [/\bstaystitch/i, 'The word staystitch means a row of ordinary stitching through one layer, just inside the seam allowance, that stops a curved edge stretching.'],
  [/\bbast(e|ed|ing)\b/i, 'The word baste means to sew with long, loose stitches, by hand or on the machine\'s longest stitch, to hold the layers until the real seam is sewn.'],
  [/\bunderstitch/i, 'The word understitch means to sew the lining or facing to the seam allowances, close beside the seam, so it rolls to the inside and stays out of sight.'],
  [/\b(ease[sd]?|easing)\b/i, 'The word ease means to fit a slightly longer edge to a shorter one with no tucks, by spreading the extra evenly along it.'],
  [/\bedge-stitch/i, 'The word edge-stitch means to sew very close to a fold or seam, about 2 mm from it.'],
  [/\btopstitch/i, 'The word topstitch means to sew from the right side, where the stitching will show.'],
  [/\bslip-stitch/i, 'The slip-stitch is a small hand stitch: the needle runs inside the fold, then picks up a thread or two of the layer beneath, so it barely shows.'],
  [/\bbar-tack/i, 'The bar-tack is a short bar of close zigzag stitches, sewn back and forth on the spot, that strengthens a point of strain.'],
];

/** The steps with each sewing word explained in a note, once, after the sentence that first uses it. */
export function wordsExplained(steps: SewStep[]): SewStep[] {
  const left = [...WORDS];
  return steps.map((st) => {
    if (!left.some(([word]) => word.test(st.text))) return st;
    const lines = stepLines(st.text).flatMap((ln) => {
      const found = left.filter(([word]) => word.test(ln));
      for (const f of found) left.splice(left.indexOf(f), 1);
      return [ln, ...found.map(([, note]) => note)];
    });
    return { ...st, text: lines.join(' ') };
  });
}

const TRY_SKIRT = ' Try the skirt on now: this is the easiest moment to take it in or let it out at the sides.';

/** The steps with a dart's pressing direction in its own sentence, and a pleated skirt tried on once its pleats are in. */
export function saidPlainly(steps: SewStep[]): SewStep[] {
  // Before its pleats are folded a pleated skirt is far wider than the body, so a try-on at the side seams tells nothing.
  const pleats = steps.findIndex((s) => s.title === 'Fold and press the pleats');
  return steps.map((st, i) => {
    let text = st.text.replace(/, stitch (from [^,.]* to the point), and press it (down|toward the centre front)\./, (_, a: string, way: string) => `, and stitch ${a}. Press each bust dart ${way === 'down' ? 'down, toward the hem' : way}.`);
    if (pleats >= 0 && i < pleats) text = text.replace(TRY_SKIRT, '');
    if (i === pleats && steps.some((s, k) => k < pleats && s.text.includes(TRY_SKIRT))) text += ' Pin the waist closed and try the skirt on now, before the pleats are stitched: this is the moment to take it in or let it out, by folding every pleat a little deeper or shallower, each by the same amount.';
    return text === st.text ? st : { ...st, text };
  });
}
