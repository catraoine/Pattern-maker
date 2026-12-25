import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FIELDS, checkMeasurements, type Check, type FormKind, type Garment, type MeasurementId, type MeasurementValues, type Unit } from '../measurements';
import { BASE, baseDone, begun, extrasFor, fieldOf, fullSetMissing, GARMENT_NAME, GARMENTS, labelOf, leftPartway, mistakesOf, rememberMeasuringFor, neededFor, raisedFor, seatedOf, stepsOf, stringOf, tipOf, titleOf } from '../measureFlow';
import { WEIGHT_HARD, WeightEntry, fromKg, weightUnitOf } from '../ui/WeightEntry';
import { HowClip } from '../ui/HowClip';
import { EasierReading } from '../ui/EasierReading';
import { FormPicture, HEAD_TOP, labelLevel, nextAnchor, readCamera, TapeDemo } from '../ui/ContourForm';
import { canGoBack, goBack, usePageHistory } from '../nav';
import { estimateOne } from '../estimate';
import { Title } from '../ui/Title';
import type { PatternChoices } from '../garments';
import { keepMenswear, menswearOpen, testingNote } from '../launch';
import { TestingTag } from '../ui/TestingTag';
import { MakePic } from '../ui/MakePic';
import { MakeStartPic } from '../ui/MakeStartPic';
import { MAKE_STARTS, isMakeStart, makeTiles, type MakeStart } from '../makeStarts';
import { ideaChoices, ideaRows, pieceGarment } from '../photo/idea';
import { isSwimIntimates } from '../photo/swim';
import { InterestCard } from '../ui/InterestCard';
import { MAX_IDEA_CHARS, type IdeaReading, type IdeaResponse, type PhotoError } from '../photo/types';
import { testerHeaders } from '../ui/testerHeaders';
import { carriedForm, doneArrival, doneCarry, isArrival } from '../categories';
import { fmtMeasure, measureInches, typedLength } from '../units';
import { FIT_TEST_PIECES } from '../collection';

/** A sheet that closes with a short fade back to the page, not a cut from black to the wall (cold walk, Dec 20).
 *  Returns whether it is fading out, and the close to call. */
function useSoftClose(close: () => void): [boolean, () => void] {
  const [closing, setClosing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const soft = () => {
    if (closing) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return close();
    setClosing(true);
    timer.current = setTimeout(() => {
      setClosing(false);
      close();
    }, 220);
  };
  return [closing, soft];
}
import { Term } from '../ui/Term';
import { LooksLikeYou } from '../ui/LooksLikeYou';
import { TypeRow } from '../ui/TypeRow';

interface Props {
  /** Opens the Maison collection from "What would you like to make?": the fit testers sew a house look (Nov 11). It opens
      on the house looks, or on the Eras shelf from that button. */
  onLooks?: (shelf?: 'house' | 'eras') => void;
  /** A fit tester: the pieces this round sews, first on "What would you like to make?", each opening its look. */
  onTesterPiece?: (look: string) => void;
  /** Sent with an idea to read, for a fit tester's larger daily allowance. */
  testerCode?: string;
  garment: Garment;
  unit: Unit;
  values: MeasurementValues;
  onUnit: (u: Unit) => void;
  /** With the measurements taken with someone holding the tape, once a number is typed. */
  onValues: (v: MeasurementValues, helped?: MeasurementId[]) => void;
  /** The measurements already taken with someone holding the tape. */
  helped?: MeasurementId[];
  /** Their weight in kg, if given, and giving it: asked with the height, and only read against it to double-check the girths. */
  weight?: number;
  onWeight?: (kg: number | undefined) => void;
  /** Measured for this garment: on to styling it, or back to Print or Sew when they asked for the measurements. */
  /** Measuring done: style the garment, or start it with the choices a tile set (Shorts, Shirt). */
  onDone: (garment: Garment, then?: AfterMeasuring, choices?: PatternChoices) => void;
  /** Where to open. By default the start (or the check, once the base set is in). "choose" opens the list of what
   * to make; a garment opens on the first measurement it still needs; "redo" opens one measurement and comes back. */
  start?: StepsStart;
  /** Opened just now by App for `start`, rather than stepped back into with the browser's back. */
  opening?: boolean;
  /** Measuring someone else: their name, given on the first page, before any measurement is taken, with the form picked for them. */
  onSomeoneElse?: (name: string, form: FormKind) => void;
  /** Someone who isn't here to be measured: add them, and go to the link that asks them to measure themselves. */
  onAskThem?: (name: string, form: FormKind) => void;
  /** Sign-in is on and nobody is signed in: the check page offers to keep the numbers in an account. */
  onKeepSafe?: () => void;
  /** The measurements in use are someone else's, so every page is worded for the person holding the tape. */
  theirs?: boolean;
  /** Their name, for the line over the first measurement. */
  theirName?: string;
  /** Skip, the quiet link under the button: try the app with example measurements (for the garment being measured). */
  onSkip?: (garment?: Garment) => void;
  /** Finish later: stop measuring, keeping what's in, and pick up at the first one still to take. */
  onLater?: () => void;
  /** The dress form this person's patterns are drafted on, and choosing it before the first measurement. */
  form?: FormKind;
  onForm?: (form: FormKind) => void;
  /** "Something else", described and matched to a garment: style it from these choices, measuring for it first. */
  onIdea?: (choices: PatternChoices) => void;
  /** What the garment's current design doesn't draft from, so it isn't asked (a vest's arms). */
  unused?: (g: Garment) => MeasurementId[];
  /** What the garment's current design takes beyond its own list, still to take (a peplum top's hips): asked when a piece
   *  is carried on, as making the look asks it. */
  asks?: (g: Garment) => MeasurementId[];
  /** The garment's name for its current design ("vest" for a jacket without sleeves). */
  named?: (g: Garment) => string;
  /** "Or start from a photo" on the describe page. */
  onPhoto?: () => void;
  /** "How your pattern is made", for the AI line on the describe page. */
  onMade?: () => void;
  /** "Tell me when it's ready", for something the app can't make yet. */
  onNews?: () => void;
  /** Which page is showing: the header's Style and Print answer differently before anything is chosen. */
  onPage?: (kind: PageKind) => void;
}

export type StepsStart = { kind: 'resume' } | { kind: 'choose' } | { kind: 'check' } | { kind: 'form' } | { kind: 'for'; garment: Garment; also?: MeasurementId[]; then?: AfterMeasuring } | { kind: 'redo'; garment: Garment; ids: MeasurementId[] };

/** Where measuring for a garment goes once its last page is done, when not to Style: Print or Sew asked for them. */
export type AfterMeasuring = 'export' | 'sew';

type Page =
  | { kind: 'form' }
  | { kind: 'base'; at: number; back?: 'check' }
  | { kind: 'weight'; back?: 'check' }
  | { kind: 'check' }
  | { kind: 'choose' }
  | { kind: 'extra'; garment: Garment | 'other'; ids: MeasurementId[]; at: number; redo?: boolean; then?: AfterMeasuring; added?: MeasurementId[]; as?: MakeStart }
  | { kind: 'saved' }
  | { kind: 'describe' }
  | { kind: 'idea'; idea: IdeaReading };
export type PageKind = Page['kind'];

/** Why a described idea couldn't be read, with the way forward. */
const IDEA_ERROR: Partial<Record<PhotoError, string>> = {
  limit_reached: "You've described five ideas today. Pick from the list for now, or try again tomorrow.",
  busy: 'Lots of people are describing ideas today. Pick from the list for now, or try again tomorrow.',
  declined: "We couldn't read that as something to wear. Try naming the garment you'd like to make.",
};

/** On the list of what to make: the garments, then "Something else", which is described in words. */
type Pick = Garment | MakeStart | 'other';

const toDisplay = (cm: number | undefined, unit: Unit) =>
  cm === undefined ? '' : String(unit === 'cm' ? cm : measureInches(cm));
/** A height in feet and inches, for the two boxes. */
const ftOf = (cm: number) => String(Math.floor(Math.round((cm / 2.54) * 10) / 10 / 12));
const inOf = (cm: number) => String(Math.round(((cm / 2.54) % 12) * 10) / 10 % 12);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "a slip dress", "an evening coat"; plurals ("wide-leg trousers", "shorts") take no article. */
const aOrAn = (name: string) => (/(s|wear|lingerie)$/i.test(name) && !/dress$/i.test(name) ? name : `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`);

// First-time measuring, laid out like the welcome. A short "before you start", then the base set one
// measurement per page, a check of those four, then what to make: tapping a garment goes
// straight to the first extra that garment still needs. "Something else" asks what they have in mind and
// answers "We can make that", "The closest we can do" or "Not yet" (Cat's pick, 2026-10-18); only "Not yet"
// offers the full set of measurements, for a dressmaker.
// There is no first page (Fable's concept A, Cat's apply, Nov 15): Begin opens on the waist. Who you are designing
// for, and the form, sit in one quiet line above the first measurement, with Change for the few who need it;
// "Someone else" words every page for the person holding the tape and asks their name before any number is taken.
/** A base measurement still to take: not given, or given out of range (Finish later keeps a number Next refused, and
 *  Begin carried on past it without a word, EF walk, Nov 24). */
const toTake = (values: MeasurementValues, id: MeasurementId) => {
  const x = values[id];
  const f = fieldOf(id);
  return x === undefined || Number.isNaN(x) || (!!f?.hard && (x < f.hard[0] || x > f.hard[1]));
};

export function MeasureStepsScreen({ testerCode, garment: current, unit, values, onUnit, onValues, helped = [], weight, onWeight, onDone, start, opening, onSomeoneElse, onAskThem, onKeepSafe, theirs, theirName, onSkip, onLater, form = 'womenswear', onForm, onIdea, onPhoto, onLooks, onTesterPiece, onMade, onNews, onPage, unused = () => [], asks = () => [], named = (g) => GARMENT_NAME[g] }: Props) {
  const aimed = start?.kind === 'for' ? start.garment : undefined;
  // Opened again after leaving partway through a piece's measurements: the list carries on with that piece.
  const carryOn = aimed ?? (!start || start.kind === 'resume' ? leftPartway(values, form, unused) : undefined);
  // Opened afresh for a garment, a redo, the form or the garments (not a reload, and not stepped back into): its own
  // first page, not the one this history entry remembers from before.
  const [newOpening] = useState(() => !!opening && !!start && start.kind !== 'resume');
  // A piece's own pages. What the numbers already typed ask for (a broad upper body's across back and armhole) comes
  // first, with its line saying why, as when it is asked straight after the high bust: met afresh, the two sat at the
  // list's end with no reason given (EI stills, Nov 26).
  const piecePage = (g: Garment, own: MeasurementId[]): Extract<Page, { kind: 'extra' }> => {
    const ids = [...own, ...asks(g)].filter((id, i, a) => a.indexOf(id) === i && !unused(g).includes(id));
    const added = raisedFor(g, values, form).filter((id) => ids.includes(id));
    return { kind: 'extra', garment: g, ids: [...added, ...ids.filter((id) => !added.includes(id))], at: 0, ...(added.length ? { added } : {}) };
  };
  // Each page is a history entry, so the header's back and the phone's back go one page back.
  const [page, setPage] = usePageHistory<Page>(() => {
    if (start?.kind === 'redo') return { kind: 'extra', garment: start.garment, ids: start.ids, at: 0, redo: true };
    if (start?.kind === 'form') return { kind: 'form' };
    // The measurements given so far, from the header's Measure while still choosing what to make (DO walk, Nov 20).
    if (start?.kind === 'check' && baseDone(values)) return { kind: 'check' };
    // A reload, or the phone dropping the tab mid-measuring: the page still to take, not the first page again
    // (tester journey, Nov 11). Every number typed so far is already kept.
    if (start?.kind === 'resume') {
      // Partway through a piece's own measurements: back on the one still to take, as on the base pages (a reload on
      // the Ice Peplum's armhole page opened the check instead, with no word of the top, EI stills, Nov 26).
      const partway = baseDone(values) ? leftPartway(values, form, unused) : undefined;
      const left = partway ? neededFor(partway, values, form).map((f) => f.id).filter((id) => !unused(partway).includes(id)) : [];
      // The ones already given count too, so the count carries on ("5 of 9") rather than starting again at "1 of 5",
      // which made a tester wonder whether her first answers were kept (pretend tester EJ walk, Nov 27).
      if (partway && left.length) {
        const rest = piecePage(partway, left);
        const given = extrasFor(partway, form, values).map((f) => f.id).filter((id) => values[id] !== undefined && !unused(partway).includes(id) && !rest.ids.includes(id));
        return { ...rest, ids: [...given, ...rest.ids], at: given.length };
      }
      if (baseDone(values)) return { kind: 'check' };
      return { kind: 'base', at: Math.max(0, BASE.findIndex((m) => toTake(values, m))) };
    }
    // Choosing another garment, or measuring for one, never goes back to the base measurements once anything is
    // measured: straight to the garments, or to the pages that garment still needs (Cat's A, 2026-10-24).
    if (!baseDone(values) && !(begun(values) && (start?.kind === 'choose' || aimed))) return { kind: 'base', at: Math.max(0, BASE.findIndex((m) => toTake(values, m))) };
    if (start?.kind === 'choose') return { kind: 'choose' };
    // `also`: more the design needs beyond the garment's own list (a collection top's sleeves need the arms).
    const also = start?.kind === 'for' ? (start.also ?? []).filter((id) => values[id] === undefined) : [];
    const ids = aimed ? [...neededFor(aimed, values, form).map((f) => f.id), ...also].filter((id, i, a) => a.indexOf(id) === i && !unused(aimed).includes(id)) : [];
    return ids.length ? { ...piecePage(aimed!, ids), ...(start?.kind === 'for' && start.then ? { then: start.then } : {}) } : { kind: 'check' };
    // A remembered first page (from before Nov 15, when there was one) opens as if afresh. So does a remembered base
    // page once the base measurements are in (back from the collection, Nov 11): this screen's first entry is the
    // waist, and coming back to it opens on the list or the check instead. Mending one from the check is kept.
  }, (s) => typeof s === 'object' && s !== null && 'kind' in s && (s as { kind: string }).kind !== 'intro' && !((s as Page).kind === 'base' && !(s as { back?: string }).back && baseDone(values)), newOpening);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reports each page change; the parent's callback is new every render
  useEffect(() => onPage?.(page.kind), [page.kind]);
  // The piece being measured for, kept on this device until its measurements are in.
  const measuringFor = page.kind === 'extra' && !page.redo && page.garment !== 'other' ? page.garment : undefined;
  useEffect(() => {
    if (measuringFor) rememberMeasuringFor(measuringFor);
  }, [measuringFor]);
  // The second tap of a double tap lands on the page the first one opened, where another button may sit under the
  // finger. On the check page it opened the waist again (nightly bug hunt, Nov 21); on the measuring steps it hit Finish
  // later (home, looking like everything was lost), said "Enter your full bust to carry on" before anything was typed,
  // or went past Weight (DT tester walk, Nov 21). So no button on these pages takes a click in the first moment after
  // its page opened when it is the second of a double click, or a finger's tap. A mouse's single click (and a test's)
  // still counts at once.
  const openedAt = useRef(0);
  const touchedAt = useRef(-Infinity);
  // By what the page is, not the object: a re-render (each key typed) can hand back an equal page anew.
  const pageKey = JSON.stringify(page);
  useEffect(() => {
    openedAt.current = performance.now();
  }, [pageKey]);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      touchedAt.current = e.pointerType === 'touch' ? performance.now() : -Infinity;
    };
    const click = (e: MouseEvent) => {
      const now = performance.now();
      const touch = touchedAt.current >= openedAt.current && now - touchedAt.current < DOUBLE_TAP_MS;
      if (now - openedAt.current >= DOUBLE_TAP_MS || !(e.detail > 1 || touch)) return;
      if (!(e.target instanceof Element) || !e.target.closest('.measure-step')) return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('click', click, true);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('click', click, true);
    };
  }, []);
  // Opened on the check because the measurements were taken on an earlier visit: say so.
  // Not when stepping back into it during this visit: only on opening it afresh.
  const [returning] = useState(() => !start && baseDone(values) && (window.history.state as { sub?: unknown } | null)?.sub === undefined);
  const [helper, setHelper] = useState(!!theirs);
  // The window's own pick, kept apart until Done: the page behind changed to "Their waist" at the tap (EF walk, Nov 24).
  const [helperPick, setHelperPick] = useState(!!theirs);
  const [who, setWho] = useState(false);
  const [whoGoing, shutWho] = useSoftClose(() => setWho(false));
  // The measuring page "Type all at once" was tapped on: these pages' numbers in a box each, on one page (BH15, a round 1
  // tester, Dec 25: "one page for all measurements instead of going back and forth"). Kept as the page itself, so going
  // back, or to any other page, leaves the boxes.
  const [boxes, setBoxes] = useState<Page>();
  // The who line shows on a first waist page opened with nothing measured, and stays while the waist is typed (the
  // values change on every key, Nov 15 code review).
  const [freshStart] = useState(() => !Object.keys(values).length);
  // Menswear can't be picked this fit round (launch.ts menswearOpen), unless this person already drafts on it.
  const [onMenswear] = useState(() => {
    if (form === 'menswear') keepMenswear();
    return form === 'menswear';
  });
  const formShut = (k: FormKind) => k === 'menswear' && !onMenswear && !menswearOpen();
  // Measuring yourself with a friend holding the tape (measuring accuracy, 2026-10-21): every page is then worded for
  // the friend, and the numbers taken this way are noted, so a fit report can tell them from those taken alone.
  const [friend, setFriend] = useState(false);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<Pick | null>(start?.kind === 'choose' ? current : null);
  const [chosen, setChosen] = useState<FormKind>(form);

  const [idea, setIdea] = useState('');
  const [asking, setAsking] = useState(false);
  const [ideaError, setIdeaError] = useState<PhotoError>();

  /** Back after Finish later: on at the first base measurement still to take. */
  const firstToTake = () => Math.max(0, BASE.findIndex((m) => toTake(values, m)));
  /** Every measurement still to take, for a dressmaker. */
  const fullSet = () => {
    const ids = fullSetMissing(values, form).map((f) => f.id);
    setPage(ids.length ? { kind: 'extra', garment: 'other', ids, at: 0 } : { kind: 'saved' });
  };
  const go = (pick: Pick) => {
    if (pick === 'other') return setPage({ kind: 'describe' });
    // Shorts and Shirt measure as the garment they start, and carry their choices to the end.
    const as = isMakeStart(pick) ? pick : undefined;
    const g = as ? MAKE_STARTS[as].garment : (pick as Garment);
    const ids = neededFor(g, values, form).map((f) => f.id).filter((id) => !unused(g).includes(id));
    if (ids.length) setPage({ ...piecePage(g, ids), ...(as ? { as } : {}) });
    else onDone(g, undefined, as && MAKE_STARTS[as].choices);
  };
  // On "What would you like to make?" a tap is the choice: the tile lights for a blink, so the tap reads as
  // taken, then the next page opens. No button underneath (Cat, 2026-11-08). A second tap in that blink is ignored.
  const going = useRef(false);
  const tapToMake = (g: Pick) => {
    if (going.current) return;
    going.current = true;
    setPicked(g);
    window.setTimeout(() => {
      going.current = false;
      go(g);
    }, TAP_BLINK_MS);
  };
  // "Your form": a tap is the choice, like the garments. The form lights for a blink, then back to where you came from.
  const tapForm = (k: FormKind) => {
    if (going.current) return;
    going.current = true;
    setChosen(k);
    window.setTimeout(() => {
      going.current = false;
      onForm?.(k);
      // Changed from the measurements list: back to it, where anything the new form needs shows as Add.
      if (start?.kind === 'form' && canGoBack()) goBack();
      else setPage({ kind: 'base', at: firstToTake() });
    }, TAP_BLINK_MS);
  };
  const ask = async () => {
    setAsking(true);
    setIdeaError(undefined);
    try {
      const res = await fetch('/.netlify/functions/describe-idea', { method: 'POST', headers: { 'Content-Type': 'application/json', ...testerHeaders(testerCode) }, body: JSON.stringify({ text: idea.trim() }) });
      const data = (await res.json()) as IdeaResponse;
      if (data.ok) setPage({ kind: 'idea', idea: data.idea });
      else setIdeaError(data.error);
    } catch {
      setIdeaError('failed');
    } finally {
      setAsking(false);
    }
  };

  // Changing the dress form later, from the measurements list (Cat's B2 Two Forms; the first pick is in the line
  // above the waist). The menswear form asks for the chest and none of the bust measurements.
  if (page.kind === 'form')
    return (
      <Shell title={helper ? 'Their form' : 'Your form'} skip={start?.kind !== 'form' && onSkip ? () => onSkip() : undefined}>
        <p className="who-q" id="form-q">
          Which form should we draft on?
        </p>
        <div className="form-pick" role="group" aria-labelledby="form-q">
          {(['womenswear', 'menswear'] as const).map((k) => (
            <button key={k} type="button" aria-current={chosen === k || undefined} className={chosen === k ? 'on' : ''} disabled={formShut(k)} onClick={() => tapForm(k)}>
              <FormPicture kind={k} />
              <span>{k === 'womenswear' ? 'Womenswear' : 'Menswear'}</span>
              {formShut(k) && <TestingTag tool="menswear" />}
            </button>
          ))}
        </div>
      </Shell>
    );

  // Weight on its own page after the five basics (Cat, 2026-10-20): why it's asked, kg or lb, and a skip.
  if (page.kind === 'weight') {
    const wrong = weight !== undefined && (weight < WEIGHT_HARD[0] || weight > WEIGHT_HARD[1]);
    const done = () => (page.back && canGoBack() ? goBack() : setPage({ kind: 'check' }));
    return (
      <Shell eyebrow="Optional" title={helper ? 'Their weight' : 'Your weight'}>
        <p className="muted step-tip">Helps us catch potential mismeasurements.</p>
        <form
          className="measure-entry"
          onSubmit={(e) => {
            e.preventDefault();
            if (!wrong) done();
          }}
        >
          <WeightEntry unit={unit} helper={helper} weight={weight} onWeight={onWeight!} note={false} />
          <button type="submit" className="primary step-next">
            {page.back ? 'Save' : 'Next'}
          </button>
        </form>
        <button
          type="button"
          className="later skip-link"
          onClick={() => {
            if (!page.back) onWeight?.(undefined);
            done();
          }}
        >
          {/* Not "Skip": the tester invite asks them not to tap Skip, meaning skipping measuring, and the weight is only ever
              optional (pretend tester EK walk, Nov 27). */}
          {page.back ? 'Back' : 'Leave my weight out'}
        </button>
      </Shell>
    );
  }

  // A number out of range can be kept (Finish later leaves it), and the check read as fine to carry on: its row says
  // Check, the reason shows under the list, and the button opens it (cold read of release EF, Nov 24).
  const baseChecks = checkMeasurements(values, unit, 'dress', form, { weight }).filter((c) => BASE.includes(c.id) && values[c.id] !== undefined);
  const baseWrong = baseChecks.find((c) => c.level === 'error');
  // A garment's own measurement out of range (waist to hip 40 in) isn't on this list, and Welcome back said nothing of
  // it (EF walk, Nov 24): its reason shows here too, and the button opens its page.
  const otherWrong = baseWrong
    ? undefined
    : (Object.keys(values) as MeasurementId[])
        .filter((id) => !BASE.includes(id) && toTake(values, id) && values[id] !== undefined)
        .map((id) => {
          // (Named for the piece being measured where it takes it: the first garment that does titled a top's fix "Dress", EI walk, Nov 26.)
          const g = [carryOn, current, ...GARMENTS].find((x): x is Garment => !!x && FIELDS[x].some((f) => f.id === id));
          const c = g && checkMeasurements(values, unit, g, form).find((x) => x.id === id && x.level === 'error');
          return g && c ? { garment: g, check: c } : undefined;
        })
        .find(Boolean);
  if (page.kind === 'check')
    return (
      <Shell eyebrow={returning ? 'Welcome back' : undefined} title="Do these look right?">
        <p className="muted step-tip">
          {returning ? `${helper ? 'Their' : 'Your'} measurements are saved on this device. Check they still look right, then carry on. ` : ''}Choose one to change it.
        </p>
        <ul className="check-list" aria-label="Tap one to change it">
          {BASE.map((id, at) => (
            <li key={id}>
              <button type="button" onClick={() => setPage({ kind: 'base', at, back: 'check' })}>
                <span>{cap(titleOf(id, false, form).replace(/^Your /, ''))}</span>
                {values[id] === undefined ? <em className="add">Add</em> : baseWrong?.id === id ? <WrongValue value={fmtMeasure(id, values[id]!, unit)} /> : <span>{fmtMeasure(id, values[id]!, unit)}</span>}
              </button>
              {/* The reason sits by its row, not under the list where Weight came between (cold read of release EH, Nov 25). */}
              {baseWrong?.id === id && <p className="msg error check-reason">{baseWrong.message}</p>}
            </li>
          ))}
          {onWeight && (
            <li>
              <button type="button" onClick={() => setPage({ kind: 'weight', back: 'check' })}>
                <span>Weight</span>
                {weight === undefined ? <em className="add">Add</em> : <span>{`${fromKg(weight, weightUnitOf(unit))} ${weightUnitOf(unit)}`}</span>}
              </button>
            </li>
          )}
        </ul>
        {baseWrong ? null : otherWrong ? <p className="msg error">{otherWrong.check.message}</p> : <DoubleChecks checks={baseChecks.filter((c) => c.level === 'warning')} />}
        {/* Once the numbers are in range, the shape they make (Cat's "Build both", Dec 18); fit testers check theirs on
            the tester form. A base number opens its own page, as its row does; any other, a redo of it. */}
        {baseWrong ? (
          <button type="button" className="primary" onClick={() => setPage({ kind: 'base', at: BASE.indexOf(baseWrong.id), back: 'check' })}>
            Check {titleOf(baseWrong.id, false, form).replace(/^Your /, '').toLowerCase()}
          </button>
        ) : otherWrong ? (
          <button type="button" className="primary" onClick={() => setPage({ kind: 'extra', garment: otherWrong.garment, ids: [otherWrong.check.id], at: 0, redo: true })}>
            Check {fieldOf(otherWrong.check.id).label.toLowerCase()}
          </button>
        ) : carryOn ? (
          <button type="button" className="primary" onClick={() => go(carryOn)}>
            Continue measuring
          </button>
        ) : (
          <button type="button" className="primary" onClick={() => setPage({ kind: 'choose' })}>
            Choose what to make
          </button>
        )}
        {/* Under the way on, not above it: above, Choose what to make sat below a phone's screen (Cat's 5B, Dec 21; cold
            walk, Dec 20). */}
        {!baseWrong && !otherWrong && !testerCode && baseDone(values) && (
          <LooksLikeYou
            values={values}
            unit={unit}
            form={form}
            onRedo={(ids) => {
              const one = ids.length === 1 ? BASE.indexOf(ids[0]) : -1;
              if (one >= 0) return setPage({ kind: 'base', at: one, back: 'check' });
              const g = [carryOn, current, ...GARMENTS].find((x): x is Garment => !!x && ids.every((id) => BASE.includes(id) || FIELDS[x].some((f) => f.id === id)));
              if (g) setPage({ kind: 'extra', garment: g, ids, at: 0, redo: true });
            }}
          />
        )}
        {onKeepSafe && (
          // Measurements live on the device until someone signs in, and testers lost theirs moving from phone to computer.
          <p className="muted small keep-safe">
            Kept on this device only.{' '}
            <button type="button" className="later go" onClick={onKeepSafe}>
              Keep them safe with your email ›
            </button>
          </p>
        )}
      </Shell>
    );

  // Shorts are trousers, so they share trousers' place in the testing note.
  const tileNames = (g: Garment) => [GARMENT_NAME[g], ...makeTiles([g]).slice(1).map((m) => MAKE_STARTS[m as MakeStart].name)].join(', ');
  if (page.kind === 'choose')
    return (
      // No form here, the question and the garments centred on the page (Cat's N2 No Form, Centred, 2026-10-25: the form
      // was too small to read above the list).
      <Shell title="What would you like to make?" centred>
        {
          // Four long buttons, then the blocks under their own line (Cat, Dec 5): a photo and words were hidden behind
          // "Something else" and a button on its page, and the ready looks are easy to find without outweighing
          // designing your own from a block. Each button is its name alone (Cat, Dec 9: take the subheadings out); what
          // each holds is said on the page it opens (the collection's season, the eras from Edwardian to the nineties).
          <div className="make-starts">
            {testerCode && onTesterPiece && (
              <>
                {/* A tester's own piece first, by the name the invite gave it (cold tester walks, Dec 23). */}
                <p className="make-or make-test">Your fit test piece</p>
                <p className="muted small make-test-tip">Choose the one you said you would sew.</p>
                {FIT_TEST_PIECES.map((p) => (
                  <button key={p.look} type="button" className="make-start make-test-piece" onClick={() => onTesterPiece(p.look)}>
                    <span className="make-start-name">{p.name}</span>
                    <span className="make-start-go" aria-hidden="true">
                      ›
                    </span>
                  </button>
                ))}
                <p className="make-or">Or, something of your own</p>
              </>
            )}
            {onPhoto && (
              <button type="button" className="make-start" onClick={onPhoto}>
                <MakeStartPic door="photo" />
                <span className="make-start-name">Upload a photo</span>
                <span className="make-start-go" aria-hidden="true">
                  ›
                </span>
              </button>
            )}
            <button type="button" className="make-start" onClick={() => setPage({ kind: 'describe' })}>
              <MakeStartPic door="describe" />
              <span className="make-start-name">Describe your vision</span>
              <span className="make-start-go" aria-hidden="true">
                ›
              </span>
            </button>
            {onLooks && (
              <>
            <button type="button" className="make-start" onClick={() => onLooks('house')}>
              <MakeStartPic door="house" />
              <span className="make-start-name">Browse the collection</span>
              <span className="make-start-go" aria-hidden="true">
                ›
              </span>
            </button>
            <button type="button" className="make-start" onClick={() => onLooks('eras')}>
              <MakeStartPic door="eras" />
              <span className="make-start-name">Browse era pieces</span>
              <span className="make-start-go" aria-hidden="true">
                ›
              </span>
            </button>
              </>
            )}
            <p className="make-or">
              Or, design from a <Term word="block" after=":">block</Term>
            </p>
          </div>
        }
        <div className="make-grid" role="group" aria-labelledby="stitle">
          {makeTiles(GARMENTS).map((g) => (
            <button key={g} type="button" aria-current={picked === g || undefined} className={picked === g ? 'on' : ''} onClick={() => tapToMake(g)}>
              <MakePic garment={g} />
              <span className="make-name">{cap(isMakeStart(g) ? MAKE_STARTS[g].name : GARMENT_NAME[g])}</span>
              {/* The simplest piece to sew: two pieces, darts and a zip. Eleven equal tiles gave a beginner nowhere to start. */}
              {g === 'skirt' && form !== 'menswear' && <span className="eyebrow make-first">Good first make</span>}
            </button>
          ))}
        </div>
        {testingNote(tileNames, GARMENTS) && <p className="muted small testing-note">{testingNote(tileNames, GARMENTS)}</p>}
      </Shell>
    );

  // Something else and its answers open on the words, with no form above them (Cat, Nov 21: the small form there
  // was decoration, not help), the words starting just under the steps, like a measuring page (Cat, Nov 22: no
  // blank space above them).
  if (page.kind === 'describe')
    return (
      <Shell eyebrow="Describe your vision" title="Tell us what you have in mind.">
        <div className="field plain ready">
          <label htmlFor="idea">Describe it</label>
          <textarea id="idea" rows={3} maxLength={MAX_IDEA_CHARS} value={idea} onChange={(e) => setIdea(e.target.value)} />
        </div>
        <p className="muted step-tip">
          A few words is enough. Name the garment and anything you love about it. We use AI to read your words, then you check the style
          before we draft.{' '}
          {onMade && (
            <button type="button" className="link inline-link" onClick={onMade}>
              How your pattern is made
            </button>
          )}
        </p>
        {ideaError && (
          <p className="msg small" role="alert">
            {IDEA_ERROR[ideaError] ?? "We couldn't read that just now. Try again, or pick from the list."}
          </p>
        )}
        <div className="idea-actions">
          {onPhoto && (
            <button type="button" className="secondary" onClick={onPhoto}>
              Or start from a photo
            </button>
          )}
          <button type="button" className="primary" disabled={!idea.trim() || asking} onClick={ask}>
            {asking ? 'Reading your idea…' : 'See what we can make'}
          </button>
        </div>
      </Shell>
    );

  if (page.kind === 'idea') {
    const { idea: read } = page;
    const choices = ideaChoices(read);
    const back = () => (canGoBack() ? goBack() : setPage({ kind: 'describe' }));
    const choose = () => setPage({ kind: 'choose' });
    if ((!choices || !read.start) && isSwimIntimates(read.name))
      return (
        <Shell eyebrow="Coming next" title={`${cap(aOrAn(read.name))} ${/s$/i.test(read.name) && !/dress$/i.test(read.name) ? 'are' : 'is'} in our next drop.`}>
          <InterestCard offer="swim" pattern={read.name} />
          <button type="button" className="secondary" onClick={fullSet}>
            Take my full measurements for a dressmaker
          </button>
          <p className="idea-again">
            <button type="button" className="link quiet" onClick={choose}>
              Choose something else
            </button>
          </p>
        </Shell>
      );
    if (!choices || !read.start)
      return (
        <Shell eyebrow="Not yet" title={`We can't draft ${aOrAn(read.name)} yet.`}>
          {read.note && <p className="muted step-tip">{read.note}</p>}
          <p className="muted step-tip">We've noted that you asked for it.</p>
          <div className="idea-actions">
            <button type="button" className="secondary" onClick={fullSet}>
              Take my full measurements for a dressmaker
            </button>
            {onNews && (
              <button type="button" className="primary" onClick={onNews}>
                Tell me when it's ready
              </button>
            )}
          </div>
          <p className="idea-again">
            <button type="button" className="link quiet" onClick={choose}>
              Choose something else
            </button>
          </p>
        </Shell>
      );
    const g = pieceGarment(read.start);
    const more = neededFor(g, values, form).length;
    const closest = read.verdict === 'closest';
    return (
      <Shell eyebrow={closest ? 'The closest we can do' : 'We can make that'} title={`${cap(closest ? read.name : `${aOrAn(read.name)}`)}.`}>
        {read.note && <p className="muted step-tip">{read.note}</p>}
        <ul className="check-list idea-picks" aria-label={`Your ${GARMENT_NAME[g]}`}>
          {ideaRows(choices).map(([label, value]) => (
            <li key={label}>
              <span>{label}</span>
              <span>{value}</span>
            </li>
          ))}
        </ul>
        <p className="muted step-tip">{more ? `It needs ${more} more measurement${more === 1 ? '' : 's'}.` : 'You can change any of it when you style it.'}</p>
        <button type="button" className="primary" onClick={() => onIdea?.(choices)}>
          {more ? `Next: ${more} ${GARMENT_NAME[g]} measurement${more === 1 ? '' : 's'}` : `Style your ${GARMENT_NAME[g]}`}
        </button>
        <p className="idea-again">
          <button type="button" className="link quiet" onClick={closest ? choose : back}>
            {closest ? 'Choose something else' : 'Not quite it? Describe it again'}
          </button>
        </p>
      </Shell>
    );
  }

  if (page.kind === 'saved')
    return (
      // No small form over the words here either (Cat, Nov 22: take it off).
      <Shell eyebrow="Full set" title="Every measurement is saved.">
        <p className="muted step-tip">Pick something to make whenever you're ready. A dressmaker can work from these too.</p>
        <button type="button" className="primary" onClick={() => setPage({ kind: 'choose' })}>
          Choose what to make
        </button>
      </Shell>
    );

  // One measurement
  const ids = page.kind === 'base' ? BASE : page.ids;
  const at = page.at;
  const id = ids[at];
  const g = page.kind === 'extra' ? page.garment : null;
  // Shorts and Shirt keep their own name on their pages ("Shorts, 1 of 2", "Next: style your shorts").
  const called = page.kind === 'extra' && page.as ? MAKE_STARTS[page.as].name : g && g !== 'other' ? named(g) : '';
  // What has been typed can ask for more: a top asks a broad upper body (high bust at or over the bust) for its across
  // back and armhole (Cat, Nov 24), and the high bust is taken on these same pages. They come straight after the page
  // that asked for them, with a line saying why: added at the end, the count jumped with no reason given (EG walk, #4).
  const more = page.kind === 'extra' && !page.redo && g !== 'other' ? neededFor(g!, values, form).map((f) => f.id).filter((m) => !ids.includes(m) && !unused(g!).includes(m)) : [];
  const last = at === ids.length - 1 && !more.length;
  const eyebrow = `${page.kind === 'base' ? '' : g === 'other' ? 'Full set, ' : `${cap(called)}, `}${at + 1} of ${ids.length}`;
  const label =
    (page.kind === 'base' && page.back === 'check') || (page.kind === 'extra' && page.redo && last) ? 'Save' : page.kind === 'extra' && page.redo ? 'Next' : page.kind === 'base' ? (last && !onWeight ? 'Done' : 'Next') : g === 'other' ? (last ? 'Done' : 'Next') : last ? (page.kind === 'extra' && page.then ? (page.then === 'sew' ? 'Next: sew it' : 'Next: print your pattern') : `Next: style your ${called}`) : 'Next';
  const next = () => {
    // A redo from the check returns to it, the same as going back.
    if (page.kind === 'base' && page.back === 'check' && canGoBack()) goBack();
    // A redo from the measurements list goes back to the list, past every page it took.
    else if (page.kind === 'extra' && page.redo && last && canGoBack()) window.history.go(-(at + 1));
    else if (page.kind === 'base') setPage(last ? (onWeight ? { kind: 'weight' } : { kind: 'check' }) : { ...page, at: at + 1 });
    else if (more.length) setPage({ ...page, ids: [...ids.slice(0, at + 1), ...more, ...ids.slice(at + 1)], at: at + 1, added: more });
    else if (last) {
      if (page.garment === 'other') setPage({ kind: 'saved' });
      else onDone(page.garment, page.then, page.as && MAKE_STARTS[page.as].choices);
    }
    else setPage({ ...page, at: at + 1 });
  };

  if (boxes === page && (page.kind === 'base' || page.kind === 'extra')) {
    // The height keeps its own page, in feet and inches as most people know it.
    const own = ids.filter((m) => m !== 'height');
    const errors = checkMeasurements(values, unit, g && g !== 'other' ? g : current, form).filter((c) => c.level === 'error' && ids.includes(c.id) && values[c.id] !== undefined);
    // (An empty box isn't wrong here: Next goes to its page, which asks for it.)
    const heightNext = ids.includes('height') && values.height === undefined;
    // On as the pages' own last Next would go, once every number is in and none is wrong; else to the first page that
    // still needs one, which says why.
    const done = () => {
      const open = ids.findIndex((m) => values[m] === undefined || errors.some((c) => c.id === m));
      if (open >= 0) setPage({ ...page, at: open });
      else if (page.kind === 'base') setPage(onWeight ? { kind: 'weight' } : { kind: 'check' });
      else if (more.length) setPage({ ...page, ids: [...ids, ...more], at: ids.length, added: more });
      else if (page.garment === 'other') setPage({ kind: 'saved' });
      else onDone(page.garment, page.then, page.as && MAKE_STARTS[page.as].choices);
    };
    return (
      <Shell eyebrow={page.kind === 'base' ? 'To start' : g === 'other' ? 'Full set' : cap(called)} title="Type your numbers">
        <ul className="check-list type-list">
          {own.map((m) => (
            <TypeRow
              key={m}
              id={m}
              label={labelOf(m, form)}
              value={values[m]}
              unit={unit}
              error={errors.find((c) => c.id === m)?.message}
              onType={(cm) => {
                const v = { ...values };
                if (cm === undefined) delete v[m];
                else v[m] = cm;
                onValues(v, helped.filter((h) => h !== m));
              }}
            />
          ))}
        </ul>
        {heightNext && <p className="muted step-tip">Your height is on the next page, in {unit === 'cm' ? 'cm' : 'feet and inches'}.</p>}
        <button type="button" className="primary" onClick={done}>
          Next
        </button>
        <button type="button" className="later type-back" onClick={() => setBoxes(undefined)}>
          One page each
        </button>
      </Shell>
    );
  }

  // Back to the high bust from a page it added. Asked straight after it, that is a few pages back; after a reload the
  // pages open on the one still to take, with no high bust page behind them, and going back left the app for Welcome
  // (cold read EJ, Nov 27). Then it opens on its own, and Save comes back here.
  const changeHighBust = () => {
    const hb = ids.indexOf('high_bust');
    if (hb >= 0 && hb < at && canGoBack()) window.history.go(-(at - hb));
    else if (g) setPage({ kind: 'extra', garment: g, ids: ['high_bust'], at: 0, redo: true });
  };

  // Who it is for, and the form: one quiet line over the first measurement of a fresh start, Change opening the two
  // switches in a window (Fable's concept A, Nov 15). Set before any number is typed, as the first page did.
  const fresh = page.kind === 'base' && !page.back && at === 0 && freshStart;
  const pickWho = () => {
    // Someone else is added once; after that the window only changes their form.
    setHelper(helperPick);
    if (helperPick && !theirs && onSomeoneElse) onSomeoneElse(name.trim(), chosen);
    else if (chosen !== form) onForm?.(chosen);
    shutWho();
  };
  // Closed without Done: nothing picked in the window stays, so the pages never word for someone not added.
  const dropWho = () => {
    setHelperPick(helper);
    setChosen(form);
    setName('');
    shutWho();
  };
  const whoLine = fresh && (onForm || onSomeoneElse) && (
    <p className="eyebrow who-line">
      <span>
        {/* Says what is happening, who is measured and for which form (Cat's 1B, Dec 25: "Womenswear, for me" read as a
            label she couldn't place). */}
        Measuring {theirs ? theirName || 'someone else' : helper ? name.trim() || 'someone else' : 'you'} for {form === 'menswear' ? 'menswear' : 'womenswear'}
      </span>
      <button type="button" className="later go who-change" aria-expanded={who} onClick={() => { setHelperPick(helper); setWho(true); }}>
        Change
      </button>
    </p>
  );
  const whoWindow = who && (
    <div className={whoGoing ? 'how-sheet closing' : 'how-sheet'} role="dialog" aria-modal="true" aria-labelledby="who-title" onClick={dropWho}>
      <div className="how-panel who-panel" onClick={(e) => e.stopPropagation()}>
        <p id="who-title" className="eyebrow">
          Who it is for
        </p>
        {onForm && (
          <div className="switch two-part" role="radiogroup" aria-label="Which form to draft on?">
            {(['womenswear', 'menswear'] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={chosen === k} disabled={formShut(k)} onClick={() => setChosen(k)}>
                {k === 'womenswear' ? 'Womenswear' : 'Menswear'}
                {formShut(k) && <TestingTag tool="menswear" />}
              </button>
            ))}
          </div>
        )}
        {!theirs && (
          <div className="switch two-part" role="radiogroup" aria-label="Who are you designing for?">
            <button type="button" role="radio" aria-checked={!helperPick} onClick={() => setHelperPick(false)}>
              For me
            </button>
            <button type="button" role="radio" aria-checked={helperPick} onClick={() => setHelperPick(true)}>
              Someone else
            </button>
          </div>
        )}
        {helperPick && !theirs && (
          <div className="field plain ready">
            <label htmlFor="who-name">Their name</label>
            <input id="who-name" autoComplete="off" autoFocus value={name} aria-describedby="who-name-why" onChange={(e) => setName(e.target.value)} />
            {/* Done stayed grey with nothing saying why (pretend tester, Nov 22). */}
            <p id="who-name-why" className="muted small">
              So the pages speak to them, and their measurements are kept apart from yours.
            </p>
          </div>
        )}
        {helperPick && !theirs && onAskThem && (
          // A gift, or a client across town: the link that lets them measure themselves was only in the client book.
          <p className="muted small ask-them">
            Not with you?{' '}
            <button
              type="button"
              className="later go"
              disabled={!name.trim()}
              onClick={() => {
                setWho(false);
                onAskThem(name.trim(), chosen);
              }}
            >
              Send them a measuring link ›
            </button>
          </p>
        )}
        <button type="button" className="primary" disabled={helperPick && !theirs && !name.trim()} onClick={pickWho}>
          Done
        </button>
        {/* A way out without choosing: tapping outside the window was the only one (cold read EE, Nov 24). */}
        <button type="button" className="later who-cancel" onClick={dropWho}>
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <MeasurePage
      key={`${page.kind}-${id}`}
      typeAll={at === 0 && ((page.kind === 'base' && !page.back) || (page.kind === 'extra' && !page.redo)) ? () => setBoxes(page) : undefined}
      who={(page.kind === 'base' && at === 0 && !page.back && (
        // Said up front, so the garment's own measurements after What to make don't read as the goalposts moving (Cat's
        // 3B, Dec 21; cold walk, Dec 20: "5 measurements", then 7 more for a dress).
        <>
          <p className="extra-intro start-count">{['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][ids.length - 1] ?? ids.length} to start. Your garment may ask for a few more.</p>
          {whoLine}
        </>
      )) || whoLine || (page.kind === 'extra' && page.added?.includes(id) && (values.high_bust ?? 0) >= (values.full_bust ?? Infinity) && (
        // On each page it added, with a way back to the high bust: a high bust typed for the full bust by mistake also
        // asks for these, and the EH cold read found no way back to fix it from here (Nov 25). The two numbers are named
        // and the link sits in the sentence: "so your top also takes your armhole" read as nonsense, gave no numbers, and
        // its link on a line of its own pushed Finish later under a 360 phone's edge (cold read EJ, Nov 27).
        <p className="extra-intro">
          {/* The fit first and the numbers after, so it reads as help, not a telling-off (cold read EK, Nov 27). */}
          To fit your shoulders well, this {named(g as Garment)} also uses your {page.added.map((m) => labelOf(m, form).toLowerCase()).join(' and ')}, as your high bust ({fmtMeasure('high_bust', values.high_bust!, unit)}) is {values.high_bust! > values.full_bust! ? 'more than' : 'the same as'} your bust ({fmtMeasure('full_bust', values.full_bust!, unit)}).{' '}
          <button type="button" className="link inline-link" onClick={changeHighBust}>
            Change your high bust
          </button>
        </p>
      )) || (page.kind === 'extra' && !page.redo && at === 0 && g && g !== 'other' && (
        // Back to measuring after What to make, said plainly on every size (clarity review A4, Nov 22: readers thought
        // measuring was over, and the computer showed no count at all).
        <p className="extra-intro">
          {/* "Starting with this one", as "7 more" beside "Dress, 1 of 7" read as seven after this page (round 2 walk, Dec 22). */}
          {ids.length === 1 ? `One more measurement for your ${named(g)}, this one` : `${ids.length} more measurements for your ${named(g)}, starting with this one`}
        </p>
      ))}
      whoWindow={whoWindow}
      tapeFirst={fresh}
      id={id}
      eyebrow={eyebrow}
      dots={[ids.length, at]}
      helper={helper || friend}
      friend={helper ? undefined : friend}
      onFriend={helper ? undefined : setFriend}
      form={form}
      unit={unit}
      values={values}
      garment={g && g !== 'other' ? g : current}
      onUnit={onUnit}
      onValues={(v, estimated) => {
        const others = helped.filter((m) => m !== id);
        onValues(v, (helper || friend) && !estimated && v[id] !== undefined ? [...others, id] : others);
      }}
      weight={weight}
      onNext={next}
      label={label}
      skip={onSkip && page.kind === 'base' && !page.back && at === 0 && !Object.keys(values).length ? () => onSkip() : undefined}
      later={onLater && !(page.kind === 'base' && page.back) && !(page.kind === 'extra' && page.redo) ? onLater : undefined}
      canEstimate={page.kind === 'extra' && !BASE.includes(id)}
      ids={ids}
      listTitle={page.kind === 'base' ? (helper ? 'Their measurements' : 'Your measurements') : g === 'other' ? 'Full set' : cap(called)}
    />
  );
}

/** The first tip begins with what to measure with, said once where it's used (the first page's list, Nov 15). */
const withTape = (tip: string) => `With a soft tape measure, ${tip.charAt(0).toLowerCase()}${tip.slice(1)}`;

/** The measurements that could be right but don't quite agree with the rest, each with how to take it again. Nothing stops here. */
export function DoubleChecks({ checks }: { checks: Check[] }) {
  if (!checks.length) return null;
  return (
    <div className="double-checks" role="status">
      {checks.map((c) => (
        <p key={`${c.id}-${c.message}`} className="msg small doubt">
          {c.message}
        </p>
      ))}
    </div>
  );
}

/** How long a tapped garment stays lit before the next page opens: long enough to see it fill with champagne on a
 *  phone (Cat, Dec 3: "The selection needs to be shown"); at 160 ms it was gone before the eye found it. */
const TAP_BLINK_MS = 400;
/** Longer than the gap between the two taps of a double tap, shorter than reading a new page and tapping. */
const DOUBLE_TAP_MS = 450;

export function Shell({
  eyebrow,
  title,
  hero,
  short,
  centred,
  skip,
  later,
  top,
  dots,
  aside,
  labels,
  className,
  children,
}: {
  /** Another class on the page, for a screen laid out as a measuring page (What are you sewing?). */
  className?: string;
  /** A small line above the title, only where it tells you something (which step, which garment). */
  eyebrow?: string;
  title: string;
  /** The picture: the form, with the tape on the measuring pages. The first page has none, so it opens on the words. */
  hero?: ReactNode;
  /** Skip, a quiet link under the button: try the app with example measurements. */
  skip?: () => void;
  /** Finish later, in place of Skip once real measurements are in (Cat, 2026-10-20): an example under real
   *  numbers would draft a pattern that fits no one, so later pages only offer to stop and keep them. */
  later?: () => void;
  /** A quiet line above the eyebrow: who it is for, on the first measurement. */
  top?: ReactNode;
  /** Which step of how many: the picture's dots went in the aesthetic review (2026-10-21); the eyebrow says it. */
  dots?: [number, number];
  /** A shorter form on top, so a longer list fits above its button. */
  short?: boolean;
  /** No form, the words centred down the page. */
  centred?: boolean;
  /** The left-hand column on a computer (Cat's W3 Drafting Table): the measurements on this run. */
  aside?: ReactNode;
  /** On a computer, the list as names beside the form at their places on the body, in place of the aside. */
  labels?: ReactNode;
  children: ReactNode;
}) {
  // The first page after What are you sewing? lets its words rise in under the form that stayed (Cat's M3).
  const [arrive] = useState(isArrival);
  useEffect(doneArrival, []);
  // The form starts where it was on the page before, at the size it was, and eases to its own place (src/categories.ts).
  const heroRef = useRef<HTMLDivElement>(null);
  const [from] = useState(carriedForm);
  useEffect(doneCarry, []);
  // On a phone, a page whose words run past the screen even with the picture at its least (the top's high bust,
  // shoulder width and back length, with their longer tips) lets the picture step aside, so Next is on the screen
  // without scrolling (FH walk; Cat's B, Dec 6). Measured as the page opens and when the window changes size, never
  // as a number is typed, so the box never moves. Set on the page itself as well as in the class list, so the form's
  // move from the page before (below) sees the picture already gone.
  const pageRef = useRef<HTMLElement>(null);
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const el = pageRef.current;
    if (!hero || !el) return;
    const fit = () => {
      el.classList.remove('tight');
      const over = window.innerWidth <= 760 && document.documentElement.scrollHeight - window.innerHeight > 1;
      el.classList.toggle('tight', over);
      setTight(over);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- measured once per page (each page is its own Shell) and on resize, so typing never moves the box
  }, []);
  useLayoutEffect(() => {
    const canvas = heroRef.current?.querySelector('canvas');
    if (!from || !canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const w = canvas.offsetWidth, h = canvas.offsetHeight;
    if (!w || !h) return;
    const to = nextAnchor(w, h);
    const box = canvas.getBoundingClientRect();
    const k = to.S / from.S;
    const dx = box.left + to.x - from.x;
    const dy = box.top + to.y - from.y;
    if (Math.abs(k - 1) < 0.02 && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    // A still of the whole form as it was rides over the page, from where it was to where this picture draws it, and
    // fades as the picture comes up under it. The pictures frame the form differently (the welcome shows it to the hip,
    // the waist page a band round the waist), so re-cropping the form itself as it moved cut it off and stretched it
    // (release FG walk). The still is seen through a window that closes from the old picture's frame to this one's, so
    // it never sits over this page's words for longer than the move. The page is laid out at its own size from the
    // first frame: Next is in view and a number box never moves (steady pages, fold checks).
    const ease = 'cubic-bezier(0.4, 0, 0.2, 1)';
    const move = 700;
    const win = document.createElement('div');
    win.setAttribute('aria-hidden', 'true');
    const at = (b: { left: number; top: number; width: number; height: number }) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    // The window opens on the part of the old picture that was in view, and never reaches past this picture's own sides
    // or below its foot, so the still is never over this page's words, not even on its first frame (release FJ walk:
    // on phones the whole welcome canvas, taller than its frame, slid down over YOUR WAIST and Next).
    const s = from.seen;
    const l = Math.max(s.left, box.left), r = Math.min(s.left + s.width, box.right);
    const t = Math.min(s.top, box.top), b = Math.min(s.top + s.height, box.bottom);
    const open = r > l && b > t ? { left: l, top: t, width: r - l, height: b - t } : box;
    Object.assign(win.style, { position: 'fixed', overflow: 'hidden', pointerEvents: 'none', zIndex: '3', ...at(open) });
    const ghost = from.img;
    Object.assign(ghost.style, {
      position: 'absolute',
      left: `${from.box.left - open.left}px`,
      top: `${from.box.top - open.top}px`,
      width: `${from.box.width}px`,
      height: `${from.box.height}px`,
      transformOrigin: `${from.x - from.box.left}px ${from.y - from.box.top}px`,
      transition: 'none',
      transform: 'none',
      opacity: '1',
    });
    win.appendChild(ghost);
    document.body.appendChild(win);
    canvas.style.opacity = '0';
    void win.offsetHeight;
    // The window closes quicker than the form moves, so the still is soon inside this picture's frame and off the
    // page's heading (it covered YOUR WAIST mid-move on a 375x553 phone, release FI walk).
    const close = 'left 450ms cubic-bezier(0.2, 0, 0, 1), top 450ms cubic-bezier(0.2, 0, 0, 1)';
    win.style.transition = `${close}, width 450ms cubic-bezier(0.2, 0, 0, 1), height 450ms cubic-bezier(0.2, 0, 0, 1)`;
    Object.assign(win.style, at(box));
    // The still keeps its place on screen while its window moves (the same timing), then goes where this picture
    // draws the form. The picture comes up under the still as it lands (while the still was still moving, the picture
    // beside it read as a second outline, FH and FI walks), then the still goes quickly: the welcome draws its form a
    // little fuller than the measuring form, and a slow fade showed that edge as a faint second outline (FJ walk).
    ghost.style.transition = `${close}, transform ${move}ms ${ease}, opacity 70ms linear ${move}ms`;
    ghost.style.left = `${from.box.left - box.left}px`;
    ghost.style.top = `${from.box.top - box.top}px`;
    ghost.style.transform = `translate(${dx}px, ${dy}px) scale(${k})`;
    ghost.style.opacity = '0';
    canvas.style.transition = `opacity 100ms linear ${move - 100}ms`;
    canvas.style.opacity = '1';
    const clear = () => {
      win.remove();
      canvas.style.transition = '';
      canvas.style.opacity = '';
    };
    const done = window.setTimeout(clear, move + 120);
    return () => {
      window.clearTimeout(done);
      clear();
    };
  }, [from]);
  // On a phone the words follow the form in one column. On a computer the page is three columns: the list, the
  // form in the middle, and the question on the right; with no list the form takes the first two.
  return (
    <div className="welcome">
      <section ref={pageRef} className={['card welcome-card measure-step', className, arrive && 'arrive', short && 'short', centred && 'centred', hero && 'has-hero', dots?.[1] === 0 && 'first-step', aside && 'has-aside', labels && 'has-labels', tight && 'tight'].filter(Boolean).join(' ')} aria-labelledby="stitle">
        {aside && <aside className="step-list">{aside}</aside>}
        {hero && (
          <div className="welcome-hero" ref={heroRef}>
            {hero}
            {labels}
            <EasierReading inPicture />
            <div className="welcome-top">
            </div>
          </div>
        )}
        <div className="step-words">
          {/* Which step of how many, as a thin bar over the title; the words stay for screen readers. Who it is for goes
              under Next, so the title, its words and How to do it are all that sit together (Cat, Nov 30: "This is
              chaotic", her pick A). */}
          {eyebrow && (dots ? <StepBar text={eyebrow} at={dots[1]} of={dots[0]} /> : <p className="eyebrow">{eyebrow}</p>)}
          <ShellTitle text={title} />
          {children}
          {top}
          {skip ? (
            // Drawn as Finish later is, which takes its place once a number is typed: a different gap under Next made
            // the form and the whole page nudge down as the first number went in (jumpiness sweep, Nov 29).
            // In the welcome's words and champagne, as the welcome had it before the line moved here and under What are
            // you sewing? (Cat, Dec 5: keep the welcome clean; a Dec 2 tester missed the old grey "Try it" line here).
            <button type="button" className="later go skip-link" onClick={skip}>
              Or look around first with an example{'\u00a0'}body{'\u00a0'}<span aria-hidden="true">›</span>
            </button>
          ) : (
            later && (
              <button type="button" className="later skip-link" onClick={later}>
                Finish later
              </button>
            )
          )}
        </div>
      </section>
    </div>
  );
}

/** The step count as a thin bar: one part a step, filled up to this one; past a dozen steps, one line filled part way. */
function StepBar({ text, at, of }: { text: string; at: number; of: number }) {
  return (
    <p className="step-bar">
      <span className="visually-hidden">{text}</span>
      <span className="step-bar-line" aria-hidden="true">
        {of <= 12 ? Array.from({ length: of }, (_, i) => <i key={i} className={i <= at ? 'on' : undefined} />) : <i className="on" style={{ flex: 'none', width: `${((at + 1) / of) * 100}%` }} />}
      </span>
    </p>
  );
}

/** Far enough down the form for any name's level (the floor, in form units). */
const FORM_FOOT = 5;

/** The measurements on this run as names beside the form, each at its own place on the body, the one being taken in
 *  gold, its number once taken (Cat's M3b Labels on the Form, 2026-10-21). They follow the camera as it moves and keep
 *  clear of each other, those out of view resting at the top or bottom edge. Computer only; the phone keeps its dots. */
function FormLabels({ ids, at, values, unit, form }: { ids: MeasurementId[]; at: number; values: MeasurementValues; unit: Unit; form: FormKind }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    let frame = 0;
    const place = () => {
      frame = requestAnimationFrame(place);
      const list = ref.current;
      const cam = readCamera();
      if (!list || !cam || !list.offsetParent) return;
      const box = list.getBoundingClientRect();
      const c = cam.canvas.getBoundingClientRect();
      const items = [...list.children] as HTMLElement[];
      const GAP = 26;
      const spots = items.map((li) => {
        const y = Number(li.dataset.y);
        return { li, top: c.top - box.top + cam.Y(y), right: box.right - (c.left + cam.x(y)) + 18 };
      });
      // Clear of the names at the ends of the tape on the form's left (Shoulder point at the shoulder width's own
      // level): a name beside the form that would sit on one drops just under it.
      const cx = c.width / 2;
      for (const p of spots)
        for (const [l, , t, b] of cam.names) if (l < cx && c.top - box.top + t - 12 < p.top && p.top < c.top - box.top + b + 12) p.top = c.top - box.top + b + 14;
      // In body order, pushed apart where they would touch and kept inside the picture.
      const order = [...spots].sort((a, b) => a.top - b.top);
      order.forEach((p, i) => (p.top = Math.max(p.top, i ? order[i - 1].top + GAP : 12)));
      for (let i = order.length - 1; i >= 0; i--) order[i].top = Math.min(order[i].top, i < order.length - 1 ? order[i + 1].top - GAP : box.height - 12);
      // A name pushed to the top or bottom edge (Height, when the camera is in close at the hips) rests beside the
      // form as it is drawn at that edge, not at its own level out of view, or it sat on the form's lines (Cat, Nov 11
      // sweep).
      const edgeX = (top: number) => {
        let x = Infinity;
        for (let y = HEAD_TOP; y <= FORM_FOOT; y += 0.02) if (Math.abs(c.top - box.top + cam.Y(y) - top) < 12) x = Math.min(x, cam.x(y));
        return x;
      };
      for (const p of spots) {
        const x = edgeX(p.top);
        if (Number.isFinite(x)) p.right = Math.max(p.right, box.right - (c.left + x) + 18);
        p.li.style.top = `${p.top}px`;
        // Never past the picture's left edge: with its number beside it, "Shoulder width 38 cm" lost its first letters at
        // 1366 wide (cold read EG, Nov 24). A long name may come in over the form's edge rather than off the page.
        p.li.style.right = `${Math.max(0, Math.min(p.right, box.width - p.li.offsetWidth - 4))}px`;
      }
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [ids, at]);
  return (
    <ol ref={ref} className="form-labels" aria-hidden="true">
      {/* Only the page's own name (Cat's A, Dec 6): the others floated beside plain calico with nothing to point at,
          and confused a fit tester. Its tape's ends are named on the form itself. */}
      {ids.map((i, n) =>
        n === at ? (
          <li key={i} data-y={labelLevel(i, form)} className="on">
            {labelOf(i, form)}
            {values[i] !== undefined && <b>{fmtMeasure(i, values[i]!, unit)}</b>}
          </li>
        ) : null,
      )}
    </ol>
  );
}

/** The measurements on this run, for the list beside the form: body, arms and lengths, each with its number once taken. */
const ARM_IDS: MeasurementId[] = ['arm_length', 'upper_arm', 'wrist', 'armscye'];
const GIRTH_IDS: MeasurementId[] = ['height', 'full_bust', 'high_bust', 'waist', 'full_hip', 'neck'];
function StepList({ title, ids, at, values, unit, form }: { title: string; ids: MeasurementId[]; at: number; values: MeasurementValues; unit: Unit; form: FormKind }) {
  const grouped = ([
    ['Body', ids.filter((i) => GIRTH_IDS.includes(i))],
    ['Arms', ids.filter((i) => ARM_IDS.includes(i))],
    ['Lengths and widths', ids.filter((i) => !GIRTH_IDS.includes(i) && !ARM_IDS.includes(i))],
  ] as [string, MeasurementId[]][]).filter(([, g]) => g.length);
  // Grouped only when the groups keep the pages' own order: the pages a high bust adds come straight after it, so
  // grouped, "2 of 11" (across back) sat eighth in the list (cold read EI, Nov 26). Then it is one list, in order.
  const inOrder = grouped.flatMap(([, g]) => g).every((i, n) => i === ids[n]);
  const groups: [string, MeasurementId[]][] = ids.length > 6 && inOrder ? grouped : [['', ids]];
  return (
    <>
      <p className="eyebrow">
        {title} ({ids.length})
      </p>
      {groups.map(([name, g]) => (
        <div key={name} className="step-group">
          {name && <p className="step-group-name">{name}</p>}
          <ol>
            {g.map((i) => (
              <li key={i} className={i === ids[at] ? 'on' : undefined} aria-current={i === ids[at] ? 'step' : undefined}>
                <span>{labelOf(i, form)}</span>
                <em>{values[i] === undefined ? '' : fmtMeasure(i, values[i]!, unit)}</em>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

/** "First, let's take some measurements." reads as FIRST, with the rest as the label under it. */
function ShellTitle({ text }: { text: string }) {
  const cut = text.indexOf(', ');
  return cut > 0 && cut < 12 ? <Title id="stitle" big={text.slice(0, cut + 1)} label={text.slice(cut + 2)} /> : <h1 id="stitle">{text}</h1>;
}

export function MeasurePage({
  id,
  eyebrow,
  dots,
  helper,
  friend,
  onFriend,
  form,
  unit,
  values,
  garment,
  onUnit,
  onValues,
  weight,
  onNext,
  label,
  skip,
  later,
  canEstimate,
  ids,
  listTitle,
  who,
  whoWindow,
  tapeFirst,
  typeAll,
}: {
  /** On the first page: opens Measure's list with a box for every number, for someone who has them already. */
  typeAll?: () => void;
  /** Who it is for and the form, a quiet line over the first measurement, and the window Change opens. */
  who?: ReactNode;
  whoWindow?: ReactNode;
  /** The first measurement of a fresh start: its tip begins with what to measure with (the first page's list, Nov 15). */
  tapeFirst?: boolean;
  id: MeasurementId;
  eyebrow: string;
  dots: [number, number];
  /** Every page worded for the person holding the tape. */
  helper: boolean;
  /** Measuring yourself, with a friend holding the tape or not, and the switch between the two. */
  friend?: boolean;
  onFriend?: (on: boolean) => void;
  form: FormKind;
  unit: Unit;
  values: MeasurementValues;
  garment: Garment;
  onUnit: (u: Unit) => void;
  /** `estimated` when the number was filled in for them rather than taken. */
  onValues: (v: MeasurementValues, estimated?: boolean) => void;
  /** Their weight, if given on its own page, which only ever double-checks the girths. */
  weight?: number;
  onNext: () => void;
  label: string;
  skip?: () => void;
  later?: () => void;
  /** A garment's own measurement, which can be estimated from the base ones when you're not sure. */
  canEstimate?: boolean;
  /** Every measurement on this run, for the list beside the form on a computer, and what to call it. */
  ids?: MeasurementId[];
  listTitle?: string;
}) {
  const fieldLabel = labelOf(id, form);
  const guess = canEstimate ? estimateOne(id, values, form) : undefined;
  const [estimated, setEstimated] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [how, setHow] = useState(false);
  const [howGoing, shutHow] = useSoftClose(() => setHow(false));
  // Escape closes How to do it, as it does the app's other windows (cold walk, Dec 20: it did nothing on a laptop).
  useEffect(() => {
    if (!how) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && shutHow();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  });
  const value = values[id];
  // A phone's keyboard covers the foot of the page, where Next's quiet lines sit (who it is for, the example body):
  // Cat felt stuck on the waist with them hidden (Dec 5). Once the keyboard is up, the page goes on down to its foot,
  // never so far that the box being typed in leaves the top. Room the keyboard's height goes under the page while it's
  // up, so there is somewhere to scroll to however short the page is.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const body = document.body;
    const fit = () => {
      // A pinch zoom shrinks the visual viewport too, and isn't a keyboard.
      const covered = vv.scale > 1.05 ? 0 : window.innerHeight - vv.height;
      body.style.paddingBottom = covered > 120 ? `${Math.round(covered)}px` : '';
      const box = document.activeElement;
      if (covered <= 120 || !(box instanceof HTMLInputElement) || !box.closest('.measure-entry')) return;
      const foot = box.closest('.step-words')?.lastElementChild;
      if (!foot) return;
      const below = foot.getBoundingClientRect().bottom + 8 - (vv.offsetTop + vv.height);
      const room = box.getBoundingClientRect().top - vv.offsetTop - 16;
      const by = Math.min(below, room);
      if (by > 0) window.scrollBy(0, by);
    };
    vv.addEventListener('resize', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      body.style.paddingBottom = '';
    };
  }, []);
  // Range checks for this one measurement only; the cross-checks wait for the full measurements screen.
  // Checked as a garment that uses it, so a base measurement the skirt doesn't need (the bust) still is.
  // The base set is checked as a dress, which asks all five, so the girths are read against each other as they come in.
  const checkAs = BASE.includes(id) ? 'dress' : FIELDS[garment].some((f) => f.id === id) ? garment : GARMENTS.find((g) => FIELDS[g].some((f) => f.id === id)) ?? garment;
  const problems = checkMeasurements({ [id]: value } as MeasurementValues, unit, checkAs, form).filter((c) => c.id === id && c.level === 'error' && value !== undefined);
  const error = problems[0];
  // A number still short of the range while it's being typed (the 6 of 62) isn't wrong yet: its error waits for Next or
  // for the box to be left, so nobody is told off mid-number (the film's critic review, Nov 16). Too big shows at once,
  // and a saved or estimated number nobody is typing is checked straight away.
  const [typing, setTyping] = useState(false);
  const least = FIELDS[checkAs].find((f) => f.id === id)?.hard[0];
  const shownError = error && typing && !tried && value !== undefined && least !== undefined && value < least ? undefined : error;
  // A double-check against the rest (the height, the weight, the other lengths): said here, where the number is
  // typed, and never in the way. Only once the number could be right on its own.
  // A check this number sets off on another one says so here too (Cat, 2026-10-21: the girths checked against each
  // other as they come in, the lengths against the height once it's in), e.g. a waist larger than the hip just typed.
  const doubt = (() => {
    if (error || value === undefined) return undefined;
    const warnings = (v: MeasurementValues) => checkMeasurements(v, unit, checkAs, form, { weight }).filter((c) => c.level === 'warning');
    const now = warnings(values);
    const without = { ...values };
    delete without[id];
    const before = new Set(warnings(without).map((c) => `${c.id} ${c.message}`));
    return now.find((c) => c.id === id) ?? now.find((c) => !before.has(`${c.id} ${c.message}`));
  })();
  // Measuring starts in cm, so a number taken in inches without tapping IN is turned away as out of range (a fit tester,
  // Nov 17). When the same number fits the range read as inches, the message offers that switch in one tap.
  const asInches = (() => {
    if (!shownError || unit !== 'cm' || value === undefined) return undefined;
    const f = FIELDS[checkAs].find((x) => x.id === id);
    const cm = Math.round(value * 2.54 * 10) / 10;
    // Offered only when the other unit gives a usual number, not merely a possible one: 196.9 in as cm is still a
    // waist no one has, and the offer read as a fix (EF walk, Nov 24).
    return f && value < f.hard[0] && cm >= f.typical[0] && cm <= f.typical[1] ? cm : undefined;
  })();
  // And the other way: a number taken in cm while the app is in inches is too big, and fits read as cm (the pretend
  // tester's inch walk, Nov 18, where only the cm pages offered the switch).
  const asCm = (() => {
    if (!shownError || unit !== 'in' || value === undefined) return undefined;
    const f = FIELDS[checkAs].find((x) => x.id === id);
    const cm = Math.round((value / 2.54) * 10) / 10;
    return f && value > f.hard[1] && cm >= f.typical[0] && cm <= f.typical[1] ? cm : undefined;
  })();
  const note = shownError;

  const feetInches = id === 'height' && unit === 'in';
  const [ftIn, setFtIn] = useState<[string, string] | null>(null);
  const feetText = ftIn?.[0] ?? (value === undefined ? '' : ftOf(value));
  const inchText = ftIn?.[1] ?? (value === undefined ? '' : inOf(value));
  const typeFtIn = (ft: string, inch: string) => {
    setFtIn([ft, inch]);
    // Fractions as typed in the inches box: "66 1/4" was read as 66, and the quarter dropped (pretend tester, Nov 18).
    const f = parseFloat(ft.replace(',', '.')), i = typedLength(inch, 'in') / 2.54;
    const v = { ...values };
    if (Number.isNaN(f) && Number.isNaN(i)) delete v[id];
    // Nobody is 9 feet tall: a number that big in the feet box is the whole height in inches. "64" there was kept as
    // 64 feet, and the list showed a height of 768 in (pretend tester, Nov 17).
    else v[id] = Math.round(((Number.isNaN(f) ? 0 : f > 8 ? f / 12 : f) * 12 + (Number.isNaN(i) ? 0 : i)) * 2.54 * 10) / 10;
    onValues(v);
  };
  const type = (t: string) => {
    setText(t);
    setEstimated(false);
    const n = typedLength(t, unit);
    const v = { ...values };
    if (Number.isNaN(n)) delete v[id];
    else v[id] = Math.round(n * 10) / 10;
    onValues(v);
  };

  // On a computer the cursor waits in the answer line, so the line reads as the place to type: cold readers of the Dec 9
  // walk couldn't tell where the number went. Not on a phone, where focusing would throw the keyboard up over the page.
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    (document.getElementById('step-value') as HTMLInputElement | null)?.focus({ preventScroll: true });
  }, [id, feetInches]);
  return (
    <Shell
      eyebrow={eyebrow}
      title={titleOf(id, helper, form)}
      dots={dots}
      skip={skip}
      later={later}
      top={who}
      hero={
        <>
          <TapeDemo id={id} kind={form} />
        </>
      }
      aside={ids && <StepList title={listTitle ?? 'Your measurements'} ids={ids} at={dots[1]} values={values} unit={unit} form={form} />}
      labels={ids && ids.length <= 8 && ids.every((i) => labelLevel(i, form) !== undefined) && <FormLabels ids={ids} at={dots[1]} values={values} unit={unit} form={form} />}
    >
      <p className="muted step-tip" id="step-tip">
        {tapeFirst ? withTape(tipOf(id, helper, form)) : tipOf(id, helper, form)}
        {/* On the tip's own line, so the page still fits a phone without scrolling. */}
        {stringOf(id, helper, form) && <span className="string-tip"> {stringOf(id, helper, form)}</span>}
      </p>
      {onFriend && !friend && fieldOf(id).helper && <p className="muted small friend-nudge">This one is much easier with a friend holding the tape.</p>}
      <p className="how-row">
        <button type="button" className="later go how-link" aria-expanded={how} onClick={() => setHow(true)}>
          How to do it <span aria-hidden="true">›</span>
        </button>
        {/* For someone who has their numbers already, one page with a box for each, not a page each (a round 1
            tester, Dec 25: "one page for all measurements instead of going back and forth"). In this row, beside How to
            do it, so the first page still fits a short phone without scrolling. */}
        {typeAll && (
          <button type="button" className="later type-all" onClick={typeAll}>
            Type all at once
          </button>
        )}
      </p>
      <form
        className="measure-entry"
        onSubmit={(e) => {
          e.preventDefault();
          // Next on an empty box opens the keyboard on it rather than saying "Enter your waist to carry on.", which
          // pushed Next down as it came and said nothing the empty box didn't (Cat, Dec 5: "Pointless copy").
          if (value === undefined) e.currentTarget.querySelector('input')?.focus();
          else if (error) setTried(true);
          else onNext();
        }}
      >
        <div className={note ? 'entry-box error' : 'entry-box'}>
          {/* The title already names it (Cat, 2026-10-20): the label is kept for screen readers only. */}
          <label htmlFor="step-value" className="visually-hidden">
            {fieldLabel}
          </label>
          <div className="entry-row">
            {feetInches ? (
              // Height in feet and inches (Cat, 2026-10-20), the way most people know it.
              // Each number sits right against its own FT or IN, each box exactly as wide as what is typed in it, and tapping
              // the letters picks their box (Cat, 2026-11-07: the IN label sat far from its number).
              <span className="ft-in">
                <label className="ft-in-part">
                  <span className="ft-in-size" data-value={feetText}>
                    <input
                      id="step-value"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`${fieldLabel}, feet`}
                      value={feetText}
                      aria-invalid={note ? true : undefined}
                      aria-describedby={note ? 'step-msg' : undefined}
                      onBlur={() => setTyping(false)}
                      onChange={(e) => {
                        setTyping(true);
                        typeFtIn(e.target.value, inchText);
                      }}
                    />
                  </span>
                  <span aria-hidden="true">ft</span>
                </label>
                <label className="ft-in-part">
                  <span className="ft-in-size" data-value={inchText}>
                    <input
                      id="step-inches"
                      inputMode="decimal"
                      autoComplete="off"
                      enterKeyHint="next"
                      aria-label={`${fieldLabel}, inches`}
                      value={inchText}
                      aria-invalid={note ? true : undefined}
                      onBlur={() => setTyping(false)}
                      onChange={(e) => {
                        setTyping(true);
                        typeFtIn(feetText, e.target.value);
                      }}
                    />
                  </span>
                  <span aria-hidden="true">in</span>
                </label>
              </span>
            ) : (
              <input
                id="step-value"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="next"
                value={text ?? toDisplay(value, unit)}
                aria-invalid={note ? true : undefined}
                // The cursor lands here on a computer, past the question: the how-to is read with the box.
                aria-describedby={note ? 'step-msg step-tip' : 'step-tip'}
                onBlur={() => setTyping(false)}
                onChange={(e) => {
                  setTyping(true);
                  type(e.target.value);
                }}
              />
            )}
            <span className="unit-switch" role="group" aria-label="Units">
              {(['cm', 'in'] as Unit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={unit === u}
                  aria-label={u === 'cm' ? 'Centimetres' : id === 'height' ? 'Feet and inches' : 'Inches'}
                  className={unit === u ? 'on' : ''}
                  onClick={() => {
                    setText(null);
                    setFtIn(null);
                    onUnit(u);
                  }}
                >
                  {/* CM / IN on every page, height too: its boxes already say FT and IN (Cat, 2026-11-07). */}
                  {u}
                </button>
              ))}
            </span>
          </div>
        </div>
        {note && (
          <p id="step-msg" className="msg error">
            {note.message}
            {asInches !== undefined && (
              <>
                {' '}
                <button
                  type="button"
                  className="later go switch-unit"
                  onClick={() => {
                    setText(null);
                    setFtIn(null);
                    setTried(false);
                    onValues({ ...values, [id]: asInches });
                    onUnit('in');
                  }}
                >
                  Read {Math.round(value! * 10) / 10} as inches <span aria-hidden="true">›</span>
                </button>
              </>
            )}
            {asCm !== undefined && (
              <>
                {' '}
                <button
                  type="button"
                  className="later go switch-unit"
                  onClick={() => {
                    setText(null);
                    setFtIn(null);
                    setTried(false);
                    onValues({ ...values, [id]: asCm });
                    onUnit('cm');
                  }}
                >
                  Read {Math.round((value! / 2.54) * 10) / 10} as cm <span aria-hidden="true">›</span>
                </button>
              </>
            )}
          </p>
        )}
        {doubt && (
          <p className="msg small doubt" role="status">
            {doubt.message}
          </p>
        )}
        {estimated && value !== undefined ? (
          <p className="muted small estimate-note">Estimated from your other measurements. Swap in your own when you can, for a closer fit.</p>
        ) : (
          guess !== undefined && (
            // Kept in its place, unseen, once a number is typed: it went as the first digit went in, and the page slid
            // 42 px under the finger (jumpiness sweep, Nov 29).
            <button
              type="button"
              className={value === undefined ? 'later go estimate-link' : 'later go estimate-link kept-room'}
              aria-hidden={value !== undefined || undefined}
              tabIndex={value === undefined ? undefined : -1}
              onClick={() => {
                setText(null);
                setTried(false);
                setEstimated(true);
                onValues({ ...values, [id]: guess }, true);
              }}
            >
              Estimate it for me ›
            </button>
          )
        )}
        {/* Quieter until a number is in: full gold over an empty line read as if Next would skip it (cold read EJ, Nov 27).
            It still takes a tap, to say what it needs. */}
        <button type="submit" className={value === undefined ? 'primary step-next waiting' : 'primary step-next'}>
          {label}
        </button>
      </form>
      {how && (
        <div className={howGoing ? 'how-sheet closing' : 'how-sheet'} role="dialog" aria-modal="true" aria-labelledby="how-title" onClick={shutHow}>
          <div className="how-panel" onClick={(e) => e.stopPropagation()}>
            {form !== 'menswear' && <HowClip id={id} />}
            {/* Whether a friend holds the tape lives here, not beside How to do it: it is set once and holds for every
                step, and the steps below are worded for whoever measures (Cat, Nov 30: "Can't it be within how to do
                it?"). */}
            {onFriend && (
              <label className="how-friend">
                <input type="checkbox" role="switch" checked={!!friend} onChange={() => onFriend(!friend)} />
                <span>A friend is measuring me</span>
              </label>
            )}
            <p id="how-title" className="eyebrow">
              How to measure {helper ? 'their' : 'your'} {(titleOf(id, false, form).replace(/^Your /, '') || fieldLabel).toLowerCase()}
            </p>
            <ol>
              {stepsOf(id, helper, form).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="eyebrow how-mistakes-title">Common mistakes</p>
            <ul className="how-mistakes">
              {mistakesOf(id, helper, form).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            {!helper && seatedOf(id, form) && (
              <>
                <p className="eyebrow how-mistakes-title">Seated, or on your own</p>
                <p className="how-seated">{seatedOf(id, form)}</p>
              </>
            )}
            <button type="button" className="primary how-got" autoFocus onClick={shutHow}>
              Got it
            </button>
          </div>
        </div>
      )}
      {whoWindow}
    </Shell>
  );
}

/** A number out of range on a list: still shown, so you can see what was typed, with Check beside it in the ink of an
 *  error, not the champagne of Add (cold read of release EH, Nov 25: "Check" with no number looked just like "Add"). */
export function WrongValue({ value }: { value: string }) {
  return (
    <span className="wrong-value">
      {value} <em>Check</em>
    </span>
  );
}
