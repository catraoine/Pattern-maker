// Hidden gifts in the house (Cat's picks, Dec 15: 1C 2C 3C 4C 5A 6A 7B 8A 9B). A small brass key hangs high on a wall in
// the house; found and tapped, it opens a gift box, and the box opens "A gift for you": a 7-day taste of the plan above
// the one you have. A free member tastes Premium: every garment to style and see, and one of them to print and keep
// (Cat's card pick, Dec 15). A Premium member tastes Maker, but only once they have really used the app, 3 printed
// patterns. One gift a season. It sleeps until paid plans start (nothing is locked before then); until then only the
// owner sees it, to check it.
//
// Kept on this device for now. Before paid plans start it moves to the server with the plan itself (Engineering:
// Deliver founding member perks), or anyone could wind the clock back.
import type { Account } from './account';
import { planOf } from './plans';

export type GiftTaste = 'premium' | 'maker';

/** Where the key hangs: high on the Style room's wall by its lamp, or on the drawn house. A season picks one. */
export type GiftSpot = 'style' | 'house';

export interface FoundGift {
  /** The season it was found in, as seasonOf gives it. */
  season: string;
  taste: GiftTaste;
  /** When the box was opened (ms since 1970). */
  opened: number;
  /** The one garment a free member chose to print and keep with a Premium taste. */
  printed?: string;
}

export const GIFT_DAYS = 7;
/** Patterns printed (each print is saved) before a Premium member can find the Maker taste (Cat's 6A). */
const MAKER_TASTE_AFTER = 3;
const DAY = 24 * 60 * 60 * 1000;
const KEY = 'maison-trace-gift';

/** The season as a key: winter runs December to February, and takes the year it ends in. */
export function seasonOf(d: Date): string {
  const m = d.getMonth();
  const y = d.getFullYear() + (m === 11 ? 1 : 0);
  const s = m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  return `${y}-${s}`;
}

/** The key alternates between the room and the house, season by season, so it's worth looking in both. */
export function spotOf(season: string): GiftSpot {
  // For the owner's checks, a spot can be asked for: maison-trace-gift-spot set to style or house.
  try {
    const asked = localStorage.getItem('maison-trace-gift-spot');
    if (asked === 'style' || asked === 'house') return asked;
  } catch {
    // No storage: the season decides.
  }
  const order = ['winter', 'spring', 'summer', 'autumn'];
  const [y, s] = season.split('-');
  return (Number(y) * 4 + order.indexOf(s)) % 2 === 0 ? 'style' : 'house';
}

/** Which taste this account could find: the plan above its own, the Maker one only after real use, none on Maker. */
export function tasteFor(account: Account): GiftTaste | null {
  const plan = planOf(account);
  if (plan === 'free') return 'premium';
  if (plan === 'premium') return account.patterns.length >= MAKER_TASTE_AFTER ? 'maker' : null;
  return null;
}

export function readGift(): FoundGift | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as FoundGift) : null;
  } catch {
    return null;
  }
}

export function saveGift(g: FoundGift) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g));
  } catch {
    // Storage blocked: the gift lasts for this visit only.
  }
}

/** Whether a key hangs now: a taste to find and none found yet this season. */
export function keyShows(account: Account, found: FoundGift | null, now: Date): boolean {
  return tasteFor(account) !== null && found?.season !== seasonOf(now);
}

/** When an opened gift ends. */
const giftEnds = (g: FoundGift) => g.opened + GIFT_DAYS * DAY;

/** Whether a gift is running now. */
export const giftOn = (g: FoundGift | null, now: number) => !!g && now >= g.opened && now < giftEnds(g);

/** Whether it ends within a day: the house says so (Cat's 9B; the email the day before waits for the email plan). */
export const giftEndsSoon = (g: FoundGift | null, now: number) => giftOn(g, now) && giftEnds(g!) - now <= DAY;
