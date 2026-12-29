import { useState } from 'react';
import { BodiceChoices, sleeveOf, validDetails } from '../garments';
import { DETAIL_GROUPS, EraDetail, amountNow, amountsOf, detailsFor, startAmount, withDetail, withoutDetail } from '../eraDetails';
import { Group } from './StyleLayout';
import { TestingTag } from './TestingTag';

interface Props {
  choices: BodiceChoices;
  garment: 'bodice' | 'dress';
  /** The design with a detail put on or taken off; the screen makes it valid as it does any pick. */
  onChoices: (c: BodiceChoices) => void;
}

/** The From history row (Cat's era picks 2A and 3A, Dec 25 2026): details from past eras to pick onto a modern top or
 *  dress, each with an Amount dial from Subtle to Runway. Picking one sets only that detail's choices, so the usual steps
 *  can still change any of them; tapping it again takes it off. */
export function FromHistory({ choices, garment, onChoices }: Props) {
  const details = detailsFor(garment);
  // The detail whose dial shows: the last one tapped, or the first one the design has.
  const [focus, setFocus] = useState<string>();
  const shown: EraDetail | undefined = details.find((d) => d.id === focus && d.on(choices)) ?? details.find((d) => d.on(choices));
  const tap = (d: EraDetail) => {
    if (d.on(choices)) {
      onChoices(withoutDetail(choices, d));
      setFocus(undefined);
    } else {
      onChoices(withDetail(choices, d, startAmount(d)));
      setFocus(d.id);
    }
  };
  const now = shown ? amountNow(shown, choices) : undefined;
  // A detail the rest of the design can't take (a peplum on an oversized top, say) is greyed, as other chips are.
  const takes = (d: EraDetail) => {
    const v = validDetails(withDetail(garment === 'dress' ? { ...choices, length: 'waist' } : choices, d, startAmount(d)), garment);
    return d.on({ ...v, sleeveShape: sleeveOf(v).shape });
  };
  return (
    <Group label="From history">
      {DETAIL_GROUPS.map(([g, label]) => (
        <div key={g} className="history-group">
          <p className="muted small">{label}</p>
          <div className="chips">
            {details
              .filter((d) => d.group === g)
              .map((d) => (
                <button key={d.id} type="button" className={d.on(choices) ? 'chip on' : 'chip'} aria-pressed={d.on(choices)} disabled={!d.on(choices) && !takes(d)} onClick={() => tap(d)}>
                  {d.name}
                  <span className="muted history-era">{d.era}</span>
                  <TestingTag tool="history_details" />
                </button>
              ))}
          </div>
        </div>
      ))}
      {shown && (
        <div className="history-amount">
          <p className="muted small">
            {shown.name}, {shown.era}. {shown.line}
          </p>
          {amountsOf(shown).length > 1 && (
            <div className="chips" role="group" aria-label={`How much ${shown.name.toLowerCase()}`}>
              {amountsOf(shown).map(([a, named]) => (
                <button key={a} type="button" className={now === a ? 'chip on' : 'chip'} aria-pressed={now === a} onClick={() => onChoices(withDetail(choices, shown, a))}>
                  {named}
                </button>
              ))}
            </div>
          )}
          <p className="muted small">Change any part of it in the other steps. Tap it again to take it off.</p>
        </div>
      )}
    </Group>
  );
}
