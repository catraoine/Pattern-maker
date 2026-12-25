import { Fragment } from 'react';

// A hyphenated word with a one- or two-letter part ("A-line", "T-shirt", "V-neck") kept whole on one line. Browsers break
// after a hyphen, which left "A-" alone at the end of a line in garment names (composition audit, Dec 25). Longer words
// ("single-breasted") may still break at their hyphen: kept whole, they ran past the edge of Print's narrow card. The
// words read the same to screen readers and to text searches; only the line break moves.
export function KeepHyphens({ text }: { text: string }) {
  const parts = text.split(/(?<!\S)(\S{1,2}-\S+|\S+-\S{1,2})(?!\S)/);
  return (
    <>
      {parts.map((part, i) => (i % 2 ? <span key={i} className="no-break">{part}</span> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}
