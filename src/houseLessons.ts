// Learning in the house (Cat, Dec 25 2026: "I want the app and house to be a fountain of fun ways to learn about
// tailoring, styling, all of it"; her 4E on the Learning in the house sheet). Three small things in the rooms the app
// already has: each room's paper tag holds a deck of notes and shows the next one each visit, the hidden things in the
// room drawings each teach one true craft line when tapped, and everything found is kept in a notebook in the house.
// Owner view only until the Jan 25 fit gate has passed (her 5A), so round 2 testers see the rooms as they are.
//
// Every line is general sewing and styling knowledge that any good dressmaking book agrees on, said as a tip, never a
// rule. No line names a part of the app it isn't true of.
import { ownerViewOn } from './ownerView';

export type RoomId = 'measure' | 'style' | 'print' | 'sew';

export interface Lesson {
  id: string;
  title: string;
  line: string;
}

/** Each room's deck. The room's own note (RoomNote.tsx) still opens first; these follow, one more each visit. */
const DECKS: Record<RoomId, Lesson[]> = {
  measure: [
    { id: 'm-underwear', title: 'Dress for it', line: 'Measure over the underwear you will wear with the garment. A different bra can move the bust line by a few centimetres.' },
    { id: 'm-level', title: 'Keep it level', line: 'The tape sits snug and flat, level all the way round. Turn to a mirror to check it hasn’t dipped at the back.' },
    { id: 'm-string', title: 'Find your waist', line: 'Tie a ribbon round your middle and bend side to side. It settles at your natural waist, the place to measure.' },
    { id: 'm-breathe', title: 'Just breathe', line: 'Stand as you normally do and breathe out. A held-in waist makes a pattern that pulls the rest of the day.' },
    { id: 'm-hip', title: 'Lower than you think', line: 'Your hip is the fullest part below the waist, often lower than it feels. Slide the tape down until it reads the most.' },
    { id: 'm-ease', title: 'Body, not garment', line: 'Measure your body, not the size you want the garment to be. The room to move is added by the pattern, as ease.' },
    { id: 'm-twice', title: 'Measure twice', line: 'Take each measurement twice. If the two readings differ, take a third and keep the two that agree.' },
    { id: 'm-friend', title: 'A second pair of hands', line: 'A friend holding the tape gets the back and the shoulders right. Reaching round yourself twists the tape.' },
  ],
  style: [
    { id: 's-one-volume', title: 'One volume at a time', line: 'Big sleeves read best over a slim skirt or trouser, and a full skirt beside a close top. One full shape keeps the line clear.' },
    { id: 's-thirds', title: 'Thirds, not halves', line: 'A top that ends about a third or two thirds of the way down you usually looks more deliberate than one that cuts you in half.' },
    { id: 's-princess', title: 'A dart in disguise', line: 'A princess seam runs over the bust, so it does a dart’s shaping work while looking like a line of the design.' },
    { id: 's-bias', title: 'Why bias swings', line: 'Cut at 45 degrees to the grain, woven cloth gives and drapes. That is why a bias slip skims the body and swings as you walk.' },
    { id: 's-shoulder', title: 'Where the shoulder sits', line: 'A sleeve set on the shoulder bone looks sharp and tailored. Drop the seam below it and the whole piece relaxes.' },
    { id: 's-vent', title: 'Room to walk', line: 'A pencil skirt needs a slit or a vent to walk in. An A-line flares enough to stride without one.' },
    { id: 's-pleats', title: 'Three kinds of pleat', line: 'Knife pleats all turn one way, box pleats turn away from each other, and inverted pleats meet in the middle.' },
    { id: 's-one-colour', title: 'One long line', line: 'One colour from shoulder to hem reads as a single line, so the eye travels the length of you without a stop.' },
    { id: 's-waist', title: 'Mark the waist', line: 'A belt, a seam or a change of colour at the waist gives a loose piece a shape, and moves the eye to where you want it.' },
    { id: 's-weight', title: 'Weight decides the shape', line: 'The same design in crisp cotton stands away from the body, and in crêpe it falls against it. Choose the cloth with the shape.' },
  ],
  print: [
    { id: 'p-notch', title: 'Small snips', line: 'Notches show which edges meet. Snip them a few millimetres into the seam allowance, never as far as the stitching line.' },
    { id: 'p-grain', title: 'Measure the arrow', line: 'Lay the grain line parallel to the selvedge. Measure from both ends of the arrow to the edge, and the two numbers should match.' },
    { id: 'p-nap', title: 'Cloth with a direction', line: 'Velvet, corduroy and one-way prints change in the light with their direction. Cut every piece facing the same way.' },
    { id: 'p-fold', title: 'On the fold', line: 'A piece placed on the fold is cut through the doubled cloth with its edge on the fold, so it opens out whole, with no seam.' },
    { id: 'p-weights', title: 'Weights, not pins', line: 'Tins or pattern weights hold paper flat without lifting the cloth, so slippery fabric doesn’t creep as you cut.' },
    { id: 'p-mark', title: 'Mark before you unpin', line: 'Chalk the darts and dots onto the cloth while the paper is still on. Once it’s off, they are guesswork.' },
    { id: 'p-scissors', title: 'Keep the shears for cloth', line: 'Cut paper with other scissors. Paper dulls dressmaking shears fast, and dull blades chew the cloth.' },
    { id: 'p-layout', title: 'Lay it all out first', line: 'Place every piece on the cloth before you cut any of them, so you know it all fits.' },
  ],
  sew: [
    { id: 'w-press', title: 'Press as you go', line: 'Press every seam before another seam crosses it. Half of a neat finish happens at the ironing board.' },
    { id: 'w-lift', title: 'Press, don’t iron', line: 'Lift the iron and set it down rather than sliding it, so the cloth doesn’t stretch out of shape.' },
    { id: 'w-understitch', title: 'Understitching', line: 'Stitch the facing to its seam allowance close to the seam. The facing then rolls inside and never peeks out.' },
    { id: 'w-stay', title: 'Stay stitching', line: 'A line of stitching just inside a curved neckline stops it stretching while you handle it.' },
    { id: 'w-clip', title: 'Clip and notch', line: 'Clip into inward curves and cut little wedges from outward ones, so the seam lies flat once it is turned.' },
    { id: 'w-grade', title: 'Grade the layers', line: 'Trim the layers inside a collar or facing to different widths, so no hard ridge shows through on the right side.' },
    { id: 'w-sleeve', title: 'Ease the sleeve head', line: 'A sleeve head is a little longer than its armhole. Two rows of long stitches ease it in round, with no tucks.' },
    { id: 'w-dart', title: 'Tie off a dart', line: 'At a dart’s point, knot the threads instead of stitching back, so the point melts into the cloth.' },
    { id: 'w-ham', title: 'Press curves on a curve', line: 'Press darts and curved seams over a rolled towel or a tailor’s ham, so they keep their shape.' },
    { id: 'w-slow', title: 'Slow at the corners', line: 'At a corner, stop with the needle down, lift the foot and turn the cloth. The point stays sharp.' },
  ],
};

/** The hidden things in the room drawings (RoomSecrets.tsx) and the one line each teaches when tapped. */
export const THING_LINES: Record<string, Lesson> = {
  chair: { id: 't-chair', title: 'The chair', line: 'Sit down in your toile. A fit that’s fine standing can pull across the hips and back when you sit.' },
  dress: { id: 't-dress', title: 'The pink dress', line: 'Hang a bias-cut dress for a day before you hem it. The cloth drops, and the hem evens out once it has.' },
  window: { id: 't-window', title: 'The window', line: 'Match colours by the window. Shop light and lamplight can hide the difference between two blacks.' },
  pin: { id: 't-pin', title: 'The pincushion', line: 'Glass-headed pins can stay in under a warm iron. Plastic heads melt.' },
  machine: { id: 't-machine', title: 'The sewing machine', line: 'Fit the needle to the cloth. A ballpoint slips between a knit’s loops, a sharp pierces fine wovens cleanly.' },
};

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
