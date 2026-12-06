import { useMemo } from 'react';
import { COLLECTION, lookFabric, lookFlat, lookValues, type HouseLook } from '../collection';
import { ERA_PIECES } from '../eraLines';
import { EXAMPLE_BODY } from '../measurements';
import { GarmentFabric } from './FabricFill';
import { FlatPic, MakePic, picOf } from './MakePic';

// The small chalk sheet on The collection and Eras (Cat picked B Chalk sheets, Dec 5 2026, "but top 2 buttons should
// have coloured garments"): one real piece from each, drafted on the example body and drawn in its own cloth, so the
// doors show what is behind them while the blocks under them stay plain calico. Upload a photo and Describe your
// vision joined them (Cat, Dec 5: the photo and the describe page were too hidden): a snapshot of a look, and the dress
// block with a pencil. Each sits on a pinked cut of coloured cloth filling the button's left end (Cat's pick of five,
// 3 Cloth swatch cards).

type Door = 'photo' | 'describe' | 'house' | 'eras';

/** Which piece stands for each door: a photo shows the Blush Shift as a snapshot. */
const PIECE: Record<Exclude<Door, 'describe'>, () => HouseLook | undefined> = {
  photo: () => COLLECTION.find((l) => l.id === 'blush-shift') ?? COLLECTION[0],
  house: () => COLLECTION.find((l) => l.id === 'leopard-shirt-dress') ?? COLLECTION[0],
  eras: () => ERA_PIECES.find((l) => l.id === '40-dress') ?? ERA_PIECES[0],
};

/** A cut of cloth with pinked edges, 64 units square, that fills the button's left end (Cat's 3 Cloth swatch cards). */
function pinked(w: number, h: number, t: number) {
  const p: [number, number][] = [];
  const nx = Math.round(w / t), ny = Math.round(h / t), dx = w / nx, dy = h / ny, a = t * 0.45;
  for (let i = 0; i < nx; i++) p.push([i * dx, a], [(i + 0.5) * dx, 0]);
  for (let i = 0; i < ny; i++) p.push([w - a, i * dy], [w, (i + 0.5) * dy]);
  for (let i = nx; i > 0; i--) p.push([i * dx, h - a], [(i - 0.5) * dx, h]);
  for (let i = ny; i > 0; i--) p.push([a, i * dy], [0, (i - 0.5) * dy]);
  return 'M' + p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';
}
const SWATCH = pinked(64, 64, 6);

/** Describe your vision: a pencil across the dress block, as if sketching it. */
function Pencil() {
  return (
    <svg className="door-pencil" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M10 54l40-46 7 6-40 46-10 4z" />
      <path className="tip" d="M7 64l3-10 7 6z" />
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
  return (
    <span className={`make-start-pic door-${door}`} aria-hidden="true">
      <svg className="door-swatch" viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d={SWATCH} />
      </svg>
      {door === 'describe' ? (
        <span className="door-art">
          <MakePic garment="dress" />
          <Pencil />
        </span>
      ) : (
        look &&
        p && (
          <span className="door-art">
            <GarmentFabric fabric={lookFabric(look.fabric)}>
              <FlatPic p={p} className="make-pic in-cloth" />
            </GarmentFabric>
          </span>
        )
      )}
    </span>
  );
}
