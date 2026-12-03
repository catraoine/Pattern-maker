// The fabric close-up (Cat's pick, Dec 2: "Next level"): choosing or photographing a fabric fills the drawing's window
// with the cloth up close for a moment, then it pulls back to show it on the garment, so the maker's own fabric is the
// star. Only for a fabric photo (a house print, or the maker's own): a plain colour up close is just a colour. It
// shows the photo at its real sharpness and no bigger, so a soft phone photo isn't blown up into a blur.
import { CSSProperties, useEffect, useRef, useState } from 'react';

/** The fabric tile's side in pixels (fabricPhoto.ts makes every tile this size; the house tiles are cut to it too). */
const TILE_PX = 512;
/** How long the close-up holds and pulls back, in ms (57-wow.css runs to the same length). */
const SHOW_MS = 1700;

/** Plays when `photo` changes to a new photo while the drawing is up; never when a drawing first opens in one. */
export function FabricCloseUp({ photo, href, turn = 0 }: { photo: string | undefined; href: string | undefined; turn?: number }) {
  const was = useRef(photo);
  const [shown, setShown] = useState<{ href: string; n: number }>();
  useEffect(() => {
    if (photo === was.current) return;
    was.current = photo;
    if (!photo || !href || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setShown((s) => ({ href, n: (s?.n ?? 0) + 1 }));
  }, [photo, href]);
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
