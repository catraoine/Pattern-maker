// Where the form's legs start under trousers sewn in All round. The sewn cloth hangs lower than the pattern's length
// says (a long trouser leg drops 10 to 20 cm under its own weight in the sim, past the form's feet), so a leg started
// at the pattern's hem stood inside the sewn leg from there down. A sewn leg hangs plumb off the hip, further out
// than the form's own leg, so the form's inner leg stood out through the cloth's inside there: the cream patches
// above the hem of the Chocolate Barrel Trouser (bug hunt, Dec 31).
import type { DrapedLite } from '../engine/drape/run';

type ToForm = (x: number, c: number, z: number, scale?: number) => [number, number, number] | number[];

/** The lowest point of the sewn trousers' hem as drawn on the form (y runs down), or `fallback`, the pattern's hem,
 *  when the cloth has no hem line. Under the trousers the form's legs start there, below every bit of the leg's cloth
 *  but the hem's own unevenness, which the cloth hides. */
export function sewnLegHem(d: Pick<DrapedLite, 'lines' | 'pos'>, toForm: ToForm, fallback: number): number {
  let low = -Infinity;
  for (const l of d.lines) if (l.kind === 'hem') for (const i of l.ids) low = Math.max(low, toForm(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2])[1]);
  return Number.isFinite(low) ? Math.max(low, fallback) : fallback;
}
