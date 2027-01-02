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

/** Where round the arm a gigot's point is laid before the sim, as a share of a turn from its crown line: below the
 *  underarm, by its share of the sleeve's own width at that height. Laid by its share of the widest width (the huge
 *  bicep), as every other sleeve is, its forearm, under half as wide, went only half way round the arm, and sewn shut
 *  it folded flat through itself, the cloth's inside showing from elbow to wrist (All round quality, Dec 30). */
export function gigotRound(outline: P[], capH: number, period: number, mid: number): (q: P) => number {
  const ys = outline.map((q) => q.y);
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const across = (y0: number) => {
    // (Kept just inside the outline: a point on the hem is measured just above it, where the outline still crosses.)
    const y = Math.min(bottom - 0.05, Math.max(top + 0.05, y0));
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
      const x = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
    return hi > lo ? hi - lo : period;
  };
  const widths = new Map<number, number>();
  // (Eased from the bicep's width to each height's own over the first few cm below the underarm, so the rows either
  // side of it are laid alike and the underarm seam isn't sheared.)
  const EASE = 4;
  return (q) => {
    if (q.y <= capH || knob('__gigotByBicep')) return (q.x - mid) / period;
    const w = widths.get(q.y) ?? widths.set(q.y, across(q.y)).get(q.y)!;
    const t = Math.min(1, (q.y - capH) / EASE);
    return (q.x - mid) / (period + (w - period) * t);
  };
}

/** How much higher than a plain sleeve a gigot is laid on the arm (cm, off its place down the arm): its crown stands
 *  taller by the head gathered up into it (gigotUp, sleeve.ts), and laid that much lower its underarm fell below a
 *  plain sleeve's and its wrist hung 6 cm past the wrist (All round quality, Dec 30). 0.4 of it, as the crown is laid
 *  0.6 of its height above the underarm. */
export const gigotLift = (meta: Record<string, unknown>) => (knob('__gigotLift') ?? 0.4) * ((meta.gigotUp as number | undefined) ?? 0);
