import { useEffect, useRef, useState } from 'react';
import type { PatternChoices } from '../garments';
import { AreaFit, FitFeedback, VERDICTS, cleanFit, emptyFit, fitAreas, fitSummary } from '../fit';
import { FitPhoto } from './FitForm';
import { TestingTag } from './TestingTag';
import { STYLE_PLACES, measureFirst } from '../fitToToile';
import './FitForm.css';

// "How did it fit?" once every step is sewn (Cat's "Build both", Dec 18: build feedback loops in wherever we can). The
// same answers as the saved pattern's fit notes, asked where the piece has just come off the machine: an overall answer,
// then only for one that isn't right, the places that were off and which way. Saved with the pattern, and sent only when
// the box is ticked, as the fit notes are. Not shown to fit testers, whose tester form is the record (src/ui/TesterReport).

export interface SewnFitProps {
  choices: PatternChoices;
  /** What it's called, for the photo's link: "Add a photo of the shift dress on". */
  name: string;
  /** This pattern's place on the device, so "Not tried on yet" waits for the next visit for this piece only. */
  keep: string;
  /** How it fitted, when already answered here or on the saved pattern. */
  answered?: FitFeedback;
  /** Save the answers with the pattern, and send them when `share`; resolves to the line to show after. */
  onSave: (fit: FitFeedback, share: boolean) => Promise<string>;
  /** The toile fix page, with the places that were off ticked for them. */
  onFix: (fit: FitFeedback) => void;
  /** The measurements' check, when the answers point to a number more than to the pattern. */
  onMeasure: () => void;
  /** Style, where length, hem width and leg width are set. */
  onStyle: () => void;
}

/** First shown, the rest behind More places: the four the mock leads with, so the phone isn't a long list. */
const FIRST_PLACES = 4;
const LATER_KEY = 'maison-trace-fit-later:';

/** "Not tried on yet" asks again on the next visit, never twice in one (kept for the tab's life, not for good). */
const laterSaid = (keep: string) => {
  try {
    return sessionStorage.getItem(LATER_KEY + keep) === '1';
  } catch {
    return false;
  }
};
const sayLater = (keep: string) => {
  try {
    sessionStorage.setItem(LATER_KEY + keep, '1');
  } catch {
    // Storage off: it is put away for this page only.
  }
};

export function SewnFit({ choices, name, keep, answered, onSave, onFix, onMeasure, onStyle }: SewnFitProps) {
  const [later, setLater] = useState(() => laterSaid(keep));
  const [editing, setEditing] = useState(false);
  const [fit, setFit] = useState<FitFeedback>(() => answered ?? { ...emptyFit(), made: 'garment' });
  // Nothing is picked until they tap one: emptyFit's "Fits well" is only a starting value.
  const [picked, setPicked] = useState(!!answered);
  const [more, setMore] = useState(false);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  // Answered here: closed even when Saved patterns are full and the answer couldn't be kept with the pattern.
  const [savedHere, setSavedHere] = useState<FitFeedback>();
  const shownAnswer = answered ?? savedHere;
  const asking = editing || (!shownAnswer && !later);
  // Once saved the box folds to one line, and on a phone the page moved up past it: the line is brought into view
  // (cold read, Dec 18: no confirmation in sight).
  const doneLine = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = doneLine.current;
    if (!said || !el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'center' });
  }, [said, asking]);
  const off = picked && fit.verdict !== 'good';
  const places = fitAreas(choices);
  // Any place already answered stays in view, so More places never hides an answer.
  const shown = more ? places : places.filter((a, i) => i < FIRST_PLACES || fit.areas[a.id] !== undefined);
  // Length, hem width and leg width are chosen on Style, not corrected from a toile: said so, with the way there.
  const styled = places.filter((a) => STYLE_PLACES.includes(a.id) && (fit.areas[a.id] === -1 || fit.areas[a.id] === 1)).map((a) => a.label.toLowerCase());

  const setArea = (id: (typeof places)[number]['id'], v: AreaFit) => {
    const areas = { ...fit.areas };
    // Tapping the chosen answer again clears it.
    if (areas[id] === v) delete areas[id];
    else areas[id] = v;
    setFit({ ...fit, areas });
  };
  const save = async () => {
    // Places only for an answer that isn't right: "Fits well" with a stray tap left on keeps no place.
    const clean = cleanFit({ ...fit, areas: off ? fit.areas : {}, at: new Date().toISOString() }, choices);
    setBusy(true);
    setSaid(share ? 'Sending…' : '');
    const line = await onSave(clean, share);
    setBusy(false);
    setSaid(line);
    setSavedHere(clean);
    setEditing(false);
    return clean;
  };

  if (!asking)
    return (
      <div className="sewnfit sewnfit-done" ref={doneLine}>
        {shownAnswer ? (
          <p className="small fitnote">
            How it fitted: {fitSummary(shownAnswer, choices)}.{' '}
            <button type="button" className="link" onClick={() => setEditing(true)}>
              Change
            </button>
          </p>
        ) : (
          <button type="button" className="link" onClick={() => setEditing(true)}>
            How did it fit?
          </button>
        )}
        {said && (
          <p className="msg small" role="status">
            {said}
          </p>
        )}
      </div>
    );

  return (
    <section className="sewnfit" aria-labelledby="sewnfit-q">
      <h2 id="sewnfit-q" className="sewnfit-q">
        How did it fit? <TestingTag tool="sewn_fit" />
      </h2>
      <div className="sewnfit-verdicts" role="group" aria-labelledby="sewnfit-q">
        {VERDICTS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={picked && fit.verdict === v}
            className={picked && fit.verdict === v ? 'on' : undefined}
            onClick={() => {
              setPicked(true);
              setFit({ ...fit, verdict: v });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {!picked && (
        <button
          type="button"
          className="link quiet"
          onClick={() => {
            sayLater(keep);
            setLater(true);
            setEditing(false);
          }}
        >
          Not tried on yet
        </button>
      )}
      {off && (
        <>
          {measureFirst(fit) && (
            <p className="small sewnfit-hint">
              When several places are off the same way, a measurement is often the cause.{' '}
              {/* Saved first, so the answers aren't lost on the way (cold read, Dec 18). */}
              <button type="button" className="link" disabled={busy} onClick={async () => { await save(); onMeasure(); }}>
                Check my measurements
              </button>
            </p>
          )}
          <p className="muted small sewnfit-where">Where? Tap only what was off.</p>
          <div className="sewnfit-places">
            {shown.map((a) => (
              <div key={a.id} className="sewnfit-place" role="group" aria-label={a.label}>
                <span className="sewnfit-place-name">{a.label}</span>
                {([-1, 1] as AreaFit[]).map((v) => (
                  <button key={v} type="button" aria-pressed={fit.areas[a.id] === v} className={fit.areas[a.id] === v ? 'on' : undefined} onClick={() => setArea(a.id, v)}>
                    {a.words[v === -1 ? 0 : 1]}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {styled.length > 0 && (
            <p className="small sewnfit-hint">
              {styled[0][0].toUpperCase() + styled.join(' and ').slice(1)} {styled.length > 1 ? 'are' : 'is'} set on Style.{' '}
              <button type="button" className="link" disabled={busy} onClick={async () => { await save(); onStyle(); }}>
                Change {styled.length > 1 ? 'them' : 'it'} on Style
              </button>
            </p>
          )}
          {shown.length < places.length && (
            <button type="button" className="link quiet" onClick={() => setMore(true)}>
              More places
            </button>
          )}
          <FitPhoto id={fit.photo} of={name} kept="Stays on this device. It isn't sent." onChange={(photo) => setFit({ ...fit, photo })} />
        </>
      )}
      {picked && (
        <>
          <label className="fitshare">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
            <span className="muted small">Send these answers and my measurements to Maison Tracé to help improve the pattern. No name, no email, no photo.</span>
          </label>
          <div className="sewnfit-go">
            <button type="button" className="primary" disabled={busy} onClick={() => void save()}>
              Save
            </button>
            {off && (
              <button type="button" className="secondary" disabled={busy} onClick={async () => onFix(await save())}>
                Save and fix my pattern
              </button>
            )}
          </div>
        </>
      )}
      {said && (
        <p className="msg small" role="status">
          {said}
        </p>
      )}
    </section>
  );
}
