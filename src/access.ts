// The waitlist (Cat, 2026-10-21): until launch, maisontrace.co shows strangers a waitlist page, and fit testers (and
// Cat) get the full app. A tester gets in by opening their tester link (maisontrace.co/?tester=CODE) or by typing
// the code under "Use your code"; the code is checked once against TESTER_CODES, then this device is let in for good.

import { cleanCode } from './photo/limit';

/** Kept outside the app's own "pattern-maker:" keys, so a ?fresh review link doesn't lock Cat out again. */
export const ACCESS_KEY = 'maison-trace-access';

type Store = Pick<Storage, 'getItem' | 'setItem'> | undefined;

const local = (): Store => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

/** Whether this device has been let in: a checked tester link or code, now or before. */
export function hasAccess(testerCode: string | undefined, storage: Store = local()): boolean {
  if (testerCode) return true;
  try {
    return !!storage?.getItem(ACCESS_KEY);
  } catch {
    return false;
  }
}

/** Lets this device in from now on. */
export function rememberAccess(storage: Store = local()) {
  try {
    storage?.setItem(ACCESS_KEY, 'tester');
  } catch {
    // Storage off (a private window): in for this visit only.
  }
}

/** The code on a tester link (?tester=TOILE-ONE), if there is one. */
export function testerFromLink(search: string): string | undefined {
  const code = cleanCode(new URLSearchParams(search).get('tester') ?? '');
  return code && code.length <= 60 ? code : undefined;
}

/** The address without its tester code, so the code doesn't sit in the address bar or get shared on. */
export function withoutTester(path: string, search: string, hash: string): string {
  const params = new URLSearchParams(search);
  params.delete('tester');
  const rest = params.toString();
  return `${path}${rest ? `?${rest}` : ''}${hash}`;
}

/** The address with the tester code in it, for an icon added to the home screen from it. */
export function withTester(path: string, search: string, hash: string, code: string): string {
  const params = new URLSearchParams(search);
  params.set('tester', code);
  return `${path}?${params.toString()}${hash}`;
}

// While a tester is adding the app to their home screen, the code is put back in the address: an iPhone's home-screen
// icon opens the address it was added from, in storage of its own, so without the code the icon opened the waitlist
// (journey review, Nov 10). The rest of the time the address stays clean, so a link a tester copies or shares doesn't
// carry their code (Cat picked this Dec 24, over keeping the code in every address).
let holding = false;

/** Whether the code is being kept in the address for Add to Home Screen just now. */
export const holdingCode = () => holding;

/** Puts the code in the address for Add to Home Screen, or takes it out again with no code. */
export function holdCodeInAddress(code: string | undefined) {
  holding = !!code;
  const { pathname, search, hash } = window.location;
  window.history.replaceState(window.history.state, '', code ? withTester(pathname, search, hash, code) : withoutTester(pathname, search, hash));
}

type CodeCheck = 'tester' | 'wrong' | 'limit' | 'failed';

/** Asks the tester function whether a code is one of the tester codes. */
export async function checkCode(code: string): Promise<CodeCheck> {
  try {
    const res = await fetch('/.netlify/functions/tester', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: cleanCode(code) }) });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; tester?: boolean; error?: string };
    if (data.ok) return data.tester ? 'tester' : 'wrong';
    return data.error === 'limit_reached' ? 'limit' : 'failed';
  } catch {
    return 'failed';
  }
}

/** What to say when a code didn't let someone in. */
export const CODE_MESSAGE: Record<Exclude<CodeCheck, 'tester'>, string> = {
  wrong: "That isn't a tester code. Check the email it came in.",
  limit: "That's a lot of tries today. Try again tomorrow.",
  failed: "The code couldn't be checked just now. Check you're online and try again.",
};
