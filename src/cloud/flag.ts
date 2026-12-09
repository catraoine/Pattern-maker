// Accounts (Cat's sign-in plan, 2026-10-23) are built but held back until the fix week of 7 to 13 December. Until then
// they show only once the address has had ?signin=preview, remembered on this device; ?signin=off hides them again.
// Turn them on for everyone with VITE_SIGNIN=on. They also need VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set.
const KEY = 'pattern-maker:signin-preview';

const SIGNIN_ON = import.meta.env.VITE_SIGNIN === 'on';
export const SUPABASE_URL: string | undefined = import.meta.env.VITE_SUPABASE_URL;
export const SUPABASE_ANON_KEY: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;

function signinPreview(search = typeof location === 'undefined' ? '' : location.search): boolean {
  const asked = new URLSearchParams(search).get('signin');
  try {
    if (asked === 'preview') localStorage.setItem(KEY, '1');
    if (asked === 'off') localStorage.removeItem(KEY);
    return asked === 'preview' || (asked !== 'off' && localStorage.getItem(KEY) === '1');
  } catch {
    return asked === 'preview';
  }
}

/** Keeps sign-in shown on this device from now on, as ?signin=preview does: the owner view needs the owner signed in, and
 *  a sign-in from an email link would otherwise leave sign-in hidden on the next visit, and the owner view with it. */
export function keepSignin() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Storage blocked: sign-in shows on this visit only.
  }
}

/** A sign-in link from the email, which may open in a browser that never had ?signin=preview. */
export const signinArriving = (hash = typeof location === 'undefined' ? '' : location.hash) => /(^#|&)(access_token|error_description)=/.test(hash);

/** Whether this device asked for sign-in itself (?signin=preview, or an email link arriving), not only because sign-in is
 *  on for everyone. The waitlist offers its owner sign-in only then (src/ui/Waitlist.tsx), so strangers never see a sign-in
 *  that can't let them in. Read once, when the app loads. Used only to build signinShown since sign-in opened to everyone. */
const signinAsked = signinPreview() || signinArriving();

/** Whether Your account offers signing in. Read once, when the app loads, before it tidies the address. */
export const signinShown = SIGNIN_ON || signinAsked;

/** A sign-in that came back refused (Google's or an email link's), as the account service reports it in the address. */
export const signinFailedIn = (search: string, hash: string) => /(^[?#]|&)error_description=/.test(search) || /(^[?#]|&)error_description=/.test(hash);

/** Read once, when the app loads, before it tidies the address. */
export const signinFailed = typeof location === 'undefined' ? false : signinFailedIn(location.search, location.hash);
