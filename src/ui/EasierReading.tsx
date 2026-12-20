import { useEffect, useState, useSyncExternalStore } from 'react';
import { fadeInScreen } from './screenFade';
import { playEyeKlock } from './eyeKlock';

// The eye in the corner of the cement wall (Cat, Dec 6, her G2): tap it and the eye closes and the wall gives way to
// the app's true black with its champagne lines, for full visibility (Cat, Dec 6; it was a half-dark wall before). Kept on this device only, like a reading light, so it needs no account and no setting of its own.
const KEY = 'maison-trace-darker-wall';

function storedOn() {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

// One switch for the whole app: the corner eye and the one in a phone's measuring picture are the same button.
let dimOn = storedOn();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const setDim = (next: boolean) => {
  dimOn = next;
  try {
    if (next) localStorage.setItem(KEY, 'on');
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the darker wall still holds for this visit.
  }
  listeners.forEach((f) => f());
};

/** Whether the eye is closed, read while painting (ContourForm draws the champagne line form then). */
export const eyeClosedNow = () => dimOn;

/** Whether the eye is closed: App.tsx leaves the wall off while it is. */
export const useEyeClosed = () => useSyncExternalStore(subscribe, () => dimOn);

/** Swaps the wall for black while on (App.tsx; html[data-dim='on'] for the eye's places in 66-eye-dim.css). Shown only on the wall's screens. With
 *  `inPicture` it is the copy that sits in the corner of a phone's measuring picture: in the screen's corner it lay over
 *  the words and the box at the page's foot (release FI walk). With `inCard` it is the copy in the top-right corner of
 *  the dark card on a phone's Your account and Help, where the screen's corner eye lay over the card's words (release
 *  FJ walk: "YOUR DATA" read "UR DATA"). */
export function EasierReading({ inPicture = false, inCard = false }: { inPicture?: boolean; inCard?: boolean }) {
  const copy = inPicture || inCard;
  const on = useSyncExternalStore(subscribe, () => dimOn);
  // Scrolling down a long page on a phone, the eye sat over the words passing under it (release FH walk, "Delete my
  // data"): it tucks away while you read on down, and comes back when you scroll up or reach the end.
  const [tuck, setTuck] = useState(false);
  useEffect(() => {
    if (copy) return;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const end = y + window.innerHeight >= document.documentElement.scrollHeight - 80;
      // Measured from where the last turn of direction was, so a slow scroll a pixel at a time still counts.
      if (end) {
        setTuck(false);
        last = y;
      } else if (y < last - 4) {
        setTuck(false);
        last = y;
      } else if (y > last + 4) {
        setTuck(true);
        last = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [copy]);
  useEffect(() => {
    // The corner eye, always there on the wall's screens, keeps the page's darker wall in step.
    if (copy) return;
    const root = document.documentElement;
    if (on) root.dataset.dim = 'on';
    else delete root.dataset.dim;
    return () => {
      delete root.dataset.dim;
    };
  }, [on, copy]);
  // The page dips out, the look changes, and it comes back up as the wall eases, rather than the words and the
  // measuring picture cutting from the wall's look to black's (cold walk, Dec 20).
  const flip = () => {
    playEyeKlock();
    const root = document.documentElement;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return setDim(!on);
    if (root.dataset.dip) return;
    root.dataset.dip = '1';
    setTimeout(() => {
      setDim(!on);
      fadeInScreen();
      delete root.dataset.dip;
    }, 180);
  };
  return (
    <button type="button" className={['eye-dim', on && 'on', tuck && 'tuck', inPicture && 'in-picture', inCard && 'in-card'].filter(Boolean).join(' ')} aria-label="Easier reading" aria-pressed={on} onClick={flip}>
      <svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true">
        <rect className="eye-sq" x="0.5" y="0.5" width="31" height="31" strokeWidth="0.8" />
        {on ? (
          // Shut, lashes down, in white on black (Cat: "on this dark view make button black and eye white").
          <g className="eye-ink" fill="none" strokeWidth="1.2" strokeLinecap="round">
            <path d="M5 16 C10 21 22 21 27 16" />
            <path d="M9 18.8 L7.6 21.4 M12.4 20.2 L11.8 23 M16 20.6 L16 23.4 M19.6 20.2 L20.2 23 M23 18.8 L24.4 21.4" strokeWidth="1" />
          </g>
        ) : (
          <g>
            <path className="eye-white" d="M5 16.5 C10 10 22 10 27 16.5 C22 23 10 23 5 16.5Z" strokeWidth="1.1" />
            <circle className="eye-iris" cx="16" cy="16.5" r="4.3" strokeWidth="0.9" />
            <circle className="eye-pupil" cx="16" cy="16.5" r="1.7" />
            <circle cx="17.4" cy="15.2" r="0.8" fill="#fff" />
            <path className="eye-ink" d="M9 12.6 L7.6 10 M12.4 11 L11.8 8.2 M16 10.6 L16 7.8 M19.6 11 L20.2 8.2 M23 12.6 L24.4 10" fill="none" strokeWidth="1" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </button>
  );
}
