// The last pass over a garment's steps, for a beginner reading them cold (fit week, Dec 8). Round 1 testers scored the
// steps 1 to 2 out of 5 for a beginner: sewing words used with no explanation, a pressing direction lost at the tail of
// a long sentence, a try-on asked for before the skirt was its real size. These run last, on the finished steps, so
// every rewrite that finds a step by its sentences still finds them as they were written.
import type { SewStep } from './instructions';
import { stepLines } from './stepLines';

// Each sewing word, the first time a garment's steps use it. Every line starts with "The", so Sewing mode shows it as a
// note beside the step and not as a job to tick.
type Word = RegExp | ((words: string) => boolean);
const uses = (word: Word, words: string) => (typeof word === 'function' ? word(words) : word.test(words));

const WORDS: [Word, string][] = [
  [/\bselvedges?\b/i, 'The selvedge is the firm woven edge down each side of the cloth.'],
  // (Not "bias binding" or "bias tape", which are things bought by that name.)
  [/\bbias\b(?! binding| tape)/i, 'The bias is the diagonal of the cloth, halfway between its lengthwise and crosswise threads, where it stretches most.'],
  [/\bstaystitch/i, 'The word staystitch means a row of ordinary stitching through one layer, just inside the seam allowance, that stops a curved edge stretching.'],
  [/\bbast(e|ed|ing)\b/i, 'The word baste means to sew with long, loose stitches, by hand or on the machine\'s longest stitch, to hold the layers until the real seam is sewn.'],
  [/\bunderstitch/i, 'The word understitch means to sew the lining or facing to the seam allowances, close beside the seam, so it rolls to the inside and stays out of sight.'],
  // (Not "ease the layers apart" or easing a strap through a channel, which are the everyday word.)
  [/\b(ease[sd]?|easing)\b(?! the layers apart| the shoulder strap)/i, 'The word ease means to fit a slightly longer edge to a shorter one with no tucks, by spreading the extra evenly along it.'],
  [/\bedge-stitch/i, 'The word edge-stitch means to sew very close to a fold or seam, about 2 mm from it.'],
  [/\btopstitch/i, 'The word topstitch means to sew from the right side, where the stitching will show.'],
  [/\bslip-stitch/i, 'The slip-stitch is a small hand stitch: the needle runs inside the fold, then picks up a thread or two of the layer beneath, so it barely shows.'],
  [/\bcatch-stitch/i, 'The catch-stitch is a hand stitch worked from left to right in small crosses, each taking a thread or two of the garment, so a hem holds but can still give.'],
  [/\b(tailor's )?ham\b/i, "The tailor's ham is a firm, rounded cushion for pressing curved seams and darts over, so they keep the body's shape."],
  [/\brouleau\b/i, 'The word rouleau means a narrow tube of bias cloth, sewn and turned right side out.'],
  [/\bthread chain\b/i, 'The thread chain is a short cord of looped thread, like a crochet chain, that links two layers loosely.'],
  // (Not a tailor's tack or a bar-tack, which are their own things. Written without a lookbehind, which old iPhones
  // cannot read: the whole app would fail to open there.)
  [(words) => [...words.matchAll(/(tailor's |bar[- ])?\btack(s|ed)?\b/gi)].some((m) => !m[1]), 'The word tack means a few small hand stitches on the spot, to hold one layer to another.'],
  [/\bsleeve board\b/i, 'The sleeve board is a small, narrow ironing board for pressing one seam open without creasing the cloth beside it; a tightly rolled towel does the same job.'],
  [/\bthread-trac(e[ds]?|ing)\b/i, 'The word thread-trace means to mark a line with a row of long hand stitches in a contrasting thread, pulled out once the sewing is done.'],
  [/\bbust point\b/i, 'The bust point is the mark on the pattern at the fullest point of the bust: darts point toward it, and a princess seam curves over it.'],
  [/\bbag(ged|ging)? the lining\b/i, 'The phrase "bag the lining" means to sew the lining to the garment round its edges, right sides together, and then turn the whole garment right side out through a gap.'],
  [/\broll line\b/i, 'The roll line is the line a collar or lapel folds back along when it is worn.'],
  [/\bbreak point\b/i, 'The break point is where the lapel starts to fold back, level with the top button.'],
  [/\bbar[- ]tack/i, 'The bar-tack is a short bar of close zigzag stitches, sewn back and forth on the spot, that strengthens a point of strain.'],
];

/** The steps with each sewing word explained in a note, once, after the sentence that first uses it. */
export function wordsExplained(steps: SewStep[]): SewStep[] {
  const left = [...WORDS];
  const take = (words: string) => {
    const found = left.filter(([word]) => uses(word, words));
    for (const f of found) left.splice(left.indexOf(f), 1);
    return found.map(([, note]) => note);
  };
  return steps.map((st) => {
    if (!left.some(([word]) => uses(word, st.title) || uses(word, st.text))) return st;
    // A word in the step's title is explained after the step's first sentence.
    const titled = take(st.title);
    const lines = stepLines(st.text).flatMap((ln, i) => [ln, ...(i ? [] : titled), ...take(ln)]);
    return { ...st, text: lines.join(' ') };
  });
}

const LINED_EDGES = ' The lining will cover these seams, so on a cloth that does not fray you can leave them as cut.';
const TRY_SKIRT = ' Try the skirt on now: this is the easiest moment to take it in or let it out at the sides.';

/** The steps with a dart's pressing direction in its own sentence, and a pleated skirt tried on once its pleats are in. */
export function saidPlainly(steps: SewStep[]): SewStep[] {
  // Before its pleats are folded a pleated skirt is far wider than the body, so a try-on at the side seams tells nothing.
  const pleats = steps.findIndex((s) => s.title === 'Fold and press the pleats');
  // A lined top or dress hides its seams, and the step still said to neaten them all (pretend tester FR walk, Dec 9).
  const lined = steps.some((s) => s.title === 'Make the lining');
  return steps.map((st, i) => {
    let text = st.text.replace(/, stitch (from [^,.]* to the point), and press it (down|toward the centre front)\./, (_, a: string, way: string) => `, and stitch ${a}. Press each bust dart ${way === 'down' ? 'down, toward the hem' : way}.`);
    // A lined dress has its shoulders still open at the side seams: they are pinned for the try-on. (This runs before
    // the long lining step is split, so the shoulders are found by their sentence as well as by their step.)
    if (steps.some((s, k) => k > i && (s.title === 'Close the shoulders' || /\bSew the outer shoulders\b/.test(s.text)))) text = text.replace(' Try the dress on now:', ' Pin the shoulders together and try the dress on now:');
    if (lined && st.title === 'Neaten the edges' && /\bshoulders?\b/.test(text) && !text.includes(LINED_EDGES)) text += LINED_EDGES;
    if (pleats >= 0 && i < pleats) text = text.replace(TRY_SKIRT, '');
    if (i === pleats && steps.some((s, k) => k < pleats && s.text.includes(TRY_SKIRT))) {
      // After the folds are basted and before they are pressed: a crease set with steam does not move.
      const tryOn = ' Close the zip and try the skirt on now, before you press: this is the moment to take it in or let it out, by folding every pleat a little deeper or shallower, each by the same amount.';
      const basted = /baste down each fold through all the layers\./;
      text = basted.test(text) ? text.replace(basted, (m) => m + tryOn) : text + tryOn;
    }
    return text === st.text ? st : { ...st, text };
  });
}

const ZIP_FOOT = 'An invisible zip foot for your sewing machine';

/** The shopping list with the invisible zip foot the zip step asks for: the step named it and the list did not, so a
 *  tester met it for the first time at the machine (cold tester walks, Dec 23). */
export function toolsListed(notions: string[], steps: SewStep[]): string[] {
  return steps.some((st) => /\binvisible zip foot\b/.test(st.text)) && !notions.some((n) => /zip foot/i.test(n)) ? [...notions, ZIP_FOOT] : notions;
}
