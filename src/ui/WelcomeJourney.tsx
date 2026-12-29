import { useEffect, useRef, useState } from 'react';

// The welcome journey (Cat's 5A and 7A, Dec 10): after the first Begin, a short walk through the house that says how the
// whole app works, a step at a time with Next, or Skip: the only Skip in the app. Whole house, then each chapter's door
// opening on its room, then the house button that finds the way back; it ends on measuring. Shown once on this device.
// The house is the Maison's own drawing (public/rooms/house-lines.webp) and its open rooms (door-<chapter>.webp).

const SEEN = 'maison-trace-welcome-journey';
/** How soon after a page opens a second tap still counts as part of the double tap that opened it (as on measuring). */
const DOUBLE_TAP_MS = 450;

/** Whether the journey plays now: the first Begin on this device, not in the tests (their covers switch). */
export function welcomeJourneyPlays() {
  try {
    return localStorage.getItem(SEEN) !== '1' && localStorage.getItem('maison-trace-no-covers') !== '1';
  } catch {
    return false;
  }
}

type Room = 'measure' | 'style' | 'print' | 'sew';
/** Each chapter's door in the drawing, as fractions: left, top, width, height (the Maison's own). */
const DOOR: Record<Room, [number, number, number, number]> = {
  measure: [0.435, 0.668, 0.132, 0.124],
  style: [0.435, 0.494, 0.132, 0.124],
  print: [0.435, 0.323, 0.132, 0.124],
  sew: [0.435, 0.151, 0.132, 0.124],
};

// The hall lamp on each floor of house-lines.webp, the bulb's middle as a share of the drawing: the camera passes them
// as it goes up, and the one on its floor lights while the rest go out (Cat, Dec 24: "lights should be going on and off
// as we go up the house, in hall"). 'hall' is the ground floor, lit with the front door.
const LAMP: Record<Room | 'hall', [number, number]> = {
  hall: [0.482, 0.836],
  measure: [0.6305, 0.6634],
  style: [0.4032, 0.491],
  print: [0.6307, 0.3183],
  sew: [0.3945, 0.1937],
};

const BELOW: Record<Room, Room | 'hall'> = { measure: 'hall', style: 'measure', print: 'style', sew: 'print' };

// Every line is true of the app today: the measuring note's friend, Print's copy shop sizes, Sew's step by step.
const STEPS: { title: string; line: string; room?: Room; go?: string; house?: true }[] = [
  { title: 'Welcome to the Maison', line: 'Your pattern is made here, room by room, to your own measurements.', go: 'Enter' },
  { room: 'measure', title: 'Measure', line: 'First, your measurements. A soft tape and a friend make it easy.' },
  { room: 'style', title: 'Style', line: 'Choose every detail of your piece. The drawing changes as you go.' },
  { room: 'print', title: 'Print', line: 'Download your pattern and print it at home or at a copy shop.' },
  { room: 'sew', title: 'Sew', line: 'Then sew it, step by step, from cutting out to the last stitch.' },
  { title: 'Find your way', line: 'Tap the house at the top any time to go to any room.', go: 'Start measuring', house: true },
];

export function WelcomeJourney({ onDone, onHouse }: { onDone: () => void; onHouse: () => void }) {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>();
  const end = () => {
    try {
      localStorage.setItem(SEEN, '1');
    } catch {
      // Storage blocked: it shows again on the next first Begin, which does no harm.
    }
    onDone();
  };
  // The house in the corner is a real one: it looked like the header's and did nothing (Cat, Dec 11: "house icon doesn't
  // work from every page"). It ends the walk as Skip does and opens the house.
  const house = () => {
    try {
      localStorage.setItem(SEEN, '1');
    } catch {
      // Storage blocked: it shows again on the next first Begin, which does no harm.
    }
    onHouse();
  };
  const done = useRef(end);
  done.current = end;
  // The second tap of a double tap lands on the next page's button, in the same spot, and went on again: a double tap
  // skipped Measure and Print, and the last one closed the walk (nightly bug hunt, Dec 27). As on the measuring pages,
  // the button takes no click in the first moment after its page opened when it is the second of a double click or a
  // finger's tap. A mouse's single click (and a test's) still counts at once.
  const openedAt = useRef(0);
  const touchedAt = useRef(-Infinity);
  useEffect(() => {
    openedAt.current = performance.now();
  }, [at]);
  const tooSoon = (e: React.MouseEvent) => {
    const now = performance.now();
    const touch = touchedAt.current >= openedAt.current && now - touchedAt.current < DOUBLE_TAP_MS;
    return now - openedAt.current < DOUBLE_TAP_MS && (e.detail > 1 || touch);
  };
  useEffect(() => {
    box.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && done.current();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const step = STEPS[at];
  const last = at === STEPS.length - 1;
  // The camera: the whole house, or close on a chapter's door, its middle kept a little left of centre on a wide screen
  // so the words have room on the right (Cat's 7A note).
  let move = 'none';
  if (step.room && size) {
    const [x, y, w, h] = DOOR[step.room];
    const houseH = size.h;
    const houseW = (houseH * 1080) / 1920;
    const k = size.w > size.h ? 2.6 : 2.4;
    const cx = (x + w / 2 - 0.5) * houseW;
    const cy = (y + h / 2 - 0.5) * houseH;
    const aim = size.w > size.h ? -size.w * 0.06 : 0;
    move = `translate(${aim - cx * k}px, ${-cy * k}px) scale(${k})`;
  }
  return (
    <div className="welcome-journey" role="dialog" aria-modal="true" aria-label="Welcome to the Maison" ref={box} tabIndex={-1}>
      <div className="wj-top">
        <span className="wj-mark" aria-hidden="true">
          Maison
          <br />
          Tracé
        </span>
        {!last && (
          <button type="button" className="wj-skip" onClick={end}>
            Skip
          </button>
        )}
        <button type="button" className={step.house ? 'wj-house-icon lit' : 'wj-house-icon'} aria-label="The house" onClick={house}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M3 11 12 4l9 7" />
            <path d="M5 10v10h14V10" />
            <path d="M10 20v-6h4v6" />
          </svg>
        </button>
      </div>
      <div className="wj-stage" ref={stage}>
        <div className="wj-house" style={{ transform: move }}>
          <img src="/rooms/house-lines.webp" alt="" />
          {at === 0 && <span className="wj-glow front" aria-hidden="true" />}
          {(Object.keys(LAMP) as (Room | 'hall')[]).map((l) => {
            const [x, y] = LAMP[l];
            // The lamp lit is the hall's just below the open room: its own floor's lamp hangs behind the opened door's leaf,
            // so out of sight. Every lamp on for the last page, the whole house to find your way round.
            const on = step.house || l === (step.room ? BELOW[step.room] : 'hall');
            return <span key={l} className={on ? 'wj-lamp on' : 'wj-lamp'} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-hidden="true" />;
          })}
          {(Object.keys(DOOR) as Room[]).map((r) => {
            const [x, y, w, h] = DOOR[r];
            const open = r === step.room;
            return (
              <span key={r} className={open ? 'wj-door open' : 'wj-door'} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} aria-hidden="true">
                <span className="wj-glow" />
                <img src={`/rooms/door-${r}.webp`} alt="" />
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <polygon points="0,0 -34,-7 -34,107 0,100" />
                </svg>
              </span>
            );
          })}
        </div>
      </div>
      <div className="wj-words">
        <div className="wj-dots" aria-hidden="true">
          {STEPS.map((s, i) => (
            <i key={s.title} className={i === at ? 'on' : undefined} />
          ))}
        </div>
        <h2 key={step.title}>{step.title}</h2>
        <p>{step.line}</p>
        <button
          type="button"
          className="primary wj-next"
          onPointerDown={(e) => (touchedAt.current = e.pointerType === 'touch' ? performance.now() : -Infinity)}
          onClick={(e) => {
            if (tooSoon(e)) return;
            if (last) end();
            else setAt(at + 1);
          }}
        >
          {step.go ?? 'Next'}
        </button>
      </div>
    </div>
  );
}
