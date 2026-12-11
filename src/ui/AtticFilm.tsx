import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The attic projector (Cat, Dec 11): a little projector drawn under the roof, beside the Sew door, in the owner's house.
// Tapped, it throws a tall see-through picture onto the wall beside the house, at the house's height, and plays on a
// loop: the making teaser, the early black and champagne How it works up to the tape round the waist, the white linen
// and fabric films, then the house's name written out and the thanks. All silent, grainy and faded (baked into the
// film, public/attic/reel.mp4). On a phone the view slides past the house to the wall; on a computer the house stays
// and the picture takes the place of the rows. The projector whirs up as it starts (public/sounds/projector.mp3). A tap anywhere, or Escape, stops it and slides back.

/** Where the projector sits in the house drawing (fractions of the drawing): under the roof, right of the Sew door. */
export const PROJECTOR_AT: [number, number, number, number] = [0.685, 0.19, 0.11, 0.07];

/** The drawn projector: two reels on a small body, its lens to the right. */
export function ProjectorDrawing() {
  return (
    <svg viewBox="0 0 40 28" aria-hidden="true">
      <circle cx="10" cy="7" r="5.5" />
      <circle cx="23" cy="7" r="5.5" />
      <rect x="3" y="13" width="28" height="12" rx="1" />
      <rect className="lens" x="31" y="16.5" width="6" height="5" />
    </svg>
  );
}

interface Place {
  screen: { left: number; top: number; width: number; height: number };
  lens: { x: number; y: number };
}

/** How far the house slides left on a phone, as a share of the screen's width. */
const PHONE_SLIDE = 0.62;

export function AtticFilm({ house, projector, onClose }: { house: HTMLElement; projector: HTMLElement; onClose: () => void }) {
  const [place, setPlace] = useState<Place>();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useLayoutEffect(() => {
    // Measured from where the house will come to rest: on a phone it slides left, so the picture sits on the bare wall
    // to its right; on a computer it stays and the picture stands where the rows were.
    const measure = () => {
      const vw = window.innerWidth;
      const phone = vw < 900;
      const shift = phone ? -vw * PHONE_SLIDE : 0;
      const h = house.getBoundingClientRect();
      const p = projector.getBoundingClientRect();
      let height = h.height;
      let width = (height * 9) / 16;
      let left: number;
      if (phone) {
        left = Math.max(h.right + shift + 12, (vw - width) / 2);
        if (left + width > vw - 12) {
          width = vw - 12 - left;
          height = (width * 16) / 9;
        }
      } else {
        left = h.right + Math.min(vw * 0.06, 120);
      }
      const top = h.top + (h.height - height) / 2;
      setPlace({ screen: { left, top, width, height }, lens: { x: p.right + shift, y: p.top + p.height * 0.68 } });
    };
    measure();
    // Measured once, before the house slides: a turned phone or a resized window simply stops the film.
    const stop = () => close.current();
    window.addEventListener('resize', stop);
    return () => window.removeEventListener('resize', stop);
  }, [house, projector]);
  if (!place) return null;
  const { screen: s, lens } = place;
  return (
    <div className="attic-film" onClick={onClose}>
      <svg className="attic-beam" aria-hidden="true">
        <polygon points={`${lens.x},${lens.y} ${s.left},${s.top + 8} ${s.left},${s.top + s.height - 8}`} />
      </svg>
      <div className="attic-screen" style={{ left: s.left, top: s.top, width: s.width, height: s.height }}>
        <video src="/attic/reel.mp4" poster="/attic/reel.jpg" autoPlay loop muted playsInline aria-label="The attic film: how Maison Tracé is made, with thanks to the fit testers" />
      </div>
      <button type="button" className="attic-stop" onClick={onClose}>
        Stop the film
      </button>
    </div>
  );
}
