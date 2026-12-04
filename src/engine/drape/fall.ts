// How a skirt's cloth hangs in All round (src/ui/allRoundFolds.ts), read from the cloth's card as the drape sews it.

/** How the cloth hangs (DrapedLite.fall): `keep` the share of its flare it keeps (1 stands out as cut, 0 hangs straight
 *  down against the body); `wave` the width of one fold at the hem, in cm. */
export interface Fall {
  keep: number;
  wave: number;
}

/** How a cloth hangs, from its stiffness as the drape sews it (clothCard.ts: `own`, its skirt's bend). A silk keeps
 *  about half its flare, in folds about 8 cm wide (its own bend 0.012: a fluid cloth's); a cotton three fifths; a crisp cloth stands out, keeping three
 *  quarters; a denim or leather most of it, in wide folds. */
export function fallOf(own: number, crisp: boolean): Fall {
  const s = Math.max(0.004, own);
  const keep = Math.min(0.9, Math.max(0.4, 0.6 + 0.2 * Math.log10(s / 0.06) + (crisp ? 0.15 : 0)));
  const wave = 9 * (s / 0.02) ** 0.25;
  return { keep: Math.round(keep * 100) / 100, wave: Math.round(wave * 10) / 10 };
}
