// The garment sews itself (Cat's pick, Dec 2: "Next level"): when a garment opens on its form, or its shape changes in
// a way you'd see across a room (sleeves on, off, short or long, a new neckline, a new silhouette, a piece added), the
// drawing doesn't just swap. Its outline runs round like a tracing wheel, the cloth fills in behind it, then the seams press in, in
// about a second (57-wow.css). A fit or a fabric change, a small nudge or dragging the hem never sets it off (a length
// drag would have sewn it over and over under the finger), so picking three fits in a row never makes anyone wait.
import { useEffect, useRef, useState } from 'react';
import type { P } from '../engine/geometry';
import type { WornSleeve } from './FormSketch';

/** How long the motion runs, in ms: the class comes off after it, so nothing is left animating. */
const SEW_MS = 1300;
/** The last shape sewn in this visit, so the drawing drawn again for the same garment stays still. */
let lastSewn = '';

/** What a glance would tell apart: how many pieces, sleeves or none and of which kind (cap, short, long), and how
 *  deep the neckline is at the centre front, rounded so a fit's few millimetres don't count. `also` is a caller's own
 *  word for a change of shape it knows of (the skirt's silhouette). */
export function shapeSign(worn: P[][] | undefined, sleeve: WornSleeve | undefined, also = ''): string {
  if (!worn?.length) return '';
  const centre = worn[0].filter((q) => Math.abs(q.x) < 1.5).map((q) => q.y);
  const neck = centre.length ? Math.round(Math.min(...centre) / 6) : 0;
  const sl = !sleeve ? 0 : sleeve.lengthCm < 10 ? 1 : sleeve.lengthCm < 35 ? 2 : 3;
  return [worn.length, sl, neck, also].join(' ');
}

/** Whether the drawing is sewing now, and a number that changes each time it starts again. */
export function useSewing(worn: P[][] | undefined, sleeve: WornSleeve | undefined, also = ''): { on: boolean; n: number } {
  const sign = shapeSign(worn, sleeve, also);
  // Back on Front from Flat or Pattern, the same garment doesn't sew again: only a garment new to the window does.
  const [state, setState] = useState(() => ({ on: !!sign && sign !== lastSewn, n: 0 }));
  useEffect(() => {
    if (sign) lastSewn = sign;
  }, [sign]);
  const last = useRef(sign);
  useEffect(() => {
    if (sign === last.current) return;
    const had = last.current;
    last.current = sign;
    // Nothing to sew yet, or the garment has only just arrived (its first shape counts as the opening).
    if (!sign) return;
    setState((s) => ({ on: true, n: had ? s.n + 1 : s.n }));
  }, [sign]);
  useEffect(() => {
    if (!state.on) return;
    const t = setTimeout(() => setState((s) => ({ ...s, on: false })), SEW_MS);
    return () => clearTimeout(t);
  }, [state.on, state.n]);
  return state;
}
