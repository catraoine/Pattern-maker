// A gigot's head gathered only over the top of the arm, between the notches, as its sleeve is set in: the cap below the
// notches is sewn to the armhole plain, stitch for stitch, and all the head's extra length is drawn up over the top.
// Spread evenly round the whole armhole (as every other gathered cap is), the gathers ran down under the arm, the head
// had nothing to stand on and fell into fins at Bold and Runway; gathered between the notches only, CLO stood the same
// pattern up over the shoulder at every amount (Product Dev: CLO overnight tests 7, Dec 28). Open findings ED1.
import { knob } from './knob';
import type { Chain, Panel } from './drapeTypes';
import type { P } from '../geometry';

// (How much of each half of the armhole, from the underarm up, is sewn plain: about the lower half, below the notches.)
const PLAIN = 0.45;

/** One half of a gigot's cap (from its top down to the underarm), its distances along stretched or squeezed so that
 * `sew` lays its lower part on the armhole one to one and gathers the rest over the top. `arm` is the armhole half's
 * length. */
export function gatherHeadOnly(cap: Chain, arm: number): Chain {
  const C = cap.s[cap.s.length - 1] ?? 0;
  const U = arm * (knob('__gigotPlain') ?? PLAIN);
  // (A cap no longer than its armhole has nothing to gather.)
  if (!(C > arm) || U <= 0 || C - U <= 0) return cap;
  const head = C - U;
  return { ids: cap.ids, s: cap.s.map((s) => (s <= head ? (s * (arm - U)) / head : arm - U + (s - head))) };
}

/** How much stiffer a gigot's cloth bends at `y` down its sleeve piece than its cloth alone: its head is lined with a
 * strip of stiff net gathered in with it (as in the 1890s, gigotGuide.ts), so it bends stiffer down to the elbow, fading out
 * over the last few cm, so the head holds up and out in rounded folds rather than collapsing into sharp ones. */
export function gigotHeadStiff(meta: Record<string, unknown>, y: number): number {
  const elbow = meta.gigotElbow as number | undefined;
  if (!elbow || knob('__gigotSoft')) return 1;
  const k = knob('__gigotStiff') ?? HEAD_STIFF;
  const fade = knob('__gigotFade') ?? 6;
  const t = Math.max(0, Math.min(1, (elbow - y) / fade));
  return 1 + (k - 1) * t;
}

// (The netted head against the cloth alone. At 10 the top's Bold head passes with its gathers over the top only, and
// no gigot that passed before fails; at 3 to 8 the Bold top folded into fins, and at 14 the dress's True to era stretched.)
const HEAD_STIFF = 10;

/** Which of a sleeve's cap points have their ease shrunk before the sim (shrinkCapEase in sleeveEase.ts): all of a plain
 *  sleeve's; of a gigot's, all but those low under the arm, in the last 0.15 of the cap's height, which are sewn plain.
 *  (Kept clear down to the notches, about half way down, the Bold top's head lost its hold and folded into fins: the
 *  shrink there stands in for the gathers drawn up tight at the notches.) */
export const gigotHeadCap = (p: Panel, q: P) => !p.pc.meta.gigot || q.y < ((p.pc.meta.capHeight as number) ?? 15) * (knob('__gigotHeadY') ?? 0.85);
