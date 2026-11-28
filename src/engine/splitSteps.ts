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
}

const SPLITS: Split[] = [
  // The lining sewn to the neck and armholes is one job; closing the shoulders through it is another.
  { title: 'Line the neck and armholes', from: /^Sew the outer shoulders\b/, next: 'Close the shoulders' },
  // Joining the peplum and letting it hang is one job, hemming it another. Its gathering rows stay with the making.
  { title: 'Make the peplum', from: /^Hem it (with|narrowly)\b/, next: 'Hem the peplum', stays: /^Run two rows\b/, reword: [/^Hem it\b/, 'Hem the peplum'] },
];

/** The steps with each long one split in two where its second job begins. A step worded another way stays whole. */
export function splitLongSteps(steps: SewStep[]): SewStep[] {
  return steps.flatMap((st): SewStep[] => {
    const split = SPLITS.find((s) => s.title === st.title);
    if (!split) return [st];
    const lines = stepLines(st.text);
    const at = lines.findIndex((ln) => split.from.test(ln));
    if (at <= 0) return [st];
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
