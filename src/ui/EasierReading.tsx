import { useEffect, useState } from 'react';

// The eye in the corner of the cement wall (Cat, Dec 6, her G2): tap it and the wall darkens for easier reading, the
// eye closing. Kept on this device only, like a reading light, so it needs no account and no setting of its own.
const KEY = 'maison-trace-darker-wall';

function storedOn() {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

/** Darkens the wall while on (html[data-dim='on'], drawn in 66-eye-dim.css). Shown only on the wall's screens. */
export function EasierReading() {
  const [on, setOn] = useState(storedOn);
  useEffect(() => {
    const root = document.documentElement;
    if (on) root.dataset.dim = 'on';
    else delete root.dataset.dim;
    return () => {
      delete root.dataset.dim;
    };
  }, [on]);
  const flip = () => {
    const next = !on;
    setOn(next);
    try {
      if (next) localStorage.setItem(KEY, 'on');
      else localStorage.removeItem(KEY);
    } catch {
      // Storage blocked: the darker wall still holds for this visit.
    }
  };
  return (
    <button type="button" className={on ? 'eye-dim on' : 'eye-dim'} aria-label="Easier reading" aria-pressed={on} onClick={flip}>
      <svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true">
        <rect className="eye-sq" x="0.5" y="0.5" width="31" height="31" strokeWidth="0.8" />
        {on ? (
          // Shut, lashes down, in white on black (Cat: "on this dark view make button black and eye white").
          <g className="eye-ink" fill="none" strokeWidth="1.2" strokeLinecap="round">
            <path d="M5 16 C10 21 22 21 27 16" />
            <path d="M9 18.8 L7.6 21.4 M12.4 20.2 L11.8 23 M16 20.6 L16 23.4 M19.6 20.2 L20.2 23 M23 18.8 L24.4 21.4" strokeWidth="1" />
          </g>
        ) : (
          <g>
            <path className="eye-white" d="M5 16.5 C10 10 22 10 27 16.5 C22 23 10 23 5 16.5Z" strokeWidth="1.1" />
            <circle className="eye-iris" cx="16" cy="16.5" r="4.3" strokeWidth="0.9" />
            <circle className="eye-pupil" cx="16" cy="16.5" r="1.7" />
            <circle cx="17.4" cy="15.2" r="0.8" fill="#fff" />
            <path className="eye-ink" d="M9 12.6 L7.6 10 M12.4 11 L11.8 8.2 M16 10.6 L16 7.8 M19.6 11 L20.2 8.2 M23 12.6 L24.4 10" fill="none" strokeWidth="1" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </button>
  );
}
