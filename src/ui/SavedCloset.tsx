import { useEffect, useState, type CSSProperties } from 'react';
import type { Flat } from '../engine/flat';
import type { MyFabric } from '../engine/fabrics';
import { GarmentFabric } from './FabricFill';
import { HangerHook, HangerOver } from './Hanger';
import { alone, widestView } from './HouseFlat';
import { hangSleeves } from './hangSleeves';
import { TechFlatView } from './TechFlatView';

/**
 * Your saved patterns hang in a closet of your own (Cat picked 25A with B in it, Dec 8): each pattern's front drawing on
 * a rail, tap one to open it. Once a visit its two doors slide apart first, as The collection's do; never for someone
 * who asked for less motion. The doors are drawn inside the closet only, so the page never moves under them.
 */

const SEEN = 'maison-trace-saved-closet-seen';
/** The most a centimetre is drawn, in pixels: the same as the collection's drawings on a wide screen. */
const MOST_PX = 2.4;
/** The space each side of a drawing, in cm, as TechFlatView draws it. */
const PAD = 4;

function doorsFirst(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(SEEN) !== '1';
  } catch {
    return false; // No storage (private mode): the closet stands open rather than opening on every visit.
  }
}

interface ClosetPiece {
  id: string;
  name: string;
  flat: Flat | undefined;
  /** The house look's cloth, when the pattern is one of the collection's: drawn in it, as on The collection. */
  fabric?: MyFabric;
}

export function SavedCloset({ pieces, onOpen }: { pieces: ClosetPiece[]; onOpen: (id: string) => void }) {
  const [doors] = useState(doorsFirst);
  useEffect(() => {
    if (!doors) return;
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      /* Storage refused: the doors simply open again next time. */
    }
  }, [doors]);
  const hung = pieces.filter((p): p is ClosetPiece & { flat: Flat } => !!p.flat);
  if (!hung.length) return null;
  // One scale for every piece, as on The collection's drawings: a centimetre is as wide on the shift as on the skirt.
  const fronts = hung.map((p) => ({ ...p, front: alone(hangSleeves(p.flat), 0) }));
  const total = fronts.reduce((s, p) => s + widestView(p.front) + 2 * PAD, 0);
  return (
    <div className={doors ? 'saved-closet opening' : 'saved-closet'}>
      <div className="saved-closet-rail" />
      <div className="saved-closet-pieces" role="group" aria-label="Your closet">
        {fronts.map((p, i) => {
          const w = widestView(p.front) + 2 * PAD;
          const style = { width: `min(${((w / total) * 100).toFixed(2)}%, ${(w * MOST_PX).toFixed(0)}px)`, animationDelay: `${(doors ? 1.3 : 0.1) + i * 0.07}s` } as CSSProperties;
          return (
            <div key={p.id} className="saved-closet-piece" style={style}>
              <button type="button" onClick={() => onOpen(p.id)} aria-label={`Open ${p.name}`}>
                <HangerHook className="saved-closet-hook" />
                <span className="saved-closet-hang">
                  <GarmentFabric fabric={p.fabric}>
                    <TechFlatView flat={p.front} title={p.name.toLowerCase()} part />
                  </GarmentFabric>
                  <HangerOver flat={p.front} pad={PAD} className="saved-closet-hanger" />
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="saved-closet-floor" />
      {doors && (
        <>
          <div className="saved-closet-door left" aria-hidden="true" />
          <div className="saved-closet-door right" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
