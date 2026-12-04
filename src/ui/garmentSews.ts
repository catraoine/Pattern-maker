// The garment sews itself (Cat's pick, Dec 2: "Next level"): when a garment opens on its form, or its shape changes in
// a way you'd see across a room (sleeves on, off, short or long, a new neckline, a new silhouette, a piece added), the
// drawing doesn't just swap. Its outline runs round like a tracing wheel, the cloth fills in behind it, then the seams press in, in
// about a second (58-wow.css). A fit or a fabric change, a small nudge or dragging the hem never sets it off (a length
// drag would have sewn it over and over under the finger), so picking three fits in a row never makes anyone wait.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { P } from '../engine/geometry';
import type { WornSleeve } from './FormSketch';

/** How long the motion runs, in ms: the class comes off after it, so nothing is left animating. */
const SEW_MS = 1300;
/** How far the neckline must move at the centre front, in cm, to count: a fit moves it a few millimetres, a new
 *  neckline (a crew to a V) several centimetres. */
const NECK_CM = 4;

/** What a glance would tell apart, as the drawing's shape: how many pieces, sleeves or none and of which kind (cap,
 *  short, long), and the depth of the neckline at the centre front. `also` is the caller's own word for the garment
 *  and any change of shape it knows of (the skirt's silhouette). */
type Shape = { key: string; neck: number };
export function shapeOf(worn: P[][] | undefined, sleeve: WornSleeve | undefined, also = ''): Shape | undefined {
  if (!worn?.length) return undefined;
  const centre = worn[0].filter((q) => Math.abs(q.x) < 1.5).map((q) => q.y);
  const sl = !sleeve ? 0 : sleeve.lengthCm < 10 ? 1 : sleeve.lengthCm < 35 ? 2 : 3;
  return { key: [worn.length, sl, also].join(' '), neck: centre.length ? Math.min(...centre) : 0 };
}

/** Whether two shapes would look different across a room. */
export const looksNew = (a: Shape | undefined, b: Shape | undefined) => !!b && (!a || a.key !== b.key || Math.abs(a.neck - b.neck) > NECK_CM);

/** The last shape sewn in this visit, so the drawing drawn again for the same garment (back on Front from Flat or
 *  Pattern) stays still: only a garment new to the window sews as it opens. */
let lastSewn: Shape | undefined;

/** Whether the drawing is sewing now, and a number that changes each time it starts again. */
export function useSewing(worn: P[][] | undefined, sleeve: WornSleeve | undefined, also = ''): { on: boolean; n: number } {
  const shape = shapeOf(worn, sleeve, also);
  const [state, setState] = useState({ on: false, n: 0 });
  const last = useRef<Shape>();
  // Before the drawing is painted, so the finished garment never flashes up ahead of its sewing.
  useLayoutEffect(() => {
    // Each change is measured from the shape last sewn, so a slow drag of the neckline can't creep past it unseen.
    if (!looksNew(last.current, shape)) return;
    const [had, before] = [last.current, lastSewn];
    last.current = lastSewn = shape;
    if (had) setState((s) => ({ on: true, n: s.n + 1 }));
    else if (looksNew(before, shape)) setState((s) => ({ ...s, on: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read by its two numbers: the shape is a new object every draw
  }, [shape?.key, shape?.neck]);
  useEffect(() => {
    if (!state.on) return;
    const t = setTimeout(() => setState((s) => ({ ...s, on: false })), SEW_MS);
    return () => clearTimeout(t);
  }, [state.on, state.n]);
  return state;
}
