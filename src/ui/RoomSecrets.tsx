import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { lc } from './layerTags';

// Hidden things in the house (Cat's picks Dec 9, on the Hidden things sheet): small surprises in the room drawings that
// move or appear when tapped, like the note on the art. Places are fractions of the room picture they sit on, so they
// stay on their object at any size. Only rooms the app shows as pictures have them: the Style cover's square and the
// Sew room behind Finished. Things that move a drawn object (the chair, the dress) wait for the rooms' own layers.

type Kind = 'petal' | 'window' | 'pin' | 'machine' | 'chair' | 'dress' | 'rail' | 'cat';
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

type SecretRoom = 'style-cover' | 'sew-tall' | 'sew-wide';
const SECRETS: Record<SecretRoom, Secret[]> = {
  // public/rooms/style.webp (square crop of the Style room hold)
  // The chair and the dress are their own pictures (from the films thread's layers, Dec 9) over the room with them taken
  // out: the chair's shell swivels round on its base, the dress swings on its hanger from the hook.
  'style-cover': [
    // The chair stands whole on the floor under the art, at its true size beside the rail (Dec 25, finer rooms: it used
    // to run off the foot of the square, which hid its new swivel base).
    { kind: 'chair', label: 'The chair', box: [0.06, 0.64, 0.281, 0.33], prop: { src: '/rooms/style-chair.webp', origin: [194 / 402, 462 / 472] }, stands: [150, 'floor'] },
    // The shift on the rail swings, then the closet opens into the collection (Cat, Dec 25: a tap on a collection piece
    // opens the closet view and the collection).
    { kind: 'dress', label: 'The pink dress', box: [481 / 1080, 288 / 1080, 246 / 1080, 576 / 1080], prop: { src: '/rooms/style-dress.webp', origin: [141 / 246, 3 / 576] }, stands: [50, 'the rail'] },
    // The other pieces on the rail, drawn in the room itself: the blouse, the vest and the slip.
    { kind: 'rail', label: 'The collection on the rail', box: [0.6, 0.29, 0.375, 0.355], stands: [50, 'the rail'] },
    { kind: 'petal', label: 'The orchid', box: [0.58, 0.84, 0.2, 0.16], stands: [120, 'floor'] },
  ],
  // public/rooms/sew-tall.webp and sew-wide.webp
  // Both drawn Dec 25 for the finer rooms: the tall one closer, so its table runs off the right edge and the pincushion
  // sits at the table's left end; in the wide one it sits at the right end, past the thread.
  'sew-tall': [
    { kind: 'window', label: 'The window', box: [0, 0, 0.22, 0.73], stands: [0, 'wall'] },
    { kind: 'pin', label: 'The pincushion', box: [0.295, 0.48, 0.08, 0.045], stands: [100, 'the sewing table'] },
    { kind: 'machine', label: 'The sewing machine', box: [0.48, 0.36, 0.45, 0.16], stands: [100, 'the sewing table'] },
  ],
  'sew-wide': [
    { kind: 'window', label: 'The window', box: [0.05, 0, 0.145, 0.7], stands: [0, 'wall'] },
    { kind: 'pin', label: 'The pincushion', box: [0.485, 0.395, 0.04, 0.06], stands: [100, 'the sewing table'] },
    { kind: 'machine', label: 'The sewing machine', box: [0.295, 0.24, 0.185, 0.2], stands: [100, 'the sewing table'] },
  ],
};

// The little ink cat sits in one room a visit, a different one each time, and strolls off when tapped.
const CAT_SPOTS: Partial<Record<SecretRoom, Box>> = {
  'style-cover': [0.592, 0.17, 0.07, 0.11], // on the rail's top bar, between the shift's and the blouse's hangers
  'sew-tall': [0.12, 0.83, 0.11, 0.08], // on the floor under the window
  'sew-wide': [0.6, 0.79, 0.045, 0.1], // on the floor beside the table
};
const CAT_KEY = 'maison-trace-cat-room';
const CAT_GONE = 'maison-trace-cat-gone';
function catRoom(): string | undefined {
  try {
    let at = sessionStorage.getItem(CAT_KEY);
    if (!at) {
      // Style or Sew, chosen afresh each visit (the wide and tall Sew rooms count as one place).
      at = Math.random() < 0.5 ? 'style' : 'sew';
      sessionStorage.setItem(CAT_KEY, at);
    }
    return sessionStorage.getItem(CAT_GONE) ? undefined : at;
  } catch {
    return undefined;
  }
}

const at = ([l, t, w, h]: Box) => ({ left: `${l * 100}%`, top: `${t * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
// A tap place stops at the picture's edge: one running past it (the chair, cut by the cover's square) was scrolled into
// view when tapped, shifting the whole room inside its frame.
const inside = ([l, t, w, h]: Box) => ({ width: `${(Math.min(w, 1 - l) / w) * 100}%`, height: `${(Math.min(h, 1 - t) / h) * 100}%` });

/** onRail: a tap on a collection piece on the Style rail opens the closet and the collection. */
export function RoomSecrets({ room, onRail }: { room: SecretRoom; onRail?: () => void }) {
  // Each tap restarts its thing, so a second tap plays it again.
  const [played, setPlayed] = useState<Record<string, number>>({});
  const [catOff, setCatOff] = useState(false);
  const [cat] = useState(() => catRoom() === room.split('-')[0] && CAT_SPOTS[room]);
  const [season] = useState(seasonNow);
  // The shift's swing before the closet opens: one wait at a time, and none left running once the room has gone.
  const toRail = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(toRail.current), []);
  const play = (k: string) => (e: MouseEvent) => {
    // The Sew room behind Finished closes on a tap: a tap on a secret stays in the room.
    e.stopPropagation();
    setPlayed((p) => ({ ...p, [k]: (p[k] ?? 0) + 1 }));
    // A piece on the rail: the shift first swings on its hanger, then the closet opens; the others open it at once.
    if (onRail && k === 'rail') onRail();
    else if (onRail && k === 'dress' && toRail.current === undefined) toRail.current = setTimeout(onRail, 700);
  };
  return (
    <div className="room-secrets">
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
      {cat && (
        <div className={catOff ? 'secret secret-cat off' : 'secret secret-cat'} style={at(cat)} {...(room === 'style-cover' ? lc('the cat', 50, 'the rail') : lc('the cat', 160))}>
          <InkCat />
          {!catOff && (
            <button
              type="button"
              className="secret-tap"
              aria-label="The cat"
              onClick={(e) => {
                e.stopPropagation();
                setCatOff(true);
                try {
                  sessionStorage.setItem(CAT_GONE, '1');
                } catch {
                  // Storage blocked: the cat may sit there again on this visit, which does no harm.
                }
              }}
            />
          )}
        </div>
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

// A small cat drawn in ink, sitting, its tail curled round.
function InkCat() {
  return (
    <svg className="ink-cat" viewBox="-40 -110 100 112" aria-hidden="true">
      <g fill="#1d1b19">
        <path d="M-30 0 C -34 -40, -20 -62, 0 -64 C 20 -62, 30 -40, 26 0 Z" />
        <circle cx="0" cy="-78" r="18" />
        <path d="M-15 -90 L-12 -106 L-3 -94 Z M15 -90 L12 -106 L3 -94 Z" />
      </g>
      <path className="ink-cat-tail" d="M24 -4 C 50 -6, 56 -30, 44 -48" fill="none" stroke="#1d1b19" strokeWidth="6" strokeLinecap="round" />
      <circle cx="-6" cy="-80" r="2.4" fill="#f1d5d0" />
      <circle cx="6" cy="-80" r="2.4" fill="#f1d5d0" />
    </svg>
  );
}
