import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A chapter's cover page (Cat picked 21B, Dec 8): the chapter's name on top, its room drawn in colour in a square on the
 * cement wall, and plain rows to the chapter's places. On a tap the square becomes a doorway, a black frame growing round
 * it, and we walk in through it. All four chapters have one (Cat's 1A, Dec 10), opened by the chapter's top step, by
 * the Next at the end of the chapter before, and by the header's back from any of the chapter's places.
 */

interface CoverPlace {
  label: string;
  go: () => void;
}

interface Props {
  name: string;
  /** The room drawing, in public/rooms/. */
  room: string;
  places: CoverPlace[];
  onClose: () => void;
  /** The chapter's handwritten How it works label, under the rows (Cat's 1C, Dec 9). */
  how?: ReactNode;
  /** Something that lives in the room drawing itself, such as the note on the art in Style (Cat's 8A, Dec 9). */
  inRoom?: ReactNode;
}

const WALK = 1400; // ms: frame grows 0.15-0.45 s, walk in 0.45-1.3 s, black from 1.1 s; then the place opens.

export function ChapterCover({ name, room, places, onClose, how, inRoom }: Props) {
  const [going, setGoing] = useState<number>();
  const door = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && going === undefined && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [going, onClose]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pick = (i: number) => {
    if (going !== undefined) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go = () => {
      // Closed first, so a place that is the screen already under it never leaves the cover up.
      onClose();
      places[i].go();
    };
    if (still) return go();
    // Walk towards the middle of the screen, wherever the square sits (beside the words on a laptop).
    const r = door.current?.getBoundingClientRect();
    if (r && door.current) {
      door.current.style.setProperty('--walk-x', `${innerWidth / 2 - (r.left + r.width / 2)}px`);
      door.current.style.setProperty('--walk-y', `${innerHeight / 2 - (r.top + r.height / 2)}px`);
    }
    setGoing(i);
    timer.current = setTimeout(go, WALK);
  };

  return (
    <section className={going === undefined ? 'chapter-cover' : 'chapter-cover walking'} aria-labelledby="cover-name">
      <div className="cover-words">
        <h1 id="cover-name">{name}</h1>
        <nav className="cover-rows" aria-label={name}>
          {places.map((p, i) => (
            <button key={p.label} type="button" className={going === i ? 'on' : undefined} onClick={() => pick(i)}>
              {p.label}
              <span aria-hidden="true">›</span>
            </button>
          ))}
        </nav>
        {how && <div className="cover-how">{how}</div>}
      </div>
      <div className="cover-door" ref={door}>
        <div className="cover-room">
          <img src={room} alt="" />
          {inRoom}
        </div>
      </div>
      <div className="cover-black" aria-hidden="true" />
    </section>
  );
}
