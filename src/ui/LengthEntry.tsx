import { createContext, useContext, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Unit } from '../measurements';
import { fmtLength, inInches, toInches, typedLength } from '../units';

// A length typed instead of dragged. Testers tried to type their length into the label beside the hem dot, and
// nothing happened (testers, Nov 17; Cat applied "drag the dot, or tap the length to type it"). Tapping that label now
// opens a small box under the drawing; the length goes through the same rules as a drag.

/** What a tapped length label asks for: a length in cm from where it is measured, kept between min and max. */
export interface LengthAsk {
  /** Read out and shown over the box, such as "Skirt length". */
  name: string;
  /** Where it is measured from, such as "from the waist". */
  from: string;
  cm: number;
  min: number;
  max: number;
  onCm: (cm: number) => void;
  /** What hangs on below the length typed, and how far: a peplum below its seam. */
  below?: { what: string; cm: number; why?: string };
}

/** Opens the box; given by the Style layout, so every drawing's length label can offer it. */
export const TypeLength = createContext<((ask: LengthAsk) => void) | undefined>(undefined);

/** The sewist's unit, given by the app: the box takes and shows lengths in it. */
export const UnitNow = createContext<Unit>('cm');

/** A drawing's spoken value in the sewist's unit. The words on screen are rewritten into inches, but a handle's spoken
 *  value is not on screen, so it still said "92 cm" to an inch tester (pretend tester, Nov 18). */
export function useSaid() {
  const unit = useContext(UnitNow);
  return (text: string) => (unit === 'in' ? inInches(text) : text);
}

const half = (v: number) => Math.round(v * 2) / 2;

/** What hangs below the typed length, said against the seam and against the waist. "The peplum hangs about 21 cm below
 *  it" left "it" unclear, and the figure fell to 17 cm as the seam went lower, which read backwards (pretend tester FP
 *  walk, Dec 9): the peplum shortens so it still ends above the seat. Where its hem sits says that, and `why` says the
 *  reason: a tester lowered the seam to lengthen the top and the hem barely moved (FQ walk, Dec 9). */
export function belowWords(ask: Pick<LengthAsk, 'from' | 'cm' | 'below'>, unit: Unit) {
  if (!ask.below) return '';
  const from = unit === 'in' ? inInches(ask.from) : ask.from;
  return `${ask.below.what} hangs about ${fmtLength(half(ask.below.cm), unit)} below the seam, so its hem sits about ${fmtLength(half(ask.cm + ask.below.cm), unit)} ${from}.${ask.below.why ? ` ${ask.below.why}` : ''}`;
}
const tenth = (v: number) => Math.round(v * 10) / 10;
/** In the sewist's unit, as she would type it: cm to the millimetre, inches to the eighth ("20⅞"). A dragged 53.8 cm
 *  opened as 54, against the 53.8 on the label and in the table (pretend tester DO walk, Nov 20). */
const shown = (cm: number, unit: Unit) => (unit === 'in' ? toInches(cm).replace(/ in$/, '') : String(Math.round(cm * 10) / 10));
const word = (unit: Unit) => (unit === 'in' ? 'in' : 'cm');

/** The box itself, under the drawing. The words are written in the sewist's unit here, so the page's inch rewriting
 *  leaves them alone (data-keep-cm). */
export function LengthBox({ ask, unit, onClose }: { ask: LengthAsk; unit: Unit; onClose: () => void }) {
  const [text, setText] = useState(shown(ask.cm, unit));
  const [wrong, setWrong] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  // "From the top of the skirt, 5 cm below your waist" in the sewist's unit.
  const from = unit === 'in' ? inInches(ask.from) : ask.from;
  // The ends to the millimetre, as the drawing names them: the pleated skirt said "Shortest" at 22.1 cm while the box said
  // its range began at 22 cm (release walk, Dec 5).
  const range = `${fmtLength(tenth(ask.min), unit)} to ${fmtLength(tenth(ask.max), unit)} ${from}`;
  const set = (e: FormEvent) => {
    e.preventDefault();
    // Set with the number as it opened leaves the length alone: the box opens rounded (49 for 49.1, 23⅝ for a knee at
    // 23½), and Set alone moved it (pretend tester DK walk, Nov 19).
    if (text === shown(ask.cm, unit)) return onClose();
    const cm = typedLength(text, unit);
    if (!Number.isFinite(cm) || cm <= 0) return setWrong(`Type a number, ${range}.`);
    // It says which way it is out: "This one goes…" alone, under the 150 still in the box, read as nothing happening
    // (release walk, Dec 4).
    if (cm < ask.min - 0.25 || cm > ask.max + 0.25) return setWrong(`${fmtLength(half(cm), unit)} is too ${cm > ask.max ? 'long' : 'short'}. This one goes ${range}.`);
    // Inches are kept as typed: rounded to the half cm, 20 in came back as 20⅛ (pretend tester, Nov 17).
    ask.onCm(Math.min(ask.max, Math.max(ask.min, unit === 'in' ? Math.round(cm * 100) / 100 : half(cm))));
    onClose();
  };
  return (
    <form className="length-box" data-keep-cm onSubmit={set} aria-label={ask.name}>
      <label htmlFor="length-box-input">
        {ask.name}, {from}
      </label>
      <div className="length-box-row">
        <input
          id="length-box-input"
          ref={input}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setWrong(undefined);
          }}
          aria-describedby="length-box-note"
          aria-invalid={!!wrong}
        />
        <span className="length-box-unit">{word(unit)}</span>
        <button type="submit" className="primary">
          Set
        </button>
        <button type="button" className="later" onClick={onClose}>
          Cancel
        </button>
      </div>
      <p id="length-box-note" className={wrong ? 'length-box-note wrong' : 'length-box-note'} role={wrong ? 'alert' : undefined}>
        {wrong ?? `Any length ${range}.`}
        {ask.below && ` ${belowWords(ask, unit)}`}
      </p>
    </form>
  );
}
