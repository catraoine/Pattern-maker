import { Children, createContext, CSSProperties, ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { Mode } from '../mode';
import { TESTING_WHY } from '../launch';
import type { Garment } from '../measurements';
import { canGoBack, goBack, usePageHistory } from '../nav';
import type { Flat } from '../engine/flat';
import { InfoButton } from './InfoPage';
import { ShownView } from './PreviewSwitch';
import { EnlargeSketch, useEnlarged } from './EnlargeSketch';
import { placeHandedBack, placeTaken } from './stylePlace';
import { Envelope } from './Envelope';
import { GarmentFabric } from './FabricFill';
import { ExampleTag, GarmentDrop, LookName, TesterLook } from './GarmentSwitch';
import { LengthAsk, LengthBox, TypeLength, UnitNow } from './LengthEntry';
import { ModeLink } from './ModeLink';
import { PhotoEntry } from './PhotoEntry';
import { Title } from './Title';
import type { Undo } from './useUndo';
import { OpenDetail } from './FabricHeadsUp';
import { SaveSlot } from './StyleSummary';
import type { MyFabric } from '../engine/fabrics';
import { cameFromPrint, forgetPrint, returnToFabric } from './printReturn';
import { RoomLight } from './RoomLight';

/** Whether the style window has lit up yet in this visit. */
let litOnce = false;

// Every style screen, laid out as Cat's B Pinned Sketch with a Looks tab (2026-10-18): the sketch stays
// pinned at the top, a row of tabs sits under it, and only one tab's choices show at a time, so choosing
// never means scrolling away from the drawing. The summary is its own Review page before Print, and the
// pro tools live together in one Pro tab, so switching them on shows that one tab appear.
// On a computer it is Cat's D1 Drafting Table (2026-10-18): the tabs run down the left, the sketch fills the
// middle, and the choices sit on the right above the summary with Print, so there's no separate Review page.
// Cat's D The Journey (2026-10-24) walks it as a fitting: the tabs are numbered steps with Next at the end of
// each, Looks is a link by the title rather than a step, and inside a step one question is open at a time, the
// rest folded to a line with their pick. Picking a choice opens the next question.

/** The tab showing now. Groups and panels outside it are hidden, not removed, so the tab row can list them. */
const ActiveTab = createContext<string | undefined>(undefined);

/** The fabric to see the sketch in. */
export const FABRIC = 'Fabric';
/** The tools the simple view tucks away: always the last tab. */
export const PRO = 'Pro';

/** A tab to open the next time a style screen opens, such as Fabric from the print screen's "Change fabric". */
let nextTab: string | undefined;
export const openTabNext = (tab: string) => {
  nextTab = tab;
};
/** Whether this browser has been shown how styling works, before Style's first question. */
const INTRO_KEY = 'maison-trace-style-intro';
const introSeen = () => {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return true;
  }
};

/** Three details the garment really has, for How styling works. */
function introDetails(name: string): string {
  if (/skirt/.test(name)) return 'the fit, the length and the waist';
  if (/trouser|short|jumpsuit/.test(name)) return 'the fit, the leg and the waist';
  // Lingerie and swimwear: no sleeves to talk about (code review, Nov 22).
  if (/bra|brief|bodysuit|swimsuit|slip|knicker|thong|cami/.test(name)) return 'the fit, the shape and the straps';
  // A vest has no sleeves either; coats and jackets do.
  if (/vest|waistcoat|gilet/.test(name)) return 'the fit, the length and the front';
  return 'the fit, the neckline and the sleeves';
}

/** How styling works, the first time Style's questions open, then never again (Cat's A, Nov 14: "it should be very
 *  clear"). One line a step, in the order they happen, with no numbers (Cat). A cream card over the styling window, like
 *  the house's other notes, not a black page of its own; Start styling fades it away into the window behind (Cat, Dec 10). */
function StyleIntro({ name, onStart }: { name: string; onStart: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const start = () => {
    if (leaving) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return onStart();
    setLeaving(true);
    timer.current = setTimeout(onStart, 450);
  };
  // Each step opens with its words in bold, so the four read at a glance (Cat, Nov 14).
  // Only words that are on the screens themselves, and details this garment has (clarity review A3, Nov 22: it named a
  // "styling window" and "option cards", and offered necklines and sleeves on a skirt).
  const steps: [string, string][] = [
    ['Each step', ` covers one detail of your ${name}, such as ${introDetails(name)}.`],
    ['Tap a choice', ' to pick it. The drawing changes to show it.'],
    ['Happy', ' with what is picked? Tap Next to keep it and move on.'],
    ['To go back', ' a step, tap ‹.'],
  ];
  return (
    <div className={leaving ? 'style-intro room-note leaving' : 'style-intro room-note'}>
      <div className="room-note-card style-intro-card" role="dialog" aria-modal="true" aria-labelledby="style-intro-title">
        <h2 id="style-intro-title">
          <span className="eyebrow">Style your {name}</span>
          How styling works
        </h2>
        <p className="style-intro-lead">The next screens take you through styling your {name}, one choice at a time.</p>
        <ul className="style-intro-steps">
          {steps.map(([lead, rest]) => (
            <li key={lead}>
              <strong>{lead}</strong>
              {rest}
            </li>
          ))}
        </ul>
        <button type="button" className="primary style-intro-go" autoFocus onClick={start}>
          Start styling <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}

/** A collection look just made opens on itself, ready to print, rather than on the first of many questions (Cat, Nov 14:
 *  testers took the questions for steps they had to answer, and feared changing the look they were asked to sew). */
let lookNext = false;
export const openLookNext = (open = true) => {
  lookNext = open;
};
/** The step last open on a garment's style screen, so coming back to it (from Review, Print or anywhere) opens there.
 *  Kept past the tab too: Carry on after leaving partway through styling landed on Your look, four taps from the step
 *  that was open (FQ walk, Dec 9). `editing` says the questions were open, not Your look. */
type Place = { name: string; tab: string; q?: string; editing?: boolean };
// Under the app's own prefix, so a ?fresh link or Delete everything clears it with the rest.
const PLACE_KEY = 'pattern-maker:style-place';
let leftOn: Place | undefined = (() => {
  try {
    return (JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as Place | null) ?? undefined;
  } catch {
    return undefined;
  }
})();
const storePlace = (p: Place | undefined) => {
  leftOn = p;
  try {
    if (p) localStorage.setItem(PLACE_KEY, JSON.stringify(p));
    else localStorage.removeItem(PLACE_KEY);
  } catch {
    // Storage off: the place is kept for this visit only.
  }
};
/** A new start forgets where the last piece's styling was left. */
export const forgetStylePlace = () => storePlace(undefined);
/** Carry on into a collection look: it opens on Your look, unless the questions were open when it was left. */
let carrying = false;
export const carryOnStyle = () => {
  carrying = true;
};


// The choices sit on a few tabs (Cat, 2026-10-18), so the whole row fits on a phone and the tailor's words
// (darts, structure) sit beside the plain ones they belong to. A group not listed keeps a tab of its own.
export const SHAPE = 'Shape';
const NECK = 'Neck & sleeves';
const LENGTH = 'Length & hem';
const DETAILS = 'Details';
// One order of steps for every garment (Cat, 2026-10-31): Shape, Neck & sleeves, Length & hem, Details, then any
// step of a garment's own, Fabric, and the pro tools last. A garment skips the steps it has no questions for.
const ORDER = [SHAPE, NECK, LENGTH, DETAILS];
const rank = (t: string) => (t === PRO ? 7 : t === FABRIC ? 6 : ORDER.includes(t) ? ORDER.indexOf(t) : 5);
const SECTIONS: Record<string, string> = {
  Fit: SHAPE,
  Silhouette: SHAPE,
  Darts: SHAPE,
  'Bust dart from': SHAPE,
  Shaping: SHAPE,
  'Princess seams': SHAPE,
  Structure: SHAPE,
  'Waist height': SHAPE,
  Leg: SHAPE,
  // The knit's stretch is about the fabric, so it opens the Fabric step, not Shape (Cat, 2026-10-31).
  'Your knit’s stretch': FABRIC,
  Neckline: NECK,
  Neck: NECK,
  Collar: NECK,
  // A jacket's or vest's lapels with its collar, as on a phone: on a step of their own they came after Details on a
  // laptop (FN walk, Dec 8).
  Lapels: NECK,
  Back: NECK,
  Sleeves: NECK,
  'Sleeve shape': NECK,
  'Sleeve cut': NECK,
  // A jacket's or coat's Sleeve width with its sleeves: on a step of its own it came after Lapels (release walk FF).
  'Sleeve width': NECK,
  Cuffs: NECK,
  'Shoulder pads': NECK,
  Shoulder: NECK,
  Length: LENGTH,
  Hem: LENGTH,
  Slit: LENGTH,
  Peplum: LENGTH,
  // On a peplum top the length step moves the peplum's seam, so it is named for that (Cat applied, Nov 24).
  'Peplum seam': LENGTH,
  // The jacket's rib bands sit with its length and hem, not on a step of their own (Cat, 2026-10-31).
  'Hem and cuffs': LENGTH,
  'Below the hip': LENGTH,
  Waist: DETAILS,
  Pockets: DETAILS,
  'Chest pocket': DETAILS,
  'Back pockets': DETAILS,
  Belt: DETAILS,
  Fullness: DETAILS,
  Opening: DETAILS,
  Front: DETAILS,
  'Back vent': DETAILS,
};
/** A garment's own grouping on top of the usual one, such as the dress's skirt choices on one Skirt tab. */
const Sections = createContext<Record<string, string>>({});

/**
 * Which question is open on each step (Cat's D, 2026-10-24), and a way to open one. Steady, when set, holds the
 * open question still after a pick instead of moving on to the next (the click-throughs, which pick and check).
 */
/** Whether the step that sets the length is open (or there are no steps at all, as on a plain page): the named
 *  lengths sit beside the drawing there, where the Length buttons were before the hem dot replaced them (Cat's L1,
 *  2026-10-24). On every other step the drawing is framed close to the garment (Cat's D5, 2026-10-26). */
export function useLengthStep(): boolean {
  const active = useContext(ActiveTab);
  const own = useContext(Sections);
  return active === undefined || active === (own.Length ?? SECTIONS.Length);
}

/** Whether the first step is open (or there are no steps): set for the drawing, where a note about the measurements sits. */
const FirstStep = createContext(true);
/** Shown on the first step only. A note about the measurements (the front length looks short) stood over every one of the
 *  top's 17 steps and pushed the choices behind the Next bar on an iPhone (EH walk, Cat's call, Nov 25). */
export function OnFirstStep({ children }: { children: ReactNode }) {
  return useContext(FirstStep) ? <>{children}</> : null;
}

// Opening a question folds the one above it, which pulled the tapped line up the page by as much as the closed answer
// was tall (100 to 550 px on a computer: jumpiness sweep, Nov 29). The page scrolls by the same amount where it can,
// so the line the eye is on stays where it was. Near the top of the page there is no room to scroll, so what is left
// glides up into the closed answer's place instead of snapping there.
const keepPlace = (el: Element | null | undefined, change: () => void) => {
  const row = el?.closest('fieldset.group');
  const all = row?.parentElement ? [...row.parentElement.children] : [];
  const tops = all.map((c) => c.getBoundingClientRect().top);
  const before = el?.getBoundingClientRect().top;
  flushSync(change);
  if (!el || before === undefined) return;
  const dy = el.getBoundingClientRect().top - before;
  if (Math.abs(dy) < 1) return;
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  if (box) box.scrollTop += dy;
  else window.scrollBy(0, dy);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  all.forEach((c, i) => {
    const moved = c.getBoundingClientRect().top - tops[i];
    if (Math.abs(moved) >= 1 && c instanceof HTMLElement && !c.hidden) c.animate([{ transform: `translateY(${-moved}px)` }, { transform: 'none' }], { duration: 250, easing: 'ease-out' });
  });
};

const Fold = createContext<{ open: Record<string, string>; kept: Record<string, string[]>; set: (tab: string, label: string, keep?: string[]) => void; steady: boolean; one?: boolean } | undefined>(undefined);

/** Set by the click-throughs, so a pick doesn't fold its question away while a test is still checking it. */
const STEADY = 'maison-trace-steady';
const steadyNow = () => {
  try {
    return localStorage.getItem(STEADY) === '1';
  } catch {
    return false;
  }
};

/**
 * A group of choices, shown on its section's tab with the others there, or on `tab` (the Pro tab). Alone on a
 * tab of its own, the legend repeats the tab's name, so it is only read out, not shown. On a shared step only one
 * group is open at a time; the others fold to their name and their pick, and a tap on that line opens it.
 */
/** `shaped` names the choice a dragged or drawn value tunes (an oversized top given its own ease): no chip is pressed
 *  then, since tapping one would let go of the hand-shaped value, but the folded line still says what the piece is. */
export function Group({ label, tab, children, className, shaped }: { label: string; tab?: string; children: ReactNode; className?: string; shaped?: string }) {
  const active = useContext(ActiveTab);
  const own = useContext(Sections);
  const fold = useContext(Fold);
  const section = own[label] ?? SECTIONS[label];
  const t = tab ?? section ?? label;
  const solo = !tab && !section;
  const ref = useRef<HTMLFieldSetElement>(null);
  const [pick, setPick] = useState('');
  // Whether any choice here carries an In testing tag, so the question can say once what that means (clarity review A1,
  // Nov 22: three cold readers took the tag for a note we'd left for ourselves).
  const [testing, setTesting] = useState<false | 'picked' | 'other'>(false);
  // The picked choice's name, for the folded line: a picked chip, or any pressed button when there are none.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the page after every render; the check stops a loop
  useLayoutEffect(() => {
    const el = ref.current;
    const text = (el ? pickIn(el) : '') || (shaped ?? '');
    if (text !== pick) setPick(text);
    // Only this question's own tags: a question folded inside it says its own line.
    const tags = el ? [...el.querySelectorAll(':scope > .fold-body .testing-tag')].filter((tag) => tag.closest('fieldset') === el) : [];
    // 'picked' when the look's own choice carries the tag; 'other' when only a choice it didn't make does.
    const tagged = !tags.length ? false : tags.some((tag) => tag.closest('[aria-pressed="true"]')) ? 'picked' : 'other';
    if (tagged !== testing) setTesting(tagged);
  });
  const folds = !!fold && !solo && t !== PRO;
  const open = !folds || fold.open[t] === label || !!fold.kept[t]?.includes(label);
  const look = useContext(LookName);
  // A pick opens the next question on the step, after a beat to see it land on the drawing.
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // The questions open above this one on the step, to keep open as this one opens (computer only; a phone shows one).
  const openAbove = () => {
    if (!fold || fold.one) return [];
    const all = [...(ref.current?.parentElement?.querySelectorAll<HTMLFieldSetElement>(`fieldset.group.fold[data-tab="${t}"]`) ?? [])];
    return all.slice(0, all.indexOf(ref.current!)).filter((f) => f.classList.contains('open')).map((f) => f.dataset.label!);
  };
  const onPick = (e: React.MouseEvent) => {
    // One question at a time on a phone (Cat's K, 2026-11-08): a pick stays put, and the bar's Next moves on.
    if (!folds || fold.steady || fold.one || !(e.target as HTMLElement).closest('.chips button')) return;
    const all = [...(ref.current?.parentElement?.querySelectorAll<HTMLFieldSetElement>(`fieldset.group[data-tab="${t}"]`) ?? [])];
    const next = all[all.indexOf(ref.current!) + 1];
    window.clearTimeout(timer.current);
    // A pick made from the keyboard (or a screen reader) carries the focus on to the next question, which opens
    // folded to the chip the focus was on; otherwise the focus would fall back to the top of the page.
    const keys = e.detail === 0;
    if (next)
      timer.current = window.setTimeout(() => {
        keepPlace(next.querySelector('.fold-head'), () => fold.set(t, next.dataset.label!, [...openAbove(), label]));
        if (keys) requestAnimationFrame(() => next.querySelector<HTMLElement>('.fold-head')?.focus());
      }, 700);
  };
  return (
    <fieldset
      ref={ref}
      className={['group', solo ? 'solo' : '', folds ? (open ? 'fold open' : 'fold') : '', className].filter(Boolean).join(' ')}
      data-tab={t}
      data-label={label}
      // The hand-shaped value's words, so the phone's list of every choice says the same (a typed peplum length showed
      // blank there: cold read EE, Nov 24). Straight from the prop: `pick` lands a render later, after the list has read.
      data-pick={shaped || undefined}
      aria-label={label}
      hidden={active !== t}
      onClick={folds ? onPick : undefined}
    >
      <legend>
        {folds ? (
          <button type="button" className="fold-head" aria-expanded={open} onClick={(e) => keepPlace(e.currentTarget, () => fold.set(t, label, openAbove()))}>
            <span className="fold-name">{label}</span>
            {/* Shown, not read out: the picked choice says so itself, and the line's name stays the question's. */}
            {pick && (
              <span className="fold-pick" aria-hidden="true">
                {pick}
              </span>
            )}
          </button>
        ) : (
          label
        )}
      </legend>
      <div className="fold-body" hidden={!open}>
        {children}
        {/* On a collection look its In testing tags are the point: it is what the fit testers are sewing now, and the
            general line read as a warning about the tester's own piece (pretend tester EF walk, Nov 24). */}
        {/* Only when the look's own choice is tagged: under a tag on Oversized alone, "the Ice Peplum Top is what our
            fit testers are sewing now" read as if the whole top were in testing (cold read EJ, Nov 27). */}
        {/* The line's star drawn like the choices' stars, in champagne, so the key and what it explains read as a pair (ER
            walk, Nov 29: the star was a tiny grey asterisk, easy to miss). */}
        {testing && (
          <p className="testing-why">
            <span className="testing-star" aria-hidden="true">
              *
            </span>{' '}
            {(look && testing === 'picked' ? `* In testing: the ${look} is what our fit testers are sewing now.` : TESTING_WHY).slice(2)}
          </p>
        )}
      </div>
    </fieldset>
  );
}

/** The drawing's top-left corner, where its tools stand stacked in square frames: Enlarge, then Draw (Cat, 2026-10-29). */
const Corner = createContext<HTMLElement | null>(null);
/** The drawing's bottom-right corner, where Draw stands on its own (Cat, Nov 29: "Draw should be moved bottom right"). */
const LowCorner = createContext<HTMLElement | null>(null);

/** Puts the garment's style back to how it started, measurements untouched: given by the app around the style screens. */
/** Puts the garment's choices back to how they started, and hands back a way to undo that. */
export const StartOver = createContext<(() => () => void) | undefined>(undefined);

/** "Back to the original style", a quiet link on Review (journey review, Nov 10: testers had to go back to the start to
 *  reset). One tap asks first, since it takes away every pick. */
function StartOverLink() {
  const startOver = useContext(StartOver);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<() => void>();
  if (done)
    return (
      <p className="small muted start-over" role="status">
        Back to the original style.{' '}
        <button
          type="button"
          className="link quiet"
          onClick={() => {
            done();
            setDone(undefined);
          }}
        >
          Undo
        </button>
      </p>
    );
  // Offered only once something has changed (clarity review A6, Nov 22): the app hands no startOver before then.
  if (!startOver) return null;
  return asking ? (
    <div className="start-over" role="group" aria-label="Back to the original style">
      <p className="small">Put every style choice back to how it started? Your measurements stay.</p>
      <p className="review-edits">
        <button
          type="button"
          className="later"
          onClick={() => {
            const undo = startOver();
            setAsking(false);
            setDone(() => undo);
          }}
        >
          Yes, start over
        </button>
        <button type="button" className="later" onClick={() => setAsking(false)}>
          Keep my choices
        </button>
      </p>
    </div>
  ) : (
    <p className="small start-over">
      <button type="button" className="link quiet" onClick={() => setAsking(true)}>
        Back to the original style
      </button>
    </p>
  );
}

/** A tool for the drawing, such as Draw on your form: stood in the drawing's corner, or in place where there is none.
 *  `low` stands it in the bottom-right corner instead, as Draw is. */
export function InCorner({ children, low }: { children: ReactNode; low?: boolean }) {
  const top = useContext(Corner);
  const bottom = useContext(LowCorner);
  const corner = low ? bottom : top;
  return corner ? createPortal(children, corner) : <>{children}</>;
}

/** Undo and Redo inside the enlarged drawing, under it: enlarged, the step's own Undo is covered, so a hem dragged too
 *  far there couldn't be taken back (Cat, Nov 12: "we need an undo button here"). Named words, as Draw on your form has. */
function BigUndo({ undo, host }: { undo: Undo; host: HTMLElement | null }) {
  const big = useEnlarged();
  const card = host?.closest<HTMLElement>('section[aria-label="Preview"]');
  if (!big || !card) return null;
  return createPortal(
    <div className="form-undo big-undo">
      <button type="button" onClick={undo.undo} disabled={!undo.canUndo} aria-label="Undo the last change">
        ↶ Undo
      </button>
      <button type="button" onClick={undo.redo} disabled={!undo.canRedo} aria-label="Redo the change you undid">
        ↷ Redo
      </button>
    </div>,
    card,
  );
}

/**
 * The picked choice's name in a question: a picked chip, or any pressed button when there are none.
 * A length set on a slider between the named ones presses no chip, so it reads as the slider's cm.
 */
function pickIn(el: HTMLElement): string {
  const on = el.querySelector<HTMLElement>('.chips [aria-pressed="true"]') ?? el.querySelector<HTMLElement>('[aria-pressed="true"]');
  // The chip's own name, without an In testing tag inside it ("Boxy", not "BoxyIn testing").
  if (on) return [...on.childNodes].map((n) => (n instanceof HTMLElement && n.classList.contains('testing-tag') ? '' : n.textContent)).join('').replace(/\s+/g, ' ').trim();
  const slider = el.querySelector<HTMLInputElement>('input[type="range"][aria-label*="in cm"]');
  return slider ? `${slider.value} cm` : '';
}

/** Tailor's words the list of steps leaves to the step itself, so its picks name what changes the look. */
const TAG_SKIP = ['Darts', 'Structure', 'Bust dart from', 'Princess seams', 'Shaping'];

/** Anything else that belongs on one tab, such as the inside finish on the Pro tab. */
export function TabPanel({ tab, children }: { tab: string; children: ReactNode }) {
  const active = useContext(ActiveTab);
  return (
    <div className="tab-part" data-tab={tab} hidden={active !== tab}>
      {children}
    </div>
  );
}

/** The computer layout's width: the same as the min-width in styles.css. */
const WIDE = '(min-width: 1100px)';

/** Whether the screen is wide enough for the computer layout, kept up to date as the window resizes. */
export function useWide() {
  return useMedia(WIDE);
}

/** A tablet's screen (an iPad upright, or a mini on its side): too narrow for the computer layout, too big for the
 *  phone's single column. A phone on its side is under 700px tall, so it keeps the phone layout. */
const TABLET = '(min-width: 700px) and (max-width: 1099px) and (min-height: 700px)';

/** Whether the screen is a tablet's, as in TABLET. */
export function useTablet() {
  return useMedia(TABLET);
}


/** Whether the screen is a phone's width, where the picks are in the list of steps. */
export function useNarrow() {
  return useMedia('(max-width: 760px)');
}

/** Whether a media query matches, kept up to date as the window turns or resizes. */
export function useMedia(q: string) {
  const query = () => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches;
  const [wide, setWide] = useState(query);
  useEffect(() => {
    const list = window.matchMedia?.(q);
    if (!list) return;
    const change = () => setWide(list.matches);
    list.addEventListener('change', change);
    return () => list.removeEventListener('change', change);
  }, [q]);
  return wide;
}

/** Whether a swipe that starts here should scroll something sideways rather than change the tab. */
function scrollsSideways(el: EventTarget | null, stop: HTMLElement) {
  for (let n = el as HTMLElement | null; n && n !== stop; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 2) return true;
  return false;
}

interface Props {
  /** The three parts every style screen draws: its choices, its preview and its summary. */
  children: ReactNode;
  /** "your skirt", under the screen's title. */
  label: string;
  /** The garment as chosen so far: "Knee A-line skirt". */
  name: string;
  /** Which garment (kept for the screens that pass it; the "In testing" note is on the list of what to make). */
  garment?: Garment;
  /** Fabric needed, when the pattern is drafted (shown on the Fabric step's card now, not in the bar). */
  metres?: number;
  /** Fabric width the metres are for. */
  width?: number;
  ready: boolean;
  onChooseGarment: () => void;
  /** Start from a photo, from the name's drop-down, and the photo this garment was matched to. */
  onPhoto?: () => void;
  photo?: string;
  /** The skirt's own "Matched to your photo" card, which also undoes the matched shape; others show `photo`. */
  matched?: ReactNode;
  mode: Mode;
  onMode?: (m: Mode) => void;
  /** Edit measurements, on the Review page. */
  onEditMeasurements?: () => void;
  /** Why the pattern can't be drafted, if it can't: said on the Review page too, above a way back to the measurements. */
  error?: string;
  /** Which tab a choice goes on, where this garment groups them its own way. */
  sections?: Record<string, string>;
  /** Undo and Redo, only in the enlarged drawing, where the hem is dragged: on the questions a pick is taken back by
   *  picking again (Cat, Nov 14: "I think we overdid it with undo redo, I think that's more for draw and drag tools"). */
  undo?: Undo;
  /** The garment's technical flat: the Review page shows it as the pattern's envelope (R1, 2026-10-24). */
  flat?: Flat;
  /** Print my pattern, hoisted above the folded numbers on Review and on the computer's side. */
  onPrint?: () => void;
  /** The finished measurements and ease, open above Print rather than folded (F1, 2026-10-28). */
  finished?: ReactNode;
  /** The picked fabric (its card beside the form was taken out, Cat Nov 8; the fabric shows on the form). */
  fabric?: MyFabric;
}

const NO_SECTIONS: Record<string, string> = {};

/** One question on a phone's screen: its step, its name, and its pick for the list of questions. */
interface Question {
  tab: string;
  label: string;
  pick: string;
}

/** Where a question falls on a phone, one question per screen (the Style choices index, Cat's K, Nov 8). */
const STEP_RANK: Record<string, number> = {
  Shape: 0,
  Fit: 0,
  Leg: 0,
  Rise: 0,
  'Neck & sleeves': 1,
  Neckline: 1,
  Sleeves: 1,
  Shoulder: 1,
  Lapels: 1,
  'Length & hem': 2,
  Hem: 2,
  'Below the waist': 2,
  Details: 3,
  Waist: 3,
  Opening: 3,
  Pockets: 3,
  'Back pockets': 3,
  'Front pleats': 3,
  'Belt loops': 3,
  Fabric: 5,
};
/** Questions that move off their step: Structure and the dress's pockets and belt are details. */
const QUESTION_RANK: Record<string, number> = { Structure: 4, Pockets: 3, Belt: 3 };
/** Round the neck first, then the collar and its lapels, the back, and the sleeves. */
const NECK_ORDER = ['Neckline', 'Collar', 'Lapels', 'Back', 'Sleeves', 'Shoulder pads', 'Shoulder'];
function questionRank(q: Question): [number, number] {
  const at = QUESTION_RANK[q.label] ?? STEP_RANK[q.tab] ?? 3.5;
  const sub = at === 1 ? NECK_ORDER.indexOf(q.label) : -1;
  return [at, sub < 0 ? 0 : sub];
}

/** Past this many letters ("your trousers"), the garment's name and the example note don't share a phone's line. */
const LONG_NAME = 13;

export function StyleLayout({ children, label, name, ready, onChooseGarment, onPhoto, photo, matched, mode, onMode, onEditMeasurements, error, sections = NO_SECTIONS, undo, flat, fabric, onPrint, finished }: Props) {
  const [options, preview, summary] = Children.toArray(children);
  const [page, setPage] = usePageHistory<'edit' | 'review'>(() => 'edit', (s) => s === 'edit' || s === 'review');
  // Read here and cleared once mounted: React may run this twice, and the second run must see it too.
  // Back from the drawing tool, the place left is taken even when the drawing changed the garment's name.
  const [back] = useState(placeHandedBack);
  const mine = leftOn && (back || leftOn.name === name);
  const [active, setActive] = useState<string | undefined>(() => nextTab ?? (mine ? leftOn!.tab : undefined));
  // Opened from Cut it's Choose fabric: the way on goes straight back to Sew, on its fabric (Cat, Nov 21).
  const [fromPrint] = useState(cameFromPrint);
  useEffect(() => {
    nextTab = undefined;
    forgetPrint();
    placeTaken();
  }, []);
  // Only the Back to Sew buttons take that way back: a "Print my pattern" still goes to Print.
  const toPrint = onPrint && fromPrint ? () => {
    returnToFabric();
    onPrint();
  } : onPrint;
  // A look just made goes on to its Review as a page of its own, before anything is painted: the questions stay behind it,
  // so Change a detail (or Back) returns to them, and the screen's own entry keeps the questions for a garment switched in place.
  const lookReview = () => {
    lookNext = false;
    // The questions' own entry is marked first, so going back to it opens them.
    if (window.history.state) window.history.replaceState({ ...window.history.state, sub: 'edit' }, '');
    setPage('review');
  };
  // Not when Print's Change fabric opened Style: that's one quick change, so Fabric opens straight away, without an intro
  // about fits and necklines in between (DY pretend-tester walk, Nov 21). It still shows on the next ordinary visit.
  const [intro, setIntro] = useState(() => !fromPrint && !introSeen());
  const [tabs, setTabs] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  // The first time Style opens in a visit, its picture window lights up from black to chalk (Cat, Nov 11), easing the
  // black of measuring into the chalk the garment sits on. Once only, and never with reduced motion (the CSS skips it).
  useEffect(() => {
    if (litOnce) return;
    litOnce = true;
    root.current?.classList.add('lights-up');
  }, []);
  const panel = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number; sideways: boolean }>();
  const wide = useWide();
  const exampleTag = useContext(ExampleTag);
  const testerLook = useContext(TesterLook);
  const unit = useContext(UnitNow);
  // A length typed instead of dragged: the drawing's length label opens the box under it (testers, Nov 17).
  const [asking, setAsking] = useState<LengthAsk>();
  // What the drawing's length label sets and says ("Dress length", "Mini, 40.9 cm"), while it has one.
  const [lengthLabel, setLengthLabel] = useState<{ name: string; words: string }>();
  const lengthOn = !!lengthLabel;
  // The hint shows while the drawing has a length label to tap; the drawing redraws itself, so it is watched. Watched
  // afresh each time the edit page is drawn: a look opens on its Review page, so the first watch found no page to watch
  // and the hint never showed on any tester piece (DQ walk, Nov 20).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const look = () => {
      const b = el.querySelector<HTMLElement>('.len-type');
      const said = b?.getAttribute('aria-label')?.replace(/^Type the /, '') ?? '';
      const name = said.charAt(0).toUpperCase() + said.slice(1);
      const words = b?.textContent?.replace(/^↕\s*/, '').trim() ?? '';
      setLengthLabel((was) => (!b ? undefined : was?.name === name && was.words === words ? was : { name, words }));
    };
    look();
    const watch = new MutationObserver(look);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [page, intro]);
  const look = useContext(LookName);
  // An unchanged collection look opens on itself too when How styling works would come first: after a reload partway
  // through its measurements, or from Style in the top bar, the intro read as restyling from scratch, though the look was
  // set (pretend tester EJ walk, Nov 27). The intro still shows the first time Change a detail opens the questions.
  useLayoutEffect(() => {
    const leftEditing = carrying && mine && leftOn!.editing;
    if (lookNext || (look && intro) || (carrying && look && !leftEditing)) lookReview();
    carrying = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on opening
  }, []);
  // The open question on each step. Every question starts folded (Cat, 2026-11-06: the first one stood open, so
  // See the choices didn't show the whole list); a tap on one opens it.
  // The question open on that step too (Cat's K, Nov 8: on a phone each question is its own screen).
  const [folds, setFolds] = useState<Record<string, string>>(() => (!nextTab && mine && leftOn!.q ? { [leftOn!.tab]: leftOn!.q } : {}));
  useEffect(() => {
    if (active) storePlace({ name, tab: active, q: folds[active], editing: page === 'edit' });
  }, [name, active, folds, page]);
  const [steady] = useState(steadyNow);
  // On a computer a question opened below an open one leaves that one open (kept): shut, it pulled the question clicked
  // up from under the pointer by as much as its answer was tall, 100 to 420 px (pretend tester walk EQ, Nov 29).
  const [kept, setKept] = useState<Record<string, string[]>>({});
  const fold = {
    open: folds,
    kept,
    set: (t: string, l: string, keep: string[] = []) => {
      setFolds((f) => (f[t] === l ? f : { ...f, [t]: l }));
      setKept((k) => (!k[t]?.length && !keep.length ? k : { ...k, [t]: keep }));
    },
    steady,
    one: !wide,
  };

  // The tab row lists every tab something on the page belongs to, in the order they're drawn: Looks first,
  // the choices, Fabric, then Pro. Switching the pro tools on opens the Pro tab, so the change is seen.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the page after every render; the checks stop a loop
  useLayoutEffect(() => {
    if (page !== 'edit' || !panel.current) return;
    const found: string[] = [];
    panel.current.querySelectorAll<HTMLElement>('[data-tab]').forEach((el) => {
      const t = el.dataset.tab!;
      if (!found.includes(t)) found.push(t);
    });
    const next = found.map((t, i) => [t, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([t]) => t);
    if (next.join('|') !== tabs.join('|')) {
      setTabs(next);
      if (tabs.length && !tabs.includes(PRO) && next.includes(PRO)) setActive(PRO);
    }
    if (!active || !next.includes(active)) setActive(next[0]);
  });

  // The sketch pins under the app's header, whatever height the header is, and follows it when the header changes
  // height on its own with no new render here: its words settling once their font had loaded left the computer's box a
  // few pixels off until the first view switch, so Front stood 1 to 3 px taller or shorter than Flat, All round and
  // Pattern (screen check, Dec 15). The header can be drawn anew, so the one watched is checked on every render.
  const watchedBar = useRef<{ bar: HTMLElement; watch: ResizeObserver } | undefined>(undefined);
  useLayoutEffect(() => {
    const bar = document.querySelector<HTMLElement>('.topbar');
    const pinTop = () => root.current?.style.setProperty('--pin-top', `${bar?.offsetHeight ?? 0}px`);
    pinTop();
    if (watchedBar.current?.bar === bar) return;
    watchedBar.current?.watch.disconnect();
    watchedBar.current = undefined;
    if (!bar || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(pinTop);
    // Its whole height, padding and border too, as offsetHeight reads it.
    watch.observe(bar, { box: 'border-box' });
    watchedBar.current = { bar, watch };
  });
  useEffect(
    () => () => {
      watchedBar.current?.watch.disconnect();
      watchedBar.current = undefined;
    },
    [],
  );

  // A preview too tall to leave room for the choices (the turning form with its notes) scrolls with the page instead.
  const pin = useRef<HTMLDivElement>(null);
  // Whether the tab strip is scrolled to its end: until it is, the right edge fades to say there is more.
  const strip = useRef<HTMLDivElement>(null);
  const chapter = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(false);
  // On a phone the list of steps opens from "Step 1 of 5".
  const [jump, setJump] = useState(false);
  // The length's row in that list, tapped: the list closes on the question you were on (named here), and the hint
  // points at the dot until you move on.
  const [pointAt, setPointAt] = useState<string>();
  // While the list of steps is open over the drawing, the page under it holds still: it went on scrolling under a
  // sliver of drawing at the top, which moved but offered nothing (Cat, Nov 22: "this top scroll that offers
  // nothing"). That sliver is veiled, and a tap on it closes the list.
  useEffect(() => {
    if (!jump || wide) return;
    document.documentElement.classList.add('steps-open');
    // Escape closes it, as it does a menu (EY walk, Dec 3).
    const shut = (e: KeyboardEvent) => e.key === 'Escape' && setJump(false);
    window.addEventListener('keydown', shut);
    return () => {
      document.documentElement.classList.remove('steps-open');
      window.removeEventListener('keydown', shut);
    };
  }, [jump, wide]);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const check = () => setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tabs.length]);
  const [tall, setTall] = useState(false);
  // The preview's drawing area, where the Enlarge button sits.
  const [host, setHost] = useState<HTMLElement | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the page after every render; the check stops a loop
  useLayoutEffect(() => {
    const el = pin.current?.querySelector<HTMLElement>('.preview') ?? null;
    if (el !== host) setHost(el);
  });
  useEffect(() => {
    const el = pin.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const preview = el.querySelector<HTMLElement>('.preview');
    const strip = el.querySelector<HTMLElement>('.row.between.wrap');
    const check = () => {
      setTall(el.offsetHeight > window.innerHeight * 0.66);
      // On a phone only the drawing and the tab strip stay pinned (the aesthetic review, 2026-10-21); the view
      // switches above them scroll away. The strip sits under the drawing, and anything brought into view in the
      // choices (by a finger, a key or a test) lands below both.
      const pv = preview?.offsetHeight ?? 0;
      root.current?.style.setProperty('--pv-h', `${pv}px`);
      root.current?.style.setProperty('--pin-h', `${Math.max(el.offsetHeight, pv + (strip?.offsetHeight ?? 0))}px`);
    };
    const watch = new ResizeObserver(check);
    watch.observe(el);
    if (preview) watch.observe(preview);
    if (strip) watch.observe(strip);
    return () => watch.disconnect();
  }, [page]);

  // Bring the open tab into the row's view, without scrolling the page. The computer's list shows every tab.
  useEffect(() => {
    if (wide) return;
    const tab = active && document.getElementById(`tab-${active}`);
    const row = tab && tab.parentElement;
    if (tab && row) row.scrollTo({ left: tab.offsetLeft - row.offsetLeft - row.clientWidth / 2 + tab.offsetWidth / 2, behavior: 'smooth' });
  }, [active, tabs, wide]);

  // A swipe across the choices to the next tab moves only sideways: once the finger is plainly going across,
  // the page holds still instead of drifting up and down with it (Cat, 2026-10-20). React's touch handlers
  // can't hold the page, so this one is added by hand.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const hold = (e: TouchEvent) => {
      const s = swipe.current;
      const p = e.touches[0];
      if (!s || s.sideways || !p || !e.cancelable) return;
      const dx = Math.abs(p.clientX - s.x);
      if (dx > 10 && dx > 2 * Math.abs(p.clientY - s.y)) e.preventDefault();
    };
    el.addEventListener('touchmove', hold, { passive: false });
    return () => el.removeEventListener('touchmove', hold);
  }, [page]);

  // The numbered steps: every tab but Pro (the pro tools, at the end).
  const steps = tabs.filter((t) => t !== PRO);
  const strip_ = tabs;
  // The way-on button's words: every step's sit stacked in one cell with only this one seen, so the button is as wide
  // as the longest and keeps its size and place from step to step (tester walk ER, Nov 29), while a long name still fits
  // on one line (FE walk, Dec 6: "Next: Sleeve fullness" took two lines in 256 px). The › is kept to the last word.
  const goWords = (shown: string) => (
    <span className="step-go-words">
      {[...steps.slice(1).map((t) => `Next: ${t}`), fromPrint ? 'Back to Sew' : 'Print my pattern'].map((w) => (
        <span key={w} aria-hidden={w !== shown || undefined} className={w === shown ? undefined : 'step-go-ghost'}>
          {w}{'\u00a0'}›
        </span>
      ))}
    </span>
  );
  const choose = (t: string) => {
    setActive(t);
    setJump(false);
  };
  const scrollBehavior = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  // Next and back open the new step as the page first opens (Cat's N3, 2026-11-06): the page back at the top, the
  // drawing full size, the step's name, and "See the choices" in the bar.
  // On a computer too: left where the last step's end was, the new step opened part way down its first question,
  // with its name off the top (tester walk ER, Nov 29). There the page turns at once, in the same frame as the step,
  // since the whole column changes anyway and a long glide up over it read as a jump.
  const goStep = (t: string) => {
    choose(t);
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: wide ? 'instant' : scrollBehavior() });
  };
  // On a phone the step's name ends the screen, not the top of its first question peeking in under it (Cat,
  // 2026-11-06): a space under the name reaches down to the bar at the bottom, so the first question starts just out
  // of sight. Until the page has been pulled up to the end of the step's choices, the bar's button says "See the
  // choices" and scrolls right to the end; there it turns into Next (Cat's N3, and Cat 2026-11-06 live: it turned
  // into Next as soon as the page moved, and stayed so back at the top). It follows where the page is, so back up
  // at the step's name it asks to choose again.
  const more = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const seenStep = wide || inView;
  useLayoutEffect(() => {
    const b = more.current;
    if (!b) return;
    const bar = () => document.querySelector<HTMLElement>('.style-bar');
    // Measured with the page at the top, as it opens.
    const fit = () => {
      // The bar's height, for the list of steps, which opens just above it.
      document.documentElement.style.setProperty('--style-bar-h', `${bar()?.offsetHeight ?? 0}px`);
      if (window.scrollY > 1) return;
      b.style.minHeight = '';
      const room = window.innerHeight - (bar()?.offsetHeight ?? 0) - (b.getBoundingClientRect().top + window.scrollY);
      b.style.minHeight = `${Math.max(44, Math.ceil(room))}px`;
    };
    // At the end once the page is scrolled down as far as it goes (give or take a finger's slip). At the top it
    // never is: that's where the space under the step's name keeps the questions out of sight.
    const look = () => {
      fit();
      const end = document.documentElement.scrollHeight - window.innerHeight;
      setInView(window.scrollY >= 2 && window.scrollY >= end - 24);
    };
    look();
    window.addEventListener('resize', fit);
    window.addEventListener('scroll', look, { passive: true });
    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('scroll', look);
    };
  }, [active, wide, jump]);
  // Pulls the page up to the end of the step's choices. A drawing still settling can change the page's length as it
  // goes, so the browser is kept from holding its place on the page while it does, and
  // where it lands is checked again once the page has stopped, and taken on to the end if it fell short.
  // A touch, wheel or key of the person's own stops the chase, so a quick scroll back up isn't pulled down again.
  const chase = useRef(0);
  useEffect(() => {
    const stop = () => chase.current++;
    const on = ['touchstart', 'wheel', 'keydown'] as const;
    on.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => on.forEach((e) => window.removeEventListener(e, stop));
  }, []);
  const showChoices = (tries = 3, id = ++chase.current) => {
    const by = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const html = document.documentElement.style;
    if (id !== chase.current) {
      html.removeProperty('overflow-anchor');
      return;
    }
    if (by < 4 || !tries) {
      html.removeProperty('overflow-anchor');
      // At the end of the choices now (or as near as the page goes): the bar turns into Next.
      setInView(true);
      return;
    }
    html.setProperty('overflow-anchor', 'none');
    window.scrollTo({ top: window.scrollY + by, behavior: scrollBehavior() });
    let done = false;
    const again = () => {
      if (done) return;
      done = true;
      window.removeEventListener('scrollend', again);
      // A beat later, so the drawing has finished easing smaller.
      setTimeout(() => showChoices(tries - 1, id), 250);
    };
    window.addEventListener('scrollend', again);
    setTimeout(again, 900);
  };
  const step = (by: number) => {
    if (!wide && qAt >= 0) return goQ(qAt + by);
    const i = strip_.indexOf(active ?? '');
    const to = strip_[i + by];
    if (to) choose(to);
  };
  const at = steps.indexOf(active ?? '');
  // The drawing's corner for its tools, made inside the drawing's area.
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const [lowCorner, setLowCorner] = useState<HTMLElement | null>(null);
  // The window's i opens the page for the view it shows (Cat, Nov 21: "specific to the tools on the style window the
  // user is on"; Nov 30: one i per window in place of Demo): Front and Flat, styling; All round and Pattern, their own.
  const [shown, setShown] = useState<string>();
  const info = shown === 'pattern' ? 'pattern' : shown === 'round' ? 'allround' : 'style';
  // Each step's picks, for the list of steps on a phone (Cat's P3, 2026-11-06, in place of "Your picks"): its first
  // two questions' picks, such as "Regular · At the waist".
  const [stepPicks, setStepPicks] = useState<Record<string, string>>({});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the page after every render; the check stops a loop
  useLayoutEffect(() => {
    if (wide || page !== 'edit' || !panel.current) return;
    const picks = Object.fromEntries(
      steps.map((t) => [
        t,
        [...panel.current!.querySelectorAll<HTMLElement>(`fieldset.group[data-tab="${t}"]`)]
          .filter((el) => !TAG_SKIP.includes(el.dataset.label!))
          .slice(0, 2)
          .map((el) => pickIn(el.querySelector<HTMLElement>('.fold-body') ?? el))
          .filter(Boolean)
          .join(', '),
      ]),
    );
    if (JSON.stringify(picks) !== JSON.stringify(stepPicks)) setStepPicks(picks);
  });

  // Straight to the questions on a phone (Cat's K, 2026-11-08: "my brain gets confused seeing all these sub sub
  // categories"). The steps stay as the order, but each question is a screen of its own, named by itself, with
  // Next naming the question after it. A step whose page holds more than its questions (Fabric's swatches) is one
  // question named by the step, as is a step that is one question already.
  const [qs, setQs] = useState<Question[]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the page after every render; the check stops a loop
  useLayoutEffect(() => {
    if (wide || page !== 'edit' || !panel.current) return;
    const el = panel.current;
    const found: Question[] = [];
    for (const t of steps) {
      const groups = [...el.querySelectorAll<HTMLElement>(`fieldset.group.fold[data-tab="${CSS.escape(t)}"]`)];
      // (A step of its own page, Fabric, says the fabric shown when it has no picks to list.)
      if (el.querySelector(`.tab-part[data-tab="${CSS.escape(t)}"]`) || !groups.length) found.push({ tab: t, label: t, pick: stepPicks[t] || el.querySelector(`[data-tab="${CSS.escape(t)}"] .fabric-now em`)?.textContent || '' });
      else for (const g of groups) found.push({ tab: t, label: g.dataset.label!, pick: pickIn(g.querySelector<HTMLElement>('.fold-body') ?? g) || g.dataset.pick || '' });
    }
    // In the order of the Style choices index (Cat's K, Nov 8): shape, then neck and sleeves, length and hem,
    // the details, and the fabric last, whatever step the question sits on.
    const order = found
      .map((q, i) => ({ q, i, at: questionRank(q) }))
      .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1] || a.i - b.i)
      .map((o) => o.q);
    if (JSON.stringify(order) !== JSON.stringify(qs)) setQs(order);
  });
  const split = (t?: string) => !!t && qs.some((q) => q.tab === t && q.label !== t);
  const qAt = qs.findIndex((q) => q.tab === active && (q.label === active || q.label === folds[active ?? '']));
  // Opening a step on a phone opens its first question.
  useLayoutEffect(() => {
    if (wide || !active || !qs.some((q) => q.tab === active && q.label !== active) || qs.some((q) => q.tab === active && q.label === folds[active])) return;
    const first = qs.find((q) => q.tab === active);
    if (first) setFolds((f) => ({ ...f, [active]: first.label }));
  }, [wide, active, qs, folds]);
  // On a phone each question is its own short screen (Cat's K), so the bar is Next straight away.
  const seen = seenStep || qs.length > 0;
  const goQ = (i: number) => {
    const q = qs[i];
    if (!q) return;
    if (q.label !== q.tab) setFolds((f) => ({ ...f, [q.tab]: q.label }));
    goStep(q.tab);
  };
  // A fabric heads up's link to the style detail that would fix it: on a phone that question's own screen, on a
  // computer its step with the detail opened. No link when this garment has no such detail.
  const openDetail = (about: string) => {
    if (!wide) {
      const i = qs.findIndex((q) => q.label === about);
      return i < 0 ? undefined : () => goQ(i);
    }
    const sel = `fieldset.group.fold[data-label="${CSS.escape(about)}"]`;
    const tab = root.current?.querySelector<HTMLElement>(sel)?.dataset.tab;
    if (!tab) return undefined;
    return () => {
      setFolds((f) => ({ ...f, [tab]: about }));
      choose(tab);
      requestAnimationFrame(() => root.current?.querySelector(sel)?.scrollIntoView({ block: 'center', behavior: scrollBehavior() }));
    };
  };



  // A note that comes and goes under the window (a measurement warning on the first step, as Fitted can bring on the
  // T-shirt) is given room out of the window's own height, so the choices under it don't move (51-smooth.css). Checked
  // on every drawing of the screen, before it shows, since the note arrives with the pick that brings it.
  useLayoutEffect(() => {
    const el = root.current;
    const sec = pin.current?.querySelector<HTMLElement>(':scope > section:not(.live-big)');
    const view = sec?.querySelector<HTMLElement>(':scope > .preview');
    if (!el || !sec || !view || wide) return;
    const h = [...sec.querySelectorAll<HTMLElement>(':scope > .msg')].reduce((sum, m) => {
      const st = getComputedStyle(m);
      return sum + m.offsetHeight + parseFloat(st.marginTop) + parseFloat(st.marginBottom);
    }, 0);
    if (el.style.getPropertyValue('--pin-notes') === `${Math.round(h)}px`) return;
    view.style.transition = 'none';
    el.style.setProperty('--pin-notes', `${Math.round(h)}px`);
    void view.offsetHeight;
    view.style.removeProperty('transition');
  });

  // Save this pattern's place under Print, on Review and in the computer's side, outside the folded summary (see SaveSlot).
  const [saveAt, setSaveAt] = useState<HTMLElement | null>(null);
  const saveSlot = <div className="review-save" ref={setSaveAt} />;
  // The last step's way on is the filled Print under it, in place of the side's outline one.
  const lastPrint = at >= 0 && !steps[at + 1] && !fromPrint;
  const Name = name.charAt(0).toUpperCase() + name.slice(1);
  // The summary folded under one line, with its own Print and Edit measurements hidden (they're drawn here instead).
  const folded = (
    <details className="review-fold">
      <summary>Pieces and fabric</summary>
      {summary}
    </details>
  );

  // The Review page as the pattern's envelope (R1, look and feel review, 2026-10-24): the garment's name, the
  // front-and-back drawing, the finished measurements open (F1, 2026-10-28), one Print, and the pieces folded under a line.
  // In the gold bar at the foot of the screen on a phone, like Next on every question, so Print is never below the
  // fold (cold read, Nov 14: "no obvious print button").
  const printBar = onPrint && (
    <div className="review-print-bar">
      <button type="button" className="primary review-print" disabled={!ready} onClick={onPrint}>
        Print my pattern <span aria-hidden="true">›</span>
      </button>
    </div>
  );
  if (page === 'review')
    return (
      <div className="style-review">
        {/* Two halves, so on a computer the picture and Print sit beside the measurements and pieces on one screen
            (clarity review C6, Nov 22). On a phone the halves are invisible and the page is one column as before. */}
        <div className="review-left">
        {/* A collection look is named for itself, so a tester sees the piece they were asked to sew (Cat, Nov 14). */}
        <h1 className="review-title">
          {/* The label already says whose ("your top"), so Review goes straight before it (EX walk: "Review your your top"). */}
          <span className="eyebrow">{look ? 'Your look' : `Review ${label}`}</span>
          {look ?? Name}
        </h1>
        {/* A look that can't be drafted to these measurements showed only its title and a greyed Print, and the reason was
            on the Print tab, with no way back to Measure (pretend tester DV walk, Nov 21): it says why here, with the way. */}
        {error && (
          <div className="review-error">
            <p className="msg error" role="status">
              {error}
            </p>
            {onEditMeasurements && (
              <button type="button" className="primary" onClick={onEditMeasurements}>
                Check my measurements
              </button>
            )}
          </div>
        )}
        {/* In the look's own cloth: drawn without it, the flat took the page's black, so the Blush Shift showed as a black
            dress (tester persona walk, Nov 15; Cat, Nov 14: "How come not showing in colour"). */}
        {flat && (
          <GarmentFabric fabric={fabric}>
            {/* On the example body it isn't drafted to the maker yet: the look page said "Drafted to you" over the example's
                numbers, while Print said "Drafted to an example body" (bug hunt journey, Nov 27). */}
            <Envelope house={false} name={Name} flat={flat} foot={exampleTag ? 'Drafted to an example body' : 'Drafted to you'} />
          </GarmentFabric>
        )}
        {/* Changing it sits right under the drawing, where the eye is. */}
        <p className="review-edits review-change">
          {/* An outline button, not a grey label (clarity review A6, Nov 22: readers missed it as the way in). */}
          <button type="button" className="secondary change-detail" onClick={() => (canGoBack() ? goBack() : setPage('edit'))}>
            Change a detail
          </button>
        </p>
        {/* On a computer Print sits right under the drawing, above the measurements: under the table it fell below
            the foot of a 900-tall screen (desktop review, Nov 21). */}
        {wide && printBar}
        {/* Save goes with Print: on a computer it stood in the other column, away from it (release walk, Dec 3). */}
        {wide && saveSlot}
        </div>
        <div className="review-right">
        {finished}
        {!wide && printBar}
        {!wide && saveSlot}
        <SaveSlot.Provider value={saveAt}>{folded}</SaveSlot.Provider>
        {onEditMeasurements && (
          <p className="review-edits">
            <button type="button" className="later" onClick={onEditMeasurements}>
              Edit measurements
            </button>
          </p>
        )}
        <StartOverLink />
        {/* The pro tools (seam allowances, lining, ease) are offered here, at the end, not under the fabric (Cat,
            2026-10-31). Turning them on goes back to the steps, where they open on a tab of their own. */}
        {onMode && (
          <ModeLink
            mode={mode}
            onMode={(m) => {
              onMode(m);
              if (m === 'all') setPage('edit');
            }}
          />
        )}
        </div>
      </div>
    );
  const introCard = intro && (
    <StyleIntro
      name={label.replace(/^your /i, '')}
      onStart={() => {
        try {
          localStorage.setItem(INTRO_KEY, '1');
        } catch {
          // Private browsing: it shows again next visit, which does no harm.
        }
        setIntro(false);
      }}
    />
  );
  // The length hint shows once, where the length is asked: the Length & hem step, or the first step for a garment that
  // has none (trousers, T-shirt); on a phone only on that step's first question. Over every question it repeated the
  // dot's own label (Cat's E, declutter, Nov 21).
  const hintStep = steps.includes(LENGTH) ? LENGTH : steps[0];
  // The length's own row in the phone's list of questions, where no question is the length (see the list).
  // Not where a question already sets it: the Ice Peplum's "Peplum seam" is a question too, and showed twice (EY walk).
  const lengthRow = lengthLabel && !qs.some((q) => /length/i.test(q.label) || q.label.toLowerCase() === lengthLabel.name.toLowerCase()) ? { ...lengthLabel, at: Math.max(0, qs.findIndex((q) => q.tab === hintStep)) } : undefined;
  const pointLength = pointAt === `${active}|${qAt}`;
  const hintHere = active === hintStep && (wide || qAt < 0 || qs[qAt - 1]?.tab !== hintStep);
  // The step after this one: the bar's Next goes there, and says only "Next" (Cat, 2026-11-06).
  const next = steps[at + 1];
  // Back a step names the step it goes to, to the left of the way on (Cat's B, 2026-11-02, after a plain arrow from
  // 2026-10-31 was taken for the header's back): "‹ Shape", on every step after the first.
  const backArrow = at > 0 && (
    <button type="button" className="step-back-arrow named" aria-label={`Back to ${steps[at - 1]}`} title={steps[at - 1]} onClick={() => goStep(steps[at - 1])}>
      <span aria-hidden="true">‹</span> {steps[at - 1].split(/\s/)[0]}
    </button>
  );

  const backToPrint = toPrint && fromPrint && (
    <button type="button" className="primary" disabled={!ready} onClick={toPrint}>
      Back to Sew <span aria-hidden="true">›</span>
    </button>
  );

  return (
    <div className="style-layout" data-long-name={(look ?? label).length > LONG_NAME || undefined} ref={root}>
      {/* The garment's name is the page's one big heading (Cat's K3, 2026-10-28): the word Style is only read out
          (the top bar says it), the ways to start or find a piece are in the name's drop-down, and the example note is one
          soft line. */}
      <div className="screen-head">
        <Title id="opts" big="Style" label={look ?? label} hideLabel />
        <GarmentDrop label={look ?? label} onChoose={onChooseGarment} onPhoto={onPhoto} />
      </div>
      {/* Two lines at most above the window (Cat, Nov 28: "Lots of text here looks very busy"): the name with the
          example note on the first, Your tester look on the second. The collection is in the name's drop-down just
          above, so it has no link of its own here (Cat, Nov 29: "it already is in the drop down above it"). */}
      {exampleTag}
      {testerLook && (
        <div className="style-links">
          {/* A tester on the plain garment their look is made from is one tap from the look itself: picked from the
              garment list, the plain top had no peplum to choose (testers, Nov 18). "Tester" so it never reads as the
              In testing label (cold read EE, Nov 24); the look's name is read out rather than shown, to keep one line.
              Made on the same garment, Style stays open rather than opening afresh, so the look's Review is opened
              here; sent to measure first, Style opens afresh afterwards and does it itself. */}
          <span className="tester-look">
            <button type="button" aria-label={`Your tester look, the ${testerLook.name}`} onClick={() => testerLook.open() && lookNext && lookReview()}>
              Your tester look ›
            </button>
            {testerLook.lengthStays && <span className="tester-look-note">It has its own length, so the length you set here won't come across. You can change it there.</span>}
          </span>
        </div>
      )}
      <div className="style-edit">
        <div className={['style-pin', tall && 'tall'].filter(Boolean).join(' ')} ref={pin}>
          {/* The drawing knows which step is open: on the length step it reaches down to the longest length. */}
          <ActiveTab.Provider value={active}>
            <Sections.Provider value={sections}>
              <Corner.Provider value={corner}>
                <LowCorner.Provider value={lowCorner}>
                  <ShownView.Provider value={setShown}>
                    <FirstStep.Provider value={wide || qAt < 0 ? at <= 0 : qAt === 0}>
                      <TypeLength.Provider value={setAsking}>{preview}</TypeLength.Provider>
                    </FirstStep.Provider>
                  </ShownView.Provider>
                </LowCorner.Provider>
              </Corner.Provider>
            </Sections.Provider>
          </ActiveTab.Provider>
          {host &&
            createPortal(
              <>
                <div className="preview-corner" ref={setCorner} />
                {/* After the top corner, so code that looks for the corner still finds the top one first. It shares
                    the corner's class, so Draw keeps the look of the corner's tool words. */}
                <div className="preview-corner preview-low" ref={setLowCorner} />
                {/* No fabric card beside the form (Cat, Nov 8): the fabric tapped is on the form itself. */}
              </>,
              host,
            )}
          <EnlargeSketch host={host} corner={corner} name={name} />
          {undo && <BigUndo undo={undo} host={host} />}
        </div>
        {/* The box rises from the foot of the screen, over everything, so the pinned drawing never covers it; the hint
            opens the step under the drawing (on the drawing, it ran over the trousers: screen check, Nov 17). */}
        {asking && createPortal(<LengthBox key={asking.name} ask={asking} unit={unit} onClose={() => setAsking(undefined)} />, document.body)}
        <div
          className={!wide && split(active) ? 'style-panel one-q lit-host' : 'style-panel lit-host'}
          ref={panel}
          role="tabpanel"
          aria-label={active}
          onTouchStart={(e) => {
            const p = e.touches[0];
            swipe.current = { x: p.clientX, y: p.clientY, sideways: scrollsSideways(e.target, e.currentTarget) };
          }}
          onTouchEnd={(e) => {
            const s = swipe.current;
            swipe.current = undefined;
            if (!s || s.sideways) return;
            const p = e.changedTouches[0];
            const dx = p.clientX - s.x;
            if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(p.clientY - s.y)) step(dx < 0 ? 1 : -1);
          }}
        >
          {/* The open step as a chapter (Cat's H4 + N3, 2026-10-28): "Step 1 of 5", the step's name set large, and the
              steps as a thin line of bars to tap under it. The next step's name is only on the Next button. */}
          {/* A garment matched to a photo says so above its first question, with a way to try another; the way in
              is "Start from a photo" in the name's drop-down (Cat, Nov 12). */}
          {active === steps[0] && (wide || qAt <= 0) && (matched ?? (photo && <PhotoEntry onPhoto={onPhoto} photo={photo} />))}
          {!asking && lengthOn && (hintHere || pointLength) && <p className="length-hint">Drag the dot, or tap the length to type it.</p>}
          {jump && !wide && <button type="button" className="style-steps-veil" aria-label="Close the list of steps" onClick={() => setJump(false)} />}
          {/* The Style room's light on the first choice, on the first step only (Cat's 9B). */}
          {active === steps[0] && (wide || qAt <= 0) && <RoomLight />}
          <div className="chapter" ref={chapter}>
            {/* No "Step 1 of 5" on a computer: the bars under the step's name say the same and are tapped to jump (Cat's E,
                declutter, Nov 21). Demo is in the drawing's corner on every screen, as on a phone. */}
            {wide ? (
              <h2 className="chapter-name">{active}</h2>
            ) : (
              // The question's own name is the heading (Cat's K): a tap lists every question, to jump to any one.
              <h2 className="chapter-name">
                <button type="button" className="chapter-step q-head" aria-expanded={jump} aria-controls="style-steps" onClick={() => setJump((j) => !j)}>
                  {qs[qAt]?.label ?? active}
                  <span className="chapter-step-mark" aria-hidden="true" />
                </button>
              </h2>
            )}
            <div
              id="style-steps"
              className={['style-tabs', atEnd && 'at-end', jump && 'open'].filter(Boolean).join(' ')}
              role="tablist"
              aria-label="Style choices"
              ref={strip}
              onScroll={(e) => setAtEnd(e.currentTarget.scrollLeft + e.currentTarget.clientWidth >= e.currentTarget.scrollWidth - 2)}
            >
              {!wide && qs.length > 0
                ? qs.flatMap((q, i) => [
                    // A garment whose length is set by the dot on the drawing (the shift, the T-shirt, the trousers) had no
                    // Length in this list, so a fit tester looking for it couldn't lengthen the dress and ended up in Fabric
                    // (fit form, Dec 2). It goes in at the step that says how to set it. A tap closes the list and shows the
                    // hint under the drawing, on the question you were on: it opened that step's first question, so
                    // "Dress length" landed on Belt (EY walk, Dec 3).
                    lengthRow && i === lengthRow.at ? (
                      <button key="length" type="button" className="q-length" onClick={() => {
                        setJump(false);
                        setPointAt(`${active}|${qAt}`);
                      }}>
                        <span className="tab-full">{lengthRow.name}</span>
                        <span className="step-pick">{lengthRow.words}</span>
                      </button>
                    ) : null,
                    (
                    <button
                      key={`${q.tab}|${q.label}`}
                      id={`q-${i}`}
                      type="button"
                      role="tab"
                      aria-selected={i === qAt}
                      aria-label={q.label}
                      title={q.label}
                      data-step={q.tab}
                      tabIndex={i === qAt ? 0 : -1}
                      className={i === qAt ? 'on' : ''}
                      onClick={() => goQ(i)}
                      onKeyDown={(e) => {
                        const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number | undefined>)[e.key];
                        const to = e.key === 'Home' ? 0 : e.key === 'End' ? qs.length - 1 : by && i + by;
                        if (to === undefined || to < 0 || to >= qs.length) return;
                        e.preventDefault();
                        // As with the steps: the arrow keys move along the questions with the list held open.
                        const q = qs[to];
                        if (q.label !== q.tab) setFolds((f) => ({ ...f, [q.tab]: q.label }));
                        setActive(q.tab);
                        requestAnimationFrame(() => document.getElementById(`q-${to}`)?.focus());
                      }}
                    >
                      <span className="tab-full">{q.label}</span>
                      {q.pick && <span className="step-pick">{q.pick}</span>}
                    </button>
                    ),
                  ])
                : strip_.map((t) => (
                <button
                  key={t}
                  id={`tab-${t}`}
                  type="button"
                  role="tab"
                  aria-selected={active === t}
                  aria-label={t}
                  title={t}
                  tabIndex={active === t ? 0 : -1}
                  className={[active === t ? 'on' : '', t === PRO ? 'pro' : ''].filter(Boolean).join(' ')}
                  onClick={() => choose(t)}
                  onKeyDown={(e) => {
                    // One stop in the tab order for the steps; the arrow keys move along them, as tabs do.
                    const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number | undefined>)[e.key];
                    const to = e.key === 'Home' ? 0 : e.key === 'End' ? strip_.length - 1 : by && strip_.indexOf(t) + by;
                    if (to === undefined || to < 0 || to >= strip_.length) return;
                    e.preventDefault();
                    // The arrow keys move along the steps with the phone's list held open; a tap picks one and shuts it.
                    setActive(strip_[to]);
                    requestAnimationFrame(() => document.getElementById(`tab-${strip_[to]}`)?.focus());
                  }}
                >
                  {steps.includes(t) && (
                    <span className="step-no" aria-hidden="true">
                      {steps.indexOf(t) + 1}
                    </span>
                  )}
                  {/* On a phone the strip ran off the screen (the tester walk, 2026-10-27): there each tab is its first word. */}
                  <span className="tab-full">{t}</span>
                  <span className="tab-short">{t.split(/\s/)[0]}</span>
                  {!wide && stepPicks[t] && <span className="step-pick">{stepPicks[t]}</span>}
                </button>
              ))}
            </div>
            {!wide && (
              <div className="chapter-more" ref={more} aria-hidden="true" />
            )}
          </div>
          <Fold.Provider value={fold}>
          <OpenDetail.Provider value={openDetail}>
          <ActiveTab.Provider value={active}>
            <Sections.Provider value={sections}>
            {options}
            {mode === 'all' ? (
              <TabPanel tab={PRO}>
                <p className="muted small">The Ease view by the sketch is a pro tool too.</p>
                <ModeLink mode={mode} onMode={onMode} />
              </TabPanel>
            ) : (
              // Once, on the last tab, so it isn't repeated under every choice. On a phone it is on the Review page (Cat, 2026-10-31).
              // On a computer once, under the last step, as on a phone (declutter, Cat's E, Nov 21): it stood under all five.
              wide && at === steps.length - 1 && <ModeLink mode={mode} onMode={onMode} />
            )}
            </Sections.Provider>
          </ActiveTab.Provider>
          </OpenDetail.Provider>
          </Fold.Provider>
          {/* The way on: the next step, or Review after the last (on a computer the summary is already beside it). */}
          {wide && at >= 0 && (
            <div className="step-next">
              {backArrow}
              {/* On a phone the one box is in the bar at the bottom (F1, 2026-10-24); the computer has no bar. */}
              {steps[at + 1] && (
                // Names the next step, as the phone's Next does (clarity review A10, Nov 22).
                <button type="button" className="step-go primary" aria-label={`Next: ${steps[at + 1]}`} onClick={() => goStep(steps[at + 1])}>
                  {/* (The › kept to the last word: at 360 "Next: Sleeve fullness" wrapped and left it alone on a line, cold read EI.) */}
                  {goWords(`Next: ${steps[at + 1]}`)}
                </button>
              )}
              {/* Back from the fabric to Sew's Cut it, which sent you here (Cat, Nov 21; Cut it moved to Sew, Nov 28). */}
              {!steps[at + 1] && fromPrint && toPrint && (
                <button type="button" className="step-go primary" disabled={!ready} onClick={toPrint}>
                  {goWords('Back to Sew')}
                </button>
              )}
              {/* After the last step the way on is Print, as the screen's one filled button (clarity review B1, Nov 22). */}
              {!steps[at + 1] && !fromPrint && toPrint && (
                <button type="button" className="step-go primary" disabled={!ready} onClick={toPrint}>
                  {goWords('Print my pattern')}
                </button>
              )}
              {/* On the last step Save goes under its Print, in the bar that stays on screen: in the side, it fell below
                  the shop's tiles, about 2,500 px down at 1440 (release walk, Dec 3). */}
              {lastPrint && saveSlot}
            </div>
          )}
          {/* On a phone the step ends with two quiet links (Cat's P1, 2026-10-31): Review, which left the bar so it
              holds one button, and Watch demo. */}
          {/* On a phone the list of questions holds every pick, so Review comes after the last question, and Watch
              demo stands with the drawing's tools, under Enlarge and Draw (Cat's B combo and K, 2026-11-08). */}
          {/* On a computer too since the declutter (Cat's E, Nov 21): one Demo, in the window's corner, on every screen. */}
          {corner && createPortal(<InfoButton page={info} />, corner)}
        </div>
        {wide ? (
          // The side holds Print, then the rest folded under one line (declutter, Cat's E, Nov 21): the finished
          // measurements stood open under every step, so the page ran on well past the drawing.
          <div className="style-side">
            {onPrint && !lastPrint && (
              // An outline beside the step's own Next (on the last step the filled Print under it takes over), so the screen has one filled button (clarity review B1, Nov 22).
              <button type="button" className="secondary review-print" disabled={!ready} onClick={onPrint}>
                Print my pattern
              </button>
            )}
            {!lastPrint && saveSlot}
            <p className="eyebrow">{Name}</p>
            <SaveSlot.Provider value={saveAt}>
              <details className="review-fold">
                <summary>Finished measurements, pieces and fabric</summary>
                {finished}
                {summary}
              </details>
            </SaveSlot.Provider>
            {onEditMeasurements && (
              <p className="review-edits side-edits">
                <button type="button" className="later" onClick={onEditMeasurements}>
                  Edit measurements
                </button>
              </p>
            )}
            <StartOverLink />
          </div>
        ) : (
          // One box in the bar (Cat's N3, 2026-10-28, and P1, 2026-10-31): Next in champagne, or Review after the
          // last; Review before then is a link at the end of the step. Back a step is the arrow to its left. No undo
          // or redo here: a pick is taken back by picking again (Cat, Nov 14).
          <div className="style-bar">
            {/* The garment's name is read out as it changes, not shown: the drawing shows it (Cat's N3). */}
            <p className="visually-hidden" role="status">
              {Name}
            </p>
            {/* How far along: a thin line across the top of the bar that fills question by question, with no numbers
                (Cat, Nov 14; the counters came off on Nov 8). The drawing and the bar's own words say the rest. */}
            {qAt >= 0 && qs.length > 1 && <span className="q-progress" aria-hidden="true" style={{ '--done': `${((qAt + 1) / qs.length) * 100}%` } as CSSProperties} />}
            {qAt > 0 ? (
              // Back a question is a bare arrowhead (Cat, 2026-11-08), so the bar's only words are Next's.
              <button type="button" className="step-back-arrow" aria-label={`Back to ${qs[qAt - 1].label}`} title={qs[qAt - 1].label} onClick={() => goQ(qAt - 1)}>
                <span aria-hidden="true">‹</span>
              </button>
            ) : (
              qAt < 0 && backArrow
            )}
            {qAt >= 0 && qs[qAt + 1] ? (
              <button type="button" className="primary" aria-label={`Next: ${qs[qAt + 1].label}`} onClick={() => goQ(qAt + 1)}>
                Next: {qs[qAt + 1].label}{'\u00a0'}<span aria-hidden="true">›</span>
              </button>
            ) : qAt >= 0 ? (
              backToPrint || (
                <button type="button" className="primary" disabled={!ready} onClick={() => setPage('review')}>
                  Review <span aria-hidden="true">›</span>
                </button>
              )
            ) : !seen ? (
              <button type="button" className="primary" onClick={() => showChoices()}>
                See the choices <span aria-hidden="true">↓</span>
              </button>
            ) : next ? (
              // Just "Next" on the button (Cat, 2026-11-06): the step's name is read out, not shown.
              <button type="button" className="primary" aria-label={`Next: ${next}`} onClick={() => goStep(next)}>
                Next <span aria-hidden="true">›</span>
              </button>
            ) : (
              backToPrint || (
                <button type="button" className="primary" disabled={!ready} onClick={() => setPage('review')}>
                  Review <span aria-hidden="true">›</span>
                </button>
              )
            )}
          </div>
        )}
      </div>
      {introCard}
    </div>
  );
}
