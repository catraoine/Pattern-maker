import { useEffect, useRef, useState } from 'react';
import type { Choices } from '../savedWork';
import { LENGTHS, type Length, type SkirtMeasurements, skirtFitOf } from '../engine/skirt';
import type { Unit } from '../measurements';
import { photoToJpeg } from '../photo/image';
import type { BackReading, BackResponse, PhotoError, PhotoReading, PhotoResponse, PieceKind, TopReading, TrousersReading, UnsureGroup } from '../photo/types';
import { FEEDBACK_NOTE_MAX, MAX_CLOSEUPS, type OffKey } from '../photo/types';
import { GROUPS } from '../skirtChoices';
import { styleOnly } from '../photo/feedbackStyle';
import { PIECE_KINDS, PIECE_WORDS, aPiece, canCutInOne, seamUnsure, withWaistSeam, backMissing, backWords, choicesFor, withBack, fabricFor, pieceName, mainPiece, pieceNote, piecesToPick, proportionWords, skirtChoices, type PhotoBody } from '../photo/garments';
import type { MyFabric } from '../engine/fabrics';
import { isBodice, isDress, type PatternChoices } from '../garments';
import { describePattern } from './describe';
import { bodyOutline } from '../ui/bodyOutline';
import { testerHeaders } from '../ui/testerHeaders';
import { InfoButton } from '../ui/InfoPage';
import { TestingTag } from '../ui/TestingTag';
import type { PhotoSource } from '../photo/check';

interface Props {
  /** Sent with the photo, for a fit tester's larger daily allowance. */
  testerCode?: string;
  measured: boolean;
  /** The wearer's measurements in cm, when taken: the laid-flat length question draws on them. */
  body?: SkirtMeasurements & PhotoBody;
  unit: Unit;
  /** Leave for the style screen without a photo. */
  onByHand: () => void;
  /** The photo's preview goes along, so the style screen can show it while the app is open, and the cloth the photo showed. */
  onApply: (c: PatternChoices, preview: string, fabric?: MyFabric, source?: PhotoSource) => void;
  /** "How your pattern is made", for the AI line. */
  onMade?: () => void;
}

type Phase = 'start' | 'reading' | 'pick' | 'result' | 'length' | 'error';
type Problem = PhotoError | 'network' | 'no_garment';

// Each problem says what happened, and whether another photo can help or the way on is styling by hand.
const PROBLEMS: Record<Problem, { title: string; text: string; byHand?: boolean }> = {
  not_configured: { title: "Photo reading isn't on yet", text: 'You can still style it by hand.', byHand: true },
  too_large: { title: 'That photo is too large', text: 'Try another one, or a screenshot of it.' },
  bad_image: { title: "We couldn't open that photo", text: 'Try a JPEG or PNG.' },
  declined: { title: "We couldn't read that photo", text: 'Try a different one.' },
  failed: { title: 'Something went wrong', text: 'Please try again.' },
  limit_reached: { title: "That's today's photo readings", text: 'They come back tomorrow. You can style it by hand now.', byHand: true },
  busy: { title: 'Photo reading is resting', text: 'It comes back tomorrow. You can style it by hand now.', byHand: true },
  network: { title: "We couldn't reach the server", text: 'Check your connection and try again.' },
  no_garment: { title: "We couldn't find a garment", text: 'Try a photo with the whole garment in view.' },
};

// What makes a photo easy to match: the hem and fullness are read against the wearer's body, or,
// laid flat, from the garment's own outline.
const TIPS: { title: string; tips: string[] }[] = [
  { title: 'Worn', tips: ['Show it from the waist to the feet.', 'Stand straight on, with the camera at hip height.', 'Stand still: twirling makes a skirt look fuller.'] },
  { title: 'Laid flat', tips: ['Smooth it out flat, or hang it straight.', 'Shoot from straight above.', "For a skirt or dress, you'll choose where it ends on you."] },
  { title: 'Either way', tips: ['Keep the whole garment in the frame.', 'Good light and a plain background help.', 'A whole outfit works: tap the piece you want. Shop photos and screenshots work too.'] },
];

const SIL_NAME: Record<PhotoReading['silhouette']['value'], string> = {
  pencil: 'Pencil',
  straight: 'Straight',
  a_line: 'A-line',
  trumpet: 'Trumpet',
  half_circle: 'Half circle',
  circle: 'Full circle',
  slip: 'Bias slip',
  gathered: 'Gathered',
};
const WHERE: Record<Length, string> = { mini: 'mini length', above_knee: 'above the knee', knee: 'to the knee', midi: 'midi length', maxi: 'maxi length' };
const STAGES = ['Shape', 'Length', 'Fit'];
const SAMPLE_BODY: SkirtMeasurements = { waist: 76, full_hip: 102, waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 104 } as SkirtMeasurements;
// Where each named length falls on the sample body, waist (0) to floor (1), as the photo reading measures it.
const HEM_AT = Object.fromEntries((Object.keys(LENGTHS) as Length[]).map((l) => [l, LENGTHS[l](SAMPLE_BODY) / SAMPLE_BODY.waist_to_floor])) as Record<Length, number>;
const IN = 2.54;
// The hem's fullness each shape usually has, for a shape the sewist picked when the photo was unsure.
const USUAL_FULLNESS: Partial<Record<PhotoReading['silhouette']['value'], number>> = { pencil: 0.9, straight: 1, a_line: 1.5, trumpet: 1.8, half_circle: 3, circle: 5 };

const NECK_NAME: Record<TopReading['neckline'], string> = {
  crew: 'Crew neck',
  scoop: 'Scoop neck',
  v: 'V-neck',
  square: 'Square neck',
  boat: 'Boat neck',
  one_shoulder: 'One shoulder',
  cowl: 'Cowl neck',
  strapless: 'Strapless',
  sweetheart: 'Sweetheart',
  cami: 'Cami straps',
  halter: 'Halter',
};
const SLEEVE_NAME: Record<TopReading['sleeve'], string> = { none: 'Sleeveless', short: 'Short sleeves', elbow: 'Elbow sleeves', three_quarter: 'Three-quarter sleeves', long: 'Long sleeves' };
const LEG_NAME: Record<TrousersReading['leg'], string> = { straight: 'Straight leg', wide: 'Wide leg', tapered: 'Tapered leg', culotte: 'Culottes', flare: 'Flared leg', bootcut: 'Bootcut leg', barrel: 'Barrel leg' };
const LENGTH_NAME: Record<Length, string> = { mini: 'Mini', above_knee: 'Above the knee', knee: 'Knee', midi: 'Midi', maxi: 'Maxi' };

/**
 * The question to ask when the reading was torn between its pick and one other option: the two names,
 * the photo's pick first, and the reading with either one set. Undefined when there's nothing to ask
 * for this garment, or the other option isn't one the app has.
 */
export function tornBetween(r: PhotoReading, piece: PieceKind): { group: UnsureGroup; options: [string, string][]; set: (v: string) => PhotoReading } | undefined {
  const u = r.unsure;
  if (!u) return undefined;
  const skirtish = piece === 'skirt' || piece === 'dress';
  const topish = (piece === 'top' || piece === 'tee' || piece === 'dress') && r.top;
  const two = (names: Record<string, string>, pick: string): [string, string][] | undefined =>
    u.other !== pick && names[u.other] && names[pick] ? [[pick, names[pick]], [u.other, names[u.other]]] : undefined;
  const ask = (options: [string, string][] | undefined, set: (v: string) => PhotoReading) => (options ? { group: u.group, options, set } : undefined);
  const silNames = Object.fromEntries(Object.entries(SIL_NAME).filter(([k]) => !['slip', 'gathered'].includes(k)));
  switch (u.group) {
    case 'silhouette':
      // A new shape lets go of the photo's exact proportions, which were read for the other one.
      return skirtish ? ask(two(silNames, r.silhouette.value), (v) => ({ ...r, silhouette: { value: v as PhotoReading['silhouette']['value'], confidence: 'high' }, shape: undefined as unknown as PhotoReading['shape'] })) : undefined;
    case 'length':
      return skirtish ? ask(two(LENGTH_NAME, r.length.value), (v) => ({ ...r, length: { value: v as Length, confidence: 'high' }, shape: r.shape && { ...r.shape, hemAt: HEM_AT[v as Length] } })) : undefined;
    case 'neckline':
      return topish ? ask(two(NECK_NAME, r.top!.neckline), (v) => ({ ...r, top: { ...r.top!, neckline: v as TopReading['neckline'] }, measures: r.measures && { ...r.measures, neckDepthCm: null } })) : undefined;
    case 'sleeve':
      return topish ? ask(two(SLEEVE_NAME, r.top!.sleeve), (v) => ({ ...r, top: { ...r.top!, sleeve: v as TopReading['sleeve'] }, measures: r.measures && { ...r.measures, sleeveEndsAt: null } })) : undefined;
    case 'leg':
      return piece === 'trousers' && r.trousers ? ask(two(LEG_NAME, r.trousers.leg), (v) => ({ ...r, trousers: { ...r.trousers!, leg: v as TrousersReading['leg'] }, measures: r.measures && { ...r.measures, kneeRoom: null, legHemRoom: null } })) : undefined;
  }
}

/** "a shoulder bow", "a shoulder bow and tiered hem", "a, b and c". */
export const listWords = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** "V back, back slit." as a line, or what to say when the back adds nothing the app drafts. */
const backLine = (words: string, listed: boolean) =>
  words ? `${words[0].toUpperCase()}${words.slice(1)}.` : listed ? 'Its back details are listed below.' : 'A plain back, as drafted.';

const OFF: [OffKey, string][] = [
  ['garment', 'The garment'],
  ['shape', 'The shape'],
  ['length', 'The length'],
  ['top', 'Neckline or sleeves'],
  ['seam', 'The waist seam'],
  ['detail', 'A detail'],
];

/** Skirts and dresses show the shape, length and fit to change here; the rest change on their style screen. */
const hasSkirt = (g: PieceKind) => g === 'skirt' || g === 'dress';

/**
 * The photo as a straight champagne Polaroid, its name on the strip (Cat's P2, 2026-10-30, as in the films):
 * "That one" until we know what it is, then "That dress".
 */
function Polaroid({ caption, dim, children }: { caption: string; dim?: boolean; children: React.ReactNode }) {
  return (
    <figure className={dim ? 'polaroid dim' : 'polaroid'}>
      {children}
      <figcaption aria-hidden="true">{caption}</figcaption>
    </figure>
  );
}

function Tips() {
  return (
    <details className="small phototips">
      <summary>Tips</summary>
      {TIPS.map((g) => (
        <div key={g.title}>
          <p className="eyebrow">{g.title}</p>
          <ul>
            {g.tips.map((t) => (
              <li key={t} className="muted">
                {t}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  );
}

/** A small figure with the hem at the chosen length, for the laid-flat question. */
function WhereItEnds({ body, lengthCm, fullness }: { body: SkirtMeasurements; lengthCm: number; fullness: number }) {
  const cx = body.full_hip / 4 + 14;
  const hipQ = body.full_hip / 4 + 2;
  const waistQ = body.waist / 4 + 1;
  const hemQ = Math.max(hipQ * 0.9, Math.min(hipQ * fullness, hipQ * 2.4));
  const hipY = body.waist_to_hip;
  const y = Math.min(lengthCm, body.waist_to_floor - 2);
  const skirt =
    y > hipY
      ? `M${cx - waistQ} 0 L${cx + waistQ} 0 Q${cx + hipQ} ${hipY * 0.6} ${cx + hipQ} ${hipY} L${cx + hemQ} ${y} Q${cx} ${y + 3} ${cx - hemQ} ${y} L${cx - hipQ} ${hipY} Q${cx - hipQ} ${hipY * 0.6} ${cx - waistQ} 0 Z`
      : '';
  return (
    <svg viewBox={`0 -6 ${2 * cx} ${body.waist_to_floor + 10}`} className="preview-svg sketch shape whereends" aria-hidden="true">
      <path d={bodyOutline(body, cx)} className="body-outline" fill="none" strokeWidth={0.35} />
      <line x1={2} x2={2 * cx - 2} y1={body.waist_to_knee} y2={body.waist_to_knee} className="guide" strokeWidth={0.2} strokeDasharray="1 1.2" />
      <path d={skirt} style={{ fill: 'var(--garment, var(--fill))', stroke: 'var(--ink)' }} strokeWidth={0.45} strokeLinejoin="round" />
    </svg>
  );
}

export function PhotoScreen({ testerCode, measured, body, unit, onByHand, onApply, onMade }: Props) {
  const [phase, setPhase] = useState<Phase>('start');
  const [preview, setPreview] = useState<string>();
  const [problem, setProblem] = useState<Problem>();
  const [reading, setReading] = useState<PhotoReading>();
  const [choices, setChoices] = useState<Choices>();
  // The garment to draft (G1): the one the photo shows, or another picked from the list, or a piece tapped on an outfit photo (G3).
  const [piece, setPiece] = useState<PieceKind>('skirt');
  const [more, setMore] = useState<'none' | 'add' | 'fix'>('none');
  const choosing = more === 'fix';
  const [editing, setEditing] = useState(false);
  // The sewist's own answer on the dress's waist seam, over the photo's (undefined: as the photo reads).
  const [seamPick, setSeamPick] = useState<boolean>();
  // Did we read it right? (Cat, Dec 18: every read asks, and a "no" asks what was off, so the reader keeps learning).
  // The answer is sent with the reading as the reader gave it; the photo only when the sewist ticks Share.
  const [verdict, setVerdict] = useState<'none' | 'yes' | 'no' | 'sending' | 'sent' | 'unsent'>('none');
  const [off, setOff] = useState<OffKey[]>([]);
  const [share, setShare] = useState(false);
  // "Not now" folds the question to one link for this photo; it asks again on the next one.
  const [putOff, setPutOff] = useState(false);
  const [fixNote, setFixNote] = useState('');
  // The reading before the sewist answered any question on it, so the answer says what the reader itself got wrong.
  const asRead = useRef<PhotoReading>();
  const [stage, setStage] = useState(0);
  const [tape, setTape] = useState('');
  // The one question an unsure reading asks, once answered, stays answered for this photo.
  const [answered, setAnswered] = useState(false);
  // The photo as sent, kept for the self-check on the next screen.
  const [sent, setSent] = useState<{ image: string; mediaType: string }>();
  const [back, setBack] = useState<BackReading>();
  const [backPreview, setBackPreview] = useState<string>();
  const [backState, setBackState] = useState<'none' | 'reading' | 'done' | 'unseen' | 'limit' | 'failed'>('none');
  /** Close-ups of details, read again with the front photo (Cat, Nov 28: more than one photo of a garment). */
  const [closeups, setCloseups] = useState<{ image: string; mediaType: string; preview: string }[]>([]);
  const [closeState, setCloseState] = useState<'none' | 'reading' | 'done' | 'limit' | 'failed'>('none');
  // The pattern as it stood before the last close-up, so the screen can say whether the close-up changed it (EP walk).
  const [closeBefore, setCloseBefore] = useState('');
  // An opened row on a laptop can sit below the fold, so the link seemed to do nothing (EP walk): bring it into view.
  const panel = useRef<HTMLDivElement>(null);
  const fixPanel = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    (more === 'add' ? panel : fixPanel).current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [more]);
  const pending = useRef<AbortController>();
  const top = useRef<HTMLElement>(null);

  // Each step replaces the last in the same card, so bring its top into view on a phone.
  useEffect(() => {
    if (phase !== 'start') top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [phase]);

  // While reading, shape, length and fit light up in turn. The last one waits for the answer.
  useEffect(() => {
    if (phase !== 'reading') return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 1400);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => () => pending.current?.abort(), []);

  const fail = (p: Problem) => {
    setProblem(p);
    setPhase('error');
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    pending.current?.abort();
    setReading(undefined);
    setEditing(false);
    setMore('none');
    setTape('');
    let img;
    try {
      img = await photoToJpeg(file);
    } catch {
      setPreview(undefined);
      return fail('bad_image');
    }
    setPreview(img.preview);
    setSent({ image: img.image, mediaType: img.mediaType });
    setCloseups([]);
    setCloseState('none');
    setPhase('reading');
    const ctrl = new AbortController();
    pending.current = ctrl;
    try {
      const data = await readFront({ image: img.image, mediaType: img.mediaType }, [], ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (!data.ok) return fail(data.error in PROBLEMS ? data.error : 'failed');
      const r = data.reading;
      if (r.garment === 'none') return fail('no_garment');
      setReading(r);
      asRead.current = r;
      setVerdict('none');
      setPutOff(false);
      setOff([]);
      setShare(false);
      setFixNote('');
      const g = mainPiece(r) ?? 'skirt';
      setPiece(g);
      setSeamPick(undefined);
      setChoices(skirtChoices(r, g === 'dress' ? 'dress' : 'skirt'));
      setAnswered(false);
      setBack(undefined);
      setBackPreview(undefined);
      setBackState('none');
      setPhase(piecesToPick(r).length > 1 ? 'pick' : 'result');
    } catch {
      if (!ctrl.signal.aborted) fail('network');
    } finally {
      if (pending.current === ctrl) pending.current = undefined;
    }
  };

  /** The front photo read, with any close-ups of its details sent alongside: one reading either way. */
  const readFront = async (front: { image: string; mediaType: string }, close: { image: string; mediaType: string }[], signal?: AbortSignal) => {
    const res = await fetch('/.netlify/functions/analyze-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...testerHeaders(testerCode) },
      body: JSON.stringify({ ...front, ...(close.length ? { closeups: close.map(({ image, mediaType }) => ({ image, mediaType })) } : {}) }),
      signal,
    });
    return (await res.json().catch(() => ({ ok: false, error: 'failed' }))) as PhotoResponse;
  };

  /** A close-up of a detail: the front is read again with it, so the collar, buttons and seams come out sharper. The piece and the
   *  back photo stay; the choices are read afresh, since the close-up is there to change them. */
  const pickCloseUp = async (file: File | undefined) => {
    if (!file || !sent || closeups.length >= MAX_CLOSEUPS) return;
    setCloseState('reading');
    const ctrl = new AbortController();
    pending.current = ctrl;
    try {
      const img = await photoToJpeg(file);
      const close = [...closeups, img];
      const data = await readFront(sent, close, ctrl.signal);
      // A new front photo, or Cancel, while this was reading: its answer belongs to the old photo, so it's dropped.
      if (ctrl.signal.aborted) return;
      if (!data.ok) return setCloseState(data.error === 'limit_reached' || data.error === 'busy' ? 'limit' : 'failed');
      if (data.reading.garment === 'none') return setCloseState('failed');
      setCloseBefore(JSON.stringify(final()));
      setCloseups(close);
      setReading(data.reading);
      // The close-up's reading is the reader's own too, and it's the one on screen now: ask about it afresh.
      asRead.current = data.reading;
      setVerdict('none');
      setPutOff(false);
      setOff([]);
      setShare(false);
      setFixNote('');
      setSeamPick(undefined);
      setChoices(skirtChoices(data.reading, piece === 'dress' ? 'dress' : 'skirt'));
      setAnswered(false);
      setCloseState('done');
    } catch {
      if (!ctrl.signal.aborted) setCloseState('failed');
    } finally {
      if (pending.current === ctrl) pending.current = undefined;
    }
  };

  const cancel = () => {
    pending.current?.abort();
    pending.current = undefined;
    setPreview(undefined);
    setPhase('start');
  };

  const chooser = (label: string, className: string) => (
    <label className={className === 'link' ? 'filelink' : `${className} filebtn big`}>
      {label}
      <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
    </label>
  );

  const thumb = preview && <img src={preview} alt="Your photo" className="photothumb polaroid-mini" />;

  if (phase === 'start')
    return (
      <section ref={top} className="card photostart" aria-labelledby="phtitle">
        <h1 id="phtitle">Snap something you love.</h1>
        <p className="muted">
          Worn or laid flat, any size.
          <br />
          We draft it to yours.
        </p>
        <div className="photostart-actions">
          {chooser('Take or choose a photo', 'primary')}
          <Tips />
        </div>
        {/* Say it plainly, right where it happens (Cat's AI stance, 2026-10-28). */}
        <p className="muted small">
          We use AI to read the style from your photo. You check it, then we draft.{' '}
          {onMade && (
            <button type="button" className="inline-link" onClick={onMade}>
              How your pattern is made
            </button>
          )}
        </p>
        <InfoButton page="photo" />
      </section>
    );

  if (phase === 'reading')
    return (
      <section ref={top} className="card photoread" aria-labelledby="readtitle" aria-busy="true">
        <h1 id="readtitle" className="visually-hidden">
          Reading your photo
        </h1>
        <Polaroid caption="That one">
          <div className="photoframe">
            <img src={preview} alt="Your photo" />
            <span className="sweep" aria-hidden="true" />
          </div>
        </Polaroid>
        <p className="stages" aria-hidden="true">
          {STAGES.map((s, i) => (
            <span key={s} className={i <= stage ? 'on' : undefined}>
              {s}
            </span>
          ))}
        </p>
        <p className="muted center" role="status">
          Reading your photo…
        </p>
        <button type="button" className="link" onClick={cancel}>
          Cancel
        </button>
      </section>
    );

  if (phase === 'error' && problem) {
    const p = PROBLEMS[problem];
    return (
      <section ref={top} className="card photoerror" aria-labelledby="errtitle">
        {preview && (
          <Polaroid caption="That one" dim>
            <div className="photoframe dim">
              <img src={preview} alt="Your photo" />
            </div>
          </Polaroid>
        )}
        <h1 id="errtitle" role="alert">
          {p.title}
        </h1>
        <p className="muted">{p.text}</p>
        <div className="stack">
          {p.byHand ? (
            <button type="button" className="primary" onClick={onByHand}>
              Style it by hand
            </button>
          ) : (
            chooser('Try another photo', 'primary')
          )}
          {p.byHand ? null : (
            <button type="button" className="link" onClick={onByHand}>
              Style it by hand
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!reading || !choices || !preview) return null;
  const flat = reading.worn === false;
  const word = PIECE_WORDS[piece];

  /** Switch garment: the skirt part is read again for a dress (no waistband) or a skirt. */
  const choose = (g: PieceKind) => {
    setPiece(g);
    setMore('none');
    setEditing(false);
    setSeamPick(undefined);
    setChoices(skirtChoices(reading, g === 'dress' ? 'dress' : 'skirt'));
    setPhase('result');
  };

  /** The whole garment's choices: a skirt as changed here, a dress with its skirt as changed here, the rest as read. */
  const front = (skirt: Choices = choices): PatternChoices => {
    if (piece === 'skirt') return skirt;
    const c = choicesFor(reading, piece, body);
    // The skirt's shape, length and fit come from here, where they can change; how the dress is cut (in one, with no
    // waist seam) and its belt come from the photo. The cut was dropped here, so a shift drew with a seam (Dec 18).
    const { noSeam, shiftButtons, belt } = isDress(c) ? c.skirt : {};
    if (!isDress(c)) return c;
    const dress = { ...c, skirt: { ...skirt, fit: skirtFitOf(c.fit), ...(noSeam ? { noSeam } : {}), ...(shiftButtons ? { shiftButtons } : {}), ...(belt ? { belt } : {}) } };
    return seamPick === undefined ? dress : withWaistSeam(dress, seamPick);
  };
  /**
   * What the self-check needs, unless the sewist changed the shape, length or fit here: then the pattern is theirs,
   * not the photo's, and there's nothing to check it against. A shape asked about starts from its usual proportions.
   */
  const source = (): PhotoSource | undefined => {
    if (!sent) return undefined;
    const changed = hasSkirt(piece) && (choices.silhouette !== reading.silhouette.value || (reading.worn !== false && choices.length !== reading.length.value) || choices.fit !== skirtChoices(reading).fit);
    if (changed) return undefined;
    const shape = reading.shape ?? { hemAt: HEM_AT[reading.length.value], hemFullness: USUAL_FULLNESS[reading.silhouette.value] ?? 1.4, flareAt: null, confidence: 'low' as const };
    return { ...sent, reading: { ...reading, shape }, back, garment: piece };
  };
  /** With what the back photo showed, when there is one. */
  const final = (skirt: Choices = choices): PatternChoices => withBack(front(skirt), back);

  /** A second, optional photo of the back, read for its back details only. */
  const pickBack = async (file: File | undefined) => {
    if (!file) return;
    setBackState('reading');
    try {
      const img = await photoToJpeg(file);
      setBackPreview(img.preview);
      const res = await fetch('/.netlify/functions/analyze-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...testerHeaders(testerCode) },
        body: JSON.stringify({ image: img.image, mediaType: img.mediaType, view: 'back', garment: piece }),
      });
      const data = (await res.json().catch(() => ({ ok: false, error: 'failed' }))) as BackResponse;
      if (!data.ok) return setBackState(data.error === 'limit_reached' || data.error === 'busy' ? 'limit' : 'failed');
      setBack(data.back);
      setBackState(data.back.shown ? 'done' : 'unseen');
    } catch {
      setBackState('failed');
    }
  };

  if (phase === 'pick') {
    const pieces = piecesToPick(reading);
    return (
      <section ref={top} className="card photopick" aria-labelledby="picktitle">
        <h1 id="picktitle">Which piece shall we draft?</h1>
        <Polaroid caption="That one">
          <div className="photoframe">
            <img src={preview} alt="Your photo" />
            {pieces.map((p) => (
              <button
                key={p.garment}
                type="button"
                className={p.garment === piece ? 'piecetag on' : 'piecetag'}
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                onClick={() => choose(p.garment)}
              >
                {pieceName(p.garment)}
              </button>
            ))}
          </div>
        </Polaroid>
        <p className="muted small">Tap a piece. You can draft the others from this photo after.</p>
      </section>
    );
  }

  if (phase === 'length') {
    const b = body ?? SAMPLE_BODY;
    const typed = Number(tape.replace(',', '.'));
    const tapeCm = typed > 0 ? (unit === 'in' ? typed * IN : typed) : undefined;
    const lengthCm = tapeCm ?? HEM_AT[choices.length] * b.waist_to_floor;
    const pickLength = (length: Length) => {
      setTape('');
      setChoices({ ...choices, length, lengthCm: undefined, shape: choices.shape && { ...choices.shape, hemAt: HEM_AT[length] } });
    };
    const done = () => onApply(final(tapeCm ? { ...choices, lengthCm: Math.round(tapeCm * 10) / 10 } : choices), preview, fabricFor(reading), source());
    return (
      <section ref={top} className="card photolength" aria-labelledby="lentitle">
        <p className="eyebrow">One more thing</p>
        <h1 id="lentitle">Where should it end on you?</h1>
        <WhereItEnds body={b} lengthCm={lengthCm} fullness={choices.shape?.hemFullness ?? 1.4} />
        <fieldset className="group">
          <legend className="visually-hidden">Length</legend>
          <div className="chips">
            {GROUPS[2].options.map(([id, label]) => (
              <button key={id} type="button" className={!tapeCm && choices.length === id ? 'chip on' : 'chip'} aria-pressed={!tapeCm && choices.length === id} onClick={() => pickLength(id)}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="tapeline small">
          <span className="muted">Have a tape? Waist to hem</span>
          <input type="text" inputMode="decimal" value={tape} onChange={(e) => setTape(e.target.value)} aria-label={`Waist to hem, in ${unit}`} />
          <span className="muted">{unit}</span>
        </label>
        <button type="button" className="primary" onClick={done}>
          {measured ? `Draft my ${word}` : 'Next: add my measurements'}
        </button>
      </section>
    );
  }

  /** Sends the answer to "Did we read it right?". A "Yes" goes quietly; a "Not quite" says if it couldn't be sent. */
  const sendVerdict = async (v: 'yes' | 'no') => {
    // One answer for each reading.
    if (verdict === 'yes' || verdict === 'sending' || verdict === 'sent') return;
    const askedAbout = asRead.current;
    const said = v === 'yes' ? { off: [], note: '' } : { off, note: fixNote.trim() };
    const photo = v === 'no' && share && sent ? { photo: sent } : {};
    if (v === 'no') setVerdict('sending');
    try {
      const res = await fetch('/.netlify/functions/read-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verdict: v, ...said, reading: asRead.current ?? reading, piece, drafted: styleOnly(final()), ...photo }),
      });
      // A new photo read while this was sending has its own question: leave it be.
      if (v === 'no' && asRead.current === askedAbout) setVerdict(res.ok ? 'sent' : 'unsent');
    } catch {
      if (v === 'no' && asRead.current === askedAbout) setVerdict('unsent');
    }
    if (v === 'no' && asRead.current === askedAbout) setMore('none');
  };

  const torn = answered ? undefined : tornBetween(reading, piece);
  // The panel asks what was off until the reading is answered; after that it only changes the garment.
  const asking = verdict === 'none' || verdict === 'no' || verdict === 'sending';
  // While answering, picking the garment keeps the panel open, so Send is still there.
  const garmentChips = (answering: boolean) => (
    <div className="chips">
      {PIECE_KINDS.map((g) => (
        <button key={g} type="button" className={g === piece ? 'chip on' : 'chip'} aria-pressed={g === piece} onClick={() => (choose(g), answering && setMore('fix'))}>
          {pieceName(g)}
        </button>
      ))}
    </div>
  );
  const answer = (v: string) => {
    if (!torn) return;
    const r = torn.set(v);
    setReading(r);
    setSeamPick(undefined);
    setChoices(skirtChoices(r, piece === 'dress' ? 'dress' : 'skirt'));
    setAnswered(true);
  };

  // An unsure reading asks its one question first, on its own, with the photo large.
  if (torn) {
    return (
      <section ref={top} className="card photoresult photoq" aria-labelledby="asktitle">
        {preview && (
          <Polaroid caption={`That ${word}`}>
            <img src={preview} alt="Your photo" className="photobig" />
          </Polaroid>
        )}
        <div className="photoask" role="group" aria-labelledby="asktitle">
          <p className="eyebrow">One question</p>
          <h1 id="asktitle">{`${torn.options[0][1]} or ${torn.options[1][1].toLowerCase()}?`}</h1>
          <div className="chips">
            {torn.options.map(([id, text]) => (
              <button key={id} type="button" className="chip" onClick={() => answer(id)}>
                {text}
              </button>
            ))}
          </div>
          <p className="muted small">{`Then your ${word} is ready to draft.`}</p>
        </div>
      </section>
    );
  }

  const missing = [...(reading.missing ?? []), ...backMissing(back)].map((m) => m.trim().toLowerCase()).filter(Boolean).slice(0, 5);
  // A dress takes its fit from the bodice, so only the skirt's shape and length change here.
  const groups = piece === 'dress' ? (flat ? [GROUPS[1]] : [GROUPS[1], GROUPS[2]]) : flat ? [GROUPS[1], GROUPS[0]] : [GROUPS[1], GROUPS[2], GROUPS[0]];
  const conf = { silhouette: reading.silhouette.confidence, length: reading.length.confidence, fit: reading.fit.confidence };
  const label = (id: 'fit' | 'silhouette' | 'length') => GROUPS.find((g) => g.id === id)!.options.find(([v]) => v === choices[id])?.[1] ?? '';
  const sil = SIL_NAME[choices.silhouette];
  const others = piecesToPick(reading).length > 1;
  const note = reading.garment === 'other' ? `This isn't something we draft yet, so here it is as ${aPiece(piece)}.` : pieceNote(reading, piece);
  const needsLength = flat && hasSkirt(piece);
  // The name, without the dress skirt's "matched to a photo".
  const named = final();
  // A neckline the photo deepened is still named as the photo's ("V-neck"), with its depth below.
  const bodiceOf = isDress(named) ? named.bodice : isBodice(named) ? named : undefined;
  const plainName = (c: PatternChoices): PatternChoices =>
    isDress(c) ? { ...c, bodice: { ...c.bodice, neck: undefined }, skirt: { ...c.skirt, shape: undefined } } : isBodice(c) ? { ...c, neck: undefined } : c;
  const title = piece !== 'skirt' ? describePattern(plainName(named)) : flat ? `A ${sil.toLowerCase()} skirt` : `${sil}, ${WHERE[choices.length]}`;
  const depth = bodiceOf?.neck ? `Neckline ${unit === 'in' ? `${Math.round((bodiceOf.neck.frontDepth / IN) * 4) / 4} in` : `${bodiceOf.neck.frontDepth} cm`} deep` : '';
  // Everything read, on one line: what changes here, a guess marked as one, the neckline's depth.
  const summary = [
    ...(hasSkirt(piece) ? groups.map((g) => (conf[g.id] === 'low' ? `${label(g.id)} (best guess)` : label(g.id))) : []),
    // The waist seam, only when the reader was unsure about it, marked as a guess to change here (Cat, Dec 18). The name
    // already says a sure one ("shift dress").
    ...(isDress(named) && seamPick === undefined && seamUnsure(reading) ? [`${named.skirt.noSeam ? 'No waist seam' : 'Waist seam'} (best guess)`] : []),
    ...(needsLength ? ['length up to you'] : []),
    ...(depth ? [depth] : []),
    // The proportions measured off the photo (In testing), on the sewist's own body.
    ...proportionWords(named, (cm) => (unit === 'in' ? `${Math.round((cm / IN) * 4) / 4} in` : `${Math.round(cm)} cm`)),
  ];

  return (
    <section ref={top} className="card photoresult" aria-labelledby="seetitle">
      <div className="photohead">
        {thumb}
        <div>
          <p className="eyebrow">{`We see ${aPiece(piece)}${flat ? ', not worn' : ''}`}</p>
          <h1 id="seetitle">{title}</h1>
        </div>
      </div>
      {note && <p className="msg small">{note}</p>}
      {summary.length > 0 && (
        <p className="photosum">
          <span>{summary.join(', ')}</span>
          {hasSkirt(piece) && (
            <button type="button" className="link small" aria-expanded={editing} onClick={() => setEditing(!editing)}>
              {editing ? 'Done' : 'Change'}
            </button>
          )}
        </p>
      )}
      {hasSkirt(piece) && editing && (
        <div className="photorows">
          {groups.map((g) => (
            <fieldset key={g.id} className="group photorow">
              <legend className="eyebrow">{g.label}</legend>
              <div className="chips">
                {g.options.map(([id, text]) => (
                  <button
                    key={id}
                    type="button"
                    className={choices[g.id] === id ? 'chip on' : 'chip'}
                    aria-pressed={choices[g.id] === id}
                    onClick={() => setChoices({ ...choices, [g.id]: id, ...(g.id === 'fit' ? {} : { shape: undefined }) })}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          {isDress(named) && canCutInOne(withWaistSeam(named, true)) && (
            <fieldset className="group photorow">
              <legend className="eyebrow">Waist</legend>
              <div className="chips">
                {([[true, 'Waist seam'], [false, 'No waist seam']] as const).map(([seam, text]) => (
                  <button key={text} type="button" className={!named.skirt.noSeam === seam ? 'chip on' : 'chip'} aria-pressed={!named.skirt.noSeam === seam} onClick={() => setSeamPick(seam)}>
                    {text}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}
      {missing.length > 0 && <p className="muted small">{`Not in the app yet: ${listWords(missing)}.`}</p>}
      {backState !== 'none' && (
        <div className="photoback">
          {backPreview && <img src={backPreview} alt="The back" className="photothumb small" />}
          {backState === 'reading' && (
            <p className="muted small" role="status">
              Reading the back…
            </p>
          )}
          {backState === 'done' && (
            <p className="small">
              <span className="eyebrow">From the back</span>
              {backLine(backWords(front(), final()), backMissing(back).length > 0)}
            </p>
          )}
          {backState === 'unseen' && <p className="muted small">That photo doesn't show this piece from the back, so nothing from it is used.</p>}
          {backState === 'limit' && <p className="muted small">That's today's photo readings, so the back stays as usual. You can change it on the next screen.</p>}
          {backState === 'failed' && <p className="muted small">We couldn't read the back. You can change it on the next screen.</p>}
        </div>
      )}
      {closeState !== 'none' && (
        <div className="closeups">
          {closeups.length > 0 && (
            <div className="closeup-thumbs">
              {closeups.map((c, i) => (
                <img key={i} src={c.preview} alt={`Close-up ${i + 1}`} />
              ))}
            </div>
          )}
          {closeState === 'reading' && (
            <p className="muted small" role="status">
              Reading the close-up…
            </p>
          )}
          {closeState === 'done' && (
            <p className="muted small" role="status">
              {JSON.stringify(final()) === closeBefore ? 'Your close-up agrees with the first reading, so nothing changed.' : 'Updated from your close-up.'}
            </p>
          )}
          {closeState === 'limit' && <p className="muted small">That's today's photo readings, so the close-up isn't used.</p>}
          {closeState === 'failed' && <p className="muted small">We couldn't read that close-up, so the reading stays as it was.</p>}
        </div>
      )}
      {/* One framed question, as "How did it fit?" and "Does this look like you?" (Cat, Dec 18: all three alike). */}
      <section className={asking && !(putOff && !choosing) ? 'photoread' : 'photoread photoread-folded'} aria-label="Did we read it right?">
        {putOff && asking && !choosing ? (
          <button type="button" className="link small" onClick={() => setPutOff(false)}>
            Did we read it right?
          </button>
        ) : asking ? (
          <>
            <h2 id="photoread-q" className="photoread-q">
              Did we read it right? <TestingTag tool="read_right" />
            </h2>
            <div className="photoread-verdicts" role="group" aria-labelledby="photoread-q">
              <button type="button" aria-pressed={false} onClick={() => (setVerdict('yes'), setMore('none'), void sendVerdict('yes'))}>
                Yes
              </button>
              <button type="button" aria-pressed={choosing} aria-expanded={choosing} className={choosing ? 'on' : undefined} onClick={() => (setVerdict('no'), setMore(choosing ? 'none' : 'fix'))}>
                Not quite
              </button>
            </div>
            {!choosing && (
              <button type="button" className="link quiet small" onClick={() => setPutOff(true)}>
                Not now
              </button>
            )}
          </>
        ) : (
          <p className="small photoread-done" role="status">
            {verdict === 'yes' ? 'Read right. Thank you.' : verdict === 'sent' ? 'Thank you. That helps the reader learn.' : "We couldn't send that, but your changes are kept."}{' '}
            {/* Answered, the garment, another piece and a new photo are still one tap away. */}
            <button type="button" className="link" aria-expanded={choosing} onClick={() => setMore(choosing ? 'none' : 'fix')}>
              Change
            </button>
          </p>
        )}
          {choosing && (
            <fieldset className="group photofix" ref={fixPanel}>
              <legend className="eyebrow">{asking ? 'What was off? Tap only what was off.' : 'What is it?'}</legend>
              {asking ? (
                <>
                  <div className="chips">
                    {OFF.map(([id, text]) => (
                      <button
                        key={id}
                        type="button"
                        className={off.includes(id) ? 'chip on' : 'chip'}
                        aria-pressed={off.includes(id)}
                        onClick={() => {
                          const next = off.includes(id) ? off.filter((x) => x !== id) : [...off, id];
                          setOff(next);
                          // The fix opens beside the question: the shape, length and seam change in the rows above.
                          if (id !== 'garment' && id !== 'top' && id !== 'detail' && hasSkirt(piece)) setEditing(true);
                        }}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                  {off.includes('garment') && (
                    <>
                      <p className="muted small">What is it?</p>
                      {garmentChips(true)}
                    </>
                  )}
                  {off.includes('top') && <p className="muted small">The neckline and sleeves change on the next screen.</p>}
                  <label className="photonote">
                    <span className="muted small">Anything else? (optional)</span>
                    <textarea id="photo-feedback-note" rows={2} maxLength={FEEDBACK_NOTE_MAX} value={fixNote} onChange={(e) => setFixNote(e.target.value)} />
                  </label>
                  <label className="photoshare small">
                    <input id="photo-feedback-share" type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
                    <span>Share this photo with Maison Tracé to help the reader learn. It stays private and is deleted after 90 days.</span>
                  </label>
                  <button type="button" className="secondary" disabled={!off.length || verdict === 'sending'} onClick={() => void sendVerdict('no')}>
                    {verdict === 'sending' ? 'Sending…' : 'Send'}
                  </button>
                </>
              ) : (
                garmentChips(false)
              )}
              <div className="photolinks">
                {others && (
                  <button type="button" className="link small" onClick={() => setPhase('pick')}>
                    Another piece
                  </button>
                )}
                {chooser('New photo', 'link')}
              </div>
            </fieldset>
          )}
      </section>
      {needsLength ? (
        <button type="button" className="primary" onClick={() => setPhase('length')}>
          Next: where it ends
        </button>
      ) : (
        <button type="button" className="primary" onClick={() => onApply(final(), preview, fabricFor(reading), source())}>
          {measured ? `Draft my ${word}` : 'Next: add my measurements'}
        </button>
      )}
      {/* Two quiet ways on (Cat, Nov 29: the four links read as chaos). Each opens its own short row. */}
      <div className="photolinks">
        {(backState === 'none' || closeups.length < MAX_CLOSEUPS) && (
          <button type="button" className="link small" aria-expanded={more === 'add'} onClick={() => setMore(more === 'add' ? 'none' : 'add')}>
            Add a photo
          </button>
        )}
      </div>
      {more === 'add' && (
        <div className="photoadd" ref={panel}>
          <p className="muted small">
            {[
              'Optional.',
              ...(backState === 'none' ? ['A back photo helps with vents, slits and zips.'] : []),
              closeups.length < MAX_CLOSEUPS ? 'A close-up helps with collars, buttons and pockets.' : `Your ${closeups.length} close-ups are in, the most for one photo.`,
            ].join(' ')}
          </p>
          <div className="chips">
            {backState === 'none' && (
              <label className="chip filechip">
                Back photo
                <input type="file" accept="image/*" onChange={(e) => pickBack(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
              </label>
            )}
            {closeups.length < MAX_CLOSEUPS && closeState !== 'reading' && (
              <label className="chip filechip">
                {closeups.length ? 'Another close-up' : 'Close-up'}
                <input type="file" accept="image/*" onChange={(e) => pickCloseUp(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
              </label>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
