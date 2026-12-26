import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { ALL_LESSONS, notebook, sourceSite } from '../houseLessons';
import { WORD_COUNT, meaningOf } from './Term';

// Your notebook (Learning in the house, Cat's 4D, Dec 25): every note, hidden thing and sewing word you've found in the
// house, kept on this device and listed on one card of the room notes' cream paper, with how many are still to find.
// Nothing is locked or scored: it is a place to read them again.
export function Notebook({ onClose }: { onClose: () => void }) {
  const [found] = useState(notebook);
  useEffect(() => {
    // Caught first and kept to itself, so Escape closes only the notebook, not the house under it.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  const lessons = ALL_LESSONS.filter((l) => found.lessons.includes(l.id));
  const words = found.words.filter((w) => meaningOf(w));
  return createPortal(
    <div className="room-note" onClick={onClose}>
      <div className="room-note-card notebook-card" role="dialog" aria-modal="true" aria-labelledby="notebook-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="room-note-x" aria-label="Close" autoFocus onClick={onClose}>
          ×
        </button>
        <h2 id="notebook-title">Your notebook</h2>
        {!lessons.length && !words.length && <p>Notes, hidden things and sewing words you find around the house are kept here to read again.</p>}
        {lessons.map((l) => (
          <p key={l.id} className="notebook-lesson">
            <b>{l.title}</b>
            {l.line}{' '}
            <a className="notebook-source" href={l.source} target="_blank" rel="noopener noreferrer">
              {sourceSite(l.source)}
            </a>
          </p>
        ))}
        {words.length > 0 && <h3>Words</h3>}
        {words.map((w) => (
          <p key={w} className="room-note-define">
            <b>{w}</b>, {meaningOf(w)}
          </p>
        ))}
        <p className="notebook-count">
          {lessons.length} of {ALL_LESSONS.length} notes and {words.length} of {WORD_COUNT} words found
        </p>
      </div>
    </div>,
    document.body,
  );
}
