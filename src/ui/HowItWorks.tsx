import { useEffect, useRef, useState } from 'react';
import { isLadderStep, onOverlay, pushOverlay } from '../nav';
import { useEyeClosed } from './EasierReading';

// How it works for each chapter (Cat, Dec 9: "How x works, for each chapter room gets a button"; picks 1C 2A 3D).
// A handwritten label with a play button opens a short walkthrough of the chapter's real screens, played in a phone
// drawn on the cement wall, with what each moment shows written under it in handwriting. No voice for now (3D: words
// only, Cat's own voice later). The label sits on each chapter's cover, and in the room once the chapter's door film
// has played. The films are recorded from the app by scripts/record-how-films.mjs, which prints each moment's start:
// copy those times here whenever a film is recorded again.

export type HowChapter = 'measure' | 'style' | 'print' | 'sew';

const HOW_FILMS: Record<HowChapter, { title: string; moments: [number, string][] }> = {
  measure: {
    title: 'How measuring works',
    moments: [
      [0.6, 'Each page asks for one measurement.'],
      [2.8, 'How to do it shows you where to measure.'],
      [7.9, 'Type your number, in cm or inches.'],
      [10.2, 'Next takes you to the next one.'],
      [13.2, 'You measure once. Every pattern is drafted from your numbers.'],
    ],
  },
  style: {
    title: 'How styling works',
    moments: [
      [0.6, 'Each step covers one detail of your piece.'],
      [3, 'Tap a choice. The drawing changes to show it.'],
      [5.7, 'Front, Flat and All round show it other ways.'],
      [10.4, 'Next keeps it and moves on.'],
    ],
  },
  print: {
    title: 'How printing works',
    moments: [
      [0.6, 'Pick your paper size.'],
      [2.7, 'Download your pattern and print it at 100%, never fit to page.'],
      [5.5, 'Before you cut, check the 10 cm square measures 10 cm.'],
      [9.9, 'No printer? A copy shop can print it, or send it to yourself.'],
    ],
  },
  sew: {
    title: 'How sewing works',
    moments: [
      [0.6, 'Cut it shows how your pieces lie on the fabric.'],
      [4.6, 'Next: Sew it.'],
      [7.3, 'Every step is drawn from your own pieces.'],
      [12.6, 'Start sewing opens one step at a time, to keep by your machine.'],
      [15.5, 'Tick each line as you go.'],
    ],
  },
};

/** The handwritten label and its play button, as on the welcome's How it works (Cat's 1C: the same label everywhere). */
export function HowLabel({ chapter, onPlay }: { chapter: HowChapter; onPlay: () => void }) {
  return (
    <button type="button" className="how-label" onClick={onPlay}>
      <span className="how-label-words">{HOW_FILMS[chapter].title}</span>
      <span className="how-label-ring" aria-hidden="true" />
    </button>
  );
}

const OVERLAY = 'how-it-works';

/** The walkthrough itself, over the whole screen. Skip, the phone's back or Escape close it, and it closes as it ends. */
export function HowItWorks({ chapter, onClose }: { chapter: HowChapter; onClose: () => void }) {
  const film = HOW_FILMS[chapter];
  const [at, setAt] = useState(0);
  const eyeClosed = useEyeClosed();
  // With less motion asked for, the film waits for a tap on its own play control, and every line shows at once.
  const [still] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const skip = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (onOverlay(OVERLAY)) window.history.back();
    else onClose();
  };

  // Its own entry in the history, so back closes it, not the chapter under it.
  useEffect(() => {
    pushOverlay(OVERLAY);
    const pop = (e: PopStateEvent) => {
      if (isLadderStep(e) || onOverlay(OVERLAY)) return;
      // Closed by back: the end-of-film close, if it is waiting, has nothing left to do.
      closing.current = true;
      onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('popstate', pop);
    window.addEventListener('keydown', key);
    skip.current?.focus();
    // The page underneath stays put while it plays.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('keydown', key);
      document.body.style.overflow = overflow;
    };
    // Once, as it opens: onClose and close are fresh on every draw but do the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opened once; the handlers above only read refs and props that don't change while it is open
  }, []);

  return (
    <div className={eyeClosed ? 'how-film on-black' : 'how-film'} role="dialog" aria-modal="true" aria-label={film.title}>
      <button type="button" className="how-skip" ref={skip} onClick={close}>
        Skip <span aria-hidden="true">›</span>
      </button>
      <div className="how-stage">
        <div className="how-phone">
          <video
            src={`/how/${chapter}.mp4`}
            poster={`/how/${chapter}.jpg`}
            muted
            playsInline
            autoPlay={!still}
            controls={still}
            preload="auto"
            aria-hidden="true"
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setAt(film.moments.reduce((i, [from], k) => (t >= from ? k : i), 0));
            }}
            onEnded={() => {
              // A moment on the last frame, so its words are read, then back to the chapter.
              if (!still) setTimeout(close, 1200);
            }}
          />
        </div>
        <div className="how-words">
          <h2 className="how-title">{film.title}</h2>
          {still ? (
            <ol className="how-all">
              {film.moments.map(([, says]) => (
                <li key={says}>{says}</li>
              ))}
            </ol>
          ) : (
            <p className="how-says" key={at} aria-live="polite">
              {film.moments[at][1]}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
