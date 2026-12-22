import { useState, type ReactNode } from 'react';

// Sewing words a newer sewist may not know, each with a dotted underline that opens its meaning in a line, right where
// the word is (Cat's 9B, Dec 21; cold walk, Dec 20: "design from a block", "toile", "ease" and "selvedge" were met
// unexplained). The meaning opens inline after the word rather than in a floating box, so it never runs off a phone's edge.

const MEANING = {
  block: 'a basic pattern shape drafted to your body, ready to be styled into many designs',
  toile: 'a first try of the garment in cheap cloth, to check the fit before you cut your good fabric',
  ease: 'the room a pattern adds over your body, so you can move and breathe',
  selvedge: 'the finished edges down both sides of the fabric, as it comes off the roll',
  'grain line': 'the arrow on each piece, laid parallel to the selvedge so the garment hangs straight',
} as const;

type Word = keyof typeof MEANING;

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
        }}
      >
        {children}
      </button>
      {after}
      {open && <span className="term-say">{MEANING[word]}</span>}
    </>
  );
}

const WORDS: [RegExp, Word][] = [
  [/\bgrain lines?\b/i, 'grain line'],
  [/\bselvedges?\b/i, 'selvedge'],
  [/\btoiles?\b/i, 'toile'],
  [/\bease\b/i, 'ease'],
  [/\bblock\b/i, 'block'],
];

/** Plain words with the first of each sewing word in them given its meaning on a tap. */
export function Glossed({ text }: { text: string }) {
  const found = WORDS.map(([re, word]) => ({ m: re.exec(text), word }))
    .filter((f): f is { m: RegExpExecArray; word: Word } => !!f.m)
    .sort((a, b) => a.m.index - b.m.index);
  const out: ReactNode[] = [];
  let from = 0;
  for (const { m, word } of found) {
    if (m.index < from) continue;
    out.push(text.slice(from, m.index), <Term key={word} word={word}>{m[0]}</Term>);
    from = m.index + m[0].length;
  }
  out.push(text.slice(from));
  return <>{out}</>;
}
