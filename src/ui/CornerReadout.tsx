import { useContext, useEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { TypeLength, type LengthAsk } from './LengthEntry';

// What the drawing's dots are set to, written in the window's bottom-left corner, never over the garment (Cat, Nov 30:
// "I don't like the writing over the dress"; she picked the corner). Each word used to sit beside its dot, and however it
// was placed, on a narrow skirt or a full dress it ran across the cloth. In the corner it reads like Demo, Enlarge and Draw
// in the other three.

interface ReadoutLine {
  /** What the dot sets and its value, such as "↕ Length 90 cm". */
  words: string;
  /** Caught on a named length while dragging: the word pops. */
  caught?: string;
  /** The length can be typed: tapping its words opens the box. */
  ask?: LengthAsk;
}

/** The arrows as plain marks: an iPhone drew "↕" as a blue emoji button beside the length (barrel tester's screenshot,
 *  Dec 5), and the brand has no emoji. The text-style selector after each keeps it a thin black arrow. */
export const asText = (words: string) => words.replace(/([↕↔])\uFE0E?/g, '$1\uFE0E');

export function CornerReadout({ svg, lines }: { svg: RefObject<SVGSVGElement | null>; lines: ReadoutLine[] }) {
  const open = useContext(TypeLength);
  const [host, setHost] = useState<HTMLElement | null>(null);
  // The readout sits inside the drawing's svg, and React fills in a parent's ref only after its children's layout effects
  // have run, so a layout effect here found no svg yet. Development runs effects twice, which hid it; the live app showed
  // no corner words at all (EU walk, Dec 1). A plain effect runs once every ref is in place; checking after every render
  // also follows the drawing if it moves to another window.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the page after every render; the check stops a loop
  useEffect(() => {
    const el = svg.current?.closest<HTMLElement>('.preview') ?? null;
    if (el !== host) setHost(el);
  });
  if (!host || !lines.length) return null;
  return createPortal(
    <div className="corner-readout">
      {lines.map((line, i) =>
        open && line.ask ? (
          <button key={i} type="button" className={line.caught ? 'len-type caught' : 'len-type'} aria-label={`Type the ${line.ask.name.toLowerCase()}`} onClick={() => open(line.ask!)}>
            <span key={line.caught ?? ''}>{asText(line.words)}</span>
          </button>
        ) : (
          <span key={i} className={line.caught ? 'caught' : undefined}>
            <span key={line.caught ?? ''}>{asText(line.words)}</span>
          </span>
        ),
      )}
    </div>,
    host,
  );
}
