import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchLetter, letterDone, type Letter } from '../welcomeLetter';

// The welcome back letter (Cat, Dec 29; the rules are in src/welcomeLetter.ts): a returning round 2 tester's own link
// opens a cream envelope on black, the flap lifts, the folded letter rises out and opens, written in the hand the app
// already uses for notes. About two and a half seconds, once only; a tap skips to the open letter, and the one button
// (or a tap outside, Escape or the close) goes on to the screen they came for, which is already behind it.
// Square corners and hairline ink, no seal, stamp or ribbon: the Maison is cool, not cute.

/** How long the envelope takes to open, in ms (the CSS keyframes below add up to the same). */
const OPENING_MS = 2700;

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fetches the letter for `id` once `ready` (the tester is in and the opening has played), and shows it once. */
export function WelcomeLetter({ id, ready }: { id: string | undefined; ready: boolean }) {
  const [letter, setLetter] = useState<Letter | null>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (!id || !ready || asked.current) return;
    asked.current = true;
    void fetchLetter(id).then((r) => {
      // Not reached: kept for the next visit. No letter for the id: nothing to wait for. A letter is only marked shown
      // once it has opened or been closed, so a tab shut while the envelope opens still has it next time.
      if (r === 'failed') return;
      if (!r.letter) letterDone(id);
      setLetter(r.letter);
    });
  }, [id, ready]);
  if (!letter || !id) return null;
  return (
    <LetterView
      letter={letter}
      onOpen={() => letterDone(id)}
      onClose={() => {
        // Closed by choice, even before it opened: done.
        letterDone(id);
        setLetter(null);
      }}
    />
  );
}

/** The envelope and the letter, open from the start when motion is turned down. */
function LetterView({ letter, onOpen, onClose }: { letter: Letter; onOpen: () => void; onClose: () => void }) {
  const [open, setOpen] = useState(still);
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setOpen(true), OPENING_MS);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    onOpen();
    go.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the letter has opened; onOpen is rebuilt each render
  }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return createPortal(
    <div
      className={open ? 'welcome-letter open' : 'welcome-letter'}
      // A tap while it opens shows the open letter at once; once open, a tap outside the letter closes it.
      onClick={() => (open ? onClose() : setOpen(true))}
    >
      <button
        type="button"
        className="welcome-letter-close"
        aria-label="Close"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3 L13 13 M13 3 L3 13" />
        </svg>
      </button>
      <div className="welcome-letter-stage">
        <article className="welcome-letter-paper" role="dialog" aria-modal="true" aria-labelledby="welcome-letter-to" onClick={(e) => open && e.stopPropagation()}>
          <p className="welcome-letter-mark" aria-hidden="true">
            Maison Tracé
          </p>
          <h2 id="welcome-letter-to">Dear {letter.first},</h2>
          {letter.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {/* Each line of the sign-off kept whole, so a name and its heart never part on a narrow phone. */}
          <p className="welcome-letter-signoff">
            {letter.signoff.split('\n').map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </p>
          <button ref={go} type="button" className="welcome-letter-go" tabIndex={open ? 0 : -1} onClick={onClose}>
            Go to my pattern
          </button>
        </article>
        <div className="welcome-letter-envelope" aria-hidden="true">
          <svg className="welcome-letter-back" viewBox="0 0 320 200" preserveAspectRatio="none">
            <rect x="0.5" y="0.5" width="319" height="199" />
          </svg>
          <svg className="welcome-letter-pocket" viewBox="0 0 320 200" preserveAspectRatio="none">
            <path className="welcome-letter-pocket-face" d="M0 0 L160 112 L320 0 V200 H0 Z" />
            <path className="welcome-letter-crease" d="M0 200 L132 92 M320 200 L188 92" />
          </svg>
          <svg className="welcome-letter-flap" viewBox="0 0 320 120" preserveAspectRatio="none">
            <path d="M0 0.5 H320 L160 118 Z" />
          </svg>
        </div>
      </div>
    </div>,
    document.body,
  );
}
