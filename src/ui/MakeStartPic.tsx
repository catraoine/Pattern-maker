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
// everyday piece at the same scale as the vest, not a gown.

type Door = 'photo' | 'describe' | 'house' | 'eras';

const PIECE: Record<'house' | 'eras', () => HouseLook | undefined> = {
  house: () => COLLECTION.find((l) => l.id === 'black-vest') ?? COLLECTION[0],
  eras: () => ERA_PIECES.find((l) => l.id === '50-top') ?? ERA_PIECES[0],
};

/** The MT monogram from the favicon, drawn in a 512 box. */
const MT = 'M94.9 168.0H122.6L176.1 288.5H176.6L230.1 168.0H258.1V343.0H230.4V226.0H229.9L185.9 320.8H166.9L123.1 226.0H122.6V343.0H94.9ZM348.1 192.8H295.6V168.0H429.6V192.8H377.1V343.0H348.1Z';

/** Upload a photo: a camera in fine ink line, calico body, one warm dot. */
function Camera() {
  return (
    <svg className="door-ink" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="8" y="20" width="48" height="30" rx="5" className="calico fine" />
      <path d="M23 20l2.5-4h9l2.5 4" className="calico fine" />
      <path d="M12 20v-2h5v2" className="fine" fill="none" />
      <circle cx="32" cy="35" r="9.5" className="calico fine" />
      <circle cx="32" cy="35" r="6" className="ink" />
      <circle cx="30" cy="33" r="1.4" className="glint" />
      <circle cx="48" cy="25" r="1.6" className="warm" />
    </svg>
  );
}

/** Describe your vision: a square speech bubble in the warm brown with three lines of words. */
function Bubble() {
  return (
    <svg className="door-ink" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M8 10h48v32H26l-10 10V42H8z" className="warm bold" />
      <path d="M15 19h34M15 26h28M15 33h20" className="words" />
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
      {door === 'describe' && <Bubble />}
      {p && (
        <span className="door-art">
          <FlatPic p={p} className="make-pic" />
        </span>
      )}
      {door === 'house' && p && <NeckLabel />}
    </span>
  );
}
