import { useState } from 'react';
import { fmtMeasure, measureInches, typedLength } from '../units';
import { Check, Garment, MeasurementId, MeasurementValues, Unit, fieldsFor, secondLooks, worded } from '../measurements';
import { GarmentDrop } from '../ui/GarmentSwitch';
import { GARMENT_NAME } from '../measureFlow';
import { PeopleSwitch } from '../ui/PeopleSwitch';
import { ME, formOf, type Account, type Person } from '../account';
import { DoubleChecks, WrongValue } from './MeasureStepsScreen';

interface Props {
  account: Account & { people: Person[]; active: string };
  onSwitchPerson: (id: string) => void;
  onAddPerson: (name: string) => void;
  profile: string;
  garment: Garment;
  onChooseGarment: () => void;
  /** Start from a photo instead, from the garment drop-down, as on Style. */
  onPhoto?: () => void;
  /** The garment's picture: into its Style room, as the Style door does. */
  onStyle?: () => void;
  unit: Unit;
  values: MeasurementValues;
  checks: Check[];
  canContinue: boolean;
  onNext: () => void;
  /** Take these measurements on their own pages (one to redo, or the ones still to take), then come back. */
  onMeasure: (ids: MeasurementId[]) => void;
  /** Why someone was sent back here, e.g. a bodice that still needs measurements. */
  notice?: string;
  /** Opens the choice of form to draft on (womenswear or menswear). */
  onChangeForm?: () => void;
  /** What the piece is called when its style makes it something narrower: a sleeveless jacket is a vest. */
  name?: string;
  /** The measurements here that are an example body's, not the person's own (Try it with an example body). */
  example?: MeasurementId[];
  /** Drops the example's numbers and opens measuring from the start. */
  onMeasureMe?: () => void;
  /** Fills what is still to measure from the example body and opens Style. */
  onExample?: () => void;
  /** Measurements this piece's style doesn't use (a vest has no sleeves, so no arms), left off the list. */
  unused?: MeasurementId[];
  /** Keeps a number typed straight into the list, in cm (undefined when its box is emptied). */
  onType?: (id: MeasurementId, cm: number | undefined) => void;
  /** Every number in a box to type (from Type all at once on the first measuring page, or the link under the list).
   *  Kept by the app, so it holds when the page is drawn afresh as the numbers come in. */
  typing?: boolean;
  onTyping?: (on: boolean) => void;
}

const show = (id: string, cm: number, unit: Unit) => fmtMeasure(id, cm, unit);

// The Measure step once measuring is done: just this garment's measurements, like the check page, and a
// tap on one opens its own page with the drawing and how-to. One button goes on; the garment sits in a small
// label above the title with a quiet way to make something else, and a closer fit is the list's last row.
/** "a", "a and b", "a, b and c". */
const andList = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function MeasureScreen({ account, onSwitchPerson, onAddPerson, profile, garment, onChooseGarment, onPhoto, onStyle, unit, values, checks, canContinue, onNext, onMeasure, notice, onChangeForm, name = GARMENT_NAME[garment], unused = [], example = [], onMeasureMe, onExample, onType, typing: typingAsked = false, onTyping }: Props) {
  // Every number in its own box on this one page, for someone who has them already (a round 1 tester, Dec 25: one page
  // for all the measurements, not back and forth between pages). The height keeps its own page: it is asked in feet
  // and inches there.
  const typing = typingAsked && !!onType;
  const [unread, setUnread] = useState<MeasurementId>();
  const [focused, setFocused] = useState<MeasurementId>();
  const form = formOf(account.people.find((p) => p.id === account.active)!);
  // A Black Vest tester was sent to measure her arms, and the list was headed Jacket (pretend-tester walk, Nov 18).
  const fields = fieldsFor(garment, form, values).filter((f) => !unused.includes(f.id));
  // The height always has a row (Add, until it is taken), but a draft doesn't wait for it: older profiles have none.
  const rows = fields.filter((f) => f.id === 'height' || !f.optional || values[f.id] !== undefined);
  const extra = fields.filter((f) => f.id !== 'height' && f.optional && values[f.id] === undefined);
  const missing = rows.filter((f) => f.id !== 'height' && values[f.id] === undefined);
  const wrong = (id: MeasurementId) => checks.find((c) => c.id === id && c.level === 'error' && values[id] !== undefined);
  const problem = rows.map((f) => wrong(f.id)).find(Boolean);
  // Numbers that could be right but don't agree with the rest: marked on their row and explained under the list.
  const doubts = checks.filter((c) => c.level === 'warning' && values[c.id] !== undefined && rows.some((f) => f.id === c.id));
  const doubtful = (id: MeasurementId) => doubts.some((c) => c.id === id);
  // Once everything is in and nothing is off: the few numbers worth one more look, each a tap from its page.
  // Tried with the example body, the list was headed "Your measurements" over the example's numbers, with no word that
  // they weren't hers and no way to put in her own (bug hunt journey 16, Nov 29). Style and Print say "Drafted to an
  // example body", and so does this.
  const fromExample = rows.filter((f) => example.includes(f.id) && values[f.id] !== undefined);
  const allExample = fromExample.length > 0 && fromExample.length === rows.filter((f) => values[f.id] !== undefined).length;
  const looks = missing.length || problem ? [] : secondLooks(values, garment, form).filter((c) => !doubtful(c.id) && !doubtful(c.with) && values[c.id] !== undefined).slice(0, 3);

  return (
    <div className="welcome">
      <section className="card welcome-card measure-list" aria-labelledby="mtitle">
        {notice && (
          <p className="msg" role="status">
            {notice}
          </p>
        )}
        {/* The header is Style's (Cat picked "Like Style", Nov 29: "the hierarchy is off here and this little sentence
            isn't even necessary"): the garment's name is the big line with its drop-down, and "Example body, Measure
            me" sits level with it at the right. The page's heading is only read out, as on Style. */}
        <div className="screen-head measure-head">
          <h1 id="mtitle" className="visually-hidden">
            {allExample ? 'Example measurements' : `${account.active === ME ? 'Your' : `${profile}'s`} measurements`}
          </h1>
          <GarmentDrop label={`${account.active === ME ? 'your' : `${profile}’s`} ${name}`} onChoose={onChooseGarment} onPhoto={onPhoto} garment={garment} onPic={onStyle} />
          {fromExample.length > 0 && onMeasureMe && (
            <button type="button" className="measure-example" onClick={onMeasureMe}>
              {/* Only some of them the example's: said so, rather than "Example body" over numbers mostly yours. */}
              <span className="measure-example-body">{allExample ? 'Example body' : 'Some from an example body'}</span>
              <span className="measure-example-go">Measure me</span>
            </button>
          )}
        </div>
        {account.people.length > 1 && <PeopleSwitch account={account} onSwitch={onSwitchPerson} onAdd={onAddPerson} />}
        <ul className="check-list" aria-label="Tap one to measure it again">
          {onChangeForm && (
            <li>
              <button type="button" onClick={onChangeForm}>
                <span>Form</span>
                <span>{form === 'menswear' ? 'Menswear' : 'Womenswear'}</span>
              </button>
            </li>
          )}
          {rows.map((f) => {
            const v = values[f.id];
            if (typing && onType && f.id !== 'height') {
              // Kept as it is typed, not when the box is left: kept on leaving, the last number moved the buttons under
              // a finger already on its way to them (the page's foot changes once all are in), and that tap was lost.
              const keep = (text: string) => {
                const cm = text.trim() ? typedLength(text, unit) : undefined;
                if (cm !== undefined && !Number.isFinite(cm)) return;
                const tenth = cm === undefined ? undefined : Math.round(cm * 10) / 10;
                if (tenth !== v) onType(f.id, tenth);
              };
              // A number half typed ("7" on the way to "76") is out of range for a moment: its reason waits until the box
              // is left, so it doesn't flicker under every keystroke.
              const said = focused !== f.id;
              return (
                <li key={f.id} className="type-row">
                  <label>
                    <span>{worded(f.label, form)}</span>
                    <span className="type-box">
                      <input
                        key={`${f.id}-${unit}`}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        defaultValue={v === undefined ? '' : String(unit === 'cm' ? v : measureInches(v))}
                        aria-invalid={(said && (unread === f.id || !!wrong(f.id))) || undefined}
                        onFocus={() => setFocused(f.id)}
                        onChange={(e) => keep(e.currentTarget.value)}
                        onBlur={(e) => {
                          const text = e.currentTarget.value;
                          setFocused(undefined);
                          setUnread(text.trim() && !Number.isFinite(typedLength(text, unit)) ? f.id : unread === f.id ? undefined : unread);
                        }}
                      />
                      <span className="type-unit">{unit}</span>
                    </span>
                  </label>
                  {said && unread === f.id && <p className="msg error check-reason">Type a number, like {unit === 'cm' ? '76' : '30½'}.</p>}
                  {said && problem?.id === f.id && <p className="msg error check-reason">{problem.message}</p>}
                </li>
              );
            }
            return (
              <li key={f.id}>
                <button type="button" onClick={() => onMeasure([f.id])}>
                  <span>{worded(f.label, form)}</span>
                  {v === undefined ? <em className="add">Add</em> : wrong(f.id) ? <WrongValue value={show(f.id, v, unit)} /> : doubtful(f.id) ? <span className="doubtful">{show(f.id, v, unit)}</span> : <span>{show(f.id, v, unit)}</span>}
                </button>
                {problem?.id === f.id && <p className="msg error check-reason">{problem.message}</p>}
              </li>
            );
          })}
          {/* Not while typing: it appeared as the last box was left, and moved the buttons under a finger on its way to
              them, so that tap was lost. */}
          {extra.length > 0 && !missing.length && !typing && (
            <li className="closer">
              <button type="button" onClick={() => onMeasure(extra.map((f) => f.id))}>
                {/* Which ones, by name (clarity review A5, Nov 22: "Add 2 more" left readers hunting for the two). */}
                <span>Add {andList(extra.map((f) => worded(f.label, form).toLowerCase()))} for a closer fit</span>
              </button>
            </li>
          )}
        </ul>
        {onType && onTyping && (
          <button type="button" className="later type-toggle" onClick={() => onTyping(!typing)}>
            {typing ? 'Done typing' : 'Type them all on this page'}
          </button>
        )}
        {!problem && <DoubleChecks checks={doubts} />}
        {looks.length > 0 && (
          <div className="second-looks" role="status" aria-labelledby="looks-title">
            <p id="looks-title" className="eyebrow">
              Worth a second look
            </p>
            {looks.map((c) => (
              <div key={`${c.id}-${c.with}`} className="msg small doubt">
                <p>{c.message}</p>
                <button type="button" className="link" onClick={() => onMeasure(c.with === 'height' ? [c.id] : [c.id, c.with])}>
                  Measure again
                </button>
              </div>
            ))}
          </div>
        )}
        {missing.length ? (
          <>
            <button type="button" className="primary" onClick={() => onMeasure(missing.map((f) => f.id))}>
              Continue measuring
            </button>
            {/* The way back to styling on the example body. After Measure me dropped the example's numbers, Style and
                Print sent her back here and nothing on the page led anywhere but measuring (Cat, Nov 29). The same
                words as the first measuring page's. */}
            {onExample && !fromExample.length && (
              <button type="button" className="later skip-link" onClick={onExample}>
                Try it with an example body
              </button>
            )}
          </>
        ) : problem ? (
          // A number out of range was kept so it can be mended, but the list went on past it: the button takes you
          // straight to it, rather than sitting greyed out (pretend-tester walk, Nov 24).
          <button type="button" className="primary" onClick={() => onMeasure([problem.id])}>
            Check {worded(rows.find((f) => f.id === problem.id)!.label, form).toLowerCase()}
          </button>
        ) : (
          <button type="button" className="primary" disabled={!canContinue} onClick={onNext}>
            Style your {name}
          </button>
        )}
      </section>
    </div>
  );
}
