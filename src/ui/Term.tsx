import { useState, type ReactNode } from 'react';
import { keep, lessonsOn } from '../houseLessons';

// Sewing words a newer sewist may not know, each with a dotted underline that opens its meaning in a line, right where
// the word is (Cat's 9B, Dec 21; cold walk, Dec 20: "design from a block", "toile", "ease" and "selvedge" were met
// unexplained). The meaning opens inline after the word rather than in a floating box, so it never runs off a phone's edge.

const MEANING = {
  block: 'a basic pattern shape drafted to your body, ready to be styled into many designs',
  toile: 'a first try of the garment in cheap cloth, to check the fit before you cut your good fabric',
  ease: 'the room a pattern adds over your body, so you can move and breathe',
  selvedge: 'the finished edges down both sides of the fabric, as it comes off the roll',
  'grain line': 'the arrow on each piece, laid parallel to the selvedge so the garment hangs straight',
  // More words for Learning in the house (Cat's 4C, Dec 25), owner view only until the fit gate: MORE below.
  dart: 'a stitched fold that comes to a point, shaping flat cloth round the bust, waist or hip',
  notch: 'a small mark on a cutting line that meets its twin on the next piece, so the edges join in the right place',
  'seam allowance': 'the strip of cloth between the cut edge and the stitching line',
  bias: 'the diagonal across the weave, at 45 degrees to the grain, where woven cloth stretches and drapes',
  nap: 'a surface that changes with direction, like velvet or corduroy, so every piece is cut facing the same way',
  facing: 'a shaped piece sewn to an edge, such as a neckline, and turned inside to finish it cleanly',
  interfacing: 'a light extra layer fused or sewn behind cloth to make collars, cuffs and facings hold their shape',
  understitch: 'to stitch a facing to its seam allowance, close to the seam, so it rolls inside out of sight',
  'stay stitch': 'a line of stitching just inside a curved edge so it can’t stretch as you work',
  baste: 'to sew with long, easy-to-pull stitches that hold layers together until the real seam is sewn',
  topstitch: 'a line of stitching on the right side, near an edge or seam, that holds it flat and shows as a detail',
  'French seam': 'a seam sewn twice, first wrong sides together and then right sides, so the raw edges sit enclosed inside',
  overlock: 'stitching that trims an edge and wraps it in thread so it won’t fray, done on an overlocker or serger',
  'bias binding': 'a strip cut on the bias that bends round curves to wrap and finish an edge',
  'princess seam': 'a long curved seam over the bust that shapes like a dart, from shoulder or armhole down to the hem',
  yoke: 'a shaped piece across the shoulders or hips that the rest of the garment hangs from',
  placket: 'the finished opening of a neckline, cuff or skirt where the buttons or zip go',
  gusset: 'a small extra piece set into a seam to give room to move, as under an arm or at a crotch',
  gathers: 'fullness drawn up on long stitches into a shorter edge, in soft little folds',
  pleat: 'a fold of cloth pressed or stitched in place, to control fullness',
  tuck: 'a narrow fold stitched along its length, for shape or as a detail',
  'hem allowance': 'the extra cloth below the hemline that turns up to make the hem',
  'sleeve head': 'the rounded top of a sleeve that is eased into the armhole',
  armhole: 'the opening of the bodice that the sleeve is sewn into',
  lining: 'a second, inner version of the garment that hides the seams and helps it slide on',
  vent: 'an overlapped opening at a hem, like at the back of a skirt or jacket, to give room to walk or sit',
  godet: 'a triangle of cloth set into a seam or slash so the hem flares out',
  gore: 'one of the shaped panels that make up a skirt, narrow at the waist and wider at the hem',
  peplum: 'a short flared piece sewn at the waist of a top or jacket',
  cowl: 'a neckline cut with extra cloth so it falls in soft folds',
  calico: 'plain, inexpensive cotton, used for a first try of the fit',
  drape: 'how a cloth falls and folds under its own weight',
  'pressing cloth': 'a thin cloth laid between the iron and the fabric so it doesn’t shine or scorch',
  "tailor's ham": 'a firm, ham-shaped cushion for pressing curved seams so they keep their curve',
} as const;

type Word = keyof typeof MEANING;

/** How many sewing words have a meaning, and a word's meaning, for the notebook in the house. */
export const WORD_COUNT = Object.keys(MEANING).length;
export const meaningOf = (w: string): string | undefined => (MEANING as Record<string, string>)[w];

/** `after`: the stop that follows the word ("block:"), kept beside it, ahead of the meaning. */
export function Term({ word, after, children }: { word: Word; after?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="term"
        aria-expanded={open}
        onClick={(e) => {
          // Inside a tappable row or label, the word only opens its meaning.
          e.stopPropagation();
          e.preventDefault();
          setOpen(!open);
          if (!open) keep('words', word);
        }}
      >
        {children}
      </button>
      {after}
      {open && (
        <span
          className="term-say"
          onClick={(e) => {
            // Inside a sewing step's label, a tap on the meaning neither ticks the step nor goes further.
            e.stopPropagation();
            e.preventDefault();
          }}
        >
          {MEANING[word]}
        </span>
      )}
    </>
  );
}

const FIRST: [RegExp, Word][] = [
  [/\bgrain lines?\b/i, 'grain line'],
  [/\bselvedges?\b/i, 'selvedge'],
  [/\btoiles?\b/i, 'toile'],
  [/\bease\b/i, 'ease'],
  [/\bblock\b/i, 'block'],
];
// Longer names come first, so "bias binding" is found before "bias" and "princess seam" before "seam allowance".
const MORE: [RegExp, Word][] = (
  [
    [/\bbias binding\b/i, 'bias binding'],
    [/\bprincess seams?\b/i, 'princess seam'],
    [/\bfrench seams?\b/i, 'French seam'],
    [/\bseam allowances?\b/i, 'seam allowance'],
    [/\bhem allowances?\b/i, 'hem allowance'],
    [/\bsleeve heads?\b/i, 'sleeve head'],
    [/\bstay[- ]stitch(?:ing|ed)?\b/i, 'stay stitch'],
    [/\bunderstitch(?:ing|ed)?\b/i, 'understitch'],
    [/\btopstitch(?:ing|ed)?\b/i, 'topstitch'],
    [/\bpressing cloth\b/i, 'pressing cloth'],
    [/\btailor[’']s ham\b/i, "tailor's ham"],
    [/\binterfacing\b/i, 'interfacing'],
    [/\boverlock(?:er|ed|ing)?\b/i, 'overlock'],
    [/\bdarts?\b/i, 'dart'],
    [/\bnotch(?:es)?\b/i, 'notch'],
    [/\bbias\b/i, 'bias'],
    [/\bnap\b/i, 'nap'],
    [/\bfacings?\b/i, 'facing'],
    [/\bbast(?:e|ing|ed)\b/i, 'baste'],
    [/\byokes?\b/i, 'yoke'],
    [/\bplackets?\b/i, 'placket'],
    [/\bgussets?\b/i, 'gusset'],
    [/\bgathers?\b/i, 'gathers'],
    [/\bpleats?\b/i, 'pleat'],
    [/\btucks?\b/i, 'tuck'],
    [/\barmholes?\b/i, 'armhole'],
    [/\blining\b/i, 'lining'],
    [/\bvents?\b/i, 'vent'],
    [/\bgodets?\b/i, 'godet'],
    [/\bgores?\b/i, 'gore'],
    [/\bpeplums?\b/i, 'peplum'],
    [/\bcowl\b/i, 'cowl'],
    [/\bcalico\b/i, 'calico'],
  ] as [RegExp, Word][]
);
const WORDS = lessonsOn ? [...FIRST, ...MORE] : FIRST;

/** Plain words with the first of each sewing word in them given its meaning on a tap. */
/** `most`: how many words to gloss at most, the first ones found. */
export function Glossed({ text, most = Infinity }: { text: string; most?: number }) {
  const found = WORDS.map(([re, word]) => ({ m: re.exec(text), word }))
    .filter((f): f is { m: RegExpExecArray; word: Word } => !!f.m)
    .sort((a, b) => a.m.index - b.m.index);
  const out: ReactNode[] = [];
  let from = 0;
  let n = 0;
  for (const { m, word } of found) {
    if (m.index < from || n++ >= most) continue;
    out.push(text.slice(from, m.index), <Term key={word} word={word}>{m[0]}</Term>);
    from = m.index + m[0].length;
  }
  out.push(text.slice(from));
  return <>{out}</>;
}

/** Words in the sewing steps and under Style's picks, glossed only where Learning in the house is open (owner view
 *  until the fit gate, Cat's 5A, Dec 25); everyone else sees the plain words, as before. */
export function HouseGlossed({ text }: { text: string }) {
  // Two at most in one line, so a long step never fills with dotted words.
  return lessonsOn ? <Glossed text={text} most={2} /> : <>{text}</>;
}
