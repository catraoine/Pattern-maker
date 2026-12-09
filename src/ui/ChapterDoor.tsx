import { useEffect } from 'react';

// A quick door into the next chapter (Cat's 4A, Dec 9): when a Next button takes you on into a new chapter (Measure to
// Style, Print to Sew), a door drawn in ink on black, the chapter's name written over it as in the house films, swings
// open and we walk through, in under a second. Forward only, never from the header's tabs, a tap skips it, and with
// less motion asked for there is none. The screen it opens is already drawn underneath.

const DOOR_MS = 900;

export function ChapterDoor({ name, onDone }: { name: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, DOOR_MS);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="chapter-door" aria-hidden="true" onPointerDown={onDone}>
      <div className="chapter-door-way">
        <span className="chapter-door-name">{name}</span>
        <span className="chapter-door-light" />
        <span className="chapter-door-leaf" />
      </div>
    </div>
  );
}
