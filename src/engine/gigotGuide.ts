// A gigot's head held up from inside, as an 1890s leg-of-mutton sleeve was: a puff of stiff net gathered into the head
// and sewn into the armhole with it. Without it the gathered head, however full, falls flat onto the arm in any soft
// cloth; with its head stiffened, CLO stood the same pattern up over the shoulder at every amount (Product Dev: CLO
// overnight tests 7, Dec 28; open findings ED1). Called from sleeveSteps in instructions.ts.
import type { SleeveDraft } from './sleeve';
import type { SewStep } from './instructions';

export const isGigot = (sl: SleeveDraft | undefined) => !!sl?.pieces.some((pc) => pc.meta.gigot);

/** The net for both heads: a strip per sleeve, 25 cm wide, as long as the crown is between its notches, rounded up. */
export function gigotNet(sl: SleeveDraft): string {
  const head = (sl.gathers?.crown ?? 0) + 30;
  return `${(Math.ceil((head * 2) / 10) / 10).toFixed(1)} m of stiff dress net or crinoline, 25 cm wide, to hold up the sleeve heads`;
}

/** The step, sewn after the heads are gathered and before they are set in. */
const GIGOT_SUPPORT: SewStep = {
  title: 'Support the sleeve heads',
  text: 'For each sleeve, cut a strip of stiff net 25 cm wide and as long as the crown between the notches, and fold it in half along its length. Gather its cut edges together with two rows of long stitches. Lay it inside the crown, on the wrong side, its gathered edge on the crown edge between the notches, and draw it up to match the gathered crown. Baste it in place inside the seam allowance. It is sewn into the armhole with the sleeve and holds the head up over the shoulder.',
};

/** The sleeve's steps with the support after its heads are gathered, for a gigot. */
export const withGigotSupport = (steps: SewStep[], sl: SleeveDraft): SewStep[] => (isGigot(sl) ? steps.flatMap((s) => (s.title === 'Gather the sleeve heads' ? [s, GIGOT_SUPPORT] : [s])) : steps);
