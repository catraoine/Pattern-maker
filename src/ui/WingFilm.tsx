import { useEffect, useRef, useState } from 'react';

// The house's other wings (Cat, Dec 9: "When will I be able to use the house navigation through all parts... Can we
// expedite"), in her owner view only while those collections are hidden: each wing's film from the house wings thread
// (creative/house-wings/films/, the locked finals with sound) plays from the Maison, then Go in opens that part of the
// app. Kids has nothing to open yet, so its film ends on Done. Films public/wings/<wing>.mp4 (tall) and
// <wing>-wide.mp4. The owner's house draws each wing's entrance; the rows under it say the same in words.

export type Wing = 'home' | 'lingerie' | 'swim' | 'menswear' | 'menswear-style' | 'kids';

export const WINGS: { id: Wing; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'lingerie', label: 'Lingerie' },
  { id: 'swim', label: 'Swim' },
  { id: 'menswear', label: 'Menswear' },
  // The men's Style dressing room, round the far side too: its own film, and the room the secret bike panel is in.
  { id: 'menswear-style', label: 'Men\'s dressing room' },
  { id: 'kids', label: 'Kids' },
];

/** `open`: where Go in leads; left out (Kids), the film ends on Done and stays on the Maison. */
export function WingFilm({ wing, onDone, open }: { wing: Wing; onDone: () => void; open?: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ended, setEnded] = useState(false);
  // Phones only play sound when allowed: then it plays muted, with a way to turn the sound on.
  const [muted, setMuted] = useState(false);
  const [wide] = useState(() => typeof matchMedia === 'function' && matchMedia('(min-aspect-ratio: 1/1)').matches);
  const file = `/wings/${wing}${wide ? '-wide' : ''}`;
  const [leaving, setLeaving] = useState(false);
  const close = (then?: () => void) => {
    if (leaving) return;
    setLeaving(true);
    video.current?.pause();
    setTimeout(() => {
      onDone();
      then?.();
    }, 400);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once as the film opens; Escape only needs onDone
  }, []);
  return (
    <div className={leaving ? 'chapter-film leaving' : 'chapter-film'} role="dialog" aria-modal="true" aria-label="Wing film" ref={box} tabIndex={-1} onClick={() => close()}>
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
        <button type="button" className="how-skip chapter-film-skip" onClick={(e) => (e.stopPropagation(), close(open))}>
          Skip <span aria-hidden="true">›</span>
        </button>
      )}
      {ended && (
        <div className="chapter-film-end" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="chapter-film-in" onClick={() => close(open)}>
            {open ? 'Go in' : 'Done'} <span aria-hidden="true">›</span>
          </button>
        </div>
      )}
    </div>
  );
}
