import { useEffect, useRef, useState } from 'react';
import { STEPS, type Step } from '../navigation';
import { EasierReading } from './EasierReading';
import { NoteCard } from './RoomNote';
import { WINGS, type Wing } from './WingFilm';

// The Maison (Cat's 1A 2A, Dec 9): the house icon in the header's corner opens the whole drawn house, the app's
// directory. No words on the doors (Cat's 4C): yours stands open, lit; the ones you've been through are shut with their
// light on; the ones still ahead are shut and dark. Tap a door to walk in. Carry on goes back to the chapter you were in, and Help and Your account live here too (How it works plays from the
// welcome and each room's own label, not from here: Cat, Dec 10), since the house
// icon took the account square's place.

/** Each chapter's door in the house drawing (public/rooms/house-lines.webp, 1080 x 1920): left, top, width, height,
 *  as fractions of the drawing. The same doors as HouseWalk's, which give their centres. */
const DOOR: Record<Step, [number, number, number, number]> = {
  measure: [0.435, 0.668, 0.132, 0.124],
  style: [0.435, 0.494, 0.132, 0.124],
  export: [0.435, 0.323, 0.132, 0.124],
  sew: [0.435, 0.151, 0.132, 0.124],
};

/** Each floor's hanging lamp in the drawing, as fractions: lit on your floor, faintly on the floors behind you. */
const LAMP: Record<Step, [number, number]> = {
  measure: [0.63, 0.66],
  style: [0.403, 0.488],
  export: [0.63, 0.315],
  sew: [0.394, 0.191],
};

/** The owner's house (Cat, Dec 9): the same house drawn a little smaller (0.847) so the other wings fit round it
 *  (public/rooms/house-wings-lines.webp, from the house wings thread's creative/house-wings/for-maison/). */
const WIDE = { k: 0.8469, x: 0.1328, y: 0.0804 };
const fit = (wide: boolean, [x, y, w, h]: number[]) => (wide ? [x * WIDE.k + WIDE.x, y * WIDE.k + WIDE.y, w * WIDE.k, h * WIDE.k] : [x, y, w, h]);

/** Each wing's entrance in the owner's house, as fractions: the Home window, the Lingerie arch, the Swim door, the Kids
 *  turret and Menswear's turning arrow at the far eave (the men's rooms are round the far side of the house). */
const WING_AT: Partial<Record<Wing, [number, number, number, number]>> = {
  home: [0.3793, 0.7596, 0.1156, 0.1216],
  lingerie: [0.6215, 0.5124, 0.0648, 0.0917],
  swim: [0.5696, 0.7871, 0.0841, 0.1088],
  kids: [0.0226, 0.1687, 0.2063, 0.3521],
  menswear: [0.8657, 0.2, 0.0913, 0.0875],
};

/** Where each wing's name is written beside its entrance. Written by the page rather than drawn into the picture, so
 *  it stays readable on a phone, where the drawn names came out about 8 px. */
const WING_WORD: Partial<Record<Wing, [number, number]>> = {
  home: [0.439, 0.777],
  // Lingerie's arch sits tight between the Style door and the stair, so its name starts over the arch and reads on.
  lingerie: [0.607, 0.535],
  swim: [0.611, 0.799],
  kids: [0.1, 0.177],
  menswear: [0.917, 0.208],
};

/** Where each door sits from yours: been through, yours, or not reached yet. */
const where = (door: Step, here: Step) => {
  const order = STEPS.map((s) => s.id);
  const d = order.indexOf(door);
  const h = order.indexOf(here);
  return d === h ? 'here' : d < h ? 'been' : 'ahead';
};

const CARRY_ON: Record<Step, string> = { measure: 'Carry on measuring', style: 'Carry on styling', export: 'Carry on printing', sew: 'Carry on sewing' };

interface Props {
  /** The chapter you were last in, lit. */
  here: Step;
  /** The person's name, beside Your account, when given. */
  name?: string;
  onDoor: (to: Step) => void;
  /** Plays a chapter's film again. */
  onFilm: (s: Step) => void;
  onHelp: () => void;
  onAccount: () => void;
  /** The owner view's other wings (Home, Lingerie, Swim, Menswear, Kids); left out for everyone else. */
  onWing?: (w: Wing) => void;
}

export function Maison({ here, name, onDoor, onFilm, onHelp, onAccount, onWing }: Props) {
  const [note, setNote] = useState(false);
  // A tapped door: the house leans in to it for a moment before the chapter opens, as the house walk does.
  const [into, setInto] = useState<Step>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (to: Step) => {
    if (into) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tests = false;
    try {
      tests = localStorage.getItem('maison-trace-no-covers') === '1';
    } catch {
      // Storage blocked: the door still opens, with the lean in.
    }
    if (still || tests) return onDoor(to);
    setInto(to);
    timer.current = setTimeout(() => {
      onDoor(to);
      // Style's cover can open over the house rather than leave it: the house comes back as it was behind the cover.
      setInto(undefined);
    }, 520);
  };
  const wide = !!onWing;
  // The plaque's place in the house walk's drawing (the same house), moved with the house in the owner's wider frame.
  const [px, py] = fit(wide, [0.222, 0.842, 0, 0]);
  const origin = (s: Step) => {
    const [x, y, w, h] = fit(wide, DOOR[s]);
    return `${(x + w / 2) * 100}% ${(y + h / 2) * 100}%`;
  };
  return (
    <section className="maison" aria-labelledby="maison-title">
      <div className="maison-house-col">
        <h1 id="maison-title" className="maison-title">
          The Maison
        </h1>
        <div className={into ? 'maison-house into' : 'maison-house'} style={into ? { transformOrigin: origin(into) } : undefined}>
          <img src={wide ? '/rooms/house-wings-lines.webp' : '/rooms/house-lines.webp'} alt="" />
          {STEPS.map((s) => {
            const at = where(s.id, here);
            if (at === 'ahead') return null;
            const [lx, ly] = fit(wide, [...LAMP[s.id], 0, 0]);
            return <span key={`lamp-${s.id}`} className={`maison-lamp ${at}`} style={{ left: `${lx * 100}%`, top: `${ly * 100}%` }} aria-hidden="true" />;
          })}
          {STEPS.map((s) => {
            const [x, y, w, h] = fit(wide, DOOR[s.id]);
            const at = where(s.id, here);
            return (
              <button
                key={s.id}
                type="button"
                className={`maison-door ${at}`}
                style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
                aria-label={at === 'here' ? `${s.label}, you are here` : at === 'been' ? `${s.label}, been through` : s.label}
                aria-current={at === 'here' ? 'step' : undefined}
                onClick={() => go(s.id)}
              >
                {at !== 'ahead' && <span className="maison-light" aria-hidden="true" />}
                {at === 'here' && (
                  // The door swung open on its hinge (the handle is on the right), its room showing through: only
                  // your door is open, so only your room shows (Cat, Dec 9).
                  <>
                    <img className="maison-open-room" src={`/rooms/door-${s.id === 'export' ? 'print' : s.id}.webp`} alt="" />
                    <svg className="maison-open" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <polygon points="0,0 -34,-7 -34,107 0,100" className="maison-open-leaf" />
                      <circle cx="-28" cy="52" r="2.2" className="maison-open-knob" />
                    </svg>
                  </>
                )}
              </button>
            );
          })}
          {onWing &&
            WINGS.map((wg) => {
              const at = WING_WORD[wg.id];
              return (
                at && (
                  <span key={`word-${wg.id}`} className={`maison-wing-word ${wg.id}`} style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }} aria-hidden="true">
                    {wg.label}
                  </span>
                )
              );
            })}
          {onWing &&
            WINGS.map((wg) => {
              const box = WING_AT[wg.id];
              if (!box) return null;
              const [x, y, w, h] = box;
              return (
                <button
                  key={wg.id}
                  type="button"
                  className="maison-door maison-wing"
                  style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
                  aria-label={`${wg.label} wing`}
                  onClick={() => onWing(wg.id)}
                />
              );
            })}
          {/* What Maison Tracé means is a little brass plaque on the wall by the front door, opened with a tap, as in the
              house walk: not a row in the list (Cat, Dec 10). */}
          <button type="button" className="house-plaque maison-plaque" style={{ left: `${px * 100}%`, top: `${py * 100}%`, width: `${(wide ? WIDE.k : 1) * 8.5}%` }} aria-label="What Maison Tracé means" onClick={() => setNote(true)} />
        </div>
        {/* On a phone the reading eye sits on the wall beside the house's foot, not in the screen's corner over the rows. */}
        <EasierReading inPicture />
      </div>
      <div className="maison-side">
        <button type="button" className="primary maison-go" onClick={() => go(here)}>
          {CARRY_ON[here]}
        </button>
        {/* Owner view only, while those collections are hidden: each wing's entrance is drawn on the house, and said here in words. */}
        {onWing && (
          <nav className="maison-wings" aria-label="The other wings">
            <p className="maison-wings-label">The other wings</p>
            <div className="maison-films">
              {WINGS.map((w) => (
                <button key={w.id} type="button" className="secondary" onClick={() => onWing(w.id)}>
                  {w.label}
                </button>
              ))}
            </div>
          </nav>
        )}
        <nav className="maison-rows" aria-label="In the house">
          {/* Each door's film, to watch again: they play once on their own, the first time through each door. */}
          <details className="maison-fold">
            <summary className="maison-row">The house films</summary>
            <div className="maison-films">
              {STEPS.map((s) => (
                <button key={s.id} type="button" className="secondary" onClick={() => onFilm(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
          </details>
          <button type="button" className="maison-row" onClick={onHelp}>
            Help and feedback <span aria-hidden="true">›</span>
          </button>
          <button type="button" className="maison-row" onClick={onAccount}>
            <span>
              Your account{name && <span className="maison-row-note"> {name}</span>}
            </span>{' '}
            <span aria-hidden="true">›</span>
          </button>
        </nav>
      </div>
      {note && <NoteCard id="maison" onClose={() => setNote(false)} />}
    </section>
  );
}
