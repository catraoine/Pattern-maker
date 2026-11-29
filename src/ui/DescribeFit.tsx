import { useRef, useState } from 'react';
import type { FitIssue, FitTarget, Fitting } from '../engine/fitting';
import { MAX_FIT_WORDS, tickMatches, type FitMatch, type FitReading, type FitWordsResponse } from '../fitWords';
import type { PhotoError } from '../photo/types';
import { testerHeaders } from './testerHeaders';
import { TestingTag } from './TestingTag';

const FIT_WORDS_ERROR: Partial<Record<PhotoError, string>> = {
  limit_reached: "You've used today's descriptions. Tick what you see in the list below for now, or try again tomorrow.",
  busy: 'Lots of people are describing their toiles today. Tick what you see in the list below for now, or try again tomorrow.',
  declined: "We couldn't read that as a fitting. Try saying where on your body you see it, and what the toile does there.",
  not_configured: "Describing your toile isn't working just now. Tick what you see in the list below.",
};

/** "and" between the last two, commas before. */
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

interface Props {
  garment: FitTarget;
  hasBustDart: boolean;
  /** The problems the page lists for this garment, so a match shows with the same words. */
  issues: FitIssue[];
  f: Fitting;
  onChange: (f: Fitting) => void;
  testerCode?: string;
}

/** Their words, and asking the reader which problems on the list they describe. Shared by the fitting page's box and the
 *  fit tester's name-only box. */
export function useFitWords(garment: FitTarget, hasBustDart: boolean, testerCode?: string) {
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<PhotoError>();
  const [reading, setReading] = useState<FitReading>();
  // Each ask is numbered, so a reply that comes back after the words or the piece changed is dropped, never shown (or
  // ticked) for words no longer there.
  const asked = useRef(0);
  const ask = async (): Promise<FitReading | undefined> => {
    const n = ++asked.current;
    setAsking(true);
    setError(undefined);
    setReading(undefined);
    try {
      const res = await fetch('/.netlify/functions/describe-fit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...testerHeaders(testerCode) },
        body: JSON.stringify({ text: text.trim(), garment, bustDart: hasBustDart }),
      });
      const data = (await res.json()) as FitWordsResponse;
      if (n !== asked.current) return undefined;
      if (data.ok) {
        setReading(data.reading);
        return data.reading;
      }
      setError(data.error);
    } catch {
      if (n === asked.current) setError('failed');
    } finally {
      if (n === asked.current) setAsking(false);
    }
    return undefined;
  };
  /** Start afresh: what was found or went wrong for the old words (or the old piece) goes, and any reply still on its way
   *  is dropped. */
  const reset = () => {
    asked.current++;
    setAsking(false);
    setError(undefined);
    setReading(undefined);
  };
  const type = (t: string) => {
    setText(t);
    reset();
  };
  return { text, type, asking, error, reading, setReading, ask, reset };
}

/** The matches as the page shows them, with the list's own words, in the order the reader found them. */
export const foundIn = (reading: FitReading | undefined, issues: FitIssue[]) =>
  (reading?.matches ?? []).map((m) => ({ m, issue: issues.find((i) => i.id === m.id) })).filter((x): x is { m: FitMatch; issue: FitIssue } => !!x.issue);

/**
 * At the top of the fitting page: the person says what they see on their toile in their own words, and the reader
 * finds the matching problems on the list. They untick any that aren't right and confirm, and only then are the
 * problems ticked in the list, at their usual starting amounts, for the person to set (Cat, Nov 28). Nothing changes
 * the pattern until they save.
 */
export function DescribeFit({ garment, hasBustDart, issues, f, onChange, testerCode }: Props) {
  const { text, type, asking, error, reading, setReading, ask: askWords } = useFitWords(garment, hasBustDart, testerCode);
  const [keep, setKeep] = useState<string[]>([]);
  const [ticked, setTicked] = useState(0);
  const ask = async () => {
    setTicked(0);
    // Everything found starts ticked, for the person to untick what isn't right.
    setKeep((await askWords())?.matches.map((m) => m.id) ?? []);
  };
  const found = foundIn(reading, issues);
  const confirm = () => {
    const picked = found.filter((x) => keep.includes(x.m.id)).map((x) => x.m);
    onChange(tickMatches(f, picked));
    setTicked(picked.length);
    setReading(undefined);
  };

  return (
    <div className="describe-fit">
      <div className="field plain ready">
        <label htmlFor="fitwords">
          Describe it in your own words <TestingTag tool="describe_fit" />
        </label>
        <textarea
          id="fitwords"
          rows={3}
          maxLength={MAX_FIT_WORDS}
          value={text}
          onChange={(e) => {
            type(e.target.value);
            setTicked(0);
          }}
        />
      </div>
      <p className="muted small">
        Say where you see it and what the toile does there, such as folds under the back waist or a neckline that stands away. We use AI
        to find the matching problems below, then you check them and set how much.
      </p>
      {error && (
        <p className="msg small" role="alert">
          {FIT_WORDS_ERROR[error] ?? "We couldn't read that just now. Try again, or tick what you see in the list below."}
        </p>
      )}
      {!reading && (
        <button type="button" className="secondary" disabled={!text.trim() || asking} onClick={ask}>
          {asking ? 'Reading your words…' : 'Find the problems'}
        </button>
      )}
      {ticked > 0 && (
        <p className="small" role="status">
          {ticked === 1 ? 'Ticked in the list below.' : `${ticked} problems ticked in the list below.`} Set how much for each, then save.
        </p>
      )}
      {reading && (
        <div className="describe-fit-found">
          {found.length ? (
            <>
              <p className="small" role="status">This sounds like {found.length === 1 ? 'this problem' : 'these problems'}. Untick any that aren't right.</p>
              {found.map(({ m, issue }) => (
                <label key={m.id} className="check">
                  <input type="checkbox" checked={keep.includes(m.id)} onChange={() => setKeep((k) => (k.includes(m.id) ? k.filter((x) => x !== m.id) : [...k, m.id]))} />
                  <span>
                    <strong>{issue.title}</strong>
                    <span className="muted small"> {issue.detail}</span>
                    {m.side && <span className="muted small"> On your {m.side}.</span>}
                  </span>
                </label>
              ))}
            </>
          ) : (
            <p className="small" role="status">
              Nothing on the list quite matches that yet. Have a look through the problems below, each with how to spot it, or add a little
              more, such as where on your body it is and which way the folds run.
            </p>
          )}
          {reading.notCovered.length > 0 && (
            <p className="muted small">The app can't correct {andList(reading.notCovered)} yet, so those need adjusting by hand for now.</p>
          )}
          <div className="row wrap">
            {found.length > 0 && (
              <button type="button" className="secondary" disabled={!keep.length} onClick={confirm}>
                {keep.length === 1 ? 'Tick this one' : 'Tick these'}
              </button>
            )}
            <button type="button" className="link" onClick={() => setReading(undefined)}>
              {found.length ? 'Not these' : 'Try again'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
