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
    const done = () => setOn(false);
    const t = setTimeout(done, LENGTH);
    window.addEventListener('keydown', done);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', done);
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
