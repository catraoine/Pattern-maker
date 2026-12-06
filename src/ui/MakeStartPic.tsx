import { useMemo } from 'react';
import { COLLECTION, lookFabric, lookFlat, lookValues, type HouseLook } from '../collection';
import { ERA_PIECES } from '../eraLines';
import { EXAMPLE_BODY } from '../measurements';
import { GarmentFabric } from './FabricFill';
import { FlatPic, picOf } from './MakePic';

// The small chalk sheet on The collection and Eras (Cat picked B Chalk sheets, Dec 5 2026, "but top 2 buttons should
// have coloured garments"): one real piece from each, drafted on the example body and drawn in its own cloth, so the
// doors show what is behind them while the blocks under them stay plain calico. Upload a photo and Describe your
// vision joined them (Cat, Dec 5: the photo and the describe page were too hidden): a snapshot of a look, and a page
// of handwriting with a pencil.

type Door = 'photo' | 'describe' | 'house' | 'eras';

/** Which piece stands for each door: a photo shows the Blush Shift as a snapshot. */
const PIECE: Record<Exclude<Door, 'describe'>, () => HouseLook | undefined> = {
  photo: () => COLLECTION.find((l) => l.id === 'blush-shift') ?? COLLECTION[0],
  house: () => COLLECTION.find((l) => l.id === 'leopard-shirt-dress') ?? COLLECTION[0],
  eras: () => ERA_PIECES.find((l) => l.id === '40-dress') ?? ERA_PIECES[0],
};

/** Describe your vision: a page of handwriting with a pencil across it, in the same ink. */
function Notebook() {
  return (
    <svg className="make-pic note-pic" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path className="note-page" d="M11 7h22l4 4v30H11z" />
      <path className="note-line" d="M15 15c3-1 6 1 9 0s5-1 8 0M15 21c4-1 7 1 11 0M15 27c3-1 5 1 8 0s4-1 6 0M15 33c2-1 4 1 6 0" />
      <path className="note-pencil" d="M28 39l13-17 3 2.4-13 17-4 1.4z" />
      <path className="note-tip" d="M27 43.8l4-1.4-3-2.4z" />
    </svg>
  );
}

export function MakeStartPic({ door }: { door: Door }) {
  const look = door === 'describe' ? undefined : PIECE[door]();
  const p = useMemo(() => {
    if (!look) return null;
    const flat = lookFlat(look, lookValues(look, EXAMPLE_BODY).values);
    return flat ? picOf(flat) : null;
  }, [look]);
  if (door === 'describe')
    return (
      <span className="make-start-pic" aria-hidden="true">
        <Notebook />
      </span>
    );
  return (
    <span className={door === 'photo' ? 'make-start-pic snapshot' : 'make-start-pic'} aria-hidden="true">
      {look && p && (
        <GarmentFabric fabric={lookFabric(look.fabric)}>
          <FlatPic p={p} className="make-pic in-cloth" />
        </GarmentFabric>
      )}
    </span>
  );
}
