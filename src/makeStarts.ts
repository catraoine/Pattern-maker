import { DEFAULT_BODICE, DEFAULT_TROUSERS_CHOICES, type PatternChoices } from './garments';
import type { Garment } from './measurements';

// Shorts and a shirt on "What would you like to make?" (Cat, Dec 5 2026: "How come no shorts", "No shirt"). Both
// were already there, inside Trousers (Length: Shorts) and Top (Front buttons, then Shirt collar), where nobody
// would look. Each tile starts its garment with those choices made; everything after is the garment's own.

export type MakeStart = 'shorts' | 'shirt';

export const MAKE_STARTS: Record<MakeStart, { garment: Garment; name: string; after: Garment; choices: PatternChoices }> = {
  // Tailored: fitted with a tapered leg, not the straight trousers cut short, which drew wide and boxy (Cat's 2B on the
  // choose page sheet, round 2, Dec 25: "why do shorts look undesirable"). Fit and leg still change on Style.
  shorts: { garment: 'trousers', name: 'shorts', after: 'trousers', choices: { ...DEFAULT_TROUSERS_CHOICES, fit: 'fitted', leg: 'tapered', length: 'shorts' } },
  // A plain shirt: the house collar on a button front, long sleeves, to the high hip.
  shirt: { garment: 'bodice', name: 'shirt', after: 'bodice', choices: { ...DEFAULT_BODICE, collar: 'shirt', closure: 'front_buttons', sleeve: 'long', sleeveShape: 'straight', length: 'high_hip' } },
};

export const isMakeStart = (x: string): x is MakeStart => x in MAKE_STARTS;

/** The tiles in order: each start right after the garment it starts. */
export function makeTiles(garments: readonly Garment[]): (Garment | MakeStart)[] {
  return garments.flatMap((g) => [g, ...(Object.keys(MAKE_STARTS) as MakeStart[]).filter((s) => MAKE_STARTS[s].after === g)]);
}
