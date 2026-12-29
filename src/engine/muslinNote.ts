// Sewing a toile in muslin (calico in the UK) first. The booklets are written for the look's own cloth (wool
// steamed at 150°C, a sheer cut between tissue paper and sewn in French seams, a peplum on horsehair braid), while
// the fit testers are asked to sew in muslin (pretend tester DM walk, Nov 19; Cat, Nov 20: "Add sewing in calico",
// called muslin first since that is the North American word, with calico beside it). One line says what changes.

import type { SewingGuide } from './instructions';
import { isNote, stepLines } from './stepLines';

/** The things the steps ask for that a muslin toile can leave out, each with what to do in its place. */
const SKIPS: [RegExp, string][] = [
  [/tissue paper/i, 'the tissue paper (muslin does not slip, so cut it as the cutting step says, without the paper)'],
  [/French seam/i, 'the French seams (sew plain seams and zigzag the edges)'],
  // Halves, not lengths: 0.5 cm and 0.5 cm read 1/4 + 1/4 in on a 3/8 in allowance in an inch booklet (DO walk, Nov 20).
  [/horsehair braid/i, 'the horsehair braid, so you need none (turn the hem allowance up by half, then again, and stitch: muslin holds its shape)'],
  // Where a step presses through a damp cloth (the skirt's pleats), the note says what to do instead (DQ walk, Nov 20).
  [/press cloth/i, 'the press cloth (press the muslin directly, with steam)'],
  [/Microtex/i, 'the fine needle (a universal 80/12 is right)'],
];

/** What a tester may leave out of a muslin or sew as written, as she likes: none of it changes the fit (Cat, Nov 20:
 *  "can we make it optional? Like either way is good for testing"). Read off the step titles, so only what the booklet
 *  has. A whole lining is named by its own steps; a pocket's lining is part of the pocket. */
const OPTIONAL: [RegExp, string][] = [
  [/^(Make|Bag|Hem|Finish) the lining|^Line the/i, 'the lining (stitch round the neck and armholes on the seam line, press the allowance under along the stitching, and turn the hem up)'],
  [/welt pocket/i, 'the welt pockets (chalk where they go)'],
  [/rouleau loops|buttons and loops/i, 'the rouleau loops and buttons (pin the back closed, centre back on centre back)'],
  [/belt loops/i, 'the belt loops'],
];

/** The same, found in the steps' words rather than their titles: the interfacing and the zip (DO walk, Nov 20: the
 *  muslin line said nothing of either, so a tester could not tell whether to buy them). */
const OPTIONAL_WORDS: [RegExp, string][] = [
  // Each named only where the steps use it: the skirt and trouser were told to leave out stay tape they never had, and
  // the trouser's one button to "pin the fronts closed" (DQ walk, Nov 20).
  [/interfacing/i, 'the interfacing'],
  [/stay tape/i, 'the stay tape'],
  [/\bzip\b/i, 'the zip (pin or baste the opening closed along its stitching line to try it on)'],
  [/buttonholes/i, 'the buttonholes and buttons (pin the fronts closed, centre front on centre front)'],
  [/buttonhole\b(?!s)/i, 'the buttonhole and button (pin the opening closed where it buttons)'],
];

/** How far from the cut edge a plain seam is sewn, where the steps give only the two rows of a French seam: the two
 *  rows added up (0.9 and 0.6 on a 1.5 cm allowance). A tester told to "sew plain seams" had no width to sew them at
 *  (tools walk, Dec 29). Nothing where the steps don't give both rows. */
function plainSeam(texts: string[]): string | undefined {
  const all = texts.join(' ');
  const first = all.match(/sew ([\d.]+) cm from the cut edges/i);
  const second = all.match(/sew ([\d.]+) cm from the fold/i);
  if (!first || !second) return undefined;
  return `${Math.round((Number(first[1]) + Number(second[1])) * 10) / 10} cm`;
}
const withWidth = (words: string, width: string | undefined) => (width ? words.replace('sew plain seams', `sew plain seams ${width} from the cut edge`) : words);

/** "the zip (pin it closed)" as what is left out and what to do in its place. */
const pair = (w: string) => w.match(/^(.*?)(?: \((.*)\))?$/)!.slice(1) as [string, string | undefined];

const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);

/** The muslin line for the booklet's fabric notes, or nothing when the fabric is muslin already. */
export function muslinLine(guide: SewingGuide, fabricLines: string[], isMuslin: boolean): string[] {
  if (isMuslin) return [];
  const all = [...fabricLines, ...guide.steps.map((st) => st.text)].join(' ');
  const width = plainSeam(guide.steps.map((st) => st.text));
  const skips = SKIPS.filter(([re]) => re.test(all)).map(([, words]) => withWidth(words, width));
  // One sentence for each thing left out: as one sentence with five brackets it was a run-on bullet on Cut it (tools
  // walk, Dec 29).
  const list = skips.map((w, i) => {
    const [what, how] = pair(w);
    return ` ${i ? 'Leave out' : 'In muslin, leave out'} ${what}${how ? `: ${how}` : ''}.`;
  }).join('');
  const titles = guide.steps.map((st) => st.title);
  const steps = guide.steps.map((st) => st.text).join(' ');
  const words = OPTIONAL_WORDS.filter(([re]) => re.test(steps)).map(([, w]) => w);
  // Buttonholes, plural, say it all: the vest's "buttonhole twist" is not a second buttonhole.
  const buttons = words.filter((w) => w.startsWith('the buttonhole')).slice(1);
  const may = [...OPTIONAL.filter(([re]) => titles.some((t) => re.test(t))).map(([, w]) => w), ...words.filter((w) => !buttons.includes(w))];
  // Only where the steps say not to wash the cloth: the trouser's first step says wash it, and "even where the first
  // step says not to" read as a mistake there (DO walk, Nov 20).
  const unwashed = /\bnot (to )?wash\b|don't wash/i.test(all);
  // The steps say to try it on and take it in or let it out, while the fit testers are asked not to alter it, so the
  // fit report shows how the pattern itself fits (DU walk, Nov 21).
  const alter = steps.match(/take (it |them )?in or let (it |them )?out/i)?.[0].toLowerCase();
  return [
    `Sewing in muslin (calico): for a toile, a test garment sewn to check the fit, buy about the same length of muslin as the fabric above. Wash and dry the muslin first, as it shrinks${unwashed ? ' ("Do not wash it" is for the fabric above, not the muslin)' : ''}, and press it with a hot, steamy iron. The steps are written for the fabric above.${list} Sew everything else the same way, so the fit is the fit of the real one, with a long machine stitch so the seams unpick easily if the fit needs changing.${alter ? ` For the fit test, where a step says to ${alter}, try it on but leave the seams as they are, and note what you would change for your fit report.` : ''}${may.length ? ` If you like, you can also leave out ${and(may)}: either way is fine for the fit test.` : ''}`,
  ];
}

/** For a fit tester in Sewing mode, a line on each step the muslin note changes, said where it is needed: the cold
 *  tester walks (Dec 23) found the note read once on Cut it, then step 8 "take it in or let it out", the lining, zip
 *  and welt steps and the French seams all read as written for the real cloth, so testers would alter the toile or sew
 *  hours of work it doesn't need. The words are the muslin note's own. Nothing when the step is the same in muslin.
 *  `steps` is the whole list, in order: a thing that may be left out is explained on its first step, and its later
 *  steps only say to skip them. */
export function testerStepNote(step: { title: string; text: string }, steps: { title: string; text: string }[] = [step]): string | undefined {
  const says: string[] = [];
  // A step that tells you to alter the fit, or to set the hem by eye, is tried on and left as drafted.
  const alter = step.text.match(/[^.]*(take (it |them )?in or let (it |them )?out|unpick)[^.]*/i)?.[0];
  if (alter) says.push(`For your fit test, try it on but leave the ${/pleat/i.test(alter) ? 'pleats as they are marked' : 'seams as they are'}, and note what you would change in your fit form.`);
  else if (/to your shoes|check the length/i.test(step.text)) says.push("For your fit test, turn the hem up on the pattern's hem line, so your photos show the length as drafted.");
  // A lining step that is also a zip step ("Finish the lining at the zip") is the lining's: it was told to leave out
  // the zip, on a step with no zip to put in (tools walk, Dec 29).
  const optionalFor = (title: string) => OPTIONAL.find(([re]) => re.test(title)) ?? (/\bzip\b/i.test(title) ? OPTIONAL_WORDS.find(([re]) => re.source === '\\bzip\\b') : undefined);
  const optional = optionalFor(step.title);
  // What the step says to do, without the notes that only explain: "The lining will cover these seams" and "The word
  // understitch means to sew the lining or facing..." put the lining line on steps with no lining in them.
  const doing = stepLines(step.text).filter((ln) => !isNote(ln)).join(' ');
  if (optional) {
    const [what, how] = pair(optional[1]);
    const first = steps.find((st) => optionalFor(st.title) === optional) ?? step;
    const zipToo = optional !== optionalFor('zip') && /\bzip\b/i.test(step.title) && steps.some((st) => /\bzip\b/i.test(st.title) && st !== step);
    if (first !== step) says.push(`If you left out ${what}${zipToo ? ' or the zip' : ''} for your fit test, skip this step.`);
    else says.push(`For your fit test, you can leave out ${what}${how ? `: ${how}` : ''}. Either way is fine.`);
  // Only the garment's own lining: a pocket lining is part of the pocket, and is sewn in muslin too.
  } else if (!/pocket/i.test(step.title) && /\blining\b/i.test(doing.replace(/\bpocket linings?\b|\blining or pocketing\b/gi, ''))) says.push("If you're leaving out the lining for your fit test, skip the lining parts of this step.");
  // The neatening step of a lined garment says the lining will cover the seams, which is not so without one.
  else if (/\blining will cover\b/i.test(step.text)) says.push("If you're leaving out the lining for your fit test, nothing covers these seams, but a test garment's edges can stay as cut.");
  const width = plainSeam(steps.map((st) => st.text));
  for (const [re, words] of SKIPS) {
    if (!re.test(step.text)) continue;
    const [what, how] = pair(withWidth(words, width));
    // "For your fit test" like the other notes: three names for one thing (muslin, toile, fit test) read as three things (tools walk, Dec 29).
    says.push(`For your fit test, leave out ${what}${how ? `: ${how}` : ''}.`);
  }
  if (!says.length) return undefined;
  // "For your fit test" once: a step with two lines said it twice running.
  return says.map((s, i) => (i ? s.replace(/^For your fit test, /, '') : s)).map((s) => s[0].toUpperCase() + s.slice(1)).join(' ');
}
