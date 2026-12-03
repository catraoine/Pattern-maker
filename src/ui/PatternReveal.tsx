// The pattern reveal (Cat's pick, Dec 2: "How can we really make it pop? Next level"): the first time a garment's
// pattern is shown, the screen goes to black and its real pieces draw themselves on in chalk under "Cut to you", then
// it lifts away onto the pieces themselves. It is the moment people remember, getting
// their pattern, so it plays once per garment on this device, never again; a tap or any key skips it.
import { CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { P } from '../engine/geometry';
import { Sheet } from '../engine/export';

/** The garments whose reveal has played on this device; '*' in it means none plays (the click-throughs set it, so a
 *  test isn't held behind it; e2e/pattern-reveal.spec.ts checks the reveal itself). */
const SEEN = 'maison-trace-reveal-seen';
/** How long it holds once drawn, then how long it takes to lift away, in ms. About 3 seconds in all (the option
 *  sheet's promise): long enough to read, short enough not to stand between the maker and Print. */
const HOLD = 3200;
const LIFT = 300;

function seen(id: string): boolean {
  try {
    const list: string[] = JSON.parse(localStorage.getItem(SEEN) ?? '[]');
    return list.includes('*') || list.includes(id);
  } catch {
    // No storage (a private window that refuses it): better never than every time.
    return true;
  }
}

function markSeen(id: string) {
  try {
    const list: string[] = JSON.parse(localStorage.getItem(SEEN) ?? '[]');
    if (!list.includes(id)) localStorage.setItem(SEEN, JSON.stringify([...list, id].slice(-60)));
  } catch {
    // Nothing kept: the check above already said not to play.
  }
}

type Fit = { move: Map<number, P>; w: number; h: number } | undefined;

/** Plays the reveal over the whole screen if this garment's pattern hasn't been revealed here before (keyed on the
 *  garment by its caller, so another garment asks afresh). `fitFor` lays
 *  the pieces out for a window of a shape (width over height), as the Pattern view does. */
export function PatternReveal({ sheet, id, example, fitFor }: { sheet: Sheet; id: string; example: boolean; fitFor: (aspect: number) => Fit }) {
  const [state, setState] = useState<'off' | 'on' | 'lifting'>(() => (seen(id) ? 'off' : 'on'));
  const holder = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit>();
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (state === 'on') markSeen(id);
  }, [state, id]);
  useLayoutEffect(() => {
    const el = holder.current;
    if (state === 'off' || !el || fit) return;
    if (el.clientWidth > 0 && el.clientHeight > 0) setFit(fitFor(el.clientWidth / el.clientHeight));
  }, [state, fit, fitFor]);
  useEffect(() => {
    if (state === 'off') return;
    if (state === 'lifting') {
      const t = setTimeout(() => setState('off'), LIFT);
      return () => clearTimeout(t);
    }
    const lift = () => setState('lifting');
    // The key that skips it goes no further: Enter or Space would also have pressed the button behind it.
    const skip = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      lift();
    };
    const t = setTimeout(lift, calm ? HOLD - 700 : HOLD);
    window.addEventListener('keydown', skip, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', skip, true);
    };
  }, [state, calm]);

  if (state === 'off') return null;
  const pieces = [...new Set(sheet.prims.map((pr) => pr.piece).filter((v): v is number => v !== undefined))];
  // Every piece starts within the first second and a bit, however many there are, so a ten-piece coat draws no slower
  // than a two-piece skirt.
  const stagger = pieces.length > 1 ? Math.min(0.28, 1.1 / (pieces.length - 1)) : 0;
  const lineWidth = fit ? Math.max(fit.w, fit.h) / 320 : 0.15;
  const m = 1;
  const at = (piece: number) => pieces.indexOf(piece) * stagger;
  return createPortal(
    <div className={`pattern-reveal${state === 'lifting' ? ' lifting' : ''}${calm ? ' calm' : ''}`} role="status" aria-live="polite" onPointerDown={() => setState('lifting')}>
      <p className="pattern-reveal-kicker">Your pattern</p>
      <p className="pattern-reveal-title">Cut to you</p>
      <div className="pattern-reveal-pieces" ref={holder} aria-hidden="true">
        {fit && (
          <svg viewBox={`${-m} ${-m} ${fit.w + 2 * m} ${fit.h + 2 * m}`}>
            {sheet.prims.map((pr, i) => {
              if (pr.piece === undefined) return null;
              const mv = fit.move.get(pr.piece);
              const shift = mv ? `translate(${mv.x} ${mv.y})` : undefined;
              const delay = at(pr.piece);
              if (pr.kind === 'poly') {
                const Tag = pr.closed ? 'polygon' : 'polyline';
                // The cutting line draws itself on; the inner marks (stitching, grain, darts) come up after it.
                const cut = pr.style === 'cut';
                const style: CSSProperties = { animationDelay: `${cut ? delay : delay + 0.8}s` };
                return (
                  <Tag
                    key={i}
                    points={pr.pts.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')}
                    className={cut ? 'chalk-cut' : 'chalk-mark'}
                    pathLength={cut ? 1 : undefined}
                    strokeWidth={cut ? lineWidth : lineWidth * 0.6}
                    strokeDasharray={pr.style === 'stitch' ? `${lineWidth * 4} ${lineWidth * 2.5}` : undefined}
                    strokeLinejoin="round"
                    transform={shift}
                    style={style}
                  />
                );
              }
              return (
                <text
                  key={i}
                  x={pr.at.x}
                  y={pr.at.y}
                  fontSize={pr.size}
                  textAnchor={pr.anchor}
                  className="chalk-mark"
                  transform={[shift, pr.rotate ? `rotate(${pr.rotate} ${pr.at.x} ${pr.at.y})` : undefined].filter(Boolean).join(' ') || undefined}
                  style={{ animationDelay: `${delay + 1}s` }}
                >
                  {pr.text}
                </text>
              );
            })}
          </svg>
        )}
      </div>
      {/* Only what is true: on the example body it isn't drafted from the maker's own numbers yet. */}
      <p className="pattern-reveal-line">{example ? 'Drafted to the example body, ready to print.' : 'Drafted from your measurements, ready to print.'}</p>
    </div>,
    document.body,
  );
}
