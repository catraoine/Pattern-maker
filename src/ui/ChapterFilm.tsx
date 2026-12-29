import { useEffect, useRef, useState } from 'react';
import type { Step } from '../navigation';
import { HowLabel, type HowChapter } from './HowItWorks';

// The chapter films (Cat's journey through the house, Dec 8 and 9): tapping a chapter's door in the Maison plays its film
// as you go in (Cat, Dec 10: films only inside the house, always a choice): the house drawn on the wall, up through the house to the chapter's door, the door opening on its room. A tap,
// Skip or Escape ends it; none with less motion, or with the eye closed. As the film ends on the room, the chapter's
// handwritten How it works label shows in it (Cat's 1C: in the room the first time, on the cover after) with Go in.
// Films public/chapters/<chapter>.mp4 (tall) and <chapter>-wide.mp4, from the films thread's finals (creative/chapter-films/journey-house/films/).

const HOW_OF: Record<Step, HowChapter> = { measure: 'measure', style: 'style', export: 'print', sew: 'sew' };

/** Whether a door's film plays now: not with less motion, not in the tests. */
function chapterFilmPlays() {
  try {
    if (localStorage.getItem('maison-trace-no-covers') === '1') return false;
  } catch {
    return false;
  }
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return true;
}

// Each door's film plays the first time you go through it; after that the door swings open and you step straight in
// (Cat's 2B, Dec 21; cold walk, Dec 20: the film every time was charming once, slow as the everyday way round the house).
// Kept on this device, as a list of the chapters whose film has played.
const SEEN_KEY = 'maison-trace-door-films';
const seenFilms = (): string[] => {
  try {
    const kept = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
};

/** Whether going through this door plays its film: the first time only, and only where films play at all. */
export function doorFilmDue(chapter: Step) {
  return chapterFilmPlays() && !seenFilms().includes(chapter);
}

export function markDoorFilmSeen(chapter: Step) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenFilms(), chapter])]));
  } catch {
    // Storage blocked: the film plays again next time, which does no harm.
  }
}

export function ChapterFilm({ chapter, onHow, onDone }: { chapter: Step; onHow: (c: HowChapter) => void; onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ended, setEnded] = useState(false);
  // Phones only play sound when allowed: then it plays muted, with a way to turn the sound on.
  const [muted, setMuted] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // A screen wider than tall gets the film drawn wide (the same house, the laptop rooms).
  const [wide] = useState(() => typeof matchMedia === 'function' && matchMedia('(min-aspect-ratio: 1/1)').matches);
  const file = `/chapters/${chapter}${wide ? '-wide' : ''}`;
  // The film's last frame holds the room closer than the cover under it does, so it fades into the page rather than
  // cutting to it (colour thread, Dec 9). A second tap while it fades does nothing more.
  const [leaving, setLeaving] = useState(false);
  // The room with its How label holds a few seconds, then the chapter opens by itself (FR walk: the card stayed up
  // ~14 s, holding back the page under it). Tapping the label plays How it works instead. 3.5 s, not 6 (house cold read,
  // Dec 28: the films now end by pulling back to the whole room, so the 6 s hold on top read as the film stuck for ~8 s);
  // long enough to read the two short lines.
  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(close, 3500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- starts once, when the film ends
  }, [ended]);
  const close = () => {
    if (leaving) return;
    setLeaving(true);
    video.current?.pause();
    setTimeout(onDone, 400);
  };
  useEffect(() => {
    box.current?.focus();
    const v = video.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => setEnded(true));
    });
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once as the film opens; Escape's close is the one from that first render, which only needs onDone
  }, []);
  return (
    <div className={leaving ? 'chapter-film leaving' : 'chapter-film'} role="dialog" aria-modal="true" aria-label="Chapter film" ref={box} tabIndex={-1} onClick={close}>
      <div className={wide ? 'chapter-film-frame wide' : 'chapter-film-frame'}>
        <video ref={video} src={`${file}.mp4`} poster={`${file}.jpg`} playsInline preload="auto" onEnded={() => setEnded(true)} aria-hidden="true" />
      </div>
      {muted && !ended && (
        <button
          type="button"
          className="chapter-film-sound"
          onClick={(e) => {
            e.stopPropagation();
            if (video.current) video.current.muted = false;
            setMuted(false);
          }}
        >
          Sound on
        </button>
      )}
      {!ended && (
        <button type="button" className="how-skip chapter-film-skip" onClick={close}>
          Skip <span aria-hidden="true">›</span>
        </button>
      )}
      {ended && (
        // Clicks inside the end row don't close the film behind them.
        <div className="chapter-film-end" onClick={(e) => e.stopPropagation()}>
          <HowLabel chapter={HOW_OF[chapter]} onPlay={() => onHow(HOW_OF[chapter])} />
          <button type="button" className="chapter-film-in" onClick={close}>
            Go in <span aria-hidden="true">›</span>
          </button>
        </div>
      )}
    </div>
  );
}
