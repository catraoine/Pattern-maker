import { useEffect, useState } from 'react';
import { lc } from './layerTags';

// The house's pets (Cat, Dec 25: the black cat goes; "a hairless sphynx cat and a small whitish bearded dragon" on the
// fashion side, which "just appear and walk through a room and out of sight", drawn in the rooms' own fine line). Once a
// visit, in one of the four chapter rooms picked afresh, one of them walks along the front of the floor from the left
// edge and out past the right, then is gone for the rest of the visit. It can't be tapped (taps pass through to the room)
// and it doesn't walk at all with less motion. Drawings: public/rooms/pet-*.webp, four walk poses side by side, made by
// app-beauty/colour-style/rooms-fine-dec25/source/pets.py. The Home side's dog is drawn in the wing films, not here.

type PetRoom = 'measure' | 'style' | 'export' | 'sew';
const ROOMS: PetRoom[] = ['measure', 'style', 'export', 'sew'];
// The cat in the rooms with clothes and cloth, the dragon where it is quieter. Sizes are true to the rooms' scale (the
// Style rail stands 160 cm): the cat about 35 cm to its ear tips, the dragon about 45 cm nose to tail.
const PET: Record<PetRoom, 'sphynx' | 'dragon'> = { measure: 'dragon', style: 'sphynx', export: 'dragon', sew: 'sphynx' };
const KEY = 'maison-trace-pet-room';
const WALKED = 'maison-trace-pet-walked';

function petRoom(): PetRoom | undefined {
  try {
    if (sessionStorage.getItem(WALKED)) return undefined;
    let at = sessionStorage.getItem(KEY) as PetRoom | null;
    if (!at || !ROOMS.includes(at)) {
      at = ROOMS[Math.floor(Math.random() * ROOMS.length)];
      sessionStorage.setItem(KEY, at);
    }
    return at;
  } catch {
    // Storage blocked: no pet this visit, rather than one in every room.
    return undefined;
  }
}

/** room: the chapter whose cover this is. The pet walks only in the room picked for this visit. */
export function HousePet({ room }: { room: PetRoom }) {
  const [here] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches && petRoom() === room);
  const [walking, setWalking] = useState(false);
  useEffect(() => {
    if (!here) return;
    // A calm moment after the room has come up, then once only: marked walked as it sets off, so leaving mid-walk
    // doesn't bring it back in another room.
    const t = setTimeout(() => {
      setWalking(true);
      try {
        sessionStorage.setItem(WALKED, '1');
      } catch {
        // Storage blocked: handled in petRoom.
      }
    }, 2600);
    return () => clearTimeout(t);
  }, [here]);
  if (!here || !walking) return null;
  const pet = PET[room];
  return (
    <div className={`house-pet house-pet-${pet}`} aria-hidden="true" {...lc(pet === 'sphynx' ? 'the cat' : 'the dragon', 190)}>
      <i />
    </div>
  );
}
