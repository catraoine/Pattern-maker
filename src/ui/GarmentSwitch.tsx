import { createContext, useContext, type ReactNode } from 'react';
import type { Garment } from '../measurements';
import { DropMenu } from './DropMenu';
import { GarmentCard, WAY_PICS } from './GarmentCards';

/** Opens the Maison collection; given on the style screens, so their Looks tab can offer it. */
export const CollectionLink = createContext<(() => void) | undefined>(undefined);

/** The garment being styled, and the ways on from it the title's drop-down offers: start a new garment (keeping
 *  this one in Saved patterns first) and open Saved patterns. Given by the app on the style screens. */
export const GarmentPick = createContext<{ garment: Garment; onNew: () => void; onSaved: () => void } | undefined>(undefined);

/** "Drafted to an example body · Measure me", given by the app on Style so the layout can set it under the name. */
export const ExampleTag = createContext<ReactNode>(undefined);

/** The collection look being styled, while it is still unchanged ("Ice Peplum Top"), given by the app on Style. Testers
 *  know their piece by the look's name, so the title says it rather than "your bodice" or "your jacket" (Cat, Nov 13). */
export const LookName = createContext<string | undefined>(undefined);

/** A fit tester on their own look (the Blush Shift they sew for the fit test): its style is set and only the length is
 *  theirs, so Style says so before a choice is tapped (Cat's 1B, Dec 23). */
export const LookSet = createContext(false);

/** A fit tester's own look, offered on Style while they are on the plain garment it is made from ("Sewing the
 *  Ice Peplum Top for us?"), with the tap that makes it: true when the look opened on Style there and then, false when it went
 *  to take measurements first. Given by the app to testers only. */
// lengthStays: the length set here won't come across to the look, so the link says so first.
export const TesterLook = createContext<{ name: string; open: () => boolean; lengthStays?: boolean } | undefined>(undefined);

/** The Style title's drop-down. It was the list of garments (Cat applied, 2026-10-24); since Cat's pick on Nov 12 it
 *  is the ways to start or find a piece: "Start a new garment", the collection, a photo, and Saved patterns. The
 *  collection left it in the declutter (Nov 21) and came back on Nov 22: Cat went to this menu to find it, and the open
 *  menu covers its own link under the name, so it is in both places. Without the app's context, a new garment opens
 *  the full list with pictures. */
/** `onPic`: the garment's picture opens its Style room (on Measure), the way the house goes, rather than this menu. */
export function GarmentDrop({ label, onChoose, onPhoto, garment, onPic }: { label?: string; onChoose: () => void; onPhoto?: () => void; garment?: Garment; onPic?: () => void }) {
  const pick = useContext(GarmentPick);
  const openCollection = useContext(CollectionLink);
  const drawn = garment ?? pick?.garment;
  // Drawing cards (Cat, Dec 5): the garment on a chalk card beside its name, and the ways on as cards, two by two.
  return (
    <DropMenu
      name="Garment"
      className="garment-drop cards"
      value={label}
      lead={drawn && <GarmentCard garment={drawn} />}
      onLead={onPic}
      leadName={onPic ? 'Style this piece' : undefined}
      items={[
        { id: 'new', text: 'A new garment', pic: WAY_PICS.new },
        ...(openCollection ? [{ id: 'collection', text: 'The collection', pic: WAY_PICS.collection }] : []),
        ...(onPhoto ? [{ id: 'photo', text: 'From a photo', pic: WAY_PICS.photo }] : []),
        ...(pick ? [{ id: 'saved', text: 'Saved patterns', pic: WAY_PICS.saved }] : []),
      ]}
      onPick={(id) => (id === 'collection' ? openCollection?.() : id === 'photo' ? onPhoto?.() : id === 'saved' ? pick?.onSaved() : pick ? pick.onNew() : onChoose())}
    />
  );
}
