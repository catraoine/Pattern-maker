// Server side only: a tester code sent with a photo reading, an idea or fit words, checked so every check counts. The
// three functions give a tester a larger allowance, so once someone's own allowance was used up, a refusal said "wrong
// code" and a reading said "right code": codes could be tried there all day (security pass, Dec 23). Now each address
// has 30 code checks a day in each place (a photo reading, its self-check, fit words, an idea); after that no code from
// it is checked there, so a right one can't be told apart. The places are counted apart: all in one count, a tester
// reading photos with their checks, as the app does every time, ran out of checks partway through her own allowance.
import { TESTER_CAPS, isTesterCode, type CountStore } from '../photo/limit';

/** Code checks a day from one address in each place: above a tester's own allowance there (TESTER_CAPS), so a
 *  tester sending their code with every request is never cut off, and far too few to guess a code. */
export const CODE_CHECKS = TESTER_CAPS.visitor + 10;

/** Where a code was sent: each has its own count, as each has its own tester allowance. */
type CodePlace = 'photo' | 'check' | 'fit-photo' | 'fit-words' | 'idea';

/**
 * Whether `code` is a tester code, counted before it is checked so requests sent all at once can't slip past. No code
 * sent: not a tester, nothing counted. Fails closed: if the counter can't be reached, the code isn't taken (the
 * visitor's own allowance still applies).
 */
export async function testerCodeCounted(code: string | null, codes: string | undefined, store: CountStore, visitor: string, place: CodePlace, now = new Date()): Promise<boolean> {
  if (!code) return false;
  try {
    if (!(await store.take(`${now.toISOString().slice(0, 10)}/${place}/visitor/${visitor}`, CODE_CHECKS))) return false;
  } catch (e) {
    console.error('tester code count failed', e);
    return false;
  }
  return isTesterCode(code, codes);
}

/**
 * The same counted check for a function that takes both tester codes and the photo reader's own test code (EVAL_CODES),
 * saying which one it was, so the test runs can be told what a reading cost without a second, uncounted code check.
 */
export async function codeKindCounted(code: string | null, testerCodes: string | undefined, evalCodes: string | undefined, store: CountStore, visitor: string, place: CodePlace, now = new Date()): Promise<'tester' | 'eval' | null> {
  if (!(await testerCodeCounted(code, [testerCodes, evalCodes].filter(Boolean).join(','), store, visitor, place, now))) return null;
  return isTesterCode(code, evalCodes) ? 'eval' : 'tester';
}
