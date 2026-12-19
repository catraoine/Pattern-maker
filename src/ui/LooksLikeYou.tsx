import { useMemo, useState } from 'react';
import type { FormKind, MeasurementId, MeasurementValues, Unit } from '../measurements';
import { withEstimates } from '../estimate';
import { titleOf } from '../measureFlow';
import { fmtMeasure } from '../units';
import { BodyContour } from './BodyContour';
import { TestingTag } from './TestingTag';
import './LooksLikeYou.css';

// "Does this look like you?" on measuring's check (Cat's "Build both", Dec 18: build feedback loops in wherever we can).
// The shape the numbers make, and one question about the drawing, never about the person (pattern-maker-body-neutral-copy).
// Not quite asks which number feels off and opens it to measure again. Nothing is sent: it only routes back to the tape.
// Not shown to fit testers, whose measuring is checked with them on the tester form.

/** The numbers shown as tiles, where they have been measured: in the order the list above has them, then the two a top
 *  or dress adds (cold read, Dec 18: Bust first read as a different list). */
const TILES: MeasurementId[] = ['waist', 'full_bust', 'full_hip', 'waist_to_floor', 'shoulder_width', 'nape_to_waist'];
/** The three most often taken wrong (Fit department, Dec 18), measured again in turn for "I'm not sure which". */
const OFTEN_WRONG: MeasurementId[] = ['waist', 'nape_to_waist', 'full_bust'];
const SEEN_KEY = 'maison-trace-looks-like-you';

/** The numbers as one string, so a "Yes" holds only while they stay the same: measure one again and it asks afresh. */
const signOf = (values: MeasurementValues) => TILES.map((id) => values[id] ?? '').join('|');
const saidYes = (values: MeasurementValues) => {
  try {
    return localStorage.getItem(SEEN_KEY) === signOf(values);
  } catch {
    return false;
  }
};

const nameOf = (id: MeasurementId, form: FormKind) => {
  const t = titleOf(id, false, form).replace(/^Your /, '');
  return t[0].toUpperCase() + t.slice(1);
};

interface Props {
  values: MeasurementValues;
  unit: Unit;
  form: FormKind;
  /** Measure these again, one after the other, and come back here. */
  onRedo: (ids: MeasurementId[]) => void;
}

export function LooksLikeYou({ values, unit, form, onRedo }: Props) {
  const [answer, setAnswer] = useState<'yes' | 'no' | undefined>(() => (saidYes(values) ? 'yes' : undefined));
  const [thanked, setThanked] = useState(false);
  // Drawn as Your form draws it: what was measured, and the rest estimated from it.
  const drawn = useMemo(() => withEstimates(values, form), [values, form]);
  const tiles = TILES.filter((id) => values[id] !== undefined);
  // "I'm not sure which" said what it does (cold read, Dec 18): it names the ones it opens.
  const often = OFTEN_WRONG.filter((id) => values[id] !== undefined);
  const oftenNames = often.map((id) => nameOf(id, form).toLowerCase());
  const oftenLine = oftenNames.length > 1 ? `${oftenNames.slice(0, -1).join(', ')} and ${oftenNames[oftenNames.length - 1]}` : oftenNames[0];
  if (answer === 'yes')
    return thanked ? (
      <p className="muted small looks-thanks" role="status">
        Thank you.
      </p>
    ) : null;
  return (
    <section className="looks-like" aria-labelledby="looks-q">
      <div className="looks-pic">
        <BodyContour values={drawn} label="The shape your numbers make" />
      </div>
      <div className="looks-ask">
        <h2 id="looks-q" className="looks-q">
          Does this look like you? <TestingTag tool="look_like_you" />
        </h2>
        <p className="muted small">The shape your numbers make.</p>
        <div className="looks-answers" role="group" aria-labelledby="looks-q">
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(SEEN_KEY, signOf(values));
              } catch {
                // Storage off: it asks again next time.
              }
              setThanked(true);
              setAnswer('yes');
            }}
          >
            Yes
          </button>
          <button type="button" aria-pressed={answer === 'no'} className={answer === 'no' ? 'on' : undefined} onClick={() => setAnswer('no')}>
            Not quite
          </button>
        </div>
      </div>
      {answer === 'no' && (
        <div className="looks-which">
          <p className="muted small">Which number feels off? Tap one to measure it again.</p>
          <div className="looks-tiles">
            {tiles.map((id) => (
              <button key={id} type="button" onClick={() => onRedo([id])}>
                {/* Named as the list above names them ("Hips", not "Full hip"). */}
                <span>{nameOf(id, form)}</span>
                <span className="looks-value">{fmtMeasure(id, values[id]!, unit)}</span>
              </button>
            ))}
          </div>
          {often.length > 0 && (
            <button type="button" className="link quiet" onClick={() => onRedo(often)}>
              Not sure? Measure {oftenLine} again
            </button>
          )}
        </div>
      )}
    </section>
  );
}
