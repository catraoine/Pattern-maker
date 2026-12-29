// Measurement tables for the tech pack: each body measurement the draft used, the ease added and the
// finished garment measurement.
import { FACING_DEPTH, HIGH } from './skirtWaist';
import { WAISTBAND_CM, lowered, type Elastic, type SkirtDraft, type SkirtMeasurements } from './skirt';
import { curvedBandOf } from './finishing';
import type { OuterDraft, OuterMeasurements } from './outerwear';
import { girthBelowWaist, type BodiceDraft, type BodiceLength, type BodiceMeasurements } from './bodice';
import type { SpecRow } from './techpack';
import { type SleeveDraft, type SleeveMeasurements, intoBand } from './sleeve';
import { fromSeam, type DressDraft, type DressMeasurements } from './dress';
import { TROUSER_EASE, risen, type TrousersDraft, type TrousersMeasurements } from './trousers';
import { volumeSpec } from './skirtVolume';
import { drapeSpec, zipSide } from './drape';
import { SLIP_FACING } from './slip';
import { loopsFor } from './sheerTop';
import { isBandCollar } from './collar';
import { STRETCH_WORDS } from './knits';
import type { TeeDraft, TeeMeasurements } from './tee';
import type { LingerieDraft, LingerieMeasurements } from './lingerie';
import { INSEAM, SLANT } from './pockets';
import { BACK_WELT, weltWidth } from './trouserBack';
import { DROP } from './sleeveCut';
import { FLAP } from './jacketPockets';

const r1 = (v: number) => Math.round(v * 10) / 10;
const row = (label: string, body: number | undefined, finished: number): SpecRow =>
  body === undefined ? { label, finished: r1(finished) } : { label, body: r1(body), ease: r1(finished - body), finished: r1(finished) };

/** A shoulder this narrow is a strap. */
const STRAP_CM = 4;

/** A low rise's waist row: read against the body where the band sits, not the waist above it, or a tester sees
 *  "+11.6 Roomy" on a band with 2 cm ease and takes it in (CLO tester sizes, Nov 13). */
// Named for where it is, the top edge: "Waist, 5 cm below yours · YOU 76.5" read at a glance as the app having taken the
// waist wrong (DT tester walk, Nov 21). The body column is the body there, 5 cm down.
const lowWaistLabel = (cm: number) => `Top edge, ${r1(Math.abs(cm))} cm ${cm < 0 ? 'above' : 'below'} your waist`;
/** The waist row, at the waist or a low rise's. */
export const isWaistRow = (label: string) => label === 'Waist' || /^Top edge, [\d.]+ cm (below|above) your waist$/.test(label);

export function skirtSpec(m: SkirtMeasurements, d: SkirtDraft): SpecRow[] {
  const low = d.lowRise ? lowered(m, d.lowRise) : undefined;
  return [
    low ? row(lowWaistLabel(d.lowRise!), low.waist, d.finishedWaist) : row('Waist', m.waist, d.finishedWaist),
    row('Hip', m.full_hip, d.finishedHip),
    { label: 'Waist to hip', body: r1(m.waist_to_hip), finished: '' },
    // Posture, when measured: the centre waist is raised or lowered to match.
    ...(m.front_waist_to_hip !== undefined ? [{ label: 'Waist to hip, centre front', body: r1(m.front_waist_to_hip), finished: '' }] : []),
    ...(m.back_waist_to_hip !== undefined ? [{ label: 'Waist to hip, centre back', body: r1(m.back_waist_to_hip), finished: '' }] : []),
    // A low-rise skirt's length counts from its own top, as the length box says: called waist to hem here, a tester
    // measuring from the waist would have cut it about 5 cm short (pretend tester, Nov 18).
    row(d.lowRise ? 'Length, top of skirt to hem' : 'Length, waist to hem', undefined, d.lengthCm),
    row('Hem circumference', undefined, d.hemCm),
    ...(d.asym ? [{ label: `Hem ${d.asym.kind === 'diagonal' ? 'left to right' : 'front to back'}, shortest to longest`, finished: `${r1(d.lengthCm + d.asym.shift - d.asym.amp)} to ${r1(d.lengthCm + d.asym.shift + d.asym.amp)}` }] : []),
    // Pleats, godets, a flounce or tiers: how they are made.
    ...volumeSpec(d),
    ...(d.ruche ? [{ label: 'Ruched sides, below the waist', finished: `${d.ruche.from} to the hem` }, { label: 'Side seam cut longer by / elastic each side', finished: `${d.ruche.extra} / ${d.ruche.elastic}` }] : []),
    ...(d.pocket ? [row('In-seam pocket opening', undefined, d.pocket[1] - d.pocket[0])] : []),
    ...(d.frontPocket?.kind === 'patch' ? [{ label: 'Patch pockets, each front, wide x deep', finished: `${d.frontPocket.place.w} x ${d.frontPocket.place.h}, top ${Math.round(d.frontPocket.place.y)} below the waist` }] : []),
    // (The one row that names its unit: "opening 4 in" read as 4 inches; fit audit, Nov 22.)
    ...(d.frontPocket?.kind === 'slant' ? [{ label: 'Slant pockets', finished: `opening ${SLANT.in} cm in from the side seam, ${SLANT.down} cm down` }] : []),
    ...(d.slit ? [{ label: `Slit, ${d.slit.at === 'side' ? 'left side' : `centre ${d.slit.at}`}, above the hem`, finished: `${d.slit.cm}` }] : []),
    ...(d.yoke ? [row('Yoke, centre front, waist to seam', undefined, d.yoke.front[0].y - (d.closed?.[0].outline.start.y ?? 0)), row('Yoke, centre back, waist to seam', undefined, d.yoke.back[0].y - (d.closed?.[1].outline.start.y ?? 0))] : []),
    ...(d.buttons
      ? [
          { label: 'Waistband (finished width 3), across both front edges', finished: `cut ${d.waistband.cutLength} x ${d.waistband.cutWidth}` },
          { label: `Buttons, ${d.buttons.sizeCm} cm, down the front and on the band`, finished: `${d.buttons.count + 1}` },
        ]
      : d.faced
      ? [
          { label: `Waist facing, ${SLIP_FACING} deep`, finished: 'cut 1 front, 1 back' },
          { label: `Invisible zip, ${d.zipRight ? 'right' : 'left'} side seam`, finished: `${d.zipCm}` },
        ]
      : d.waistFinish
        ? [
            ...(d.waistFinish === 'high' ? [row('Rise above the waist', undefined, HIGH.rise)] : []),
            { label: `Waist facing, ${d.waistFinish === 'high' ? HIGH.rise : FACING_DEPTH} deep, interfaced`, finished: 'cut 1 front, 1 back' },
            { label: d.opening === 'left_side' ? 'Invisible zip, left side seam' : 'Invisible zip, centre back', finished: `${d.zipCm}` },
          ]
        : waistRows(d, d.opening === 'left_side' ? 'Invisible zip, left side seam' : 'Invisible zip, centre back', curvedBandOf(d))),
  ];
}

/** A wrap's two ties, finished and cut. */
function tieRows(t: { outer: number; inner: number; cutWidth: number; cut: { outer: number; inner: number } }): SpecRow[] {
  return [
    { label: 'Wrap ties, finished (long / short)', finished: `${t.outer} / ${t.inner}` },
    { label: 'Wrap ties, cut on the grain', finished: `${t.cut.outer} and ${t.cut.inner} x ${t.cutWidth}` },
  ];
}

/** The waistband, and the zip or the elastic that closes it, or the ties of a wrap. */
function waistRows(d: { waistband: { cutLength: number; cutWidth: number }; elastic?: Elastic; zipCm: number; wrap?: SkirtDraft['wrap'] }, zip = 'Invisible zip, centre back', curved = false): SpecRow[] {
  if (d.wrap?.ties) return [{ label: 'Waistband (finished width 3), ties sewn into its ends', finished: `cut ${d.waistband.cutLength} x ${d.waistband.cutWidth}` }, ...tieRows(d.wrap.ties)];
  return d.elastic
    ? [
        { label: 'Waistband, elastic casing (finished width 3)', finished: `cut ${d.waistband.cutLength} x ${d.waistband.cutWidth}` },
        { label: `Elastic, ${d.elastic.widthCm} cm wide`, finished: `cut ${d.elastic.cutCm} (${d.elastic.finishedCm} joined)` },
      ]
    : [
        // A curved band is not folded: an outer band and a facing, each the finished width plus its two seam allowances. The
        // row gave the folded straight band's width (9) where the printed piece is 6 wide (tester pattern review, Nov 13).
        curved
          ? { label: 'Waistband, curved (finished width 3)', finished: `cut 2, band and facing, each ${d.waistband.cutLength} at the waist seam x ${r1(d.waistband.cutWidth - WAISTBAND_CM)}` }
          : { label: 'Waistband (finished width 3)', finished: `cut ${d.waistband.cutLength} x ${d.waistband.cutWidth}` },
        { label: zip, finished: `${d.zipCm}` },
      ];
}

export function bodiceSpec(m: BodiceMeasurements, d: BodiceDraft, length: BodiceLength, dropCm?: number): SpecRow[] {
  const rows: SpecRow[] = [row('Bust', m.full_bust, d.finishedBust), row('Waist', m.waist, d.finishedWaist)];
  if (d.finishedHem !== undefined && dropCm !== undefined) {
    // On a lowered peplum the bodice's lower edge is the peplum seam, not a hem (pretend tester DM walk, Nov 19).
    rows.push(row(`${d.peplum?.seamCm ? 'Peplum seam' : 'Hem'}, ${d.drop} cm below the waist`, undefined, d.finishedHem));
  } else if (d.finishedHem !== undefined) {
    // A hem at the high hip reads against the body there, not the full hip below it: against the hip, a hem with 4 cm
    // of ease showed as 4 cm too small (era pattern review, Nov 14).
    const body = length === 'hip' || m.full_hip === undefined || m.waist_to_hip === undefined ? m.full_hip : girthBelowWaist({ waist: m.waist, full_hip: m.full_hip, waist_to_hip: m.waist_to_hip, high_hip: m.high_hip }, d.drop);
    rows.push(row(length === 'hip' ? 'Hip (hem)' : 'High hip (hem)', body, d.finishedHem));
  }
  const t = d.top;
  if (t) {
    // A top cut below the shoulders: no armhole or shoulder seam, but a top edge, its bones and straps.
    rows.push(
      row('Centre back, top edge to waist', undefined, d.backLength),
      row('Top edge, round', undefined, t.topEdge),
      ...(t.grip ? [row('Top edge, taken in to grip', undefined, t.grip)] : []),
      ...t.bones.map((b) => ({ label: `Bone, ${b.where.toLowerCase()} (${b.count})`, finished: r1(b.lengthCm) })),
      ...(t.waistStay ? [{ label: `Waist stay, ${t.waistStay.widthCm} grosgrain`, finished: r1(t.waistStay.lengthCm) }] : []),
      ...(t.straps ? [row('Strap, finished (each)', undefined, t.straps.lengthCm), { label: 'Strap, cut on the bias', finished: `${t.straps.cutLengthCm} x ${t.straps.cutWidthCm}` }] : []),
      ...(t.ties ? [row('Neck tie, finished (each)', undefined, t.ties.lengthCm), { label: 'Neck tie, cut on the grain', finished: `${t.ties.cutLengthCm} x ${t.ties.cutWidthCm}` }] : []),
      { label: 'Invisible zip, centre back', finished: `${d.zipCm}` },
    );
    return rows;
  }
  const strap = d.shoulder.back <= STRAP_CM;
  rows.push(
    { label: 'Nape to waist', body: r1(m.nape_to_waist), finished: '' },
    row('Centre back length', undefined, d.backLength),
    // A strap or a wide neck is narrower than the shoulder on purpose, and a strap's armhole runs round under the arm:
    // set against the body they read as 10 cm too small or 18 cm too big, so they are given as lengths only.
    row('Armhole', strap ? undefined : m.armscye, d.armhole),
    row('Shoulder seam (back)', d.shoulder.back < m.shoulder_length - 1 ? undefined : m.shoulder_length, d.shoulder.back),
    { label: 'Shoulder angle, front / back', finished: `${d.shoulderSlope.front} / ${d.shoulderSlope.back} degrees` },
    ...drapeSpec(d),
    ...(d.wrap ? tieRows(d.wrap.ties) : d.pullOn ? [{ label: 'Opening', finished: 'none: it pulls on' }] : d.backLoops ? [{ label: 'Buttons and loops, centre back', finished: `${loopsFor(d)}` }] : d.closure === 'front_buttons' ? [{ label: `Buttons, centre front${isBandCollar(d.collar) || d.collar === 'shirt' ? ' (and 1 on the collar stand)' : ''}`, finished: `${d.buttons?.count ?? 5}` }] : [{ label: d.drape?.kind === 'one_shoulder' ? `Invisible zip, ${zipSide(d)} side` : 'Invisible zip, centre back', finished: `${d.zipCm}` }]),
  );
  // (Whatever the opening: a drawstring's cord and a shoulder panel's trim are bought by these lengths.)
  if (d.hemTie) rows.push({ label: 'Drawstring cord, hem', finished: `${d.hemTie.cordCm}` });
  if (d.panelTrim) rows.push({ label: 'Trim, panel seams and V', finished: `${d.panelTrim.cm}` });
  return rows;
}

/** The sleeve's rows, added under the bodice's. */
export function sleeveSpec(m: SleeveMeasurements, s: SleeveDraft): SpecRow[] {
  return [
    row('Upper arm (bicep)', m.upper_arm, s.bicep),
    row(s.cut === 'kimono' ? 'Sleeve length, shoulder point to hem' : 'Sleeve length, crown to hem', undefined, s.lengthCm),
    row(s.cuff ? `${s.cuff.kind === 'shirt' ? 'Shirt cuff' : s.cuff.kind === 'tie' ? 'Tie cuff' : s.cuff.kind === 'ruffle' ? 'Sleeve hem, under the ruffle' : s.cuff.kind === 'turnback' ? 'Sleeve hem, under the cuff' : 'Elastic cuff'}, round` : intoBand(s) ? 'Sleeve band, round' : 'Sleeve hem, round', undefined, s.hemCm),
    ...(s.cuff ? [row(s.cuff.kind === 'elastic' ? 'Cuff casing depth' : s.cuff.kind === 'ruffle' ? 'Sleeve ruffle depth' : 'Cuff depth', undefined, s.cuff.depth)] : []),
    ...(s.cuff?.kind === 'elastic' ? [row('Cuff elastic, cut', undefined, s.cuff.elasticCm!)] : []),
    ...(s.cuff?.kind === 'tie' ? [row('Cuff ties, each', undefined, s.cuff.tieCm!)] : []),
    ...(s.cuff?.kind === 'shirt' ? [row('Cuff placket', undefined, s.cuff.placketCm!)] : []),
    // A kimono sleeve, cut on, has no crown.
    ...(s.cut === 'kimono'
      ? []
      : [
          row('Crown height', undefined, s.capHeight),
          { label: 'Crown ease, front / back', finished: s.gathers?.crown !== undefined ? `${s.gathers.crown} gathered` : `${s.crownEase.front} / ${s.crownEase.back}` },
        ]),
    ...(s.elbowDart ? [row('Elbow dart', undefined, s.elbowDart)] : []),
  ];
}

/** The dress: the bodice's rows, then the skirt's below the waist seam, and the one long zip. */
export function dressSpec(m: DressMeasurements, d: DressDraft, sleeve?: SleeveDraft): SpecRow[] {
  const zip = /zip/i;
  return [
    // The bodice's own hem row is left out: on a dress it is the waist seam or, with no seam, the dress's hem, each given below.
    // (A raised seam's bodice ends under the bust: its "waist" is that seam, given below against the body there, not the waist.)
    // (A shirt dress's buttons run on down the skirt: the row counts them all, as the first page does.)
    ...bodiceSpec(m, d.bodice, 'waist')
      // (With no waist seam the top's centre back length is the whole dress, the same number as "Length, nape to hem" below.)
      .filter((r) => !zip.test(r.label) && !/\(hem\)$/.test(r.label) && !(r.label === 'Waist' && d.seamDrop < 0) && !(r.label === 'Centre back length' && r.finished === d.lengthCm))
      .map((r) => (d.skirtButtons && /^Buttons, centre front/.test(r.label) ? { ...r, finished: `${(d.bodice.buttons?.count ?? 0) + d.skirtButtons.count}` } : r)),
    // (The hip is the dress's own: a shift with no waist seam is cut from the top's block, and the skirt drafted beside it
    // only for its length gave the table 2 cm more hip than the pieces and the first page's note; tester pattern review, Nov 13.)
    ...skirtSpec(m, d.skirt)
      .filter((r) => r.label !== 'Waist' && !zip.test(r.label) && !/Waistband/.test(r.label))
      // On a dress with its seam off the waist the skirt's length runs from that seam, as the length box asks it.
      .map((r) => (r.label === 'Hip' ? row('Hip', m.full_hip, d.finishedHip) : d.seamDrop && r.label === 'Length, waist to hem' ? { ...r, label: 'Length, waist seam to hem' } : r)),
    ...(d.seamCm ? [row(d.seamDrop > 0 ? `Waist seam, ${d.seamDrop} cm below the waist` : `Waist seam, ${-d.seamDrop} cm above the waist`, fromSeam(m, d.seamDrop).waist, d.seamCm)] : []),
    row('Length, nape to hem', undefined, d.lengthCm),
    ...(sleeve ? sleeveSpec(m, sleeve) : []),
    // Buttons or a wrap are the opening, said on the pattern; no zip row for them.
    ...(d.bodice.wrap || d.skirtButtons || d.bodice.closure === 'front_buttons' ? [] : d.zipCm === 0 ? [{ label: 'Opening', finished: 'none: it pulls on' }] : [{ label: d.zipSide ? `Invisible zip, ${zipSide(d.bodice)} side` : 'Invisible zip, centre back', finished: `${d.zipCm}` }]),
  ];
}

/** Trousers: waist and hip, the crotch as measured and as drafted, and the leg. */
export function trousersSpec(m: TrousersMeasurements, d: TrousersDraft): SpecRow[] {
  // A low or a high rise: its waist and crotch read against the body where the band sits (the crotch shorter or longer by
  // the rise, front and back). A high rise read from the natural waist showed 8 cm more crotch ease than it has, and a
  // crotch depth 4 cm short of the pieces (era pattern review, Nov 14).
  const low = d.riseCm ? risen(m, d.riseCm) : undefined;
  return [
    low ? row(lowWaistLabel(m.waist_to_hip - low.waist_to_hip), low.waist, d.finishedWaist) : row('Waist', m.waist, d.finishedWaist),
    row('Hip', m.full_hip, d.finishedHip),
    { label: 'Waist to hip', body: r1(m.waist_to_hip), finished: '' },
    low ? row('Crotch depth, from where they sit', low.crotch_depth, low.crotch_depth + TROUSER_EASE[d.fit].depth) : row('Crotch depth', m.crotch_depth, m.crotch_depth + TROUSER_EASE[d.fit].depth),
    low ? row('Crotch length, from where they sit', low.crotch_length, d.crotch.front + d.crotch.back) : row('Crotch length', m.crotch_length, d.crotch.front + d.crotch.back),
    { label: 'Crotch curve, front / back', finished: `${d.crotch.front} / ${d.crotch.back}` },
    // Still from your own waist when the band sits lower or higher, and said so ("your"): the low-rise skirt is measured from its
    // top, and a tester couldn't tell which the trousers meant (pretend tester, Nov 18).
    row(d.riseCm ? 'Outside leg, your waist to hem' : 'Outside leg, waist to hem', undefined, d.lengthCm),
    ...(d.shorts ? [] : [row('Knee, round', undefined, d.kneeCm)]),
    row('Hem, round', undefined, d.hemCm),
    ...(d.pockets !== 'none' ? [{ label: d.pockets === 'slant' ? 'Slant pockets' : d.pocketSides === 'right' ? 'In-seam pocket, right side' : 'In-seam pockets', finished: d.pockets === 'slant' ? `opening ${SLANT.in} cm in from the side seam, ${SLANT.down} cm down` : `opening ${INSEAM.opening}` }] : []),
    ...(d.pleats ? [{ label: `Front pleat${d.pleats.count > 1 ? 's' : ''}, each front`, finished: d.pleats.lines.map((l) => `${Math.round((l.place - l.fold) * 10) / 10} deep`).join(', ') }] : []),
    ...(d.loops ? [{ label: 'Belt loops', finished: `${d.loops}` }] : []),
    ...(d.backWelt ? [{ label: 'Back welt pockets, wide x deep', finished: `${weltWidth(d.backWelt)} x ${d.backWelt.depth}, ${BACK_WELT.below} below the waist` }] : []),
    ...waistRows(d, d.closure === 'fly' ? 'Trouser zip, fly front' : 'Invisible zip, left side', !!d.bandTop && d.closure !== 'none'),
  ];
}

/** The T-shirt: bust, waist and hem against the body (negative ease is the knit stretching on), the
 * neckline and its band, and the sleeve. */
export function teeSpec(m: TeeMeasurements, d: TeeDraft): SpecRow[] {
  const hemBody = d.length === 'cropped' ? m.waist : m.full_hip;
  return [
    { label: 'Knit stretch', finished: STRETCH_WORDS[d.stretch] },
    row('Bust', m.full_bust, d.finishedBust),
    row('Waist', m.waist, d.finishedWaist),
    row(d.length === 'cropped' ? 'Hem (at the waist)' : d.length === 'hip' ? 'Hip (hem)' : 'Hem, below the hip', hemBody, d.finishedHem),
    { label: 'Nape to waist', body: r1(m.nape_to_waist), finished: '' },
    row('Centre back length', undefined, d.backLength),
    row('Armhole', m.armscye, d.armhole),
    row('Neckline, round', undefined, d.necklineCm),
    { label: `Neckband (${Math.round(d.neckband.ratio * 100)}% of the neckline)`, finished: `${d.neckband.length} x ${d.neckband.width} finished` },
    ...(d.armBand
      ? [{ label: 'Armhole bands (cut 2)', finished: `${d.armBand.length} x ${d.armBand.width} finished` }]
      : [
          ...(d.shoulder === 'dropped' ? [{ label: 'Shoulder', finished: `dropped ${DROP.out} cm past the shoulder point` }] : []),
          row('Upper arm (bicep)', m.upper_arm, d.sleeve.bicep),
          row('Sleeve length, crown to hem', undefined, d.sleeve.lengthCm),
          row('Sleeve hem, round', undefined, d.sleeve.hemCm),
        ]),
  ];
}

/** Soft lingerie and swimwear: cut smaller than the body, with the elastic for every edge. */
export function lingerieSpec(m: LingerieMeasurements, d: LingerieDraft): SpecRow[] {
  return [
    { label: 'Knit stretch', finished: d.style.stretch === 'high' ? 'high stretch (50% or more)' : 'medium stretch (30 to 50%)' },
    ...(d.finishedBust !== undefined ? [row('Bust', m.full_bust, d.finishedBust)] : []),
    ...(d.finishedBand !== undefined ? [row('Underbust (band)', m.underbust, d.finishedBand)] : []),
    ...(d.finishedWaist !== undefined ? [row('Waist edge', m.waist, d.finishedWaist)] : []),
    ...(d.style.piece !== 'bralette' ? [row('Hip', m.full_hip, d.finishedHip)] : []),
    ...(m.crotch_length !== undefined && d.style.piece !== 'bralette' ? [{ label: 'Crotch length', body: r1(m.crotch_length), finished: '' }] : []),
    { label: 'Length reduction for stretch', finished: `${Math.round(d.lengthReduction * 100)}%` },
    ...(m.torso_loop !== undefined && (d.style.piece === 'bodysuit' || d.style.piece === 'swimsuit') ? [{ label: 'Torso loop', body: r1(m.torso_loop), finished: '' }] : []),
    ...d.elastic.map((e) => ({ label: `Elastic, ${e.edge.toLowerCase()}${e.count > 1 ? ` (cut ${e.count})` : ''}`, finished: `${r1(e.length)} x ${e.width}` })),
  ];
}

/** A jacket or a coat: the block's girths with outerwear ease, the length, the sleeve and the buttons. */
export function outerSpec(m: OuterMeasurements, d: OuterDraft): SpecRow[] {
  return [
    row('Bust', m.full_bust, d.finishedBust),
    row('Waist', m.waist, d.finishedWaist),
    row(`Hem, ${d.drop} cm below the waist`, undefined, d.finishedHem),
    { label: 'Nape to waist', body: r1(m.nape_to_waist), finished: '' },
    row('Centre back length', undefined, d.lengthCm),
    row('Armhole', m.armscye, d.base.armhole),
    row('Shoulder seam (back)', m.shoulder_length, d.base.shoulder.back),
    // (A sleeveless jacket, a waistcoat, has no sleeve to measure.)
    ...(d.sleeveless ? [] : sleeveSpec(m, d.sleeve)),
    { label: `Buttons, ${d.buttons.columns.length > 1 ? 'double-breasted' : 'single-breasted'}`, finished: `${d.buttons.at.length * d.buttons.columns.length + (d.buttons.show?.columns.length ?? 0)} x ${d.buttons.sizeCm}` },
    row('Extension beyond the centre front', undefined, d.ext),
    ...(d.pads ? [row('Shoulder pad, drafted in', undefined, d.pads)] : []),
    ...(d.vent ? [row('Centre back vent', undefined, d.vent.length)] : []),
    ...(d.pocket?.kind === 'flap' ? [{ label: 'Flap pockets, opening x flap', finished: `${d.pocket.w} x ${FLAP.depth[d.kind]}` }] : []),
    ...(d.chest ? [{ label: 'Chest welt pocket, left front', finished: `${weltWidth(d.chest)} x ${d.chest.depth}` }] : []),
  ];
}
