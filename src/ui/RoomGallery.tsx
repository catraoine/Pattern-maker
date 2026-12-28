import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HOME, PIECES, pickPiece, type GalleryWall, type PieceId } from '../gallery';
import { lc } from './layerTags';

// The art in a room's frame (the house gallery, src/gallery.ts): this visit's piece from this month's show, laid in the
// room's empty frame. A tap opens its museum card, the same cream card as the notes in the house.

type Box = [number, number, number, number]; // left, top, width, height, as fractions of the room picture
// Where each piece's picture sits, in public/rooms/print.webp and sew.webp (drawn on a 900 grid, rendered 1800 px square; empty-frame versions from the
// finer rooms, Dec 25). Print's is the whole mat (each picture brings its own mat colour and margin, so squarer pieces fill
// more of it); Sew's is the opening itself.
const FRAME: Record<GalleryWall, Box> = {
  print: [381.0 / 900, 360.0 / 900, 215.4 / 900, 122.9 / 900],
  sew: [726.2 / 900, 244.7 / 900, 76.0 / 900, 149.0 / 900],
};

const NOW = (wall: GalleryWall) => `maison-trace-gallery-${wall}`; // this visit's piece (sessionStorage)
const LAST = (wall: GalleryWall) => `maison-trace-gallery-last-${wall}`; // the last visit's piece (localStorage)

/** The piece for this visit: the room's own piece the first time (so the room matches the film that ends in it), then a
 *  different piece from the month's show each visit. Storage can be missing or refused, so it falls back to a fresh pick. */
function visitPiece(wall: GalleryWall): PieceId {
  try {
    const now = sessionStorage.getItem(NOW(wall));
    if (now && now in PIECES) return now as PieceId;
    const last = localStorage.getItem(LAST(wall));
    const id = last ? pickPiece(wall, new Date(), last) : HOME[wall];
    sessionStorage.setItem(NOW(wall), id);
    localStorage.setItem(LAST(wall), id);
    return id;
  } catch {
    return pickPiece(wall);
  }
}

export function RoomGallery({ wall }: { wall: GalleryWall }) {
  const [id] = useState(() => visitPiece(wall));
  const [open, setOpen] = useState(false);
  const p = PIECES[id];
  const [l, t, w, h] = FRAME[wall];
  return (
    <>
      <button
        type="button"
        className="room-gallery"
        style={{ left: `${l * 100}%`, top: `${t * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
        aria-label={`The art on the wall, ${p.title}`}
        {...lc('the art', 0, 'wall')}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        <img src={`/rooms/gallery/${id}-wall.webp`} alt="" />
      </button>
      {open && <ArtCard id={id} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The museum card: the piece big, its credit and its line. A tap anywhere, the close mark or Escape closes it. */
function ArtCard({ id, onClose }: { id: PieceId; onClose: () => void }) {
  const p = PIECES[id];
  useEffect(() => {
    // Caught first and kept to itself, so Escape closes only the card, not the chapter page under it.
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
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="room-note-card room-art-card" role="dialog" aria-modal="true" aria-labelledby="room-art-title">
        <button type="button" className="room-note-x" aria-label="Close" autoFocus onClick={onClose}>
          ×
        </button>
        <img src={`/rooms/gallery/${id}.webp`} alt={p.title} />
        <h2 id="room-art-title">{p.title}</h2>
        <p>{p.who}</p>
        <p className="room-note-define">{p.line}</p>
      </div>
    </div>,
    document.body,
  );
}
