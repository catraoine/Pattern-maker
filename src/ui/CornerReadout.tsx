import { useContext, useLayoutEffect, useState, type RefObject } from 'react';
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

export function CornerReadout({ svg, lines }: { svg: RefObject<SVGSVGElement | null>; lines: ReadoutLine[] }) {
  const open = useContext(TypeLength);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setHost(svg.current?.closest<HTMLElement>('.preview') ?? null), [svg]);
  if (!host || !lines.length) return null;
  return createPortal(
    <div className="corner-readout">
      {lines.map((line, i) =>
        open && line.ask ? (
          <button key={i} type="button" className={line.caught ? 'len-type caught' : 'len-type'} aria-label={`Type the ${line.ask.name.toLowerCase()}`} onClick={() => open(line.ask!)}>
            <span key={line.caught ?? ''}>{line.words.toUpperCase()}</span>
          </button>
        ) : (
          <span key={i} className={line.caught ? 'caught' : undefined}>
            <span key={line.caught ?? ''}>{line.words.toUpperCase()}</span>
          </span>
        ),
      )}
    </div>,
    host,
  );
}
