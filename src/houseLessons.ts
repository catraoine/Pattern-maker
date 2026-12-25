// Learning in the house (Cat, Dec 25 2026: "I want the app and house to be a fountain of fun ways to learn about
// tailoring, styling, all of it"; her 4E on the Learning in the house sheet). Three small things in the rooms the app
// already has: each room's paper tag holds a deck of notes and shows the next one each visit, the hidden things in the
// room drawings each teach one true craft line when tapped, and everything found is kept in a notebook in the house.
// Owner view only until the Jan 25 fit gate has passed (her 5A), so round 2 testers see the rooms as they are.
//
// Every line is checked against its source (an extension service guide, a sewing machine maker, a museum record or a
// cutting teacher) and said as a tip, never a rule. No line names a part of the app it isn't true of.
import { ownerViewOn } from './ownerView';

export type RoomId = 'measure' | 'style' | 'print' | 'sew';

export interface Lesson {
  id: string;
  title: string;
  line: string;
  /** Where the line was checked (Cat's Learning in the house standard, Dec 25: real sources only, cited). A line
   *  without one doesn't go in: lines still waiting for a source are kept in project files, not here. */
  source: string;
}

/** Each room's deck. The room's own note (RoomNote.tsx) still opens first; these follow, one more each visit. */
const DECKS: Record<RoomId, Lesson[]> = {
  measure: [
  ],
  style: [
    { id: 's-bias', title: 'Why bias swings', line: 'Cut at 45 degrees to the grain, woven cloth gives and drapes. That is why a bias slip skims the body and swings as you walk.', source: 'https://artsandculture.google.com/asset/dress/LgGF9bHigZGO5w' },
    { id: 's-shoulder', title: 'Where the shoulder sits', line: 'A sleeve set on the shoulder bone looks sharp and tailored. Drop the seam below it and the whole piece relaxes.', source: 'https://jolynneshane.com/understanding-shoulder-seams.html' },
  ],
  print: [
    { id: 'p-notch', title: 'Small snips', line: 'Notches show which edges meet. Snip them a few millimetres into the seam allowance, never as far as the stitching line.', source: 'https://www.bernina.com/bernina/media/BNZ/Projects/Notches-and-marking.pdf' },
    { id: 'p-grain', title: 'Measure the arrow', line: 'Lay the grain line parallel to the selvedge. Measure from both ends of the arrow to the edge, and the two numbers should match.', source: 'https://www.uen.org/cte/facs_cabinet/downloads/ClothingII/S3O1Mini-PatternLayoutLessonPlan.pdf' },
    { id: 'p-nap', title: 'Cloth with a direction', line: 'Velvet, corduroy and one-way prints change in the light with their direction. Cut every piece facing the same way.', source: 'https://simplicity.com/content/downloads/Understanding%20Cutting%20Layouts.pdf' },
    { id: 'p-fold', title: 'On the fold', line: 'A piece placed on the fold is cut through the doubled cloth with its edge on the fold, so it opens out whole, with no seam.', source: 'https://www.fortbendisd.com/cms/lib/TX01917858/Centricity/Domain/4040/Understanding%20a%20Sewing%20Pattern.pdf' },
    { id: 'p-weights', title: 'Weights, not pins', line: 'Tins or pattern weights hold paper flat without lifting the cloth, so slippery fabric doesn’t creep as you cut.', source: 'https://www.asg.org/pattern-weights/' },
    { id: 'p-scissors', title: 'Paper first', line: 'Cut the paper pieces out before they go on the cloth, so paper never dulls the blades you cut cloth with.', source: 'https://www.bernina.com/bernina/media/BNZ/Projects/Cutting-and-pinning.pdf' },
    { id: 'p-layout', title: 'Lay it all out first', line: 'Place every piece on the cloth before you cut any of them, so you know it all fits.', source: 'https://www.bernina.com/bernina/media/BNZ/Projects/Cutting-and-pinning.pdf' },
  ],
  sew: [
    { id: 'w-press', title: 'Press as you go', line: 'Press every seam before another seam crosses it. Half of a neat finish happens at the ironing board.', source: 'https://extension.oregonstate.edu/sites/default/files/documents/4-h320-14.pdf' },
    { id: 'w-lift', title: 'Press, don’t iron', line: 'Lift the iron and set it down rather than sliding it, so the cloth doesn’t stretch out of shape.', source: 'https://pubs.nmsu.edu/_c/C309/' },
    { id: 'w-understitch', title: 'Understitching', line: 'Stitch the facing to its seam allowance close to the seam. The facing then rolls inside and never peeks out.', source: 'https://tillyandthebuttons.com/blogs/sewing/how-to-understitch' },
    { id: 'w-stay', title: 'Stay stitching', line: 'A line of stitching just inside a curved neckline stops it stretching while you handle it.', source: 'https://extension.oregonstate.edu/sites/default/files/documents/4-h320-12.pdf' },
    { id: 'w-clip', title: 'Clip and notch', line: 'Clip into inward curves and cut little wedges from outward ones, so the seam lies flat once it is turned.', source: 'https://www.seamwork.com/articles/clipping-and-notching' },
    { id: 'w-grade', title: 'Grade the layers', line: 'Trim the layers inside a collar or facing to different widths, so no hard ridge shows through on the right side.', source: 'https://texas4-h.tamu.edu/wp-content/uploads/fashion_duds_to_dazzle_resource_simple_seaming_techniques.pdf' },
    { id: 'w-sleeve', title: 'Ease the sleeve head', line: 'A sleeve head is a little longer than its armhole. Two rows of long stitches ease it in round, with no tucks.', source: 'https://pubs.nmsu.edu/_c/C211/index.html' },
    { id: 'w-dart', title: 'Tie off a dart', line: 'At a dart’s point, knot the threads instead of stitching back, so the point melts into the cloth.', source: 'https://tillyandthebuttons.com/blogs/sewing/stitching-darts' },
    { id: 'w-ham', title: 'Press curves on a curve', line: 'Press darts and curved seams over a rolled towel or a tailor’s ham, so they keep their shape.', source: 'https://tillyandthebuttons.com/blogs/sewing/how-to-make-tailors-hams-and-sausages' },
    { id: 'w-slow', title: 'Slow at the corners', line: 'At a corner, stop with the needle down, lift the foot and turn the cloth. The point stays sharp.', source: 'https://manuals.bernette.com/b08/en/4708592651.html' },
  ],
};

/** The hidden things in the room drawings (RoomSecrets.tsx) and the one line each teaches when tapped. */
export const THING_LINES: Record<string, Lesson> = {
  dress: { id: 't-dress', title: 'The pink dress', line: 'Hang a bias-cut dress for a day before you hem it. The cloth drops, and the hem evens out once it has.', source: 'https://pubs.nmsu.edu/_c/C314/' },
  pin: { id: 't-pin', title: 'The pincushion', line: 'Glass-headed pins can stay in under a warm iron. Plastic heads melt.', source: 'https://madamsew.com/products/200-pcs-glass-head-pins' },
  machine: { id: 't-machine', title: 'The sewing machine', line: 'Fit the needle to the cloth. A ballpoint pushes between a knit’s loops instead of cutting them, which stops skipped stitches.', source: 'https://janome.com/blog/what-you-need-to-know-about-needles-ball-point' },
};

/** A source's site, as the card names it: "Checked against pubs.nmsu.edu". */
export const sourceSite = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/** Learning in the house is open only in the owner view until the fit gate has passed (Cat's 5A, Dec 25). */
export const lessonsOn = ownerViewOn;

const SEEN = 'maison-trace-lesson-visit';
const AT = 'maison-trace-lesson-at';

/** The lesson a room's tag shows when it is opened on this visit, or undefined for the room's own note. Call it when the
 *  tag is opened, never sooner, so a visit that never opens the tag skips no note. The first opening ever shows the
 *  room's own note; each later visit's first opening moves one along the deck, and once round, the room's note comes
 *  back before it starts again. Moves once a visit, not once a tap, so the card stays the same while you're in. */
export function lessonFor(room: RoomId): Lesson | undefined {
  if (!lessonsOn) return undefined;
  const deck = DECKS[room];
  try {
    const at: Record<string, number> = JSON.parse(localStorage.getItem(AT) || '{}');
    const seen: string[] = JSON.parse(sessionStorage.getItem(SEEN) || '[]');
    if (!seen.includes(room)) {
      // -1 is the room's own note; a room never visited has no entry and starts there.
      at[room] = room in at ? ((at[room] + 2) % (deck.length + 1)) - 1 : -1;
      localStorage.setItem(AT, JSON.stringify(at));
      sessionStorage.setItem(SEEN, JSON.stringify([...seen, room]));
    }
    return at[room] >= 0 ? deck[at[room]] : undefined;
  } catch {
    // Storage blocked: the room's own note, as before.
    return undefined;
  }
}

// The notebook: what you've found in the house, kept on this device.
const BOOK = 'maison-trace-notebook';

type Found = { lessons: string[]; words: string[] };

export function notebook(): Found {
  try {
    const b = JSON.parse(localStorage.getItem(BOOK) || '{}');
    return { lessons: Array.isArray(b.lessons) ? b.lessons : [], words: Array.isArray(b.words) ? b.words : [] };
  } catch {
    return { lessons: [], words: [] };
  }
}

/** Keeps a found note, thing or word in the notebook. Does nothing outside the owner view, so testers' devices hold
 *  nothing new. */
export function keep(kind: keyof Found, id: string) {
  if (!lessonsOn) return;
  const b = notebook();
  if (b[kind].includes(id)) return;
  b[kind].push(id);
  try {
    localStorage.setItem(BOOK, JSON.stringify(b));
  } catch {
    // Storage blocked: it just isn't kept.
  }
}

/** Every lesson there is to find, in the order the notebook lists them: the rooms in journey order, then the things. */
export const ALL_LESSONS: Lesson[] = [...DECKS.measure, ...DECKS.style, ...DECKS.print, ...DECKS.sew, ...Object.values(THING_LINES)];
