// What someone sews for, picked before measuring (Cat picked E Big type, Dec 5 2026): each one measures something
// different, the women's form, the men's form, a child or a window, so it comes before the first tape. Swim and
// lingerie draft on the women's form with the same measurements, so they sit inside Womenswear, not as doors of their own.
import type { FormKind } from './measurements';
import type { View } from './navigation';

export type Category = 'womenswear' | 'menswear' | 'kids' | 'home';

export interface CategoryRow {
  id: Category;
  name: string;
  /** The form it drafts on; none for the ones not built yet, which can't be picked. */
  form?: FormKind;
  /** A screen of its own instead of a form, for one that measures no body (Home: a window). */
  to?: View;
  /** A quiet word after the name: why it isn't open to everyone yet. */
  tag?: string;
  /** Under Womenswear, when swim and lingerie can be made on this device. */
  also?: string;
  /** The quiet word after it, for Cat while swim and lingerie are held back. */
  alsoTag?: string;
}

/**
 * The rows the picker shows. `menswear`: the menswear form can be picked on this device (launch.ts menswearOpen).
 * `owner`: Cat's own view of everything held back (Engineering's owner view), which also lists the ones with nothing
 * built behind them yet, so she sees the whole range; anyone else never sees a row that leads nowhere.
 * `lingerie`: swim and lingerie show in What to make on this device (lingerieFlag.ts).
 */
export function categoryRows({ menswear, owner = false, lingerie = false }: { menswear: boolean; owner?: boolean; lingerie?: boolean }): CategoryRow[] {
  const rows: CategoryRow[] = [{ id: 'womenswear', name: 'Womenswear', form: 'womenswear', also: lingerie ? 'Also swim and lingerie' : undefined, alsoTag: lingerie && owner ? 'Hidden' : undefined }];
  if (menswear || owner) rows.push({ id: 'menswear', name: 'Menswear', form: 'menswear', tag: owner ? 'Hidden' : 'In testing' });
  if (owner) rows.push({ id: 'kids', name: 'Kids', tag: 'Not built yet' }, { id: 'home', name: 'Home', to: 'home', tag: 'Hidden' });
  return rows;
}

/** A picker with one door is a wasted tap, so it shows only when there's more than one thing to pick, or for Cat. */
export function pickerShown(rows: CategoryRow[], owner = false): boolean {
  return owner || rows.filter((r) => r.form).length > 1;
}

// The form carries from page to page on the way into measuring (Cat's M3 Form carries through, Dec 5): from the welcome
// to What are you sewing?, and from a pick to the waist page, its picture starts at the size it was and eases to the
// new page's, the waist kept in the middle, so the form moves rather than jumps. The waist page's words rise in under
// it after a pick. Only the next page does it: every other page opens as it always has.
let arriving = false;
let carried: number | undefined;
/** Called as the page changes: the form picture's height now, and whether a pick on What are you sewing? did it. */
export function carryForm(height: number | undefined, picked = false) {
  carried = height && height > 0 ? height : undefined;
  arriving = picked;
}
/** Whether the page opening now is the one after a pick. Read once as a page mounts; cleared by doneArrival after. */
export const isArrival = () => arriving;
export const doneArrival = () => void (arriving = false);
/** The height the form picture is coming from: the page opening now eases from there, then clears it. */
export const carriedHeight = () => carried;
export const doneCarry = () => void (carried = undefined);
/** The form picture's height on screen now: the measuring pages' picture, or the welcome's form. */
export const formHeight = () => (document.querySelector('.measure-step .welcome-hero') ?? document.querySelector('main canvas'))?.getBoundingClientRect().height;
