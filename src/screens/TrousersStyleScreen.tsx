import { cutSingle } from '../engine/specialFabrics';
import { useMemo, useState } from 'react';
import { layout } from '../engine/export';
import { trousersSpec } from '../engine/spec';
import { FinishedTable, finishedLines } from '../ui/FinishedTable';
import { RISE_PICK_CM, TROUSER_EASE, TROUSER_LENGTHS, TROUSER_RUFFLE, TrousersDraft, TrousersMeasurements, lengthCmRange, riseFor, trouserLength } from '../engine/trousers';
import { trousersFlat, trousersView } from '../engine/flat';
import { DrawOnForm, skirtForm } from '../ui/DrawOnForm';
import { TROUSER_HELP, readTrouserHem, readTrouserPocket, readTrouserRise, readTrouserSide, trouserLines } from '../ui/formTrousers';
import { FormSketch } from '../ui/FormSketch';
import { TROUSER_GROUPS, TrousersChoices, describeTrousers, trouserAllowed, trouserChoice, validTrousers } from '../garments';
import { TechFlatView } from '../ui/TechFlatView';
import { AllRound } from '../ui/AllRound';
import { roundTrousers } from '../engine/allRound';
import { FabricSwatches, GarmentFabric } from '../ui/FabricFill';
import { MeasurementValues } from '../measurements';
import { PatternPreview } from '../ui/Preview';
import { PatternPane } from '../ui/PointEditor';
import { UndoToast, useUndo } from '../ui/useUndo';
import { FABRIC, Group, InCorner, PRO, StyleLayout, TabPanel } from '../ui/StyleLayout';

import { Mode, ProTool, shows } from '../mode';
import { EaseMapView } from '../ui/EaseMapView';
import { FitSwitch, GarmentViews, PreviewSwitch } from '../ui/PreviewSwitch';
import type { EaseView } from '../engine/easeMap';
import { FinishChoices } from '../ui/FinishChoices';
import type { Finish } from '../savedWork';

import { MyFabric, fabricEase, trousersFabrics } from '../engine/fabrics';
import { FabricCard, FabricSummary } from '../ui/FabricCard';
import { ChoicePic, chipsClass } from '../ui/ChoicePic';
import { Explain } from '../ui/Explain';
import { TestingTag } from '../ui/TestingTag';
import { PiecesList, SummaryActions, formViews } from '../ui/StyleSummary';

import { trousersFabricMetres } from '../fabricAmounts';

interface Props {
  /** Start from a photo, and the photo this garment was matched to while the app is open. */
  onPhoto?: () => void;
  photo?: string;
  choices: TrousersChoices;
  onChoices: (c: TrousersChoices) => void;
  /** Open the list of what to make, to pick another garment. */
  onChooseGarment: () => void;
  values: MeasurementValues;
  draft?: TrousersDraft;
  error?: string;
  onEditMeasurements: () => void;
  onNext: () => void;
  saveState: 'can' | 'saved' | 'full';
  onSave: () => void;
  onAccount: () => void;
  /** Room over the body at every level, for the ease map. */
  easeMap?: EaseView[];
  finish: Finish;
  onFinish: (f: Finish) => void;
  /** The fabric recorded on the print screen, if any. */
  fabric?: MyFabric;
  /** Simple or all tools; all when not given. */
  mode?: Mode;
  onMode?: (m: Mode) => void;
}

export function TrousersStyleScreen({ onPhoto, photo, choices, onChoices: setChoices, onChooseGarment, values, draft, error, onEditMeasurements, onNext, saveState, onSave, onAccount, easeMap, finish, onFinish, fabric, mode = 'all', onMode }: Props) {
  const undo = useUndo(choices, setChoices);
  const onChoices = undo.change;
  const can = (t: ProTool) => shows(mode, t);
  const [view, setView] = useState<'sketch' | 'flat' | 'round' | 'pattern'>('sketch');
  const [fit, setFit] = useState(false);
  /** Drawing on the form: the choices from before, to keep or go back to. */
  const [drawing, setDrawing] = useState<TrousersChoices>();
  const canFit = !!easeMap?.length && can('easeMap');
  const pieces = useMemo(() => draft?.pieces ?? [], [draft]);
  const sheet = useMemo(() => (draft ? layout(pieces, '', [], undefined, { upright: true }) : undefined), [draft, pieces]);
  const title = describeTrousers(choices);
  const round = useMemo(() => (draft ? roundTrousers(draft, values) : undefined), [draft, values]);
  // All round sews the trousers from their own pattern pieces on the form (All round quality, Cat 2026-11-07), the
  // Front drawing standing in when the sewn drawing fails its score.
  const drapeJob = useMemo(() => (draft ? ({ kind: 'trousers', draft } as const) : undefined), [draft]);
  const ease = TROUSER_EASE[choices.fit];
  const extra = fabricEase(fabric, 'trousers');
  const flat = useMemo(
    () => (draft && values.waist_to_hip && values.crotch_depth ? trousersFlat(draft, { waist_to_hip: values.waist_to_hip, crotch_depth: values.crotch_depth }) : undefined),
    [draft, values.waist_to_hip, values.crotch_depth],
  );
  const formBody = useMemo(() => (values.waist && values.full_hip && values.waist_to_hip ? skirtForm({ waist: values.waist, full_hip: values.full_hip, waist_to_hip: values.waist_to_hip }) : undefined), [values.waist, values.full_hip, values.waist_to_hip]);
  const onForm = useMemo(() => {
    if (!draft || !values.waist_to_hip || !values.crotch_depth) return { cloth: [], lines: [] };
    const v = trousersView(draft, { waist_to_hip: values.waist_to_hip, crotch_depth: values.crotch_depth }, false, true);
    return { cloth: v.shapes, lines: v.lines.map((l) => l.pts) };
  }, [draft, values.waist_to_hip, values.crotch_depth]);
  // The length is set on the drawing, with the hem dot (Cat, 2026-10-24); culottes keep their own.
  const shown = (id: string) => id !== 'length';
  const lengthGroup = TROUSER_GROUPS.find((g) => g.id === 'length')!;
  const full = trouserLength(values as unknown as TrousersMeasurements, { leg: 'straight', length: 'full' });
  // A length set between the named ones takes the nearest one's name, as the skirt's does: it kept the last name the dot
  // passed, and a pair typed to 103 cm printed as "shorts" in its title, labels and booklet (pretend tester DK walk, Nov 19).
  const nearestLength = (cm: number) =>
    TROUSER_LENGTHS.reduce((a, b) => (Math.abs(trouserLength(values as unknown as TrousersMeasurements, { leg: choices.leg, length: b }) - cm) < Math.abs(trouserLength(values as unknown as TrousersMeasurements, { leg: choices.leg, length: a }) - cm) ? b : a));
  // Where the top of the trousers sits from the waist, on a low or high rise. The length is still taken from the waist,
  // and the skirt's from its top, so each box says where its top is (DT tester walk, Nov 21).
  const topCm = (choices.rise && choices.rise !== 'mid') || choices.riseCm ? (draft?.riseCm ?? 0) : 0;
  const hem =
    choices.leg === 'culotte' || !values.waist_to_floor || !values.waist_to_knee || !values.crotch_depth
      ? undefined
      : {
          name: 'Trouser length',
          marks: TROUSER_LENGTHS.map((id) => ({ id, label: lengthGroup.options.find((o) => o[0] === id)![1], y: trouserLength(values as unknown as TrousersMeasurements, { leg: choices.leg, length: id }) })),
          value: choices.length,
          onPick: (length: string) => onChoices(validTrousers({ ...choices, length: length as TrousersChoices['length'], lengthCm: undefined })),
          // The hem glides to any length between the named ones, measured from the waist (Cat, 2026-11-06), even on a low or
          // high rise, which the box says (pretend tester, Nov 18).
          free: { zero: 0, ...lengthCmRange(values as unknown as TrousersMeasurements), cm: choices.lengthCm, onCm: (cm: number) => onChoices(validTrousers({ ...choices, length: nearestLength(cm), lengthCm: cm })), ...(topCm ? { from: `from your own waist; the top of the trousers sits ${Math.round(Math.abs(topCm) * 10) / 10} cm ${topCm < 0 ? 'below' : 'above'} it` } : {}) },
        };
  const elastic = choices.waist === 'elastic';
  const pockets = choices.pockets ?? 'none';
  // A leg or length picked from the chips replaces one drawn on the form.
  const pickFrom = (id: string, opt: string): TrousersChoices =>
    validTrousers({ ...choices, [id]: opt, ...(id === 'leg' ? { legCm: undefined } : {}), ...(id === 'length' ? { lengthCm: undefined } : {}), ...(id === 'rise' ? { riseCm: undefined, rise: opt === 'mid' ? undefined : (opt as TrousersChoices['rise']) } : {}) });
  const m = values as unknown as TrousersMeasurements;

  const sketch =
    formBody && draft ? (
      <GarmentFabric fabric={fabric}>
        <FormSketch body={formBody} m={values as { waist: number }} legs bottom={(values.waist_to_floor ? full : draft.lengthCm) + 6} lines={{}} cloth={onForm.cloth} outline={onForm.lines} hem={hem} label={`The ${title.toLowerCase()} on your form`} />
      </GarmentFabric>
    ) : undefined;

  if (drawing && draft && formBody) {
    return (
      <GarmentFabric fabric={fabric}>
        <DrawOnForm<TrousersChoices>
          allRound={round ? { round, m: values, fabric } : undefined}
          cloth={onForm.cloth}
          body={formBody}
          m={values as { waist: number }}
          legs
          bottom={(values.waist_to_floor ? full : draft.lengthCm) + 6}
          backs={false}
          kinds={[
            ['fit', 'Side'],
            ['hem', 'Hem'],
            ['waist', 'Waist'],
            ['pocket', 'Pocket'],
          ]}
          help={TROUSER_HELP}
          lines={() => trouserLines(draft, m)}
          choices={choices}
          onChoices={setChoices}
          read={(kind, _side, stroke) =>
            kind === 'fit'
              ? readTrouserSide(stroke, draft, m, choices)
              : kind === 'hem'
                ? readTrouserHem(stroke, m, choices)
                : kind === 'waist'
                  ? readTrouserRise(stroke, m, choices)
                  : readTrouserPocket(stroke, draft, m, choices)
          }
          onDone={() => {
            // Back on the view drawn from, not switched to Pattern: the jump made the journey feel rough (Cat, Nov 29).
            undo.change(choices, drawing);
            setDrawing(undefined);
          }}
          onCancel={() => {
            setChoices(drawing);
            setDrawing(undefined);
          }}
        />
      </GarmentFabric>
    );
  }

  // With the finished measurements, above Print: under the preview a look never showed it, since a look opens on its
  // own page without the preview (tester walk, Nov 16).
  const crotchNote =
    draft?.crotchCapped &&
          (draft.crotch.front + draft.crotch.back > draft.crotch.target ? (
            <p className="msg small">
              Your crotch length is short next to your crotch depth, shorter than the pattern can cut. Please re-measure both before you cut:
              crotch depth seated, from the waist down the side to the chair, and crotch length snug between the legs from the front waist to the
              back waist.
            </p>
          ) : (
            <p className="msg small">
              Your crotch length is long next to your crotch depth, longer than the pattern can cut. Please re-measure it, snug between the legs
              from the front waist to the back waist. If it is right, measure your front and back waist to hip too, and the pattern will add the
              extra length at the centre waists.
            </p>
          ));
  return (
    <StyleLayout
      error={error}
      fabric={fabric}
      onEditMeasurements={onEditMeasurements}
      onPrint={onNext}
      flat={flat}
      undo={undo}
      // Shorts are named as shorts (Cat, Dec 5: the Shorts tile opened under "Your trousers").
      label={choices.length === 'shorts' && choices.leg !== 'culotte' ? 'your shorts' : 'your trousers'}
      garment="trousers"
      name={title}
      metres={draft ? trousersFabricMetres(draft, cutSingle(fabric?.special)) : undefined}
      ready={!!draft}
      onChooseGarment={onChooseGarment}
      onPhoto={onPhoto}
      photo={photo}
      mode={mode}
      onMode={onMode}
      finished={
        draft && (
          <>
          {crotchNote}
          <FinishedTable lines={finishedLines(trousersSpec(values as TrousersMeasurements, draft), { elasticCm: draft.elastic?.finishedCm })} noun="Trousers">
            <p className="muted small">
              {draft.elastic ? `The waist is cut to pass over your hips and gathered onto ${draft.elastic.finishedCm} cm of elastic. ` : ''}
              {extra.hip ? `The ease includes ${extra.waist} cm at the waist and ${extra.hip} cm at the hip for your heavy fabric. ` : ''}
              There is {ease.depth} cm of room below the crotch and {ease.crotch} cm along it.
            </p>
          </FinishedTable>
          </>
        )
      }
    >
      <section className="card numbered" aria-labelledby="opts">
        {TROUSER_GROUPS.filter((g) => shown(g.id)).map((g) => (
          <Group key={g.id} label={g.label}>
            <div className={chipsClass('trousers', g.id)}>
              {g.options.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={trouserChoice(choices, g.id) === id && trouserAllowed(choices, g.id, id) ? 'chip on' : 'chip'}
                  aria-pressed={trouserChoice(choices, g.id) === id && trouserAllowed(choices, g.id, id)}
                  disabled={!trouserAllowed(choices, g.id, id)}
                  onClick={() => onChoices(pickFrom(g.id, id))}
                >
                  <ChoicePic set="trousers" group={g.id} id={id} />
                  {label}
                  {g.id === 'pleats' && id !== 'none' && <TestingTag tool="trouser_pleats" />}
                  {g.id === 'loops' && id !== 'none' && <TestingTag tool="belt_loops" />}
                  {g.id === 'leg' && id === 'barrel' && <TestingTag tool="barrel_leg" />}
                  {g.id === 'backPockets' && id !== 'none' && <TestingTag tool="back_welts" />}
                  {g.id === 'rise' && id !== 'mid' && <TestingTag tool="trouser_rise" />}
                </button>
              ))}
            </div>
            {/* A low rise goes no lower than a quarter of your waist to hip, so say this body's drop, not the most (DR walk, Nov 20).
                And the loops as drafted: a larger waist takes seven, not five (DS walk, Nov 21). */}
            <Explain
              set="trousers"
              group={g.id}
              options={g.options}
              pick={trouserAllowed(choices, g.id, trouserChoice(choices, g.id)) ? trouserChoice(choices, g.id) : undefined}
              say={
                g.id === 'rise' && choices.rise === 'low' && values.waist_to_hip
                  ? `The waistband sits low, on the top of your hips, about ${Math.round(-riseFor({ waist_to_hip: values.waist_to_hip }, RISE_PICK_CM.low))} cm below your waist.`
                  : g.id === 'loops' && draft?.loops
                    ? `${draft.loops === 7 ? 'Seven' : 'Five'} belt loops on the waistband: the centre back, each side, and one halfway across each front${draft.loops === 7 ? ' and each back' : ''}.`
                    : undefined
              }
            />
            {g.id === 'leg' && choices.leg === 'culotte' && <p className="muted small">Culottes are cut to mid-calf, wide from the hip.</p>}
            {g.id === 'waist' && elastic && (
              <p className="muted small">
                Pulls on over your hips, so there is no zip and no darts: the waist is cut
                {draft ? ` ${draft.finishedWaist} cm round` : ' as wide as your hips'} and gathered onto
                {draft?.elastic ? ` ${draft.elastic.finishedCm} cm of elastic` : ' elastic'}, your waist less 6 cm.
              </p>
            )}
            {g.id === 'closure' && elastic && <p className="muted small">An elastic waist pulls on, so it needs no opening.</p>}
            {(g.id === 'pleats' || g.id === 'loops') && elastic && <p className="muted small">A pull-on waist is gathered onto its elastic, so it takes no pleats or belt loops.</p>}
            {g.id === 'pleats' && !elastic && draft?.pleats && (
              <p className="muted small">
                Each pleat opens the front {draft.pleats.openCm.map((v) => `${v} cm`).join(' and ')} at the waist and runs the leg's length, so the hip is cut {draft.finishedHip} cm round. The dart folds in with the first pleat.
              </p>
            )}
            {g.id === 'pockets' && !elastic && choices.closure === 'side_zip' && (
              <p className="muted small">
                Slant pockets need the fly front or an elastic waist: the side zip runs where the left one would sit.
                {pockets === 'inseam' ? ' With the side zip, the in-seam pocket goes in the right side only.' : ''}
              </p>
            )}
          </Group>
        ))}
        {/* A ruffle gathered round each hem (In testing, Cat's SS27 black cropped flares, 2026-11-02). */}
        {choices.length !== 'shorts' && (
          <Group label="Hem">
            <div className="chips">
              {([['plain', 'Plain'], ['ruffle', 'Ruffled']] as const).map(([id, label]) => {
                const on = (id === 'ruffle') === !!choices.hemRuffle;
                return (
                  <button
                    key={id}
                    type="button"
                    className={on ? 'chip on' : 'chip'}
                    aria-pressed={on}
                    onClick={() => onChoices(id === 'ruffle' ? { ...choices, hemRuffle: true } : (({ hemRuffle: _r, ...rest }) => rest)(choices))}
                  >
                    {label}
                    {id === 'ruffle' && <TestingTag tool="trouser_ruffle" />}
                  </button>
                );
              })}
            </div>
            {choices.hemRuffle && <p className="muted small">A strip gathered round each hem, {TROUSER_RUFFLE.depth} cm deep. The legs are cut shorter by as much, so they end where you set them.</p>}
          </Group>
        )}
        {can('insideFinish') && (
          <TabPanel tab={PRO}>
            <p className="eyebrow">Inside the trousers</p>
            <FinishChoices garment="trousers" finish={finish} onFinish={onFinish} />
          </TabPanel>
        )}
        {(flat || draft) && (
          <TabPanel tab={FABRIC}>
            {draft ? (
              <FabricCard metres={trousersFabricMetres(draft, cutSingle(fabric?.special))} advice={trousersFabrics(choices)} fabric={fabric}>
                {flat && <FabricSwatches finish={finish} onFinish={onFinish} garment="trousers" details />}
              </FabricCard>
            ) : (
              <FabricSwatches finish={finish} onFinish={onFinish} garment="trousers" details />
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
            {draft && formBody && values.waist_to_floor && (
              <button type="button" className="link small" aria-label="Draw on your form" onClick={() => setDrawing(choices)}>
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
          {round && view === 'round' && <AllRound round={round} drape={drapeJob} m={values} fabric={fabric} fallback={sketch} label={`The ${title.toLowerCase()} on your form, turning, with its seams, darts and hem all the way round. Drag to turn it.`} />}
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
        <PiecesList pieces={pieces}>
          <li>Waistband{draft?.elastic ? ' (elastic casing)' : ''}: cut 1</li>
          {draft?.elastic && (
            <li>
              Elastic, {draft.elastic.widthCm} cm wide: cut {draft.elastic.cutCm} cm
            </li>
          )}
        </PiecesList>
        {draft && <FabricSummary metres={trousersFabricMetres(draft, cutSingle(fabric?.special))} fabric={fabric} />}
        <p className="muted small">
          The crotch is drafted to your own crotch depth and length, front and back curves together, so the trousers sit without pulling or
          bagging. {elastic ? 'A pull-on elastic waist, with no zip.' : choices.closure === 'fly' ? 'A fly front with its facing and shield.' : 'An invisible zip in the left side seam.'}
        </p>
        <SummaryActions ready={!!draft} onNext={onNext} saveState={saveState} onSave={onSave} onAccount={onAccount} onEditMeasurements={onEditMeasurements} />
      </aside>
    </StyleLayout>
  );
}
