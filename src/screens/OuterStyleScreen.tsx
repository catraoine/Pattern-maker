import { matchKind } from '../engine/prints';
import { useMemo, useState } from 'react';
import { layout } from '../engine/export';
import { outerSpec } from '../engine/spec';
import { FinishedTable, finishedLines } from '../ui/FinishedTable';
import { OuterDraft, OuterMeasurements, lapelled, outerDrop } from '../engine/outerwear';
import { outerFlat, wornBehindNeck, wornLines, wornShapes } from '../engine/flat';
import { needsArms } from '../engine/sleeve';
import { OuterChoices, describeOuter, outerAllowed, outerWord, outerGroups, oversizeOuter } from '../garments';
import { TestingTag } from '../ui/TestingTag';
import { TechFlatView } from '../ui/TechFlatView';
import { AllRound } from '../ui/AllRound';
import { roundOuter } from '../engine/allRound';
import { FabricSwatches, GarmentFabric } from '../ui/FabricFill';
import { MeasurementValues } from '../measurements';
import { PatternPreview } from '../ui/Preview';
import { PatternPane } from '../ui/PointEditor';
import { UndoToast, useUndo } from '../ui/useUndo';
import { EaseMapView } from '../ui/EaseMapView';
import { FitSwitch, GarmentViews, PreviewSwitch } from '../ui/PreviewSwitch';
import type { EaseView } from '../engine/easeMap';
import { FinishChoices } from '../ui/FinishChoices';
import { Mode, ProTool, shows } from '../mode';
import type { Finish } from '../savedWork';
import { MyFabric, fabricEase, outerFabrics } from '../engine/fabrics';
import { FabricCard, FabricSummary } from '../ui/FabricCard';
import { ChoicePic, chipsClass } from '../ui/ChoicePic';
import { Explain } from '../ui/Explain';
import { outerSay } from '../explain';
import { OUTER_SLEEVE_HELP, readOuterSleeve } from '../ui/formSleeves';
import { outerPocketLines, readOuterPocket, readOuterVent } from '../ui/formOuter';
import { DrawOnForm, armFor, formWidth } from '../ui/DrawOnForm';
import { FormSketch } from '../ui/FormSketch';
import { FormLine, landmarks } from '../ui/formLines';
import { outerLines, readOuterCollar, readOuterFit, readOuterFront, readOuterHem, readOuterShaping } from '../ui/formTops';
import { FABRIC, Group, InCorner, PRO, StyleLayout, TabPanel } from '../ui/StyleLayout';
import { PiecesList, SummaryActions, formViews } from '../ui/StyleSummary';

import { outerFabricMetres } from '../fabricAmounts';
import { sewnOuter } from '../ui/drapeClient';
import { houseVest } from '../collection';

interface Props {
  /** Start from a photo, and the photo this garment was matched to while the app is open. */
  onPhoto?: () => void;
  photo?: string;
  choices: OuterChoices;
  onChoices: (c: OuterChoices) => void;
  /** Open the list of what to make, to pick another garment. */
  onChooseGarment: () => void;
  values: MeasurementValues;
  draft?: OuterDraft;
  error?: string;
  onEditMeasurements: () => void;
  onNext: () => void;
  saveState: 'can' | 'saved' | 'full';
  onSave: () => void;
  onAccount: () => void;
  easeMap?: EaseView[];
  finish: Finish;
  onFinish: (f: Finish) => void;
  fabric?: MyFabric;
  /** Simple or all tools; all when not given. */
  mode?: Mode;
  onMode?: (m: Mode) => void;
}

export function OuterStyleScreen({ onPhoto, photo, choices, onChoices: setChoices, onChooseGarment, values, draft, error, onEditMeasurements, onNext, saveState, onSave, onAccount, easeMap, finish, onFinish, fabric, mode = 'all', onMode }: Props) {
  const undo = useUndo(choices, setChoices);
  const onChoices = undo.change;
  const can = (t: ProTool) => shows(mode, t);
  /** The picked option of a group; lapels read classic when not chosen yet. */
  const pick = (id: string): string | undefined => (id === 'lapel' ? choices.lapel ?? 'classic' : id === 'chest' ? choices.chest ?? 'none' : id === 'sleeveWidth' ? choices.sleeveWidth ?? 'standard' : (choices[id as keyof OuterChoices] as string | undefined));
  const [view, setView] = useState<'sketch' | 'flat' | 'round' | 'pattern'>('sketch');
  /** Drawing on the form: the choices from before, to keep or go back to. */
  const [onForm, setOnForm] = useState<OuterChoices>();
  const [fit, setFit] = useState(false);
  const canFit = !!easeMap?.length && can('easeMap');
  const kind = choices.garment;
  // What it's called on this screen: a jacket without sleeves is a vest.
  const word = outerWord(choices);
  // A vest can be made without the arms; sleeves can't be drafted until they're taken, so they're greyed with the
  // reason above them, as on a top (code review, Nov 15: picking one drew nothing and asked for nothing).
  const arms = !needsArms(values as OuterMeasurements);
  const pieces = useMemo(() => draft?.pieces ?? [], [draft]);
  const sheet = useMemo(() => (draft ? layout(pieces, '', [], undefined, { upright: true }) : undefined), [draft, pieces]);
  const flat = useMemo(() => (draft ? outerFlat(draft) : undefined), [draft]);
  const title = describeOuter(choices);
  const round = useMemo(() => (draft ? roundOuter(draft, values) : undefined), [draft, values]);
  const drapeJob = useMemo(() => (draft && (sewnOuter() || houseVest(choices)) ? ({ kind: 'outer', draft, boxy: choices.shaping === 'boxy' || (choices.fit as string) === 'oversized' } as const) : undefined), [draft, choices]);
  const extra = fabricEase(fabric, kind);

  const m = values as OuterMeasurements;
  const waistY = draft ? landmarks(draft.base).waistY : 0;
  const longest = kind === 'coat' ? 'midi' : 'long';
  const formBody = useMemo(() => (draft ? formWidth(draft.base, m) : undefined), [draft, m]);
  const formLines = useMemo(() => (draft ? outerLines(draft) : {}), [draft]);
  const clothShapes = useMemo(() => (flat ? wornShapes(flat) : undefined), [flat]);
  const behindNeck = useMemo(() => (flat ? wornBehindNeck(flat) : undefined), [flat]);
  const flatLines = useMemo(() => (flat ? wornLines(flat) : undefined), [flat]);
  const formArm = useMemo(() => {
    // (Sleeveless, a waistcoat: no sleeve to draw on the arm, so the arm isn't drawn.)
    if (!draft || draft.sleeveless || !m.arm_length || !m.upper_arm) return undefined;
    const { shoulderTip, underarm } = landmarks(draft.base);
    return armFor(shoulderTip, underarm, { arm_length: m.arm_length, upper_arm: m.upper_arm, wrist: m.wrist });
  }, [draft, m]);

  if (onForm && draft) {
    return (
      <GarmentFabric fabric={fabric}>
      <DrawOnForm<OuterChoices>
        allRound={round ? { round, drape: drapeJob, m: values, fabric, striped: matchKind(fabric) } : undefined}
        cloth={clothShapes}
        behindNeck={behindNeck}
        flatLines={flatLines}
        backCloth={flat ? wornShapes(flat, 1) : undefined}
        backFlatLines={flat ? wornLines(flat, 1) : undefined}
        arms={formArm}
        sleeve={formArm ? draft.sleeve : undefined}
        underarmY={landmarks(draft.base).underarm.y}
        body={formWidth(draft.base, m)}
        m={m}
        legs={kind === 'coat'}
        bottom={waistY + outerDrop(m, longest) + 6}
        backs={false}
        kinds={[
          ['hem', 'Hem'],
          ['fit', 'Side'],
          ['front', 'Front edge'],
          ['collar', 'Collar'],
          ['seam', 'Shaping'],
          ...(formArm ? ([['sleeve', 'Sleeve']] as [FormLine, string][]) : []),
          ['pocket', 'Pocket'],
          ['vent', 'Vent'],
        ]}
        help={{
          hem: `Draw across where you want the hem: it takes the nearest of the ${word}’s lengths. Curve it up to the front edge at the centre for a cutaway front.`,
          fit: `Draw down the side: closer to the body for a closer fit${kind === 'coat' ? ', and out from the hip to the hem for an A-line coat' : ''}.`,
          seam: 'Draw from the armhole through the bust down to the waist for princess seams. Any other line keeps the darts.',
          sleeve: OUTER_SLEEVE_HELP,
          pocket: 'Draw a box on the front for a patch pocket, or a short level line for a welt pocket, where it should go.',
          vent: 'Draw straight up from the hem at the centre for a back vent, as long as you want it. Across the hem there closes it.',
        }}
        lines={() => ({ ...outerLines(draft), ...outerPocketLines(draft) })}
        choices={choices}
        onChoices={setChoices}
        read={(line, _side, stroke) =>
          line === 'hem'
            ? readOuterHem(stroke, draft, m, choices)
            : line === 'fit'
              ? readOuterFit(stroke, draft, m, choices)
              : line === 'front'
                ? readOuterFront(stroke, draft, choices)
                : line === 'collar'
                  ? readOuterCollar(stroke, draft, choices)
                  : line === 'sleeve' && formArm
                    ? readOuterSleeve(stroke, formArm, landmarks(draft.base).neckPoint, choices)
                    : line === 'pocket'
                      ? readOuterPocket(stroke, choices)
                      : line === 'vent'
                        ? readOuterVent(stroke, draft, choices)
                        : readOuterShaping(stroke, draft, choices)
        }
        onDone={() => {
          // Back on the view drawn from, not switched to Pattern: the jump made the journey feel rough (Cat, Nov 29).
          undo.change(choices, onForm);
          setOnForm(undefined);
        }}
        onCancel={() => {
          setChoices(onForm);
          setOnForm(undefined);
        }}
      />
      </GarmentFabric>
    );
  }

  // The Front drawing: shown on Front, and standing in for the sewn All round when that fails its score.
  const sketch = formBody ? (
    <GarmentFabric fabric={fabric}>
      <FormSketch body={formBody} m={m} legs={kind === 'coat'} bottom={waistY + outerDrop(m, longest) + 6} lines={formLines} cloth={clothShapes} behindNeck={behindNeck} flatLines={flatLines} arms={formArm} sleeve={formArm ? draft?.sleeve : undefined} underarmY={draft ? landmarks(draft.base).underarm.y : undefined} label={`The ${title.toLowerCase()} on your form`} />
    </GarmentFabric>
  ) : undefined;
  return (
    <StyleLayout
      error={error}
      fabric={fabric}
      onEditMeasurements={onEditMeasurements}
      onPrint={onNext}
      flat={flat}
      undo={undo}
      label={`your ${word}`}
      garment={kind}
      name={title}
      metres={draft ? outerFabricMetres(draft) : undefined}
      ready={!!draft}
      onChooseGarment={onChooseGarment}
      onPhoto={onPhoto}
      photo={photo}
      mode={mode}
      onMode={onMode}
      finished={
        draft && (
          <FinishedTable lines={finishedLines(outerSpec(values as OuterMeasurements, draft))} noun={word === 'coat' ? 'Coat' : word === 'vest' ? 'Vest' : 'Jacket'}>
            <p className="muted small">
              Room to wear it {kind === 'coat' ? 'over a jacket or a thick jumper' : 'over a blouse or a fine knit'}
              {extra.bust ? `, ${extra.bust} cm of the bust ease for your heavy fabric` : ''}.
            </p>
          </FinishedTable>
        )
      }
    >
      <section className="card numbered" aria-labelledby="opts">
        {outerGroups(kind, choices)
          .filter((g) => g.id !== 'lapel' || lapelled(choices.collar))
          // Width only on a straight or raglan sleeve: a tailored or elbow-dart one tapers to the wrist by design.
          .filter((g) => g.id !== 'sleeveWidth' || choices.sleeve === 'straight' || choices.sleeve === 'raglan')
          .map((g) => (
          <Group key={g.id} label={g.label}>
            {g.id === 'sleeve' && !arms && (
              <p className="muted small sleeve-why">
                Sleeves need your arm measurements.{' '}
                <button type="button" className="link inline-link" onClick={onEditMeasurements}>
                  Add them
                </button>
              </p>
            )}
            <div className={chipsClass(kind, g.id)}>
              {g.options.map(([id, label]) => {
                const allowed = outerAllowed(choices, g.id, id) && (arms || g.id !== 'sleeve' || id === 'none');
                return (
                  <button
                    key={id}
                    type="button"
                    className={pick(g.id) === id ? 'chip on' : 'chip'}
                    aria-pressed={pick(g.id) === id}
                    disabled={!allowed}
                    onClick={() => {
                      // An oversized cut goes boxy, with no pads and a plain sleeve.
                      let next = { ...choices, [g.id]: id } as OuterChoices;
                      if (g.id === 'fit') next = oversizeOuter(next);
                      // A hem measured off a photo or set by a look (the Black Vest's 30 cm below the waist) held over a
                      // length picked here: Cropped and Hip changed the name but not the vest (pretend-tester walk, Nov 17).
                      if (g.id === 'length') delete next.dropCm;
                      // Without sleeves there is no sleeve head for a pad to hold out.
                      if (next.sleeve === 'none') next.pads = 'none';
                      // A fitted cut keeps its waist darts.
                      if (next.fit === 'fitted' && next.shaping === 'boxy') next.shaping = 'darts';
                      // A cropped jacket is too short for a vent; rib bands at the hem leave no room for one.
                      if (next.length === 'cropped' || next.trim === 'rib') next.vent = 'none';
                      // A notched lapel needs a shoulder seam and a buttoned front: a zip or raglan sleeves switch it to a stand collar.
                      if (lapelled(next.collar) && (next.front === 'zip' || next.sleeve === 'raglan')) next.collar = 'stand';
                      // A plunging lapel needs a single-breasted lapelled front.
                      if (next.lapel === 'plunge' && next.front !== 'single') next.lapel = undefined;
                      // A raglan sleeve is cut off a one-piece front and back: princess seams give way to darts.
                      if (next.sleeve === 'raglan' && next.shaping === 'princess') next.shaping = 'darts';
                      onChoices(next);
                    }}
                  >
                    {/* Every picture is of a sleeved jacket, so a vest's chips go without: the Black Vest's lengths showed a cream
                        jacket with sleeves (pretend tester, Nov 18). */}
                    {word !== 'vest' && <ChoicePic set={kind} group={g.id} id={id} />}
                    {label}
                    {g.id === 'fit' && id === 'oversized' && <TestingTag tool="oversized_outer" />}
                    {((g.id === 'collar' && (id === 'peak' || id === 'shawl' || id === 'funnel')) || (g.id === 'lapel' && id !== 'classic')) && <TestingTag tool="jacket_collars" />}
                    {g.id === 'flare' && id === 'flared' && <TestingTag tool="flared_jacket" />}
                    {g.id === 'sleeve' && id === 'none' && <TestingTag tool="sleeveless_outer" />}
                    {g.id === 'sleeveWidth' && id === 'wide' && <TestingTag tool="wide_sleeves" />}
                    {g.id === 'pockets' && id === 'flap' && <TestingTag tool="flap_pockets" />}
                    {g.id === 'chest' && id === 'welt' && <TestingTag tool="chest_pocket" />}
                  </button>
                );
              })}
            </div>
            <Explain set="outer" group={g.id} options={g.options} pick={pick(g.id)} say={outerSay(choices, g.id, pick(g.id))} />
            {g.id === 'shaping' && choices.fit === 'fitted' && <p className="muted small">A fitted {kind} keeps its waist shaping, so boxy needs a regular or relaxed fit.</p>}
            {g.id === 'chest' && choices.chest === 'welt' && draft && !draft.chest && (
              <p className="muted small">There is no room for a chest pocket on this front: the bust darts run where it would go. Princess seams leave room for one.</p>
            )}
          </Group>
        ))}
        {can('insideFinish') && (
          <TabPanel tab={PRO}>
            <p className="eyebrow">Inside the {kind}</p>
            <FinishChoices garment={kind} finish={finish} onFinish={onFinish} />
          </TabPanel>
        )}
        {(flat || draft) && (
          <TabPanel tab={FABRIC}>
            {draft ? (
              <FabricCard metres={outerFabricMetres(draft)} advice={outerFabrics({ garment: kind, fit: choices.fit, sleeve: choices.sleeve })} fabric={fabric} lined>
                {flat && <FabricSwatches finish={finish} onFinish={onFinish} garment={kind} details />}
              </FabricCard>
            ) : (
              <FabricSwatches finish={finish} onFinish={onFinish} garment={kind} details />
            )}
          </TabPanel>
        )}
      </section>

      <section className="card grow" aria-label="Preview">
        <PreviewSwitch look={view === 'pattern' ? 'pattern' : 'garment'} onLook={(l) => setView(l === 'pattern' ? 'pattern' : 'sketch')} />
        <div className="row between wrap">
          {/* The view bar stays on the pattern too, with Pattern lit at its end (Cat, Nov 8). */}
          <GarmentViews<'sketch' | 'flat' | 'round'>
            views={formViews(round)}
            view={view}
            onView={setView}
          />
          {view === 'pattern' && canFit && (
            <InCorner>
              <FitSwitch on={fit} onChange={setFit} />
            </InCorner>
          )}
          {/* Draw stands alone in the drawing's bottom-right corner (Cat, Nov 29). */}
          <InCorner low>
            {draft && (
              <button type="button" className="link small" aria-label="Draw on your form" onClick={() => setOnForm(choices)}>
                <span className="tool-word">Draw</span>
              </button>
            )}
          </InCorner>
        </div>
        <div className="preview">
          {error && <p className="msg error">{error}</p>}
          {view === 'sketch' && sketch}
          {flat && view === 'flat' && (
            <GarmentFabric fabric={fabric}>
              <TechFlatView flat={flat} title={title} tuck />
            </GarmentFabric>
          )}
          {round && view === 'round' && <AllRound round={round} drape={drapeJob} m={values} fabric={fabric} striped={matchKind(fabric)} fallback={sketch} label={`The ${title.toLowerCase()} on your form, turning, with its seams, darts and hem all the way round. Drag to turn it.`} />}
          {draft && sheet && view === 'pattern' && !(fit && canFit) && <PatternPane><PatternPreview paper sheet={sheet} label={`Pattern pieces for ${title.toLowerCase()}`} /></PatternPane>}
          {view === 'pattern' && fit && canFit && <EaseMapView views={easeMap!} label={`The fit of the ${title.toLowerCase()}, on its pattern pieces`} />}
          <UndoToast undo={undo} />
        </div>
        <p className="muted small">
          The pattern is drafted again each time you choose.
        </p>
      </section>

      <aside className="card" aria-labelledby="sum">
        <h2 id="sum">Summary</h2>
        <p>{title}</p>
        {draft && draft.warnings.length > 0 && <p className="msg small">Please check: {draft.warnings.join('; ')}.</p>}
        <PiecesList pieces={pieces} lining />
        {draft && <FabricSummary metres={outerFabricMetres(draft)} fabric={fabric} />}
        <p className="muted small">
          Fully lined, with interfaced front facings{lapelled(choices.collar) ? ' and an upper and under collar rolled at the lapel' : ''}. The sleeves are drafted to
          your own armhole with room for what you wear underneath{choices.pads !== 'none' ? ', and the shoulders and sleeve heads are raised to take the shoulder pads' : ''}.
        </p>
        <SummaryActions ready={!!draft} onNext={onNext} saveState={saveState} onSave={onSave} onAccount={onAccount} onEditMeasurements={onEditMeasurements} />
      </aside>
    </StyleLayout>
  );
}
