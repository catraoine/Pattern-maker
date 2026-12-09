// A step that does several jobs, split into steps that each do one (sewing instructions review, Nov 28). The split is
// made last, on the finished step, so every rewrite that finds a step by its title or its sentences still finds it whole.
import type { SewStep } from './instructions';
import { stepLines } from './stepLines';

interface Split {
  title: string;
  /** The sentence the new step starts at. */
  from: RegExp;
  /** The new step's title. */
  next: string;
  /** Sentences after `from` that stay with the first step. */
  stays?: RegExp;
  /** The new step's first words, where they pointed back at the step they were in. */
  reword?: [RegExp, string];
  /** The fewest sentences worth a step of their own (one, unless said). */
  min?: number;
}

const SPLITS: Split[] = [
  // The lining sewn to the neck and armholes is one job; closing the shoulders through it is another.
  { title: 'Line the neck and armholes', from: /^Sew the outer shoulders\b/, next: 'Close the shoulders' },
  // A wrap top lines its front edges in the same step, under its own title.
  { title: 'Line the front edges and armholes', from: /^Sew the outer shoulders\b/, next: 'Close the shoulders' },
  // Joining the peplum and letting it hang is one job, hemming it another. Its gathering rows stay with the making.
  { title: 'Make the peplum', from: /^Hem it (with|narrowly)\b/, next: 'Hem the peplum', stays: /^Run two rows\b/, reword: [/^Hem it\b/, 'Hem the peplum'] },
  // Trousers cut eight kinds of small piece after the legs: a list of its own to tick through.
  { title: 'Cut out', from: /^Cut the (fly facing|pocket facings|belt loop strip|two back welts)\b/, next: 'Cut the small pieces', min: 3 },
  // Making the belt loop strip is one job, pinning the loops round the waist another.
  { title: 'Make the belt loops', from: /^Pin the loops to\b/, next: 'Pin the belt loops on', reword: [/^Pin the loops to\b/, 'Pin the belt loops to'] },
];

/** The steps with each long one split in two where its second job begins. A step worded another way stays whole. */
export function splitLongSteps(steps: SewStep[]): SewStep[] {
  return steps.flatMap((st): SewStep[] => {
    const split = SPLITS.find((s) => s.title === st.title);
    if (!split) return [st];
    const lines = stepLines(st.text);
    const at = lines.findIndex((ln) => split.from.test(ln));
    if (at <= 0 || lines.length - at < (split.min ?? 1)) return [st];
    const tail = lines.slice(at);
    const first = [...lines.slice(0, at), ...tail.filter((ln) => split.stays?.test(ln))];
    const second = tail.filter((ln) => !split.stays?.test(ln));
    if (split.reword) second[0] = second[0].replace(split.reword[0], split.reword[1]);
    return [
      { ...st, text: first.join(' ') },
      { title: split.next, text: second.join(' ') },
    ];
  });
}

// How a French seam is sewn, as sheerTop.ts words it. A sheer top says it in six steps, and testers read the same four
// sentences each time: "set out the rules once at the start, then each step can be short" (peplum fit form, Dec 5).
const FRENCH_HOW = /With the pieces wrong sides together, sew ([\d.]+ cm) from the cut edges\. Trim the allowance to (0\.3 cm) from that stitching and press it to one side\. Fold the pieces right sides together along the stitching, so it sits right on the fold, and press\. Sew (0\.6 cm) from the fold, shutting the raw edges in: the finished seam is a narrow ridge on the inside\./;

/** The steps with the French seam spelled out in full the first time only: after that, one line with its numbers. */
export function frenchSaidOnce(steps: SewStep[]): SewStep[] {
  let said = false;
  return steps.map((st) => {
    if (!FRENCH_HOW.test(st.text)) return st;
    if (!said) {
      said = true;
      return st;
    }
    return { ...st, text: st.text.replace(FRENCH_HOW, 'Sew each one in two rows as before: $1 from the cut edges with wrong sides together, trim to $2, then $3 from the fold with right sides together.') };
  });
}
