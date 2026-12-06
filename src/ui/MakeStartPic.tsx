import { useMemo } from 'react';
import { COLLECTION, lookFabric, lookFlat, lookValues, type HouseLook } from '../collection';
import { ERA_PIECES } from '../eraLines';
import { EXAMPLE_BODY } from '../measurements';
import { GarmentFabric } from './FabricFill';
import { FlatPic, picOf } from './MakePic';

// The small chalk sheet on The collection and Eras (Cat picked B Chalk sheets, Dec 5 2026, "but top 2 buttons should
// have coloured garments"): one real piece from each, drafted on the example body and drawn in its own cloth, so the
// two doors show what is behind them while the blocks under them stay plain calico.

/** Which piece stands for each door. */
const PIECE: Record<'house' | 'eras', () => HouseLook | undefined> = {
  house: () => COLLECTION.find((l) => l.id === 'leopard-shirt-dress') ?? COLLECTION[0],
  eras: () => ERA_PIECES.find((l) => l.id === '40-dress') ?? ERA_PIECES[0],
};

export function MakeStartPic({ door }: { door: 'house' | 'eras' }) {
  const look = PIECE[door]();
  const p = useMemo(() => {
    if (!look) return null;
    const flat = lookFlat(look, lookValues(look, EXAMPLE_BODY).values);
    return flat ? picOf(flat) : null;
  }, [look]);
  return (
    <span className="make-start-pic" aria-hidden="true">
      {look && p && (
        <GarmentFabric fabric={lookFabric(look.fabric)}>
          <FlatPic p={p} className="make-pic in-cloth" />
        </GarmentFabric>
      )}
    </span>
  );
}
