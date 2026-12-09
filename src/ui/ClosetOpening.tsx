import { useEffect, useState } from 'react';

/**
 * The collection opens like a closet: the wardrobe is drawn on the cement wall, its two doors slide apart, the
 * house pieces sway on the rail, and we step in to the lookbook (Cat picked 22B, sliding doors, Dec 8).
 * It plays once a visit, any tap or key skips it, and it never plays for someone who asked for less motion.
 */

// The six launch pieces, drawn from the app's own collection drawings, with the width each hangs at on the rail.
const PIECES: [string, number][] = [
  ['blush-shift', 118],
  ['ice-peplum-top', 176],
  ['black-vest', 112],
  ['ivory-bias-slip', 126],
  ['chocolate-barrel-trouser', 108],
  ['black-pleated-skirt', 128],
];

const SEEN = 'maison-trace-closet-seen';
const SCROLL_KEYS = new Set([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']);
const LENGTH = 4600; // ms: arrive 0.7 s, doors slide 0.9-2.6 s, step in 3.0-4.2 s, fade to the lookbook by 4.6 s.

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
          {PIECES.map(([f, w], i) => (
            <div key={f} className="closet-piece" style={{ left: 40 + i * 52 - w / 2, zIndex: i % 2 ? 2 : 1, animationDelay: `${1.5 + i * 0.06}s` }}>
              <span className="closet-hook" />
              <img src={`/closet/${f}.webp`} alt="" style={{ width: w }} />
            </div>
          ))}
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
