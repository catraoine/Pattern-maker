import { useEffect, useRef } from 'react';
import type { Step } from '../navigation';

// Carry on through your door (Cat's 5A, Dec 9): on Welcome back, Carry on shows the house from the chapter films, the
// door of the chapter you are going back to lit, and walks in through it. Once a visit; a tap skips it; none with less
// motion. The house is the films' own drawing (public/rooms/house.webp, from the journey house still), so the lit door
// sits where the film's door is.

/** Each chapter's door in the drawing, as fractions of its width and height (1080 x 1920). */
const DOORS: Record<Step, [number, number]> = {
  measure: [0.495, 0.735],
  style: [0.502, 0.558],
  export: [0.502, 0.386],
  sew: [0.495, 0.217],
};

const SEEN = 'maison-trace-house-seen';
const WALK_MS = 1700;
const ARRIVE_MS = 1250;

/** Whether the walk plays now: once a visit, never with less motion, and not in the tests (their covers switch). */
export function houseWalkPlays() {
  try {
    if (sessionStorage.getItem(SEEN) || localStorage.getItem('maison-trace-no-covers') === '1') return false;
  } catch {
    return false;
  }
  return !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function HouseWalk({ to, onArrive, onDone }: { to: Step; onArrive: () => void; onDone: () => void }) {
  const arrived = useRef(false);
  const arrive = () => {
    if (arrived.current) return;
    arrived.current = true;
    onArrive();
  };
  useEffect(() => {
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      // Storage blocked: it may show again this visit, which does no harm.
    }
    const a = setTimeout(arrive, ARRIVE_MS);
    const d = setTimeout(onDone, WALK_MS);
    // Keys skip it too, and Enter or Space don't press the Carry on still focused underneath a second time.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      arrive();
      onDone();
    };
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(a);
      clearTimeout(d);
      window.removeEventListener('keydown', key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once as the walk starts; arrive and onDone don't change while it plays
  }, []);
  const [x, y] = DOORS[to];
  return (
    <div
      className="house-walk"
      aria-hidden="true"
      // On click, not pointer down: closing on the press let the tap's click land on the chapter drawn underneath.
      onClick={() => {
        arrive();
        onDone();
      }}
    >
      <div className="house-walk-pic" style={{ transformOrigin: `${x * 100}% ${y * 100}%` }}>
        <img src="/rooms/house.webp" alt="" />
        <span className="house-walk-light" style={{ left: `${x * 100}%`, top: `${y * 100}%` }} />
      </div>
    </div>
  );
}
