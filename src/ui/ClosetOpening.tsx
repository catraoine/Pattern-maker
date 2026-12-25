import { useEffect, useState } from 'react';
import { HangerHook, HangerOnPicture } from './Hanger';

/**
 * The collection opens like a closet: the wardrobe is drawn on the cement wall, its two doors slide apart, the
 * house pieces sway on the rail, and we step in to the lookbook (Cat picked 22B, sliding doors, Dec 8).
 * It plays once a visit, any tap or key skips it, and it never plays for someone who asked for less motion.
 */

// The six launch pieces, drawn from the app's own collection drawings, with the width each hangs at on the rail.
// Each picture, its drawn width in px, and where the hanger's bar lies on it: its shoulders' (or waist's) left and right,
// and how far below its top, as parts of its width. The top hangs its sleeves down, as on a hanger (Cat, Dec 8).
const PIECES: [string, number, number, number, number][] = [
  ['blush-shift', 118, 0.25, 0.75, 0.05],
  ['ice-peplum-top', 107, 0.27, 0.73, 0.15],
  ['black-vest', 112, 0.26, 0.74, 0.09],
  ['ivory-bias-slip', 126, 0.35, 0.64, 0.02],
  ['chocolate-barrel-trouser', 108, 0.17, 0.83, 0.03],
  ['black-pleated-skirt', 128, 0.2, 0.8, 0.03],
];

const SEEN = 'maison-trace-closet-seen';
const SCROLL_KEYS = new Set([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']);
const LENGTH = 4600; // ms: arrive 0.7 s, doors slide 0.9-2.6 s, step in 3.0-4.2 s, fade to the lookbook by 4.6 s.

/** Lets the opening play again on the next visit to the collection: a tap on a piece on the Style room's rail opens the
 *  closet itself (Cat, Dec 25), even after it has played once this visit. */
export function openClosetAgain() {
  try {
    sessionStorage.removeItem(SEEN);
  } catch {
    // No storage: shouldPlay says no without it, and the collection simply opens straight.
  }
}

function shouldPlay(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(SEEN) !== '1';
  } catch {
    return false; // No storage (private mode): skip rather than play it on every visit.
  }
}

export function ClosetOpening() {
  const [on, setOn] = useState(shouldPlay);

  useEffect(() => {
    if (!on) return;
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      /* Storage refused: it simply plays again next time. */
    }
    // The page stays still under the doors: a scroll, swipe or key skips the opening instead of scrolling the lookbook
    // behind it, which left people at Look 04 having missed the first looks (release FO walk, Dec 8).
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = 'hidden';
    const skip = (e: Event) => {
      // Only a key that would scroll is held back; others (a reload, a shortcut) still do their own thing.
      if (!(e instanceof KeyboardEvent) || SCROLL_KEYS.has(e.key)) e.preventDefault();
      setOn(false);
    };
    const t = setTimeout(() => setOn(false), LENGTH);
    window.addEventListener('keydown', skip);
    window.addEventListener('wheel', skip, { passive: false });
    window.addEventListener('touchmove', skip, { passive: false });
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('wheel', skip);
      window.removeEventListener('touchmove', skip);
      root.style.overflow = was;
    };
  }, [on]);

  if (!on) return null;
  return (
    <div className="closet-open" aria-hidden="true" onPointerDown={() => setOn(false)}>
      <div className="closet-stage">
        <div className="closet-box">
          <div className="closet-inside" />
          <div className="closet-floor" />
          <div className="closet-rail" />
          {/* Twice over, swaying together: first the hangers alone, then the clothes, so every hanger lies under every
              garment, a neighbour's too (Cat, Dec 9: "Hangers should always be under clothing"). */}
          {(['hangers', 'clothes'] as const).map((layer) =>
            PIECES.map(([f, w, l, r, down], i) => (
              <div key={`${layer}-${f}`} className={`closet-piece ${layer}`} style={{ left: 40 + i * 52 - w / 2, zIndex: layer === 'hangers' ? 1 : i % 2 ? 3 : 2, animationDelay: `${1.5 + i * 0.06}s` }}>
                <HangerHook className="closet-hook" />
                <span className="closet-hang" style={{ width: w }}>
                  {layer === 'hangers' ? <HangerOnPicture w={w} left={l} right={r} down={down} className="closet-hanger" /> : <img src={`/closet/${f}.webp`} alt="" style={{ width: w }} />}
                </span>
              </div>
            )),
          )}
          <div className="closet-door left">
            <i />
          </div>
          <div className="closet-door right">
            <i />
          </div>
        </div>
      </div>
    </div>
  );
}
