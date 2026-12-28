import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { THING_LINES, keep, lessonsOn } from '../houseLessons';
import { lc } from './layerTags';

// Hidden things in the house (Cat's picks Dec 9, on the Hidden things sheet): small surprises in the room drawings that
// move or appear when tapped, like the note on the art. Places are fractions of the room picture they sit on, so they
// stay on their object at any size. Only rooms the app shows as pictures have them: the Style and Sew covers' squares
// (the Sew room's moved from behind Finished when Finished became the bare wall, Cat's 1B, Dec 24). Things that move a drawn object (the chair, the dress) wait for the rooms' own layers.

type Kind = 'petal' | 'window' | 'pin' | 'machine' | 'chair' | 'dress' | 'rail';
type Box = [number, number, number, number]; // left, top, width, height, as fractions of the picture
interface Secret {
  kind: Kind;
  label: string;
  box: Box;
  /** A drawn thing that itself moves: its own picture, cut from the room (the room picture has it taken out), and the
   *  point it turns about, as fractions of its box. */
  prop?: { src: string; origin: [number, number] };
  /** Where it stands in the room, for the layering check: [depth in cm from the back wall, what it rests on]. */
  stands: [number, string];
}

// Every window in the house shows the weather of the season it is now (Cat: "match seasons and change").
type Season = 'winter' | 'spring' | 'summer' | 'autumn';
function seasonNow(d = new Date()): Season {
  const m = d.getMonth();
  return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}

type SecretRoom = 'style-cover' | 'sew-cover';
const SECRETS: Record<SecretRoom, Secret[]> = {
  // public/rooms/style.webp (square crop of the Style room hold)
  // The chair and the dress are their own pictures (from the films thread's layers, Dec 9) over the room with them taken
  // out: the chair's shell swivels round on its base, the dress swings on its hanger from the hook.
  'style-cover': [
    // The chair stands whole on the floor under the art, at its true size beside the rail (Dec 25, finer rooms: it used
    // to run off the foot of the square, which hid its new swivel base).
    { kind: 'chair', label: 'The chair', box: [0.0541, 0.6358, 0.2847, 0.3344], prop: { src: '/rooms/style-chair.webp', origin: [194 / 402, 462 / 472] }, stands: [150, 'floor'] },
    // The shift on the rail swings, then the closet opens into the collection (Cat, Dec 25: a tap on a collection piece
    // opens the closet view and the collection).
    { kind: 'dress', label: 'The pink dress', box: [0.4784, 0.2575, 0.2308, 0.5404], prop: { src: '/rooms/style-dress.webp', origin: [141 / 246, 3 / 576] }, stands: [50, 'the rail'] },
    // The other pieces on the rail, drawn in the room itself: the blouse, the vest and the slip.
    { kind: 'rail', label: 'The collection on the rail', box: [0.6115, 0.2811, 0.3699, 0.3952], stands: [50, 'the rail'] },
    { kind: 'petal', label: 'The orchid', box: [0.5811, 0.8385, 0.2027, 0.1621], stands: [120, 'floor'] },
  ],
  // public/rooms/sew.webp (square crop of the Sew room hold), drawn finer Dec 25: the window runs down the left, the
  // machine sits mid-table and the pincushion at the table's right end, past the thread.
  'sew-cover': [
    { kind: 'window', label: 'The window', box: [-0.0667, -0.2787, 0.2726, 1.1312], stands: [0, 'wall'] },
    { kind: 'pin', label: 'The pincushion', box: [0.8869, 0.5532, 0.0381, 0.0381], stands: [100, 'the sewing table'] },
    { kind: 'machine', label: 'The sewing machine', box: [0.5743, 0.4415, 0.2412, 0.1491], stands: [100, 'the sewing table'] },
  ],
};

const at = ([l, t, w, h]: Box) => ({ left: `${l * 100}%`, top: `${t * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
// A tap place stops at the picture's edge: one running past it (the chair, cut by the cover's square) was scrolled into
// view when tapped, shifting the whole room inside its frame.
const inside = ([l, t, w, h]: Box) => ({ width: `${(Math.min(w, 1 - l) / w) * 100}%`, height: `${(Math.min(h, 1 - t) / h) * 100}%` });

/** onRail: a tap on a collection piece on the Style rail opens the closet and the collection. */
export function RoomSecrets({ room, onRail }: { room: SecretRoom; onRail?: () => void }) {
  // Each tap restarts its thing, so a second tap plays it again.
  const [played, setPlayed] = useState<Record<string, number>>({});
  const [season] = useState(seasonNow);
  // The one line the tapped thing teaches (Learning in the house, Cat's 4B, Dec 25), across the room's foot for a while.
  const [told, setTold] = useState<string>();
  useEffect(() => {
    if (!told) return;
    const t = setTimeout(() => setTold(undefined), 9000);
    return () => clearTimeout(t);
  }, [told, played]);
  // The shift's swing before the closet opens: one wait at a time, and none left running once the room has gone.
  const toRail = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(toRail.current), []);
  // Once a place on the cover is picked the room walks in to it; the closet must not open over that walk, even when the
  // shift's swing was tapped just before (its wait would end first and take the visitor to the collection instead).
  const root = useRef<HTMLDivElement>(null);
  const toCloset = () => {
    if (onRail && !root.current?.closest('.walking')) onRail();
  };
  const play = (k: string) => (e: MouseEvent) => {
    // A tap on a secret plays it and goes no further (Finished, where the Sew room once was, closed on any tap).
    e.stopPropagation();
    setPlayed((p) => ({ ...p, [k]: (p[k] ?? 0) + 1 }));
    const lesson = lessonsOn ? THING_LINES[k] : undefined;
    if (lesson) {
      setTold(k);
      keep('lessons', lesson.id);
    }
    // A piece on the rail: the shift first swings on its hanger, then the closet opens; the others open it at once.
    if (onRail && k === 'rail') toCloset();
    else if (onRail && k === 'dress' && toRail.current === undefined) toRail.current = setTimeout(toCloset, 700);
  };
  return (
    <div className="room-secrets" ref={root}>
      {SECRETS[room].map((s) => (
        <div key={s.kind} className={`secret secret-${s.kind}`} style={at(s.box)} {...lc(s.label.replace(/^The /, 'the '), ...s.stands)}>
          {s.prop && (
            <img
              key={played[s.kind] ?? 0}
              className={played[s.kind] ? 'secret-prop moved' : 'secret-prop'}
              src={s.prop.src}
              alt=""
              style={{ transformOrigin: `${s.prop.origin[0] * 100}% ${s.prop.origin[1] * 100}%` }}
            />
          )}
          {!s.prop && s.kind !== 'rail' && played[s.kind] ? <Effect key={played[s.kind]} kind={s.kind} season={season} /> : null}
          <button type="button" className="secret-tap" aria-label={s.label} style={inside(s.box)} onClick={play(s.kind)} />
        </div>
      ))}
      {told && (
        // In the Sew room the strip sits at the top, clear of the tag on the sewing table.
        <p key={`${told}-${played[told]}`} className={room === 'sew-cover' ? 'secret-line top' : 'secret-line'} role="status">
          {THING_LINES[told].line}
        </p>
      )}
    </div>
  );
}

function Effect({ kind, season }: { kind: Kind; season: Season }) {
  if (kind === 'petal')
    return (
      <span className="secret-fx" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <i key={i} className="petal" style={{ animationDelay: `${i * 0.35}s` }} />
        ))}
      </span>
    );
  if (kind === 'pin')
    return (
      <svg className="secret-fx pin" viewBox="0 0 20 60" aria-hidden="true">
        <line x1="10" y1="16" x2="10" y2="58" stroke="#c9c9c9" strokeWidth="1.6" />
        <circle cx="10" cy="10" r="6" fill="#f4efe6" stroke="#1d1b19" strokeWidth="1.2" />
      </svg>
    );
  // The machine: a letter K stitches itself across a scrap of cloth on the table, for the one who sews here.
  if (kind === 'machine')
    return (
      <svg className="secret-fx stitch" viewBox="0 0 60 40" aria-hidden="true">
        <defs>
          <mask id="stitch-reveal">
            <path className="stitch-run" d="M20 8 L20 32 M36 8 L21 21 L37 32" fill="none" stroke="#fff" strokeWidth="5" pathLength="1" />
          </mask>
        </defs>
        <path d="M4 6 L56 3 L57 36 L3 37 Z" fill="#f1d5d0" stroke="#7a5a55" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M20 8 L20 32 M36 8 L21 21 L37 32" fill="none" stroke="#3a5aa6" strokeWidth="1.4" strokeDasharray="2.4 1.6" mask="url(#stitch-reveal)" />
      </svg>
    );
  // The window: weather drifts past the glass for a few seconds.
  return (
    <span className={`secret-fx weather ${season}`} aria-hidden="true">
      {Array.from({ length: season === 'summer' ? 0 : 32 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${((i * 53) % 30) / 10}s`, animationDuration: `${3 + ((i * 7) % 10) / 5}s` }} />
      ))}
    </span>
  );
}

