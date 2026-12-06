// The owner view (Cat, Dec 5 2026: "is it possible for just me to have unhidden access to everything?"). On the owner's
// own signed-in devices every hidden collection shows; testers and everyone else see exactly what they did before.
//
// Who the owner is gets decided by the server (netlify/functions/owner.mts), from the signed-in account's confirmed
// email, never from a link anyone could type. This device only remembers the last answer, so the garment list (read
// once when the app loads) can include the hidden ones; every visit asks the server again and forgets the answer on
// any "no", sign-out or failed check (useOwner). The hidden collections' code ships to every browser, as all of the app
// does, so this hides them from view; it can't make the drafting itself secret.
const KEY = 'pattern-maker:owner-view';

function remembered(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Whether this device showed the owner view when the app loaded. Read once, so every list agrees for the whole visit. */
export const ownerViewOn = remembered();

/** Remembers the server's answer. True when it differs from how the app loaded, so the page needs a reload to match. */
export function rememberOwnerView(on: boolean): boolean {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: nothing is remembered, so the hidden collections stay shut.
    return false;
  }
  return on !== ownerViewOn;
}

/** Each hidden collection and where it stands, for the owner's own list in Your account. Said as it is: a collection
 *  with nothing built says so, rather than looking ready. */
export const HIDDEN_COLLECTIONS: { name: string; state: string }[] = [
  { name: 'Swim and lingerie', state: 'Brief, bralette, bodysuit, swimsuit and bikini, drafted for stretch fabric. Pick Lingerie in what to make.' },
  { name: 'Menswear', state: 'The menswear form is open on the first measuring page, and every garment drafts on it.' },
  { name: 'Kids', state: 'Basic blocks (top, sleeve, skirt, trousers, dress) for ages 3 to 10, made as files for the 3D fit checks only. Nothing to pick in the app yet.' },
  { name: 'Home', state: 'Curtains and sheers for straight, sloped and pointed windows: pick Home on What are you sewing?, give the window\'s numbers and get the cutting plan. Nothing saved or printed yet.' },
];
