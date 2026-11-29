import { useState } from 'react';
import type { FitTarget } from '../engine/fitting';
import { MAX_FIT_WORDS, fitIssuesFor } from '../fitWords';
import type { PhotoError } from '../photo/types';
import { foundIn, useFitWords } from './DescribeFit';
import { TestingTag } from './TestingTag';

const ERROR: Partial<Record<PhotoError, string>> = {
  limit_reached: "You've used today's descriptions. Describe it in your own words on the tester form, or try again tomorrow.",
  busy: 'Lots of people are describing their toiles today. Describe it in your own words on the tester form, or try again tomorrow.',
  not_configured: "Describing your toile isn't working just now. Describe it in your own words on the tester form.",
  declined: "We couldn't read that as a fitting. Try saying where on your body you see it, and what the toile does there.",
};

/** "and" between the last two, commas before. */
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** The garments the tester pieces are, for the picker on Your account, where no garment is open. The vest is drafted
 *  as a sleeveless jacket, so it takes the jacket's list. */
const PIECES: { garment: FitTarget; name: string }[] = [
  { garment: 'skirt', name: 'Skirt' },
  { garment: 'bodice', name: 'Top' },
  { garment: 'dress', name: 'Dress' },
  { garment: 'trousers', name: 'Trousers' },
  { garment: 'jacket', name: 'Vest' },
];

/**
 * For a fit tester, beside the tester form (Cat, Nov 29): the same reader as the fitting page's box, but it only names
 * the problems on the fitting list, in the list's own words, for the tester to use on the form. Testers sew the pattern
 * as drafted (Cat, Nov 21), so nothing here ticks a correction or redraws their pattern.
 */
export function NameFitProblems({ garment: open, hasBustDart, testerCode }: { garment?: FitTarget; hasBustDart: boolean | ((g: FitTarget) => boolean); testerCode?: string }) {
  const [picked, setPicked] = useState<FitTarget>('skirt');
  const garment = open ?? picked;
  // On Your account the piece is picked here, so whether its top has a bust dart is asked of the person's own pattern.
  const darted = typeof hasBustDart === 'function' ? hasBustDart(garment) : hasBustDart;
  const issues = fitIssuesFor(garment, darted);
  const { text, type, asking, error, reading, setReading, ask, reset } = useFitWords(garment, darted, testerCode);
  if (!issues.length) return null;
  const found = foundIn(reading, issues);
  return (
    <div className="describe-fit name-fit">
      {/* Named in words above the row, so the picked piece reads as a question answered, not a default (EP walk, Nov 29). */}
      {!open && <p className="small" id="namefit-piece">Which piece did you sew?</p>}
      {!open && (
        <div className="seg" role="group" aria-labelledby="namefit-piece">
          {PIECES.map((p) => (
            <button key={p.garment} type="button" className={garment === p.garment ? 'on' : ''} aria-pressed={garment === p.garment} onClick={() => {
                setPicked(p.garment);
                reset();
              }}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      <div className="field plain ready">
        <label htmlFor="namefit">
          What do you see on your toile? <TestingTag tool="describe_fit" />
        </label>
        <textarea id="namefit" rows={3} maxLength={MAX_FIT_WORDS} value={text} onChange={(e) => type(e.target.value)} />
      </div>
      <p className="muted small">
        Say it in your own words. We use AI to find the matching fitting problems, so you can name them on the tester form. Your pattern
        stays as it is.
      </p>
      {error && (
        <p className="msg small" role="alert">
          {ERROR[error] ?? "We couldn't read that just now. Try again, or describe it in your own words on the tester form."}
        </p>
      )}
      {!reading && (
        <button type="button" className="secondary" disabled={!text.trim() || asking} onClick={ask}>
          {asking ? 'Reading your words…' : 'Find the problems'}
        </button>
      )}
      {reading && (
        <div className="describe-fit-found">
          {found.length ? (
            <>
              <p className="small" role="status">
                This sounds like {found.length === 1 ? 'this problem' : 'these problems'}. If it's right, use these words on the form.
              </p>
              <ul className="fitlist">
                {found.map(({ m, issue }) => (
                  <li key={m.id}>
                    <strong>{issue.title}</strong>
                    {m.side && ` on your ${m.side}`}
                    <span className="muted small"> {issue.detail}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="small" role="status">
              Nothing on the fitting list quite matches that. Describe it in your own words on the form, or add a little more here, such as
              where on your body it is and which way the folds run.
            </p>
          )}
          {reading.notCovered.length > 0 && (
            <p className="muted small">
              The fitting list doesn't cover {andList(reading.notCovered)} yet, so please describe {reading.notCovered.length === 1 ? 'it' : 'them'} on the form too.
            </p>
          )}
          <button type="button" className="link" onClick={() => setReading(undefined)}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
