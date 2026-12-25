import { Fragment } from 'react';

// A hyphenated word ("A-line", "low-rise") kept whole on one line. Browsers break after a hyphen, which left "A-" at the end
// of one line and "line" alone on the next in garment names (composition audit, Dec 25). The words read the same to
// screen readers and to text searches; only the line break moves.
export function KeepHyphens({ text }: { text: string }) {
  const parts = text.split(/(\S+-\S+)/);
  return (
    <>
      {parts.map((part, i) => (i % 2 ? <span key={i} className="no-break">{part}</span> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}
