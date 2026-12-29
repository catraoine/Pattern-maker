import { useState } from 'react';
import type { MeasurementId, Unit } from '../measurements';
import { fieldOf } from '../measureFlow';
import { measureInches, typedLength } from '../units';

/**
 * One measurement in its own box, on a page of them (BH15, a round 1 tester, Dec 25: "one page for all measurements
 * instead of going back and forth"). Used on Measure's list and on the measuring pages' "Type all at once".
 */
export function TypeRow({ id, label, note, value, unit, error, onType }: { id: MeasurementId; label: string; note?: string; value?: number; unit: Unit; error?: string; onType: (cm: number | undefined) => void }) {
  const [focused, setFocused] = useState(false);
  const [unread, setUnread] = useState(false);
  const [lo, hi] = fieldOf(id).hard;
  const cmOf = (text: string) => typedLength(text, unit);
  const keep = (cm: number | undefined) => {
    const tenth = cm === undefined ? undefined : Math.round(cm * 10) / 10;
    if (tenth !== value) onType(tenth);
  };
  // A number is kept as it is typed once it could be right ("76", not the "7" on the way to it), so a tap straight from
  // the last box to the next button finds the page already as it will be: kept only on leaving, the page's foot moved
  // under a finger on its way to it, and that tap was lost. A half typed number is never kept, should the page be left
  // with the box still open.
  const typed = (text: string) => {
    const cm = cmOf(text);
    if (Number.isFinite(cm) && cm >= lo && cm <= hi) keep(cm);
  };
  // On leaving, whatever is there is kept, wrong or not, so its reason shows. Words that aren't a number clear the box's
  // number too: keeping the old one, the list went on showing a number the box no longer said.
  const left = (text: string) => {
    setFocused(false);
    const cm = text.trim() ? cmOf(text) : undefined;
    const read = cm === undefined || Number.isFinite(cm);
    setUnread(!read);
    keep(read ? cm : undefined);
  };
  // Its reason waits until the box is left, so it doesn't flicker under every keystroke.
  const said = focused ? undefined : unread ? `Type a number, like ${unit === 'cm' ? '76' : '30½'}.` : error;
  return (
    <li className="type-row">
      <label>
        <span>
          {label}
          {note && <span className="type-note"> {note}</span>}
        </span>
        <span className="type-box">
          <input
            key={unit}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={value === undefined ? '' : String(unit === 'cm' ? value : measureInches(value))}
            aria-invalid={!!said || undefined}
            onFocus={() => setFocused(true)}
            onChange={(e) => typed(e.currentTarget.value)}
            onBlur={(e) => left(e.currentTarget.value)}
          />
          <span className="type-unit">{unit}</span>
        </span>
      </label>
      {said && <p className="msg error check-reason">{said}</p>}
    </li>
  );
}
