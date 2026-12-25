import { cutSingle } from '../engine/specialFabrics';
import { TestingTag } from '../ui/TestingTag';
import { matchKind } from '../engine/prints';
import { optionInTesting, oversizedInTesting } from '../launch';
import { BackNeck, backBlocked } from '../engine/backNeck';
import { useMemo, useState } from 'react';
import { layout } from '../engine/export';
import { bodiceSpec, sleeveSpec } from '../engine/spec';
import { FinishedTable, finishedLines } from '../ui/FinishedTable';
import { BodiceDraft, BodiceMeasurements, bodiceEase, dropRange, hemDrop, needsHip } from '../engine/bodice';
import { BODICE_GROUPS, BodiceChoices, DARTS_FOR_FIT, dartsFor, detailAllowed, hasFullness, sleeveOf, topAllowed, validDetails } from '../garments';
import { bodiceTitle, isShirtDress } from '../bodiceTitle';
import { topName } from '../topWords';
import { isStrapless, isTop } from '../engine/corset';
import { SHIRR } from '../engine/shirred';
import { bodiceFlat, wornShapes, wornLines } from '../engine/flat';
import { TechFlatView } from '../ui/TechFlatView';
import { AllRound } from '../ui/AllRound';
import { roundBodice } from '../engine/allRound';
import { SHAPES_FOR_LENGTH, SleeveDraft, SleeveMeasurements, needsArms } from '../engine/sleeve';
import { readBodiceSleeve, sleeveEndLines, sleeveRange } from '../ui/formSleeves';
import { readCollar, readFront } from '../ui/formCollar';
import { SleeveSlider } from '../ui/SleeveSlider';
import { SLEEVE_CUTS, shapesWhy, sleeveCutBlocked } from '../engine/sleeveCut';
import { Cuff, cuffAllowed, cuffShown } from '../engine/cuffs';
import { MeasurementValues, hasHip } from '../measurements';
import { PatternPreview } from '../ui/Preview';
import { PatternPane } from '../ui/PointEditor';
import { FinishChoices } from '../ui/FinishChoices';
import { BodiceShape } from '../ui/BodiceShape';
import { FabricSwatches, GarmentFabric } from '../ui/FabricFill';
import type { Side } from '../ui/ShapeSketch';
import { UndoToast, useUndo } from '../ui/useUndo';
import { DrawMenu } from '../ui/DrawMenu';
import type { Finish } from '../savedWork';
import { MyFabric, bodiceFabrics, fabricEase } from '../engine/fabrics';
import { FabricCard, FabricSummary } from '../ui/FabricCard';
import { isDraped, peplumLengthOk, zipSide } from '../engine/drape';
import { loopsFor } from '../engine/sheerTop';
import { DrawOnForm, armFor, formWidth } from '../ui/DrawOnForm';
import { orSeam, readSeamLine } from '../ui/formSeams';
import { bodiceHemLine, orNeckline, readBodiceHemShape, readUnevenNeckline, unevenNecklineLines } from '../ui/formBodice';
import { FormLine, bodiceLines, landmarks, readDrape, readFit, readNeckline, readSeam } from '../ui/formLines';
import { FABRIC, Group, InCorner, OnFirstStep, PRO, StyleLayout, TabPanel } from '../ui/StyleLayout';

import { Mode, ProTool, shows } from '../mode';
import { EaseMapView } from '../ui/EaseMapView';
import { FitSwitch, GarmentViews, PreviewSwitch } from '../ui/PreviewSwitch';
import type { EaseView } from '../engine/easeMap';
import { ChoicePic, chipsClass } from '../ui/ChoicePic';
import { Explain } from '../ui/Explain';
import { PiecesList, SummaryActions } from '../ui/StyleSummary';
import { FromHistory } from '../ui/FromHistory';

/** Moving the shaping is a pro tool, so these groups sit on the Pro tab. */
const PRO_GROUPS: string[] = ['princess', 'bustDart'];

import { bodiceFabricMetres, topStrips } from '../fabricAmounts';

interface Props {
  /** Start from a photo, and the photo this garment was matched to while the app is open. */
  onPhoto?: () => void;
  photo?: string;
  finish: Finish;
  onFinish: (f: Finish) => void;
  choices: BodiceChoices;
  onChoices: (c: BodiceChoices) => void;
  /** Open the list of what to make, to pick another garment. */
  onChooseGarment: () => void;
  values: MeasurementValues;
  draft?: BodiceDraft;
  /** The set-in sleeve, drafted to the bodice's armhole, when one is chosen. */
  sleeve?: SleeveDraft;
  error?: string;
  onEditMeasurements: () => void;
  /** Asks for the full hip and waist to hip, one page each: a top's own measurement list has no waist to hip, so "Add
   *  them" under Length opened a list without the one it needed (pretend tester, Nov 18). */
  onAddHip?: () => void;
  onNext: () => void;
  saveState: 'can' | 'saved' | 'full';
  onSave: () => void;
  onAccount: () => void;
  /** The fabric recorded on the print screen, if any. */
  fabric?: MyFabric;
  /** Room over the body at every level, for the ease map. */
  easeMap?: EaseView[];
  /** Simple or all tools; all when not given. */
  mode?: Mode;
  onMode?: (m: Mode) => void;
}

/** The engine's warnings are written for the pattern cutter; this turns the common ones into a nudge. */
function friendly(w: string) {
  if (w.startsWith('shoulder width')) return 'Your shoulder width and shoulder length don’t quite agree. The pattern still drafts, but re-measuring both will make the shoulders fit better.';
  // Also said when the two are equal, so "shorter" was wrong for them (EG walk, Nov 24).
  if (w.startsWith('front length')) return 'Your front length is no longer than your back length. It’s usually a little longer, as it goes over the bust, so this often means a tape slip. It’s drafted with a little extra; please re-measure it.';
  // The closer-fit measurements, named, so the person knows which page to go back to (the readiness check, 2026-11-02).
  if (w.startsWith('front shoulder slope')) return 'Your front shoulder slope doesn’t agree with your front length and shoulder width, so the shoulder is drafted at a standard slope. Please re-measure the front shoulder slope.';
  if (w.startsWith('back shoulder slope')) return 'Your back shoulder slope doesn’t agree with your back length and shoulder width, so the shoulder is drafted at a standard slope. Please re-measure the back shoulder slope.';
  if (w.startsWith('armhole')) return 'Your armhole measurement is large for the rest of you, so the armhole is drafted as close to it as the block allows. Please re-measure the armhole.';
  if (w.startsWith('sleeve widened')) return 'Your armhole is large next to your upper arm, so the sleeve is cut a little wider to fit it. Please check the armhole and upper arm.';
  if (w.startsWith('sleeve narrowed')) return 'Your upper arm is large next to your armhole, so the sleeve is cut a little closer. Please check the armhole and upper arm.';
  if (w.startsWith('side seam too short')) return 'Your bust sits low for your side length, so the bust dart runs close to the waist. Please check your bust depth and front length.';
  return `One of your measurements looks unusual (${w}). Please double-check it.`;
}

export const NECK_NAMES: Record<BodiceChoices['neckline'], string> = {
  crew: 'crew neck',
  scoop: 'scoop neck',
  v: 'V-neck',
  plunge: 'plunging V',
  square: 'square neck',
  boat: 'boat neck',
  one_shoulder: 'one-shoulder neckline',
  cowl: 'cowl neck',
  strapless: 'strapless top',
  sweetheart: 'sweetheart top',
  cami: 'cami top',
  halter: 'halter top',
};

/** Which hand-shaped value a chip group replaces: picking a named choice lets go of the dragged or drawn one. */
export const REPLACES: Record<string, (keyof BodiceChoices)[]> = {
  fit: ['bustEase'],
  length: ['dropCm'],
  sleeve: ['sleeveCm'],
  neckline: ['neck', 'cowlDepth', 'unevenNeck'],
  princess: ['lineAt'],
  bustDart: ['lineAt'],
};
/** A neckline drawn on the form, even or uneven: its question shows no named neckline picked (ER walk, Nov 29: an uneven
 *  neckline drawn on the Blush Shift left Crew picked). */
export const drawnNeck = (c: BodiceChoices) => c.neck !== undefined || c.unevenNeck !== undefined;
const FIT_NAMES = Object.fromEntries(BODICE_GROUPS.find((g) => g.id === 'fit')!.options) as Record<BodiceChoices['fit'], string>;
/** The chip groups that let go of a sleeve volume set on the From history dial. */
export const VOLUME_GROUPS = ['sleeveShape', 'sleeveFullness'];
const handShaped = (c: BodiceChoices, id: string) => (REPLACES[id] ?? []).some((k) => c[k] !== undefined);

type View = 'sketch' | 'round' | 'flat' | 'pattern';

export function BodiceStyleScreen({ onPhoto, photo, choices, onChoices, onChooseGarment, values, draft, sleeve, error, onEditMeasurements, onAddHip = onEditMeasurements, onNext, saveState, onSave, onAccount, easeMap, finish, onFinish, fabric, mode = 'all', onMode }: Props) {
  const can = (t: ProTool) => shows(mode, t);
  const [view, setView] = useState<View>('sketch');
  const [fit, setFit] = useState(false);
  const canFit = !!easeMap?.length && can('easeMap');
  const [side, setSide] = useState<Side>('front');
  const [drawing, setDrawing] = useState(false);
  const [play, setPlay] = useState(0);
  const undoer = useUndo(choices, onChoices);
  const change = undoer.change;
  /** Drawing on the form: the choices from before, to keep or go back to. */
  const [onForm, setOnForm] = useState<BodiceChoices>();
  const m = values as BodiceMeasurements;
  const pieces = useMemo(() => (draft ? [...draft.pieces, ...(sleeve?.pieces ?? [])] : []), [draft, sleeve]);
  const sheet = useMemo(() => (draft ? layout(pieces, '', [], undefined, { upright: true }) : undefined), [draft, pieces]);
  // The pieces in the top's words, as they print: the list and Draft it's captions said "Bodice side front" (Creative's
  // drafting film, Dec 6). The drafting names stay "Bodice ...".
  const kind = isShirtDress(choices, values) ? 'Dress' : 'Top';
  const named = useMemo(() => pieces.map((pc) => ({ ...pc, name: topName(pc.name, kind) })), [pieces, kind]);
  const valid = validDetails(choices);
  const ease = bodiceEase(valid);
  const top = isTop(choices.neckline);
  const boned = valid.structure === 'boned';
  const extra = fabricEase(fabric, 'bodice');
  // A length dragged or typed below the waist is said as where it sits on the Length row: a peplum set 10 cm below read
  // "Waist", the named length it starts from (pretend tester, Nov 18). Said as the draft makes it, not as typed.
  const setDrop = choices.dropCm !== undefined ? hemDrop(m, choices) : 0;
  // The title says the drafted drop too, so it agrees with the measurements table when the draft stops short of the
  // look's asked length (Leopard Shirt Dress read 47 cm above a table saying 39, Nov 29), as the PDFs do.
  const title = bodiceTitle(choices, values);
  // The house shirt can be let down to the longest top's hem and past it to a mini (the Leopard Shirt Dress), so the
  // title calls it what it is then, rather than "Your bodice" over a dress (Cat, Nov 12).
  const dressLength = isShirtDress(choices, values);
  const hip = hasHip(values);
  const arms = !needsArms(values);
  const chosen = sleeveOf(choices);
  const flat = useMemo(() => (draft ? bodiceFlat(draft, 'binding', sleeve) : undefined), [draft, sleeve]);
  // The arms, for the sleeves to hang on: from the arm measurements, once they are given.
  const formArm = useMemo(() => {
    if (!draft || !sleeve || !arms) return undefined;
    const { shoulderTip, underarm } = landmarks(draft);
    return armFor(shoulderTip, underarm, { arm_length: values.arm_length!, upper_arm: values.upper_arm!, wrist: values.wrist });
  }, [draft, sleeve, arms, values]);
  // On the form to draw on, the arms show once they are measured, so a sleeve can be drawn on a sleeveless bodice too.
  const drawArm = useMemo(() => {
    if (!draft || !arms) return undefined;
    const { shoulderTip, underarm } = landmarks(draft);
    return armFor(shoulderTip, underarm, { arm_length: values.arm_length!, upper_arm: values.upper_arm!, wrist: values.wrist });
  }, [draft, arms, values]);
  const sleeves = useMemo(() => (draft && onForm ? sleeveRange(draft, values as BodiceMeasurements & SleeveMeasurements, choices.fit) : undefined), [draft, onForm, values, choices.fit]);
  const round = useMemo(() => (draft ? roundBodice(draft, values, sleeve) : undefined), [draft, values, sleeve]);
  const drapeJob = useMemo(() => (draft ? ({ kind: 'bodice', draft, sleeve } as const) : undefined), [draft, sleeve]);
  // With princess seams the bust and waist shaping is sewn into them, so the question is named for the shaping and its
  // pick says where it goes: the Ice Peplum's Shape step read "Darts: Bust and waist" over a top with no darts to sew
  // (pretend tester FP walk, Dec 9).
  const seamed = (choices.princess ?? 'none') !== 'none';
  const detail = { bustDart: choices.bustDart ?? 'side', princess: choices.princess ?? 'none', closure: choices.closure ?? 'back_zip', collar: choices.collar ?? 'none', back: valid.back ?? 'plain', structure: valid.structure ?? 'none', peplum: choices.peplum ?? 'none', peplumHem: choices.peplumHem ?? 'level', peplumSize: choices.peplumSize ?? 'standard', plungeDepth: choices.plungeDepth ?? 'standard' };
  // A draped neckline is its own shaping: the dart, seam, opening, collar and boning choices step aside.
  const draped = isDraped(choices);
  const valueOf = (id: (typeof BODICE_GROUPS)[number]['id']) =>
    id === 'sleeveShape' ? chosen.shape : id === 'sleeveFullness' ? (chosen.fullness ?? 'soft') : id === 'sleeveCut' ? (chosen.cut ?? 'set_in') : id === 'sleeveCuff' ? (chosen.cuff ?? 'none') : id === 'sleeve' ? chosen.length : id in detail ? detail[id as keyof typeof detail] : choices[id];
  // The simple view leaves moving the shaping to the pattern cutter's tools, unless it has been moved already.
  const moved = (id: string) => (id === 'bustDart' && detail.bustDart !== 'side') || (id === 'princess' && detail.princess !== 'none');
  const shown = (id: string) =>
    // A kimono sleeve is cut on at its named length, with no shape or cuff of its own.
    (id !== 'sleeveShape' || (chosen.length !== 'none' && chosen.cut !== 'kimono')) &&
    (id !== 'sleeveCut' || chosen.length !== 'none') &&
    // Only a gathered or flared sleeve has a fullness to pick; only a plunge has a depth.
    (id !== 'sleeveFullness' || hasFullness(chosen.shape)) &&
    (id !== 'plungeDepth' || (choices.neckline === 'plunge' && !choices.neck)) &&
    ((id !== 'peplumHem' && id !== 'peplumSize') || detail.peplum !== 'none') &&
    // A balloon's hem is gathered onto its underskirt, level all round: no hem shape to pick.
    (id !== 'peplumHem' || detail.peplum !== 'balloon') &&
    (id !== 'sleeveCuff' || (cuffShown(chosen) && chosen.cut !== 'kimono')) &&
    (id !== 'bustDart' || (choices.darts !== 'none' && detail.princess === 'none' && !boned)) &&
    ((id !== 'bustDart' && id !== 'princess') || can('dartMoves') || moved(id)) &&
    // A top below the shoulders always opens at the back and has no collar; a boned one is cut in panels.
    !(top && (id === 'closure' || id === 'collar' || id === 'back')) &&
    // A top that pulls on has no opening to pick.
    !(draft?.pullOn && id === 'closure') &&
    !(boned && id === 'princess') &&
    !(draped && (id === 'princess' || id === 'bustDart' || id === 'closure' || id === 'collar' || id === 'back' || id === 'structure'));

  // With a peplum on, the lengths it can't hang from step aside: picking one took the peplum off without a word, so the
  // Ice Peplum Top turned into a plain top (pretend-tester walk, Nov 18).
  const peplumLengthFits = (length: BodiceChoices['length']) => detail.peplum === 'none' || peplumLengthOk({ ...choices, length, dropCm: undefined });
  const allowed = (id: string, opt: string) => topAllowed(choices, id, opt) && baseAllowed(id, opt);
  const baseAllowed = (id: string, opt: string) =>
    id === 'darts'
      ? DARTS_FOR_FIT[choices.fit].includes(opt as BodiceChoices['darts'])
      : id === 'length'
        ? (hip || !needsHip(opt as BodiceChoices['length'])) && peplumLengthFits(opt as BodiceChoices['length'])
        : id === 'sleeve'
          ? (opt === 'none' || arms) && detailAllowed(choices, 'sleeve', opt)
          : id === 'sleeveShape'
            ? SHAPES_FOR_LENGTH[chosen.length].includes(opt as NonNullable<BodiceChoices['sleeveShape']>)
            : id === 'sleeveCuff'
              ? cuffAllowed(opt as Cuff, chosen.length, chosen.shape)
            : id === 'sleeveCut'
              ? detailAllowed(choices, 'sleeveCut', opt)
            : id === 'princess' || id === 'bustDart' || id === 'closure' || id === 'collar' || id === 'back' || id === 'structure' || id === 'peplum'
              ? detailAllowed(choices, id, opt)
              : true;


  const choose = (c: BodiceChoices, group?: string) => {
    // A tighter fit needs more shaping, so moving to it brings the darts back.
    const darts = dartsFor(c);
    const next = { ...c, darts };
    // Picking a named fit, length or neckline lets go of the dragged or drawn one.
    for (const k of (group && REPLACES[group]) || []) delete next[k];
    // A head size set on the From history dial belongs to that detail: picking a sleeve shape or fullness here lets go of it,
    // so the chip picked is the one that counts.
    if (group && VOLUME_GROUPS.includes(group)) delete next.sleeveVolume;
    // Each sleeve length allows only some shapes; keep the chosen one when it still fits.
    // Details the other choices no longer allow (a collar on a V-neck, say) fall back to the plain ones.
    change(validDetails({ ...next, sleeveShape: sleeveOf(next).shape }));
  };

  // The garment's own views: the front sketch, the flat drawing, all round on the form. No Back view (Cat,
  // 2026-11-02): every back choice is picked in the steps, and All round shows the back as it turns.
  const garmentViews: [Side | 'flat' | 'round', string][] = [
    ['front', 'Front'],
    ['flat', 'Flat'],
    ['round', 'All round'],
  ];

  if (onForm && draft) {
    return (
      <GarmentFabric fabric={fabric}>
      <DrawOnForm<BodiceChoices>
        allRound={round ? { round, drape: drapeJob, m: values, fabric, striped: matchKind(fabric) } : undefined}
        body={formWidth(draft, m)}
        m={m}
        legs={false}
        bottom={Math.max(landmarks(draft).waistY + (hip ? dropRange(m, choices.length, choices.shirtCut).max : 0) + 6, drawArm ? drawArm.wristY + 3 : 0)}
        arms={drawArm}
        // The bodice as cloth on the form, a calico toile until a fabric is picked, so each line visibly changes it.
        cloth={flat ? wornShapes(flat) : undefined}
        flatLines={flat ? wornLines(flat) : undefined}
        backCloth={flat ? wornShapes(flat, 1) : undefined}
        backFlatLines={flat ? wornLines(flat, 1) : undefined}
        sleeve={drawArm ? sleeve : undefined}
        underarmY={landmarks(draft).underarm.y}
        kinds={[
          ['neckline', 'Neckline'],
          ['seam', 'Seam'],
          ['drape', 'Drape'],
          ...(drawArm && sleeves ? ([['sleeve', 'Sleeve']] as [FormLine, string][]) : []),
          ['collar', 'Collar'],
          ['front', 'Front'],
          ['fit', 'Side'],
          ['hem', 'Hem'],
        ]}
        help={{
          collar: 'Draw the collar round the neck: standing up above the neckline for a band, lying flat and rounded for a Peter Pan, coming to points for a shirt collar, hanging down at the centre for a bow.',
          front: 'Draw down the front: straight down the centre for buttons, or from the neck crossing to the side at the waist for a wrap. On the back, down the centre for the zip.',
        }}
        lines={(side) => {
          const uneven = side === 'front' ? unevenNecklineLines(draft) : [];
          return { ...bodiceLines(draft, side), hem: [bodiceHemLine(draft, side)], ...(uneven.length ? { neckline: uneven } : {}), ...(drawArm ? sleeveEndLines(drawArm, sleeve) : {}) };
        }}
        choices={choices}
        onChoices={onChoices}
        read={(kind, side, stroke) =>
          kind === 'neckline'
            ? orNeckline(readUnevenNeckline(stroke, draft, choices, 'bodice', side), () => readNeckline(stroke, draft, choices, 'bodice', side))
            : kind === 'seam'
              ? orSeam(readSeamLine(stroke, draft, choices, 'bodice', side), () => readSeam(stroke, draft, choices, 'bodice', side))
              : kind === 'drape'
                ? readDrape(stroke, draft, choices, 'bodice')
                : kind === 'fit'
                  ? readFit(stroke, draft, m, choices)
                  : kind === 'sleeve' && drawArm && sleeves
                    ? readBodiceSleeve(stroke, draft, drawArm, sleeves, choices, 'bodice')
                    : kind === 'collar'
                      ? readCollar(stroke, draft, choices, 'bodice')
                      : kind === 'front'
                        ? readFront(stroke, draft, choices, 'bodice', side)
                    : readBodiceHemShape(stroke, draft, m, choices, side)
        }
        onDone={() => {
          // Back on the view drawn from, not switched to Pattern: the jump made the journey feel rough (Cat, Nov 29).
          change(choices, onForm);
          setOnForm(undefined);
        }}
        onCancel={() => {
          onChoices(onForm);
          setOnForm(undefined);
        }}
      />
      </GarmentFabric>
    );
  }

  // The Front drawing: shown on Front, and standing in for the sewn All round when that fails its score.
  const sketch = draft ? (
    <GarmentFabric fabric={fabric}>
      <BodiceShape
        draft={draft}
        m={m}
        choices={choices}
        side={side}
        drawing={drawing}
        sleeve={sleeve}
        arms={formArm}
        label={`${title}, ${side} view. Drag the hem to change the length, or the side to change the fit.`}
        onLive={onChoices}
        onDone={(before, after) => change(after, before)}
      />
    </GarmentFabric>
  ) : undefined;
  return (
    <StyleLayout
      error={error}
      fabric={fabric}
      onEditMeasurements={onEditMeasurements}
      onPrint={onNext}
      flat={flat}
      undo={undoer}
      // A collared button front is named as a shirt, as the Shirt tile on What to make starts it (Dec 5).
      label={dressLength ? 'your shirt dress' : choices.collar === 'shirt' && choices.closure === 'front_buttons' ? 'your shirt' : 'your top'}
      garment="bodice"
      name={title}
      metres={draft ? bodiceFabricMetres(draft, sleeve, cutSingle(fabric?.special), topStrips(draft, sleeve, fabric, finish)) : undefined}
      ready={!!draft}
      onChooseGarment={onChooseGarment}
      onPhoto={onPhoto}
      photo={photo}
      mode={mode}
      onMode={onMode}
      finished={
        draft && (
          <FinishedTable
            lines={finishedLines([
              ...bodiceSpec(values as BodiceMeasurements, draft, choices.length, choices.dropCm),
              ...(sleeve ? sleeveSpec(values as SleeveMeasurements, sleeve) : []),
            ])}
            noun={dressLength ? 'Dress' : 'Top'}
          >
            {(ease.waist + extra.waist < 0 || extra.bust > 0) && (
              <p className="muted small">
                {ease.waist + extra.waist < 0 ? 'Held in at the waist on purpose, so it holds you like a corset. ' : ''}
                {extra.bust ? `The ease includes ${extra.bust} cm at the bust and ${extra.waist} cm at the waist for your heavy fabric.` : ''}
              </p>
            )}
          </FinishedTable>
        )
      }
    >
      <section className="card numbered" aria-labelledby="opts">
        {BODICE_GROUPS.filter((g) => shown(g.id)).map((g) => (
          <Group key={g.id} label={g.id === 'length' && draft?.peplum ? 'Peplum seam' : g.id === 'darts' && seamed ? 'Shaping' : g.label} tab={PRO_GROUPS.includes(g.id) ? PRO : undefined} shaped={g.id === 'length' && setDrop > 0 ? `${Math.round(setDrop * 10) / 10} cm below the waist` : g.id === 'neckline' && drawnNeck(choices) ? 'Drawn by hand' : handShaped(choices, g.id) ? g.options.find(([id]) => id === valueOf(g.id))?.[1] : undefined}>
            {/* Above the pictures, not under them: greyed sleeves read as locked until the reason is seen (cold read, Nov 14). */}
            {g.id === 'sleeve' && !arms && (
              <p className="muted small sleeve-why">
                Sleeves need your arm measurements.{' '}
                <button type="button" className="link inline-link" onClick={onEditMeasurements}>
                  Add them
                </button>
              </p>
            )}
            {g.id === 'sleeveShape' && shapesWhy(chosen.length, g.options) && <p className="muted small sleeve-why">{shapesWhy(chosen.length, g.options)}</p>}
            <div className={chipsClass('bodice', g.id)}>
              {g.options.map(([id, named]) => {
                const label = g.id === 'darts' && seamed && id === 'bust_waist' ? 'In the princess seams' : named;
                return (
                <button
                  key={id}
                  type="button"
                  className={valueOf(g.id) === id && !handShaped(choices, g.id) ? 'chip on' : 'chip'}
                  aria-pressed={valueOf(g.id) === id && !handShaped(choices, g.id)}
                  disabled={!allowed(g.id, id)}
                  onClick={() => choose({ ...choices, [g.id]: id }, g.id)}
                >
                  <ChoicePic set="bodice" group={g.id} id={id} />
                  {/* The Ice Peplum closes with buttons and loops where the zip would go: Style said Back zip, and a tester
                      buying notions from it would buy a zip (EG walk, Nov 24). */}
                  {g.id === 'closure' && id === 'back_zip' && draft?.backLoops ? 'Back buttons and loops' : label}
                  {optionInTesting(g.id, id) && <TestingTag tool="new_details" />}
                  {oversizedInTesting(g.id, id) && <TestingTag tool="oversized" />}
                  {/* One In testing tag: the balloon carries its own. */}
                  {g.id === 'peplum' && id !== 'none' && id !== 'balloon' && hemDrop(m, choices) > 0 && <TestingTag tool="low_peplum" />}
                  {g.id === 'neckline' && id === 'plunge' && <TestingTag tool="plunge" />}
                  {g.id === 'collar' && id === 'polo' && <TestingTag tool="polo_collar" />}
                  {g.id === 'peplumHem' && id === 'high_low' && <TestingTag tool="high_low_peplum" />}
                  {g.id === 'peplumSize' && id === 'big' && <TestingTag tool="big_peplum" />}
                  {g.id === 'peplum' && id === 'balloon' && <TestingTag tool="balloon_peplum" />}
                  {g.id === 'length' && id === 'cropped' && <TestingTag tool="cropped_top" />}
                  {g.id === 'plungeDepth' && id === 'waist' && <TestingTag tool="waist_plunge" />}
                  {g.id === 'sleeveFullness' && id === 'full' && <TestingTag tool="full_sleeve" />}
                  {g.id === 'sleeveShape' && (id === 'bell' || id === 'trumpet') && <TestingTag tool="flared_sleeves" />}
                  {g.id === 'sleeveShape' && id === 'lantern' && <TestingTag tool="lantern_sleeves" />}
                  {g.id === 'sleeveShape' && id === 'gigot' && <TestingTag tool="gigot_sleeves" />}
                  {g.id === 'sleeveCuff' && id === 'oversized' && <TestingTag tool="oversized_cuff" />}
                </button>
                );
              })}
            </div>
            {/* (The line under it says buttons and loops too: it said "A zip down the centre back", EI stills, Nov 26.) */}
            {g.id === 'closure' && draft?.backLoops ? (
              <Explain set="bodice" group={g.id} options={g.options.map(([id, label]) => [id, id === 'back_zip' ? 'Back buttons and loops' : label] as const)} pick={valueOf(g.id)} say={valueOf(g.id) === 'back_zip' ? 'Buttons and loops down the centre back.' : undefined} />
            ) : g.id === 'darts' && seamed ? (
              <Explain set="bodice" group={g.id} options={g.options.map(([id, label]) => [id, id === 'bust_waist' ? 'In the princess seams' : label] as const)} pick={valueOf(g.id)} say={valueOf(g.id) === 'bust_waist' ? 'The princess seams shape it at the bust and waist. The closest fit.' : undefined} />
            ) : (
              <Explain set="bodice" group={g.id} options={g.options} pick={handShaped(choices, g.id) ? undefined : valueOf(g.id)} />
            )}
            {/* The Ice Peplum carries its own bust ease since fit week, so no fit is pressed: on a phone the open question showed
                four fits, none picked and no line, while the computer's folded line said Fitted (pretend tester FQ walk, Dec 9). */}
            {g.id === 'fit' && handShaped(choices, 'fit') && choices.bustEase !== undefined && (
              <p className="muted small shaped-why">
                {FIT_NAMES[choices.fit]}, with {Math.round(choices.bustEase * 10) / 10} cm of ease at the bust, as on the drawing. Tap a fit to use its usual ease.
              </p>
            )}
            {g.id === 'neckline' && drawnNeck(choices) && (
              <p className="muted small">
                Drawn by hand.{' '}
                <button type="button" className="link inline-link" onClick={() => choose({ ...choices }, 'neckline')}>
                  Use the {NECK_NAMES[choices.neckline]} instead
                </button>
              </p>
            )}
            {g.id === 'length' && detail.peplum !== 'none' && BODICE_GROUPS.find((x) => x.id === 'length')!.options.some(([l]) => !peplumLengthFits(l)) && (
              <p className="muted small">A peplum hangs from the waist, so the longer lengths step aside. Take the peplum off for a longer top.</p>
            )}
            {g.id === 'length' && !hip && (
              <p className="muted small">
                For hip lengths, add your full hip and waist to hip.{' '}
                <button type="button" className="link inline-link" onClick={onAddHip}>
                  Add them
                </button>
              </p>
            )}
            {g.id === 'sleeveCut' && SLEEVE_CUTS.map(([c]) => sleeveCutBlocked(choices, c)).find(Boolean) && <p className="muted small">{SLEEVE_CUTS.map(([c]) => sleeveCutBlocked(choices, c)).find(Boolean)}</p>}
            {g.id === 'sleeve' && arms && chosen.cut !== 'kimono' && <SleeveSlider sleeve={sleeve} choices={choices} onChoices={(c) => change(validDetails(c))} />}
            {g.id === 'neckline' && draped && (
              <p className="muted small">
                {choices.neckline === 'cowl'
                  ? 'The front is cut on the bias and falls in soft folds. It needs a fluid fabric. No collar or princess seams.'
                  : (
                    <>
                    <span className="seg" role="group" aria-label="Which shoulder">
                      {(['left', 'right'] as const).map((sh) => (
                        <button key={sh} type="button" aria-pressed={(choices.shoulder ?? 'left') === sh} className={(choices.shoulder ?? 'left') === sh ? 'on' : ''} onClick={() => change(sh === 'right' ? { ...choices, shoulder: sh } : (({ shoulder: _s, ...rest }) => rest)(choices))}>
                          {sh}
                        </button>
                      ))}
                    </span>{' '}
                      Over your {choices.shoulder ?? 'left'} shoulder, with a zip in the {choices.shoulder === 'right' ? 'left' : 'right'} side seam. No collar or princess seams.
                    </>
                  )}
              </p>
            )}
            {g.id === 'sleeve' && !choices.neck && choices.neckline === 'one_shoulder' && <p className="muted small">A one-shoulder top is sleeveless.</p>}
            {g.id === 'peplum' && (choices.length !== 'waist' && choices.length !== 'cropped' || (choices.dropCm !== undefined && choices.dropCm >= 3)) && <p className="muted small">A peplum sits on a waist-length or cropped top.</p>}
            {g.id === 'structure' && !top && <p className="muted small">Boning and a shirred back need a strapless, sweetheart or cami top.</p>}
            {g.id === 'structure' && isStrapless(choices.neckline) && <p className="muted small">A strapless top needs something to hold it up: boning, or a shirred back.</p>}
            {g.id === 'structure' && valid.structure === 'shirred' && (
              <p className="muted small">The back is cut {SHIRR.ratio} times as wide as it sits and shirred with rows of elastic thread, so the top pulls on with no zip. The front stays smooth, lined to itself.</p>
            )}
            {g.id === 'structure' && boned && <p className="muted small">Boned bodices are fitted and waist length, with the shaping in princess panels.</p>}
            {g.id === 'sleeve' && top && <p className="muted small">Sleeves need shoulders, so they go with the higher necklines.</p>}
            {g.id === 'princess' && choices.darts !== 'bust_waist' && <p className="muted small">Princess seams carry the bust and waist darts, so they need both.</p>}
            {g.id === 'collar' && choices.neck && <p className="muted small">Collars sit on the named necklines, not a drawn one.</p>}
            {g.id === 'collar' && !choices.neck && choices.neckline !== 'crew' && <p className="muted small">Collars sit on a crew neck (a Peter Pan on a scoop neck too, a pussy bow on a V).</p>}
            {g.id === 'collar' && detail.back !== 'plain' && <p className="muted small">A collar goes round the back neck, so it needs a plain back.</p>}
            {g.id === 'back' && ['scoop', 'v', 'keyhole'].map((b) => backBlocked(choices, b as BackNeck)).find(Boolean) && (
              <p className="muted small">{['scoop', 'v', 'keyhole'].map((b) => backBlocked(choices, b as BackNeck)).find(Boolean)}</p>
            )}
            {g.id === 'collar' && !choices.neck && choices.neckline === 'crew' && detail.closure !== 'front_buttons' && <p className="muted small">A shirt collar needs the front buttons.</p>}
            {/* Picked as "Bust and waist" with princess seams on, it read as darts on a top that has none (DW walk, Nov 21). */}
            {g.id === 'darts' && detail.princess !== 'none' && choices.darts === 'bust_waist' && <p className="muted small">With princess seams, this shaping is sewn into the seams: there are no darts to sew.</p>}
            {g.id === 'darts' && choices.fit !== 'relaxed' && (
              <p className="muted small">{choices.fit === 'fitted' ? (seamed ? 'A fitted top needs its bust and waist shaping.' : 'A fitted top needs bust and waist darts.') : choices.fit === 'oversized' ? 'An oversized top has no darts: its width covers the bust.' : 'Choose a relaxed fit to go without darts.'}</p>
            )}
          </Group>
        ))}
        {can('insideFinish') && (
          <TabPanel tab={PRO}>
            <p className="eyebrow">Inside the top</p>
            <FinishChoices
              garment="bodice"
              finish={finish}
              onFinish={onFinish}
              sleeved={chosen.length !== 'none'}
              edgeIds={boned ? ['lined'] : top ? ['binding', 'lined'] : undefined}
              edgeLegend={top ? 'Top edge' : undefined}
            />
          </TabPanel>
        )}
        {/* Details from past eras to mix into this top (Cat's era picks, Dec 25), on the Details step. */}
        <FromHistory choices={choices} garment="bodice" onChoices={(c) => choose(c)} />
        {draft && (
          <TabPanel tab={FABRIC}>
            <FabricCard metres={bodiceFabricMetres(draft, sleeve, cutSingle(fabric?.special), topStrips(draft, sleeve, fabric, finish))} advice={bodiceFabrics(valid)} fabric={fabric}>
              <FabricSwatches finish={finish} onFinish={onFinish} garment="bodice" details sleeved={sleeveOf(choices).length !== 'none'} cuffed={!!sleeveOf(choices).cuff} />
            </FabricCard>
          </TabPanel>
        )}
      </section>

      <section className="card grow" aria-label="Preview">
        <PreviewSwitch
          look={view === 'pattern' ? 'pattern' : 'garment'}
          onLook={(l) => {
            setView(l === 'pattern' ? 'pattern' : 'sketch');
            setDrawing(false);
          }}
        />
        <div className="row between wrap">
          {/* The view bar stays on the pattern too, with Pattern lit at its end (Cat, Nov 8). */}
          {draft ? (
            <GarmentViews
              views={garmentViews.filter(([id]) => (id === 'round' ? !!round : id === 'flat' ? !!flat : true))}
              view={view === 'sketch' ? side : view}
              onView={(v) => {
                if (v === 'round' || v === 'flat') setView(v);
                else {
                  setSide(v);
                  setView('sketch');
                }
                setDrawing(false);
              }}
            />
          ) : (
            <span />
          )}
          {view === 'pattern' && canFit && (
            <InCorner>
              <FitSwitch on={fit} onChange={setFit} />
            </InCorner>
          )}
          <InCorner>
            {view === 'sketch' && draft && drawing && (
              <>
                <button type="button" className="ghost on" aria-pressed="true" onClick={() => setDrawing(false)}>
                  Done
                </button>
                {/* Clear takes the drawn line away, back to the plain one (Cat, 2026-10-31). */}
                {choices.neck && (
                  <button type="button" className="ghost draw-clear" onClick={() => change({ ...choices, neck: undefined })}>
                    Clear
                  </button>
                )}
              </>
            )}
          </InCorner>
          {/* Draw stands alone in the drawing's bottom-right corner (Cat, Nov 29). */}
          <InCorner low>
            {view === 'sketch' && draft && !drawing &&
              (top ? (
                <button type="button" className="link small" aria-label="Draw on your form" onClick={() => setOnForm(choices)}>
                  <span className="tool-word">Draw</span>
                </button>
              ) : (
                <DrawMenu>
                  <button type="button" onClick={() => setOnForm(choices)}>
                    Draw on your form
                  </button>
                  <button type="button" onClick={() => setDrawing(true)}>
                    Draw neck
                  </button>
                </DrawMenu>
              ))}
          </InCorner>
        </div>
        <div className="preview">
          {error && <p className="msg error">{error}</p>}
          {view === 'sketch' && sketch}
          {round && view === 'round' && <AllRound round={round} drape={drapeJob} m={values} fabric={fabric} striped={matchKind(fabric)} fallback={sketch} label={`The ${title} on your form, turning, with its seams, darts and hem all the way round. Drag to turn it.`} />}
          {flat && view === 'flat' && (
            <GarmentFabric fabric={fabric}>
              <TechFlatView flat={flat} title={title} />
            </GarmentFabric>
          )}
          {draft && sheet && view === 'pattern' && !(fit && canFit) && (
            <PatternPane onPlay={() => setPlay(play + 1)}><PatternPreview paper sheet={sheet} play={play} names={named.map((pc) => pc.name)} label={`Front and back pattern pieces for a ${title}`} /></PatternPane>
          )}
          {view === 'pattern' && fit && canFit && <EaseMapView views={easeMap!} label={`The fit of the ${title}, on its pattern pieces`} />}
          <UndoToast undo={undoer} />
        </div>
        {view === 'sketch' && (
          <p className={drawing ? 'muted small keep' : 'muted small'}>
            {drawing
              ? side === 'front'
                ? 'Draw the neckline across the front, from the shoulder down to where you want it. Both sides match, and it’s smoothed into a curve that sews.'
                : 'Draw down the back to set how low the back neckline goes.'
              : hip
                ? 'Drag the hem up or down for length, or the side out and in for a looser or closer fit.'
                : 'Drag the side out and in for a looser or closer fit.'}
            {chosen.length !== 'none' ? ' Sleeves show on the flat.' : ''}
          </p>
        )}
        {view === 'flat' && <p className="muted small">The technical flat, front and back, drawn to scale.</p>}
        {/* On the first step only, with the way to fix it: it stood over every step and wasn't on the page to mend it (EH walk). */}
        <OnFirstStep>
          {draft?.warnings.map((w) => (
            <p key={w} className="msg small">
              {friendly(w)}{' '}
              <button type="button" className="link inline-link" onClick={onEditMeasurements}>
                Edit measurements
              </button>
            </p>
          ))}
        </OnFirstStep>
      </section>

      <aside className="card" aria-labelledby="sum">
        <h2 id="sum">Summary</h2>
        <PiecesList pieces={named} />
        {draft && <FabricSummary metres={bodiceFabricMetres(draft, sleeve, cutSingle(fabric?.special), topStrips(draft, sleeve, fabric, finish))} fabric={fabric} />}
        <p className="muted small">
          {detail.closure === 'front_buttons'
            ? `Buttons down the centre front${draft?.buttons ? ` (${draft.buttons.count})` : ''}, with front facings.`
            : draft?.wrap
              ? `The fronts cross over and tie at the waist, with no zip: the two fronts are one piece cut as a pair, and the back is cut on the fold. Ties ${draft.wrap.ties.outer} cm and ${draft.wrap.ties.inner} cm.`
            : draft?.drape?.kind === 'one_shoulder'
              ? `With a zip in the ${zipSide(draft)} side seam.`
              : draft?.pullOn
                ? 'No opening: it goes on over the head.'
                : // The Ice Peplum closes with buttons and loops, as its pattern and steps say: "With a centre back zip" here
                  // sent six cold tester walkers looking for a zip (Dec 23).
                  draft?.backLoops
                  ? `${loopsFor(draft)} small buttons and loops down the centre back.`
                  : 'With a centre back zip.'}{' '}
          {chosen.length === 'none'
            ? 'Sleeveless.'
            : 'The sleeves are drafted to fit your armholes, with their ease set where a tailor sets it.'}
          {draft?.peplum ? ` A ${draft.peplum.kind} peplum, ${draft.peplum.depthCm} cm long${draft.drop > 0 ? `, sewn on ${draft.drop} cm below the waist` : ''}.` : ''}
          {boned ? ' Boned like a corset: each panel is cut again from coutil and from lining, with boning over every seam and a grosgrain waist stay inside.' : ''}
          {choices.neckline === 'cami' ? ' The rouleau straps are given as measurements on the pattern.' : ''}
          {!boned && !draped && (detail.princess !== 'none' || detail.bustDart !== 'side') ? ' The shaping is moved the way a pattern cutter does it: the garment sews up to exactly the same fit.' : ''}
        </p>
        <SummaryActions ready={!!draft} onNext={onNext} saveState={saveState} onSave={onSave} onAccount={onAccount} onEditMeasurements={onEditMeasurements} />
      </aside>
    </StyleLayout>
  );
}
