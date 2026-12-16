import { useState } from 'react';
import { lc } from './layerTags';

// E + C on the art (Cat's 8A, Dec 9): tap the framed art in the Style room and a small, faded orange note sticks to the
// top right corner of its glass, a narrow heart drawn round "E + C" in thin blue pen. A second tap takes it off.
// Places are fractions of the room drawing (public/rooms/style.webp): the art's glass, and the note on its corner.
export function ArtNote() {
  const [on, setOn] = useState(false);
  return (
    <>
      <button type="button" className="room-art" aria-label="The art on the wall" aria-pressed={on} onClick={() => setOn(!on)} {...lc('the art', 0, 'wall')} />
      {on && (
        <svg className="art-note" viewBox="0 0 60 60" aria-hidden="true" {...lc('the note', 5, 'the art')}>
          <rect width="60" height="60" fill="#eab48a" />
          <path d="M30 51 C17 39 13 30 14.5 21 C16 12.5 25 11 30 19.5 C35 11 44 12.5 45.5 21 C47 30 43 39 30 51Z" fill="none" stroke="#3a5aa6" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" />
          {/* E + C written with the same thin pen as the heart (a font drew them thick at this size), close together. */}
          <path d="M22.6 26.4 C21.2 26.3 19.6 26.5 18.4 26.7 L18.7 36.2 C20.2 36 21.6 35.9 23 36 M18.6 31.3 C19.8 31.2 21 31.1 22 31.2 M27.7 31.4 L32.2 31.2 M29.9 29 L30 33.6 M41.3 27.7 C40.3 26.3 37.6 26.1 36.3 27.6 C34.6 29.6 34.9 34.1 37.1 35.6 C38.5 36.5 40.6 35.9 41.5 34.6" fill="none" stroke="#3a5aa6" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      )}
    </>
  );
}
