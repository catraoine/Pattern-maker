// From "How did it fit?" after sewing to the toile fix page (Cat's "Build both", Dec 18): the places someone said were
// off are ticked for them on What do you see?, where they check each one and set its amount themselves. Only places
// with a correction a pattern cutter would make are ticked; length, hem width, shoulders and the leg are style or need a
// closer look, so they tick nothing. Nothing here changes a pattern: the person still saves it on the fitting page.
// What each answer ticks was settled with the Fit department (Fit: Launch pieces fit audit, Dec 18).
import type { FitFeedback, FitArea } from './fit';
import { isDress, type PatternChoices } from './garments';
import type { FitTarget } from './engine/fitting';
import { fitIssuesFor, type FitMatch } from './fitWords';

/** The garments whose waist and hip are the skirt's corrections; every other one takes the bodice's at the waist. */
const SKIRT_WAIST: FitTarget[] = ['skirt', 'trousers'];

/** The fitting problems one answer points to: [too tight or short or narrow, too loose or long or wide]. */
function issuesFor(area: FitArea, target: FitTarget, waistSeam: boolean): [string[], string[]] {
  switch (area) {
    case 'bust':
      return [['bodice-bust-tight'], ['bodice-bust-loose']];
    // A dress's waist seam joins its top and skirt, so both take the correction and the seam still matches. A shift,
    // sheath or bias slip has no seam there: the bodice's alone.
    case 'waist':
      return target === 'dress' && waistSeam
        ? [['bodice-waist-tight', 'skirt-waist-tight'], ['bodice-waist-loose', 'skirt-waist-loose']]
        : SKIRT_WAIST.includes(target)
          ? [['skirt-waist-tight'], ['skirt-waist-loose']]
          : [['bodice-waist-tight'], ['bodice-waist-loose']];
    // A T-shirt's "hip" is its hem, which the skirt's hip correction isn't for.
    case 'hip':
      return target === 'tee' ? [[], []] : [['skirt-hip-tight'], ['skirt-hip-loose']];
    // Too loose is as often the front standing away over the bust as an underarm cut too low, and raising the underarm
    // doesn't mend the first: nothing is ticked, and the person reads both armhole problems on the page and picks.
    case 'armholes':
      return [['bodice-armhole-tight'], []];
    // "Too high" has no correction on the list; "Gapes" does.
    case 'neckline':
      return [[], ['bodice-neck-gape']];
    // A back too long folds across the waist; too short has no correction on the list.
    case 'back':
      return [[], ['bodice-back-long']];
    default:
      return [[], []];
  }
}

/** The problems to tick on the fitting page for these answers, each once and only those this garment's list has. */
export function toileMatches(fit: FitFeedback, choices: PatternChoices, target: FitTarget, hasBustDart: boolean): FitMatch[] {
  const waistSeam = isDress(choices) && !(choices.skirt as { noSeam?: string }).noSeam;
  const listed = new Set(fitIssuesFor(target, hasBustDart).map((i) => i.id));
  const ids: string[] = [];
  for (const [area, v] of Object.entries(fit.areas) as [FitArea, -1 | 0 | 1][]) {
    if (v !== -1 && v !== 1) continue;
    for (const id of issuesFor(area, target, waistSeam)[v === -1 ? 0 : 1]) if (listed.has(id) && !ids.includes(id)) ids.push(id);
  }
  return ids.map((id) => ({ id, side: null }));
}

/** Three or more places off the same way, or "Doesn't fit": more often a measurement taken wrong than the pattern, so
 *  the person is pointed to their numbers first (Fit department, Dec 18). */
export function measureFirst(fit: FitFeedback): boolean {
  if (fit.verdict === 'off') return true;
  const ways = Object.values(fit.areas);
  return ways.filter((v) => v === -1).length >= 3 || ways.filter((v) => v === 1).length >= 3;
}

/** Places that are style settings, not fit corrections: said once, with the way to Style, so a tap isn't ignored. */
export const STYLE_PLACES: FitArea[] = ['length', 'flare', 'leg'];
