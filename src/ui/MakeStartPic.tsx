import { useMemo } from 'react';
import { COLLECTION, lookFlat, lookValues, type HouseLook } from '../collection';
import { ERA_PIECES } from '../eraLines';
import { EXAMPLE_BODY } from '../measurements';
import { FlatPic, picOf } from './MakePic';

// The pictures on the four ways in at the top of What would you like to make? (Cat's picks, Dec 5 2026, after four
// rounds): a simple line camera, a speech bubble with words in it, the Black Vest with the house mark in its neck, and
// the Fifties Peter Pan blouse for the eras. Each sits on chalk at the button's left end, like the collection's
// drawings; the vest and the blouse are the real pieces, drafted on the example body, so their seams and buttons are
// the pattern's own. Cat wanted the vest's lines to show (charcoal cloth, calico lines) and the era piece to be an
// everyday piece at the same scale as the vest, not a gown. Since her 2B on the Less cartoonish sheet (Dec 24) all four
// are drawn finer, in hairline ink and muted colour, and the camera and the bubble became a square camera and a sheet.

type Door = 'photo' | 'describe' | 'house' | 'eras';

const PIECE: Record<'house' | 'eras', () => HouseLook | undefined> = {
  house: () => COLLECTION.find((l) => l.id === 'black-vest') ?? COLLECTION[0],
  eras: () => ERA_PIECES.find((l) => l.id === '50-top') ?? ERA_PIECES[0],
};

/** The MT monogram from the favicon, drawn in a 512 box. */
const MT = 'M94.9 168.0H122.6L176.1 288.5H176.6L230.1 168.0H258.1V343.0H230.4V226.0H229.9L185.9 320.8H166.9L123.1 226.0H122.6V343.0H94.9ZM348.1 192.8H295.6V168.0H429.6V192.8H377.1V343.0H348.1Z';

/** Upload a photo: a camera in hairline ink, calico body, square corners (Cat's 2B on the Less cartoonish sheet,
 *  Dec 24: finer and muted; the round-cornered camera with its warm dot read as cartoonish). */
function Camera() {
  return (
    <svg className="door-ink" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="9" y="21" width="46" height="28" className="calico hair" />
      <path d="M9 27h46M14 21v-3h8v3" className="hair" fill="none" />
      <circle cx="34" cy="35" r="9" className="calico hair" />
      <circle cx="34" cy="35" r="5.5" className="ink" />
      <rect x="45" y="23.5" width="6" height="2.5" className="hair" fill="none" />
    </svg>
  );
}

/** Describe your vision: a written sheet with its corner turned, in hairline ink (Cat's 2B, Dec 24: it was an orange
 *  speech bubble). */
function Sheet() {
  return (
    <svg className="door-ink" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M14 9h30l7 7v39H14z" className="calico hair" />
      <path d="M44 9v7h7" className="hair" fill="none" />
      <path d="M20 24h24M20 30h24M20 36h18M20 42h21" className="words" />
    </svg>
  );
}

/** The house mark on a small calico label in the vest's back neck, its bottom corners tucked in like a woven label. */
function NeckLabel() {
  return (
    <svg className="door-ink door-label" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M28.6 9.4h6.8v3.3l-1.1 1.1h-4.6l-1.1-1.1z" className="calico hair" />
      <path d={MT} className="ink" transform={`translate(29.1 8.8) scale(${5.8 / 512})`} />
    </svg>
  );
}

export function MakeStartPic({ door }: { door: Door }) {
  const look = door === 'house' || door === 'eras' ? PIECE[door]() : undefined;
  const p = useMemo(() => {
    if (!look) return null;
    const flat = lookFlat(look, lookValues(look, EXAMPLE_BODY).values);
    return flat ? picOf(flat) : null;
  }, [look]);
  return (
    <span className={`make-start-pic door-${door}`} aria-hidden="true">
      {door === 'photo' && <Camera />}
      {door === 'describe' && <Sheet />}
      {p && (
        <span className="door-art">
          <FlatPic p={p} className="make-pic" />
        </span>
      )}
      {door === 'house' && p && <NeckLabel />}
    </span>
  );
}
