// A shift on a very full cup hangs short at the centre front (Cat applied this for round 2, Dec 17).
// In CLO, on a body with the bust 16 cm over the high bust, the Blush Shift's front hem sat 4.4 cm above the back's.
// Typing a longer front length levelled it only when the extra went through the bust dart: at 6 cm more (dart about
// 12 cm) the front came within 1 cm of the back, with no peak at the dart end. Bodies with a cup of 12 cm or less hung
// level as they were. So above 12 cm the dart, and the front length with it, grow 1 cm for each cm of cup.
import type { BodiceMeasurements, BodiceStyle } from './bodice';

/** The cup (bust over high bust, cm) from which the front grows. */
const FULL_CUP_FROM = 12;
/** The most the dart is made up by, cm. */
const FULL_CUP_MOST = 5;

/** The bust dart a shift is cut with on this cup, in cm, or 0 where the usual rule stands. */
function fullCupDart(m: BodiceMeasurements, s: BodiceStyle): number {
  // No bust dart is cut on these (see bustDarts in bodice.ts), so there is nothing to take a longer front up.
  if (s.dressHem?.shape !== 'shift' || s.dressHem.straightSide || s.darts === 'none' || s.fitting?.flatFront || s.fit === 'oversized') return 0;
  const cup = m.full_bust - (m.high_bust ?? m.full_bust - 4);
  return cup > FULL_CUP_FROM ? cup / 2 + Math.min(FULL_CUP_MOST, cup - FULL_CUP_FROM) : 0;
}

/** The most the front is made longer by, cm: enough for the biggest dart on a body whose front length was typed short. */
const FRONT_MOST = 12;

/** How much longer (cm) the front is drafted so the bust dart comes to `fullCupDart`: found by trying, since the dart
 *  follows the front length only once the length passes what the cup already asks for. `dartAt` gives the dart a front
 *  that much longer is drafted with. Where even the longest front does not bring the dart that far, or cannot be
 *  drafted, the front goes only as far as the dart does take it up, and is left alone if the dart does not move. */
export function fullCupFront(m: BodiceMeasurements, s: BodiceStyle, dartAt: (more: number) => number): number {
  const want = fullCupDart(m, s);
  if (!want) return 0;
  const tried = (more: number) => {
    try {
      return dartAt(more);
    } catch {
      return -1; // a front this long does not draft: not a way to the dart
    }
  };
  const now = tried(0);
  if (now < 0 || now >= want - 0.05) return 0;
  const most = tried(FRONT_MOST);
  if (most < now + 0.5) return 0;
  const aim = Math.min(want, most);
  let lo = 0;
  let hi = FRONT_MOST;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    if (tried(mid) >= aim - 0.05) hi = mid;
    else lo = mid;
  }
  return Math.round(hi * 10) / 10;
}
