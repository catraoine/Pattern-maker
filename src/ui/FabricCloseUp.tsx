// The fabric close-up (Cat's pick, Dec 2: "Next level"): photographing or picking a photo of your own fabric fills the
// drawing's window with the cloth up close for a moment, then it pulls back to show it on the garment, so the maker's
// own fabric is the star. Only for a fabric photo: a plain colour up close is just a colour. It shows the photo at its
// real sharpness and no bigger, so a soft phone photo isn't blown up into a blur.
import { CSSProperties, useEffect, useRef, useState } from 'react';

/** The fabric tile's side in pixels (fabricPhoto.ts makes every tile this size). */
const TILE_PX = 512;
/** How long the close-up holds and pulls back, in ms (58-wow.css runs to the same length). */
const SHOW_MS = 1700;
/** How long a pick waits for the drawing to show it before it is let go. */
const PICK_MS = 4000;

/** The photo just picked, and when. Told by the photo button itself, not read from a change of fabric: the drawing is
 *  often drawn afresh when its first fabric arrives, and a drawing opening in a fabric must stay still. */
let picked: { id: string; at: number } | undefined;
const listeners = new Set<() => void>();
export function announcePickedPhoto(id: string) {
  picked = { id, at: performance.now() };
  listeners.forEach((f) => f());
}

/** Plays once the drawing shows the photo just picked (waiting for it to load, if it must). */
export function FabricCloseUp({ photo, href, turn = 0 }: { photo: string | undefined; href: string | undefined; turn?: number }) {
  const [shown, setShown] = useState<{ href: string; n: number }>();
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  // Each drawing plays a pick once. Every drawing of the garment hears it (a small one never shows it, 58-wow.css), so
  // none takes it from the big window.
  const played = useRef(0);
  const due = picked && picked.id === photo && performance.now() - picked.at < PICK_MS && picked.at !== played.current ? picked.at : 0;
  useEffect(() => {
    if (!due || !href) return;
    played.current = due;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setShown((s) => ({ href, n: (s?.n ?? 0) + 1 }));
  }, [due, href]);
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(undefined), SHOW_MS);
    return () => clearTimeout(t);
  }, [shown]);
  if (!shown) return null;
  // One tile pixel to one screen pixel: as close as the photo stays sharp.
  const px = TILE_PX / (window.devicePixelRatio || 1);
  return (
    <div key={shown.n} className="fabric-closeup" aria-hidden="true">
      <div style={{ backgroundImage: `url(${shown.href})`, backgroundSize: `${px}px ${px}px`, '--turn': `${turn}deg` } as CSSProperties} />
    </div>
  );
}
