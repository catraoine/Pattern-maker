import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { lc } from './layerTags';
import { keep, lessonFor, sourceSite, type Lesson, type RoomId } from '../houseLessons';

// Notes to find in the house (Cat, Dec 9: 1A 2A 3ABCD on "The Maison note and more"): a small paper tag hangs in each
// room, and the brass plaque by the house's front door; a tap opens a short card on the wall with something worth
// knowing. Friendly, never a rule sheet. Measure and Print hold their notes ready for when their rooms are in the app.

type NoteId = 'maison' | 'measure' | 'style' | 'print' | 'sew';

interface Note {
  title: string;
  /** The title set as the house's wordmark, MAISON over TRACÉ, rather than in plain type. */
  mark?: boolean;
  /** A dictionary-style line, set apart from the rest: its headword, said bold, then what it means. */
  define?: { word: string; means: string };
  lines: string[];
  /** Signed off in handwriting. */
  sign?: string;
}

// Every claim here is true in the app (checked Dec 9): the 10 cm test square is on the pattern's first pages, Print says
// "Print at 100% (actual size)", the copy shop way asks for A0, What to make has the photo, words, collection, era and
// block ways in, and Sew it opens one step at a time with Next step.
const NOTES: Record<NoteId, Note> = {
  maison: {
    // Just the wordmark and the definition, quick to take in (Cat, Dec 15). No sounding-out of the name, ever (Cat's
    // rule), and no lines under it.
    title: 'Maison Tracé',
    mark: true,
    define: { word: 'tracé (noun)', means: ', in tailoring: the drafted line of a pattern, its outline traced onto paper, then onto cloth.' },
    lines: [],
  },
  measure: {
    title: 'Take your time here',
    lines: [
      'Your measurements make or break the fit: every line of your pattern comes from them.',
      'So grab a friend to hold the tape, stand the way you normally do, and measure twice. It’s worth it.',
    ],
  },
  style: {
    title: 'Start anywhere',
    lines: [
      'The rail is just one way in. Start from a photo, your own words, the collection, an era piece or a plain block, then change any line you like.',
      'Whatever you make is drafted to you.',
    ],
  },
  print: {
    title: 'Before you cut',
    lines: [
      'Print at 100% (actual size), never “fit to page”.',
      'Then measure the test square. If it’s 10 cm, everything is right; if not, check the print setting before you tape the pages.',
      'Or skip the taping and take the A0 file to a copy shop.',
    ],
  },
  sew: {
    title: 'Sew along',
    lines: [
      '“Start sewing” opens your steps one at a time, each drawn from your own pattern’s pieces.',
      'Keep it open beside the machine and tap “Next step” as you go.',
    ],
  },
};

/** The card itself, over the whole screen; a tap anywhere, the close mark or Escape closes it. */
/** `lesson`: this visit's note from the room's deck (houseLessons.ts), shown in place of the room's own note. */
export function NoteCard({ id, onClose, from, lesson }: { id: NoteId; onClose: () => void; from?: HTMLElement | null; lesson?: Lesson }) {
  const n: Note = lesson ? { title: lesson.title, lines: [lesson.line] } : NOTES[id];
  // Opened from something on the wall (the plaque), the card grows out of it, so it's clear where it came from.
  const [origin] = useState(() => {
    if (!from) return undefined;
    const r = from.getBoundingClientRect();
    return { '--from-x': `${r.left + r.width / 2 - window.innerWidth / 2}px`, '--from-y': `${r.top + r.height / 2 - window.innerHeight / 2}px` } as CSSProperties;
  });
  useEffect(() => {
    // Caught first and kept to itself, so Escape closes only the note, not the cover or room it opened over.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return createPortal(
    <div
      className="room-note"
      onClick={(e) => {
        // Inside a room that closes on any tap (Sew's Finished), the note's own tap stays its own.
        e.stopPropagation();
        onClose();
      }}
    >
      <div className={origin ? 'room-note-card from-wall' : 'room-note-card'} style={origin} role="dialog" aria-modal="true" aria-labelledby="room-note-title">
        <button type="button" className="room-note-x" aria-label="Close" autoFocus onClick={onClose}>
          ×
        </button>
        {n.mark ? (
          <h2 id="room-note-title" className="room-note-mark" aria-label={n.title}>
            <span aria-hidden="true">Maison</span>
            <span aria-hidden="true">Tracé</span>
          </h2>
        ) : (
          <h2 id="room-note-title">{n.title}</h2>
        )}
        {n.define && (
          <p className="room-note-define">
            <b>{n.define.word}</b>
            {n.define.means}
          </p>
        )}
        {n.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
        {n.sign && <p className="room-note-sign">{n.sign}</p>}
        {lesson && (
          <p className="room-note-source">
            Checked against{' '}
            <a href={lesson.source} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
              {sourceSite(lesson.source)}
            </a>
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** A little paper swing tag in a room drawing, hung at [x, y] (fractions of the drawing); a tap opens its note. */
/** stands: where the tag hangs, for the layering check: [depth in cm from the back wall, what it hangs on]. */
/** pinned: the tag's string is held by a pearl-head pin, as on the form's shoulder (Cat, Dec 25), not tied to a rail or table. */
export function NoteTag({ id, at, label, stands, pinned }: { id: NoteId; at: [number, number]; label: string; stands: [number, string]; pinned?: boolean }) {
  const [open, setOpen] = useState(false);
  // Found when the tag is opened, so a visit that never opens it doesn't move its deck on.
  const [lesson, setLesson] = useState<Lesson>();
  return (
    <>
      <button
        type="button"
        className={pinned ? 'note-tag pinned' : 'note-tag'}
        style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }}
        aria-label={label}
        {...lc('the tag', ...stands)}
        onClick={(e) => {
          e.stopPropagation();
          const now = id === 'maison' ? undefined : lessonFor(id as RoomId);
          setLesson(now);
          setOpen(true);
          if (now) keep('lessons', now.id);
        }}
      >
        <svg viewBox="0 0 24 44" aria-hidden="true">
          <path d="M12 0 L12 14" stroke="#2b2418" strokeWidth="1" />
          <path d="M5 14 L19 14 L22 20 L22 42 L2 42 L2 20 Z" fill="#efe4cc" stroke="#2b2418" strokeWidth="1.2" />
          <circle cx="12" cy="19" r="1.8" fill="none" stroke="#2b2418" />
          {pinned && (
            <>
              <defs>
                <radialGradient id="note-pearl" cx="0.38" cy="0.35" r="0.7">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="0.55" stopColor="#efe9dc" />
                  <stop offset="1" stopColor="#c4bba8" />
                </radialGradient>
              </defs>
              <circle cx="12" cy="3.2" r="3" fill="url(#note-pearl)" stroke="#5f594d" strokeWidth="0.6" />
              <circle cx="11.1" cy="2.3" r="0.8" fill="#fff" opacity="0.9" />
            </>
          )}
        </svg>
      </button>
      {open && <NoteCard id={id} lesson={lesson} onClose={() => setOpen(false)} />}
    </>
  );
}
