// What a check at Print found on a person's own pattern, sent to us with the visit's other reports (Cat, Dec 11: check
// each person's final pattern, and tell us, not just them). It goes as a report "where: pattern", never as a crash
// email: the nightly bug hunt reads them and fixes the drafting rule, so the fault goes for everyone. Only the checks
// that failed, with their numbers blanked, and the garment's options in words: never a measurement, a name or a code.
import type { Check } from '../engine/qc';
import type { Garment } from '../measurements';
import { reportCrash } from './report';

/** The options a person picked, in one line of words: "skirt: silhouette=pencil, length=midi". Numbers are left out,
 *  as a length typed in could be close to a measurement; nested choices (a dress's bodice) are named by their place. */
export function optionsLine(garment: Garment, choices: object): string {
  const out: string[] = [];
  const walk = (o: object, at: string) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' || typeof v === 'boolean') out.push(`${at}${k}=${v}`);
      else if (v && typeof v === 'object' && !Array.isArray(v) && !at) walk(v, `${k}.`);
    }
  };
  walk(choices, '');
  return `${garment}: ${out.sort().join(', ')}`.replace(/\d+(\.\d+)?/g, '#').slice(0, 1_400);
}

/** The report for Print's checks, or nothing when they all passed. */
export function patternCheckReport(checks: Check[], options: string): { message: string; stack: string } | undefined {
  const failed = checks.filter((c) => !c.ok);
  if (!failed.length) return undefined;
  const message = `${failed.length} of ${checks.length} failed: ${failed.map((c) => `${c.label}: ${c.detail}`).join('; ')}`.replace(/-?\d+(\.\d+)?/g, '#');
  return { message, stack: options };
}

/** Queues the report, once a visit for the same faults on the same design. */
export function reportPatternChecks(checks: Check[], options: string) {
  const r = patternCheckReport(checks, options);
  if (!r) return;
  reportCrash(Object.assign(new Error(r.message), { name: 'Pattern check', stack: r.stack }), 'pattern');
}
