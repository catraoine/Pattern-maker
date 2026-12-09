import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SEW_LANGS, SEW_LANG_NAME, type SewLang } from '../langs';

/** The flags drawn small, in full colour with an ink outline, like the app's colour drawings (Cat, Dec 9: "Put the
 *  language flags like colour"). English has the British flag, as on most language pickers; Another is an ink globe. */
const W = 30;
const H = 20;
const across = (a: string, b: string, c: string, mid = 1) => {
  const t = 2 + mid;
  return (
    <>
      <rect width={W} height={H / t} fill={a} />
      <rect y={H / t} width={W} height={(H * mid) / t} fill={b} />
      <rect y={(H * (1 + mid)) / t} width={W} height={H / t} fill={c} />
    </>
  );
};
const down = (a: string, b: string, c: string) => (
  <>
    <rect width={10} height={H} fill={a} />
    <rect x={10} width={10} height={H} fill={b} />
    <rect x={20} width={10} height={H} fill={c} />
  </>
);
const CREAM = '#f4efe4';
const FLAG: Record<SewLang, React.ReactNode> = {
  en: (
    <>
      <rect width={W} height={H} fill="#24407e" />
      <path d={`M0 0L${W} ${H}M${W} 0L0 ${H}`} stroke={CREAM} strokeWidth={4.5} />
      <path d={`M0 0L${W} ${H}M${W} 0L0 ${H}`} stroke="#c4302b" strokeWidth={1.4} />
      <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke={CREAM} strokeWidth={6} />
      <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke="#c4302b" strokeWidth={3.4} />
    </>
  ),
  de: across('#1b1a18', '#d0312a', '#f0c530'),
  fr: down('#264c9a', CREAM, '#d43a33'),
  es: across('#c8302b', '#f1c232', '#c8302b', 2),
  it: down('#2f8a4c', CREAM, '#cf3a31'),
  nl: across('#b5322e', CREAM, '#2a4b8d'),
  other: (
    <>
      <rect width={W} height={H} fill="#ece3cf" />
      <g fill="none" stroke="#1d1a17" strokeWidth={0.8}>
        <circle cx={15} cy={10} r={6} />
        <ellipse cx={15} cy={10} rx={2.6} ry={6} />
        <path d="M9 10H21M10.2 7H19.8M10.2 13H19.8" />
      </g>
    </>
  ),
};

/** One flag drawn small, in an ink outline. `at` keeps its clip's id apart from the same flag drawn elsewhere on the page. */
function Flag({ id, at = 'row' }: { id: SewLang; at?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <clipPath id={`flag-${at}-${id}`}>
        <rect x={1} y={1} width={W - 2} height={H - 2} rx={1.5} />
      </clipPath>
      <g clipPath={`url(#flag-${at}-${id})`}>{FLAG[id]}</g>
      <rect x={1} y={1} width={W - 2} height={H - 2} rx={1.5} fill="none" stroke="#1d1a17" strokeWidth={1.1} />
    </svg>
  );
}

/** "I sew in", as flags to tap (Cat's D, Dec 9), where it was a small EN tag on the email line. */
function LangFlags({ value, onChange }: { value: SewLang; onChange: (lang: SewLang) => void }) {
  return (
    <div className="lang-flags" role="radiogroup" aria-label="I sew in">
      {SEW_LANGS.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} aria-label={SEW_LANG_NAME[id]} title={SEW_LANG_NAME[id]} className={value === id ? 'lang-flag on' : 'lang-flag'} onClick={() => onChange(id)}>
          <Flag id={id} />
        </button>
      ))}
    </div>
  );
}

/** The language as one small flag in the page's top right corner, opposite the stamp, the others opening from it (Cat,
 *  Dec 9: the row of seven flags and its "I sew in" cluttered the waitlist; on the email line it read like a phone
 *  number's country code, so it moved to the corner). Drawn on the page itself, out of the waitlist's rising words. */
export function LangPick({ value, onChange }: { value: SewLang; onChange: (lang: SewLang) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Closes on a tap anywhere else, or Escape, like the app's other menus.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return createPortal(
    <div className="lang-pick" ref={box}>
      <button type="button" className="lang-pick-now" aria-expanded={open} aria-label={`I sew in ${SEW_LANG_NAME[value]}`} title={`I sew in ${SEW_LANG_NAME[value]}`} onClick={() => setOpen(!open)}>
        <Flag id={value} at="now" />
        <svg className="lang-pick-caret" viewBox="0 0 10 6" width={10} height={6} aria-hidden="true">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth={1.4} />
        </svg>
      </button>
      {open && (
        <div className="lang-pick-menu">
          <LangFlags
            value={value}
            onChange={(lang) => {
              onChange(lang);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>,
    document.body,
  );
}
