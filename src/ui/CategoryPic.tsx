import { useMemo } from 'react';
import { COLLECTION, choicesFlat, lookFabric, lookFlat, lookValues } from '../collection';
import { DEFAULT_COAT_CHOICES, type PatternChoices } from '../garments';
import { EXAMPLE_VALUES } from '../measurements';
import type { Category } from '../categories';
import type { Flat } from '../engine/flat';
import { GarmentFabric } from './FabricFill';
import { alone } from './HouseFlat';
import { TechFlatView } from './TechFlatView';
import { darkCloth } from './clothTone';

// The small chalk window beside each name on What are you sewing? (Cat's 7 Chalk thumbnails, Dec 5): the garment drawn
// as the collection draws it, dark ink on chalk, the cloth in its own colour. Womenswear and Menswear are the engine's
// own flats on the example body; Kids and Home, not built yet, are drawn the same way by hand until they are.

/** What each one shows: a house look by its id, or choices and the cloth they're drawn in. */
const SHOWN: Partial<Record<Category, { look: string } | { choices: PatternChoices; fabric: string }>> = {
  womenswear: { look: 'ivory-slip' },
  // No menswear house piece yet (Cat's I Army camo coat, Dec 5): a boxy oversized coat to the knee with notched lapels,
  // four buttons and flap pockets, long enough to draw at the slip's size.
  menswear: { choices: { ...DEFAULT_COAT_CHOICES, fit: 'oversized', length: 'knee', shaping: 'boxy', collar: 'notched', pockets: 'flap', sleeve: 'straight', sleeveWidth: 'wide', pads: 'none', vent: 'none', easeCm: 30, buttons: 4, shoulderCm: 7 }, fabric: 'Army camo cotton twill' },
};

/** Its front view only, as wide as itself: at this size the back is a second drawing nobody can read. */
const front = (f: Flat | undefined): Flat | undefined => (f ? alone(f, 0) : undefined);

function drawn(id: Category): { flat: Flat; fabric: string } | undefined {
  const s = SHOWN[id];
  if (!s) return undefined;
  if ('look' in s) {
    const look = COLLECTION.find((l) => l.id === s.look);
    const flat = look && front(lookFlat(look, lookValues(look, EXAMPLE_VALUES).values));
    return look && flat ? { flat, fabric: look.fabric } : undefined;
  }
  const flat = front(choicesFlat(s.choices, EXAMPLE_VALUES));
  return flat ? { flat, fabric: s.fabric } : undefined;
}

/** The window's width over its height (58-category-pick.css), and what the drawing adds round the garment, in cm:
 *  TechFlatView's margin each side, and under it the margin, the label's size and its row (hidden here, still laid out). */
const WINDOW = 0.82;
const PAD = 4;
const LABEL_CM = 3.4;
const UNDER = PAD * 2 + LABEL_CM + 13;

// Drafted once: the example body never changes.
const DRAWN = new Map<Category, { flat: Flat; fabric: string } | undefined>();
const drawnOnce = (id: Category) => {
  if (!DRAWN.has(id)) DRAWN.set(id, drawn(id));
  return DRAWN.get(id);
};

/** The windows' width in cm, the same for every one, so a centimetre draws the same size in each (Cat, Dec 5: "Scale
 *  discrepancy needs fixing", the dress filling its window and the jacket drawn small): wide enough for the widest
 *  garment and, at the window's shape, tall enough for the longest. */
function windowCm(): number {
  const flats = (Object.keys(SHOWN) as Category[]).map(drawnOnce).filter((d) => !!d);
  return Math.max(...flats.map(({ flat }) => Math.max(flat.width + 2 * PAD, (flat.height + UNDER) * WINDOW)));
}

export function CategoryPic({ id }: { id: Category }) {
  const d = useMemo(() => drawnOnce(id), [id]);
  const across = useMemo(windowCm, []);
  if (d) {
    const cloth = lookFabric(d.fabric);
    return (
      <span className={darkCloth(cloth) ? 'category-pic house-flat dark-cloth' : 'category-pic house-flat'} aria-hidden="true">
        <GarmentFabric fabric={cloth}>
          <TechFlatView flat={d.flat} title={id} labelCm={LABEL_CM} style={{ width: `${(((d.flat.width + 2 * PAD) / across) * 100).toFixed(1)}%`, height: 'auto' }} />
        </GarmentFabric>
      </span>
    );
  }
  return (
    <span className="category-pic house-flat" aria-hidden="true">
      {id === 'kids' ? <KidsDress /> : id === 'home' ? <Sheers /> : null}
    </span>
  );
}

const INK = '#2a2622';

/** A small dress with puffed sleeves and a round collar, in a lilac lawn. */
function KidsDress() {
  return (
    <svg viewBox="8 4 84 124" className="category-hand">
      <g fill="#cdbfdb" stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
        <path d="M38,10 Q50,19 62,10 L70,14 L72,34 Q74,40 70,44 L84,118 Q50,124 16,118 L30,44 Q26,40 28,34 L30,14 Z" />
        <path d="M30,14 Q14,16 14,31 Q21,37 29,34 M70,14 Q86,16 86,31 Q79,37 71,34" />
      </g>
      <path d="M38,10 Q35,22 50,19 Q65,22 62,10 M29,41 Q50,45 71,41" fill="none" stroke={INK} strokeWidth="0.7" />
    </svg>
  );
}

/** Ivory sheers gathered in a pointed window. */
function Sheers() {
  return (
    <svg viewBox="14 2 72 126" className="category-hand">
      <path d="M22,124 L22,48 Q22,22 50,8 Q78,22 78,48 L78,124 Z" fill="#efe9de" stroke={INK} strokeWidth="1.3" />
      <path d="M30,124 Q29,70 34,30 M38,124 Q37,60 42,16 M46,124 L46,11 M54,124 L54,11 M62,124 Q63,60 58,16 M70,124 Q71,70 66,30" fill="none" stroke="#b9b2a4" strokeWidth="0.7" />
    </svg>
  );
}
