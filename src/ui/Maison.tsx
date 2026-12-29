import { useEffect, useRef, useState } from 'react';
import { STEPS, type Step } from '../navigation';
import { AtticFilm, PROJECTOR_AT, ProjectorDrawing } from './AtticFilm';
import { EasierReading } from './EasierReading';
import { HouseGift } from './HouseGift';
import { lc } from './layerTags';
import type { Account } from '../account';
import { playSoundLoop } from './eyeKlock';
import { NoteCard } from './RoomNote';
import { Notebook } from './Notebook';
import { lessonsOn } from '../houseLessons';
import { doorFilmDue } from './ChapterFilm';
import { WINGS, type Wing } from './WingFilm';

// The Maison (Cat's 1A 2A, Dec 9): the house icon in the header's corner opens the whole drawn house, the app's
// directory. No words on the doors (Cat's 4C): yours stands open, lit; the ones you've been through are shut with their
// light on; the ones still ahead are shut and dark. Tap a door to walk in. Carry on goes back to the chapter you were in, and Help and Your account live here too, since the house
// icon took the account square's place.

/** Each chapter's door in the house drawing (public/rooms/house-lines.webp, 1080 x 1920): left, top, width, height,
 *  as fractions of the drawing. The same doors as the house films'. */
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
 *  (public/rooms/wings/house-wide-plain.webp; each wing's entrance is its own layer, wing-<wing>.webp, cut from the house
 *  wings thread's creative/house-wings/for-maison/ entrances, drawn on only when that wing is picked). */
const WIDE = { k: 0.8469, x: 0.1328, y: 0.0804 };
const fit = (wide: boolean, [x, y, w, h]: number[]) => (wide ? [x * WIDE.k + WIDE.x, y * WIDE.k + WIDE.y, w * WIDE.k, h * WIDE.k] : [x, y, w, h]);

/** Each wing's entrance in the owner's house, as fractions: the Home window, the Lingerie arch, the Swim door, the Kids
 *  turret and Menswear's turning arrow at the far eave (the men's rooms are round the far side of the house). */
const WING_AT: Partial<Record<Wing, [number, number, number, number]>> = {
  home: [0.3793, 0.7596, 0.1156, 0.1216],
  lingerie: [0.6215, 0.5124, 0.0648, 0.0917],
  swim: [0.5659, 0.7699, 0.0914, 0.1257],
  kids: [0.0226, 0.1687, 0.2063, 0.3521],
  menswear: [0.8657, 0.2, 0.0913, 0.0875],
};

/** Where each wing's name is written beside its entrance. Written by the page rather than drawn into the picture, so
 *  it stays readable on a phone, where the drawn names came out about 8 px. */
const WING_WORD: Partial<Record<Wing, [number, number]>> = {
  home: [0.439, 0.777],
  // Lingerie's arch sits tight between the Style door and the stair, so its name starts over the arch and reads on.
  lingerie: [0.607, 0.535],
  swim: [0.611, 0.782],
  kids: [0.1, 0.177],
  menswear: [0.917, 0.208],
};

/** Where each door sits from yours: been through, yours, or not reached yet. On the example body alone, Measure was
 *  never been through, so its door stays dark unless you are in it (Cat's pick, Dec 28). */
const where = (door: Step, here: Step, measured = true) => {
  if (door === 'measure' && here !== 'measure' && !measured) return 'ahead';
  const order = STEPS.map((s) => s.id);
  const d = order.indexOf(door);
  const h = order.indexOf(here);
  return d === h ? 'here' : d < h ? 'been' : 'ahead';
};

const CARRY_ON: Record<Step, string> = { measure: 'Carry on measuring', style: 'Carry on styling', export: 'Carry on printing', sew: 'Carry on sewing' };

interface Props {
  /** The chapter you were last in, lit. */
  here: Step;
  /** False while only the example body's numbers are in. */
  measured?: boolean;
  /** For the hidden gift: which taste this account could find. */
  account: Account;
  /** The person's name, beside Your account, when given. */
  name?: string;
  onDoor: (to: Step) => void;
  onHelp: () => void;
  onAccount: () => void;
  /** The owner view's other wings (Home, Lingerie, Swim, Menswear, Kids); left out for everyone else. */
  onWing?: (w: Wing) => void;
}

export function Maison({ here, measured = true, account, name, onDoor, onHelp, onAccount, onWing }: Props) {
  const [note, setNote] = useState(false);
  const [book, setBook] = useState(false);
  // A wing tapped in the list (Cat, Dec 10: the house is the portal): its entrance lights up on the house, the house
  // leans in to it, then its film takes you in.
  const [lit, setLit] = useState<Wing>();
  const house = useRef<HTMLDivElement>(null);
  // A tapped door: the house leans in to it for a moment before the chapter opens, as the house walk does.
  const [into, setInto] = useState<Step>();
  // A door swinging open as you go through it, once its film has played.
  const [swinging, setSwinging] = useState<Step>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (to: Step) => {
    // Not while a wing is lighting up or a door swings open: both would go somewhere.
    if (into || lit || swinging) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tests = false;
    try {
      tests = localStorage.getItem('maison-trace-no-covers') === '1';
    } catch {
      // Storage blocked: the door still opens, with the lean in.
    }
    if (still || tests) return onDoor(to);
    const lean = () => {
      setInto(to);
      timer.current = setTimeout(() => {
        onDoor(to);
        // Style's cover can open over the house rather than leave it: the house comes back as it was behind the cover.
        setInto(undefined);
        setSwinging(undefined);
      }, 520);
    };
    // A door whose film has played swings open on its room first, then the house leans in: about 1.5 s in all
    // (Cat's 2B, Dec 21). Your own door already stands open.
    if (doorFilmDue(to) || where(to, here, measured) === 'here') return lean();
    setSwinging(to);
    clearTimeout(timer.current);
    timer.current = setTimeout(lean, 950);
  };
  const wide = !!onWing;
  const centre = ([x, y, w, h]: number[]) => `${(x + w / 2) * 100}% ${(y + h / 2) * 100}%`;
  const origin = (s: Step) => centre(fit(wide, DOOR[s]));
  const entrance = (w: Wing) => WING_AT[w === 'menswear-style' ? 'menswear' : w]!;
  const [leaning, setLeaning] = useState(false);
  const goWing = (w: Wing) => {
    if (!onWing || lit || into) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tests = false;
    try {
      tests = localStorage.getItem('maison-trace-no-covers') === '1';
    } catch {
      // Storage blocked: the wing still lights up first.
    }
    if (still || tests) return onWing(w);
    // On a phone the rows sit under the house: bring the house back into view so the wing is seen lighting up.
    if (house.current && house.current.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    setLit(w);
    timer.current = setTimeout(() => {
      setLeaning(true);
      timer.current = setTimeout(() => {
        onWing(w);
        setLit(undefined);
        setLeaning(false);
      }, 520);
    }, 1500);
  };
  const [px, py] = fit(wide, [0.222, 0.842, 0, 0]);
  // The attic projector, owner view only for now (Cat, Dec 11).
  const [reel, setReel] = useState(false);
  const plaque = useRef<HTMLButtonElement>(null);
  const reelSound = useRef<(() => void) | null>(null);
  const playReel = () => {
    reelSound.current?.();
    // Started here, inside the tap, which is what lets a phone play it.
    reelSound.current = playSoundLoop('/sounds/film-reel.mp3', 0.9, 0.35, 3);
    setReel(true);
  };
  const stopReel = () => {
    reelSound.current?.();
    reelSound.current = null;
    setReel(false);
  };
  useEffect(() => () => reelSound.current?.(), []);
  const projector = useRef<HTMLButtonElement>(null);
  const [jx, jy, jw, jh] = fit(wide, PROJECTOR_AT);
  return (
    <section className={reel ? 'maison projecting' : 'maison'} aria-labelledby="maison-title">
      <div className="maison-house-col">
        <h1 id="maison-title" className="maison-title">
          The Maison
        </h1>
        <div
          ref={house}
          className={into || leaning ? 'maison-house into' : 'maison-house'}
          style={into ? { transformOrigin: origin(into) } : lit ? { transformOrigin: centre(entrance(lit)) } : undefined}
        >
          <img src={wide ? '/rooms/wings/house-wide-plain.webp' : '/rooms/house-lines.webp'} alt="" />
          {!wide && <img className="maison-moon" src="/rooms/moon.webp" alt="" />}
          {/* The wing picked in the list draws itself onto the house and lights up, then the house leans in to it (Cat's
              5B, Dec 10); the rest of the time the owner's house looks like everyone else's. */}
          {lit && <img className="maison-wing-layer" {...lc('wing entrance drawing', 0, 'wall')} src={`/rooms/wings/wing-${lit === 'menswear-style' ? 'menswear' : lit}.webp`} alt="" />}
          {STEPS.map((s) => {
            const at = where(s.id, here, measured);
            if (at === 'ahead') return null;
            const [lx, ly] = fit(wide, [...LAMP[s.id], 0, 0]);
            return <span key={`lamp-${s.id}`} className={`maison-lamp ${at}`} {...lc(`${s.label} lamp`, 30, 'ceiling')} style={{ left: `${lx * 100}%`, top: `${ly * 100}%` }} aria-hidden="true" />;
          })}
          {STEPS.map((s) => {
            const [x, y, w, h] = fit(wide, DOOR[s.id]);
            const at = where(s.id, here, measured);
            return (
              <button
                key={s.id}
                type="button"
                className={`maison-door ${at}`}
                {...lc(`${s.label} door`, 2)}
                style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
                aria-label={at === 'here' ? `${s.label}, you are here` : at === 'been' ? `${s.label}, been through` : s.label}
                aria-current={at === 'here' ? 'step' : undefined}
                onClick={() => go(s.id)}
              >
                {at !== 'ahead' && <span className="maison-light" data-soft="1" aria-hidden="true" />}
                {swinging === s.id && at !== 'here' && (
                  <>
                    <img className="maison-open-room" src={`/rooms/door-${s.id === 'export' ? 'print' : s.id}.webp`} alt="" />
                    <span className="maison-swing" aria-hidden="true" />
                  </>
                )}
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
              if (!(lit && entrance(lit) === WING_AT[wg.id])) return null;
              return (
                at && (
                  <span key={`word-${wg.id}`} className={`maison-wing-word ${wg.id}${lit && entrance(lit) === WING_AT[wg.id] ? ' lit' : ''}`} style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }} aria-hidden="true">
                    {wg.label}
                  </span>
                )
              );
            })}
          {/* What Maison Tracé means is a brass plaque on the wall by the front door, opened with a tap (Cat, Dec 10), as
              in the house walk, not a row in the list. */}
          {onWing && (
            <button type="button" ref={projector} className="maison-projector" {...lc('attic projector', 60)} style={{ left: `${jx * 100}%`, top: `${jy * 100}%`, width: `${jw * 100}%`, height: `${jh * 100}%` }} aria-label="The projector in the attic" onClick={playReel}>
              <ProjectorDrawing />
            </button>
          )}
          <button type="button" ref={plaque} className="house-plaque maison-plaque" {...lc('brass plaque', 2, 'wall')} style={{ left: `${px * 100}%`, top: `${py * 100}%`, width: `${(wide ? WIDE.k : 1) * 8.5}%` }} aria-label="What Maison Tracé means" onClick={() => setNote(true)} />
          {/* The hidden gift's key, high on the Print floor's wall beside its lamp, in a season it hangs on the house. */}
          <HouseGift spot="house" account={account} keyAt={fit(wide, [0.682, 0.262, 0.05, 0.12]) as [number, number, number, number]} boxAt={fit(wide, [0.585, 0.419, 0.045, 0.03]) as [number, number, number, number]} />
        </div>
        {/* On a phone the reading eye sits on the wall beside the house's foot, not in the screen's corner over the rows. */}
        <EasierReading inPicture />
      </div>
      <div className="maison-side">
        <button type="button" className="primary maison-go" onClick={() => go(here)}>
          {CARRY_ON[here]}
        </button>
        {/* The house is the portal to every collection (Cat, Dec 10): her order, Womenswear last with its own Swim and
            Lingerie in a drop-down. Owner view only while those collections are hidden: everyone else's house is
            Womenswear alone, which Carry on already opens. The chapter films play through the doors, not from a list. */}
        <nav className="maison-rows" aria-label="In the house">
          {onWing && (
            <>
              {/* One row: the men's rooms are Menswear's chapters, not branches of their own (Cat's 6B, Dec 10). */}
              <button type="button" className="maison-row" onClick={() => goWing('menswear')}>
                Menswear <span aria-hidden="true">›</span>
              </button>
              <button type="button" className="maison-row" onClick={() => goWing('kids')}>
                Kids <span aria-hidden="true">›</span>
              </button>
              <button type="button" className="maison-row" onClick={() => goWing('home')}>
                Home <span aria-hidden="true">›</span>
              </button>
              <details className="maison-fold">
                <summary className="maison-row">Womenswear</summary>
                <div className="maison-films">
                  <button type="button" className="secondary" onClick={() => goWing('swim')}>
                    Swim
                  </button>
                  <button type="button" className="secondary" onClick={() => goWing('lingerie')}>
                    Lingerie
                  </button>
                </div>
              </details>
            </>
          )}
          <button type="button" className="maison-row" onClick={onAccount}>
            <span>
              Your account{name && <span className="maison-row-note"> {name}</span>}
            </span>{' '}
            <span aria-hidden="true">›</span>
          </button>
          <button type="button" className="maison-row" onClick={onHelp}>
            Help and feedback <span aria-hidden="true">›</span>
          </button>
          {lessonsOn && (
            <button type="button" className="maison-row" onClick={() => setBook(true)}>
              Your notebook <span aria-hidden="true">›</span>
            </button>
          )}
        </nav>
      </div>
      {note && <NoteCard id="maison" from={plaque.current} onClose={() => setNote(false)} />}
      {book && <Notebook onClose={() => setBook(false)} />}
      {reel && house.current && projector.current && <AtticFilm house={house.current} projector={projector.current} onClose={stopReel} />}
    </section>
  );
}
