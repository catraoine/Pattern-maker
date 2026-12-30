// Body measurements for each garment, with ranges from the measurements spec (measurements/measurements.json).
import type { SkirtMeasurements } from './engine/skirt';
import { inchWords } from './units';
import type { BodiceMeasurements } from './engine/bodice';
import type { SleeveMeasurements } from './engine/sleeve';
import type { TrousersMeasurements } from './engine/trousers';
import type { LingerieMeasurements } from './engine/lingerie';

export type Garment = 'skirt' | 'bodice' | 'dress' | 'trousers' | 'tee' | 'knit_dress' | 'hoodie' | 'jumpsuit' | 'jacket' | 'coat' | 'lingerie';

/** Garments cut from knit and fitted by stretch: knit allowances whatever the style, and no woven toile corrections. */
export const isKnit = (g: Garment) => g === 'tee' || g === 'knit_dress' || g === 'hoodie' || g === 'lingerie';
/** Garments worn from the waist down, fitted at the waist and hip with no bust. */
export const isLowerBody = (g: Garment) => g === 'skirt' || g === 'trousers';
/** Jackets and coats: drafted on the bodice block, fully lined. */
export const isOuterwear = (g: Garment): g is 'jacket' | 'coat' => g === 'jacket' || g === 'coat';

/** The engine's measurements, and the height, which no block uses directly: it anchors the checks and the estimates. */
export type MeasurementId = keyof SkirtMeasurements | keyof BodiceMeasurements | keyof SleeveMeasurements | keyof TrousersMeasurements | keyof LingerieMeasurements | 'height';

export interface MeasurementField {
  id: MeasurementId;
  label: string;
  hard: [number, number]; // cm; outside this is an error
  typical: [number, number]; // cm; outside this is a warning
  tip: string;
  /** Only needed for some styles; the app says which. */
  optional?: string;
  /** Easier with someone else holding the tape. */
  helper?: boolean;
  /** Posture measurements for a closer fit, listed after the rest under their own heading. */
  fit?: boolean;
}

/** Asked of everyone, last of the five on the measuring pages and first in the lists. Nothing is drafted from it, so an older profile without it still drafts; it is
 * what the lengths are checked against, and what the estimates scale from. */
const HEIGHT: MeasurementField = {
  id: 'height',
  label: 'Height',
  hard: [120, 230],
  typical: [145, 200],
  optional: 'Used to double-check your other measurements and to fill in estimates. Nothing is drafted from it.',
  tip: 'Standing barefoot against a wall, looking straight ahead.',
};

const WAIST: MeasurementField = {
  id: 'waist',
  label: 'Waist',
  hard: [45, 200],
  typical: [55, 145],
  tip: 'Around your natural waist, the narrowest part of your torso. Bend to one side; the crease that forms is your waist.',
};

const FULL_HIP: MeasurementField = {
  id: 'full_hip',
  label: 'Full hip',
  hard: [60, 220],
  typical: [80, 160],
  tip: 'Around the fullest part of your seat, keeping the tape level. Check from the side in a mirror.',
};

/** Round the body where a low band sits. Asked only for a skirt or trousers that sit low (garments.ts, unusedFor): the
 *  round there was guessed from the waist and the hip, and a tester fullest just below her waist measured 17 cm more
 *  than the guess and could not wear her trousers (Dec 2026). */
export const LOW_WAIST: MeasurementField = {
  id: 'low_waist',
  label: 'Low waist',
  hard: [50, 220],
  typical: [60, 170],
  // Optional on the list, so a skirt or trousers at the waist never waits for it; one that sits low asks for it before
  // it prints (collection.ts, lookLowWaistMissing).
  optional: 'For a skirt or trousers that sit low.',
  tip: 'Around your body 6 cm (2\u00bd in) below your waist, keeping the tape level. This is where a waistband that sits low rests, so it is cut to you there.',
};
/** A garment's measurements with the low waist asked after the hip. */
const withLowWaist = (fields: MeasurementField[]): MeasurementField[] => fields.flatMap((f) => (f.id === 'full_hip' ? [f, LOW_WAIST] : [f]));

const WAIST_TO_HIP: MeasurementField = {
  id: 'waist_to_hip',
  label: 'Waist to hip',
  hard: [10, 35],
  // A fuller hip often sits low, and a tester with a 120 cm hip on a 97 cm waist was asked again about a waist to hip
  // that was right (barrel tester, Dec 5): asked again only past 30 cm.
  typical: [15, 30],
  tip: 'Down your side, from your waist to the fullest part of your hip.',
};

const CLOSER = 'For a closer fit.';

const FRONT_WAIST_TO_HIP: MeasurementField = {
  id: 'front_waist_to_hip',
  label: 'Front waist to hip',
  hard: [8, 38],
  typical: [14, 28],
  optional: CLOSER,
  fit: true,
  tip: 'Down the centre front, from your waist to the level of your full hip. Hold a ruler level across your front at hip height and measure down to the ruler. Longer than your side means a rounder tummy, and the skirt is raised at the front to hang level.',
};

const BACK_WAIST_TO_HIP: MeasurementField = {
  id: 'back_waist_to_hip',
  label: 'Back waist to hip',
  hard: [8, 38],
  typical: [13, 27],
  optional: CLOSER,
  fit: true,
  helper: true,
  tip: 'Down the centre back, from your waist to the level of your full hip. Shorter than your side means a sway back, longer means a full seat; the back waist is lowered or raised to match.',
};

export const SKIRT_FIELDS: MeasurementField[] = [
  HEIGHT,
  WAIST,
  FULL_HIP,
  WAIST_TO_HIP,
  {
    id: 'waist_to_knee',
    label: 'Waist to knee',
    hard: [40, 75],
    typical: [50, 65],
    tip: 'Down your side, from your waist to the middle of your knee.',
  },
  {
    id: 'waist_to_floor',
    label: 'Waist to floor',
    hard: [70, 150],
    typical: [90, 120],
    tip: 'Down your side, from your waist to the floor, standing barefoot.',
  },
  FRONT_WAIST_TO_HIP,
  BACK_WAIST_TO_HIP,
];

/** Trousers take the skirt's measurements and two more for the crotch. */
export const TROUSERS_FIELDS: MeasurementField[] = [
  ...SKIRT_FIELDS.filter((f) => !f.fit),
  {
    id: 'crotch_depth',
    label: 'Crotch depth',
    hard: [15, 45],
    typical: [21, 36],
    tip: 'Sit up straight on a hard, flat chair. Hold a ruler upright against your hip, touching the chair seat. Measure down your side from your waist to where it meets the seat.',
  },
  {
    id: 'crotch_length',
    label: 'Crotch length',
    hard: [45, 115],
    typical: [56, 95],
    helper: true,
    tip: 'From your centre front waist, down between your legs, and up to your centre back waist. Hold the tape snug but not tight, as you would want the seam to sit. Ask someone to hold the end at the back: alone, it often comes out a few cm (an inch or so) off.',
  },
  ...SKIRT_FIELDS.filter((f) => f.fit),
];

const HIP_NOTE = 'Only needed for tops that reach below the waist.';
const ARM_NOTE = 'Only needed for sleeves.';

const BODICE_ALL: MeasurementField[] = [
  HEIGHT,
  {
    id: 'full_bust',
    label: 'Full bust',
    hard: [60, 200],
    typical: [75, 150],
    tip: 'Around the fullest part of your bust, keeping the tape level all the way round, across your back too.',
  },
  {
    id: 'high_bust',
    label: 'High bust',
    hard: [60, 190],
    typical: [72, 140],
    tip: 'Up under your arms, above the bust and across your shoulder blades. We compare it with your full bust to set your cup size, so you won\'t need a bust adjustment.',
  },
  WAIST,
  {
    id: 'neck',
    label: 'Neck',
    hard: [25, 60],
    typical: [30, 48],
    tip: 'Around the base of your neck, where it meets your shoulders, over the bone at the back of your neck.',
  },
  {
    id: 'shoulder_width',
    label: 'Shoulder width',
    hard: [25, 60],
    typical: [33, 50],
    helper: true,
    tip: 'Across your back, from one shoulder point to the other. To find the shoulder point, lift your arm sideways: it is the dip that appears at the end of the shoulder bone.',
  },
  {
    id: 'shoulder_length',
    label: 'Shoulder length',
    hard: [7, 22],
    typical: [10, 17],
    tip: 'Along the top of one shoulder, from the side of your neck (where a t-shirt seam sits) to the shoulder point.',
  },
  {
    id: 'across_back',
    label: 'Across back',
    hard: [25, 55],
    typical: [30, 45],
    helper: true,
    tip: 'Across your back between the creases where your arms meet your body, about 12 cm (5 in) below the bone at the back of your neck.',
  },
  {
    id: 'across_front',
    label: 'Across front',
    hard: [24, 55],
    typical: [28, 43],
    tip: 'Across your chest between the creases where your arms meet your body, about 8 cm (3 in) below the base of your neck, above the bust.',
  },
  {
    id: 'nape_to_waist',
    label: 'Back length',
    hard: [28, 60],
    typical: [35, 50],
    helper: true,
    tip: 'Straight down your spine, from the bone at the back of your neck to your waist. Bow your head to find the bone, then look straight ahead again before you measure.',
  },
  {
    id: 'front_hps_to_waist',
    label: 'Front length',
    hard: [30, 70],
    typical: [38, 58],
    tip: 'From the side of your neck, down over the fullest point of your bust, to your waist.',
  },
  {
    id: 'bust_depth',
    label: 'Bust depth',
    hard: [15, 45],
    typical: [20, 34],
    tip: 'From the side of your neck down to your bust point, the fullest point of your bust.',
  },
  {
    id: 'apex_separation',
    label: 'Bust point to bust point',
    hard: [10, 32],
    typical: [15, 24],
    tip: 'Straight across, from one bust point to the other.',
  },
  {
    id: 'armscye',
    label: 'Armhole',
    hard: [28, 75],
    typical: [34, 56],
    tip: 'Around your arm where it joins your body: up under the armpit and over the shoulder point. Keep your arm relaxed by your side.',
  },
  { ...FULL_HIP, optional: HIP_NOTE },
  { ...WAIST_TO_HIP, optional: HIP_NOTE },
  {
    id: 'arm_length',
    label: 'Arm length',
    hard: [40, 80],
    typical: [50, 68],
    optional: ARM_NOTE,
    helper: true,
    tip: 'From your shoulder point, down the outside of your arm over a slightly bent elbow, to the bone at your wrist.',
  },
  {
    id: 'upper_arm',
    label: 'Upper arm',
    hard: [18, 60],
    typical: [22, 45],
    optional: ARM_NOTE,
    tip: 'Around the fullest part of your upper arm, with your arm relaxed by your side.',
  },
  {
    id: 'wrist',
    label: 'Wrist',
    hard: [11, 26],
    typical: [13, 20],
    optional: ARM_NOTE,
    tip: 'Around your wrist, over the wrist bone.',
  },
  {
    id: 'front_shoulder_slope',
    label: 'Front shoulder slope',
    hard: [28, 70],
    typical: [35, 58],
    optional: CLOSER,
    fit: true,
    tip: 'From your centre front waist, diagonally up over your chest to your shoulder point. Square shoulders give a longer measurement, sloping shoulders a shorter one; the shoulder seam is angled to match.',
  },
  {
    id: 'back_shoulder_slope',
    label: 'Back shoulder slope',
    hard: [28, 70],
    typical: [35, 58],
    optional: CLOSER,
    fit: true,
    helper: true,
    tip: 'From your centre back waist, diagonally up across your back to your shoulder point.',
  },
];
/**
 * Upper-body measurements a first top or dress can do without (Cat, 2026-10-17: ask for the complex ones
 * later, when needed). Until they're taken the draft estimates them (see estimate.ts); taking them gives a
 * closer fit, and they're offered under "Add measurements for a closer fit".
 */
export const ESTIMATED: MeasurementId[] = ['neck', 'shoulder_length', 'across_back', 'across_front', 'front_hps_to_waist', 'bust_depth', 'apex_separation', 'armscye'];
const ESTIMATE_NOTE = 'Estimated from your other measurements until you take it. Take it for a closer fit.';

export const BODICE_FIELDS: MeasurementField[] = BODICE_ALL.map((f) => (ESTIMATED.includes(f.id) && !f.optional ? { ...f, optional: ESTIMATE_NOTE } : f));


/** A dress takes the bodice's measurements and the skirt's lengths. */
const DRESS_BASE: MeasurementField[] = [...BODICE_FIELDS, ...SKIRT_FIELDS.filter((f) => !BODICE_FIELDS.some((b) => b.id === f.id))].map((f) =>
  // The dress skirt needs the hip, which the bodice only asks for below the waist.
  f.id === 'full_hip' || f.id === 'waist_to_hip' ? { ...f, optional: undefined } : f,
);

/** The T-shirt takes the bodice's girths and lengths it needs, the hip for the hem, and the arms for its
 * sleeves. The armhole, wrist and high bust are used when they've been measured; until the high bust is
 * taken, the bust shaping is estimated from the full bust (engine/tee.ts, bustShaping). */
const TEE_IDS: [MeasurementId, boolean][] = [
  ['full_bust', true],
  ['waist', true],
  ['full_hip', true],
  ['waist_to_hip', true],
  ['neck', true],
  ['shoulder_width', true],
  ['nape_to_waist', true],
  ['arm_length', true],
  ['upper_arm', true],
  ['armscye', false],
  ['wrist', false],
  ['high_bust', false],
];
const TEE_OPTIONAL: Partial<Record<MeasurementId, string>> = { wrist: 'For long sleeves.', armscye: 'For a closer armhole.', high_bust: 'For shaping over a fuller bust.' };
const TEE_FIELDS: MeasurementField[] = [
  HEIGHT,
  ...TEE_IDS.map(([id, needed]) => {
    const f = BODICE_FIELDS.find((b) => b.id === id)!;
    return { ...f, optional: needed ? undefined : TEE_OPTIONAL[id] };
  }),
];

/** Lingerie and swimwear take the snug underbust, the crotch length for briefs and one-pieces, and the
 * back length and shoulders for straps. The neck and bust points are estimated until they're taken. */
const UNDERBUST: MeasurementField = {
  id: 'underbust',
  label: 'Underbust',
  hard: [55, 170],
  typical: [62, 130],
  tip: 'Snug round your ribcage, just under your bust, keeping the tape level all the way round. Breathe out and hold it firm, the way a bra band sits.',
};
const TORSO_LOOP: MeasurementField = {
  id: 'torso_loop',
  label: 'Torso loop',
  hard: [100, 230],
  typical: [125, 190],
  helper: true,
  tip: 'From the top of one shoulder, down the front over your bust, between your legs and up your back to the same shoulder. Stand tall and keep the tape snug. It sets a one-piece\'s length.',
};
/** Only the waist, hip and crotch length are needed for every piece (the brief); the rest are asked when a
 * piece needs them, from the style screen. */
const LINGERIE_NEEDS_FOR: [MeasurementId, string | undefined][] = [
  ['full_bust', undefined],
  ['waist', undefined],
  ['full_hip', undefined],
  ['waist_to_hip', undefined],
  ['crotch_length', undefined],
  ['underbust', 'For the bralette, bikini top and one-pieces.'],
  ['torso_loop', 'For the bodysuit and swimsuit.'],
  ['nape_to_waist', 'For tops and one-pieces.'],
  ['shoulder_width', 'For the bodysuit and swimsuit straps.'],
  ['neck', ESTIMATE_NOTE],
  ['bust_depth', ESTIMATE_NOTE],
  ['apex_separation', ESTIMATE_NOTE],
];
const LINGERIE_FIELDS: MeasurementField[] = [
  HEIGHT,
  ...LINGERIE_NEEDS_FOR.map(([id, optional]) => {
    if (id === 'underbust') return { ...UNDERBUST, optional };
    if (id === 'torso_loop') return { ...TORSO_LOOP, optional };
    const f = [...BODICE_FIELDS, ...TROUSERS_FIELDS].find((b) => b.id === id)!;
    return { ...f, optional };
  }),
];

/** A jacket takes the bodice's measurements with the hip (it reaches below the waist) and the arms (it
 * always has sleeves); a coat also the knee, for its length. */
const OUTER_NEEDS: MeasurementId[] = ['full_hip', 'waist_to_hip', 'arm_length', 'upper_arm'];
const JACKET_FIELDS: MeasurementField[] = BODICE_FIELDS.map((f) => (OUTER_NEEDS.includes(f.id) ? { ...f, optional: undefined } : f));
const COAT_FIELDS: MeasurementField[] = [
  ...JACKET_FIELDS.filter((f) => !f.fit),
  ...SKIRT_FIELDS.filter((f) => f.id === 'waist_to_knee'),
  ...JACKET_FIELDS.filter((f) => f.fit),
];

/** The Garment range (2026-11-07). A knit dress is the T-shirt carried on to a dress length, so it takes the T-shirt's
 * measurements with the knee and the floor; a hoodie exactly the T-shirt's (it always has long sleeves, which the
 * T-shirt's arms already cover); a jumpsuit the dress's top and the trousers' legs, crotch and all. */
const KNIT_DRESS_FIELDS: MeasurementField[] = [
  ...TEE_FIELDS.filter((f) => !f.fit),
  ...SKIRT_FIELDS.filter((f) => f.id === 'waist_to_knee' || f.id === 'waist_to_floor').map((f) => ({ ...f, optional: undefined })),
  ...TEE_FIELDS.filter((f) => f.fit),
];
const JUMPSUIT_FIELDS: MeasurementField[] = [
  ...DRESS_BASE.filter((f) => !f.fit),
  ...TROUSERS_FIELDS.filter((f) => !f.fit && !DRESS_BASE.some((d) => d.id === f.id)),
  ...DRESS_BASE.filter((f) => f.fit),
];

/** A top's front length and bust depth place its bust shaping and its waist seam (the Ice Peplum's princess seams
 *  and peplum seam), so a top asks for them in its standard steps rather than estimating them (Cat, Nov 13: testers
 *  were drafted from guesses for both). A dress asks for them too (Cat, Nov 24: a shift tester's guessed bust point
 *  put her dart about 8 cm above her own), except one with no bust dart, which leaves them out (garments.ts,
 *  unusedFor) and keeps the guess. Jackets keep estimating them until they're taken. */
export const TOP_NEEDS: MeasurementId[] = ['front_hps_to_waist', 'bust_depth'];
const asked = (fields: MeasurementField[]) => fields.map((f) => (TOP_NEEDS.includes(f.id) ? { ...f, optional: undefined } : f));
const TOP_FIELDS: MeasurementField[] = asked(BODICE_FIELDS);
const DRESS_FIELDS: MeasurementField[] = asked(DRESS_BASE);

export const FIELDS: Record<Garment, MeasurementField[]> = { skirt: withLowWaist(SKIRT_FIELDS), bodice: TOP_FIELDS, dress: DRESS_FIELDS, trousers: withLowWaist(TROUSERS_FIELDS), tee: TEE_FIELDS, knit_dress: KNIT_DRESS_FIELDS, hoodie: TEE_FIELDS, jumpsuit: JUMPSUIT_FIELDS, jacket: JACKET_FIELDS, coat: COAT_FIELDS, lingerie: LINGERIE_FIELDS };

export type Unit = 'cm' | 'in';
export type MeasurementValues = Partial<Record<MeasurementId, number>>; // always stored in cm

/** The dress form a person's patterns are drafted on (Cat's B2 Two Forms, 2026-10-18). Missing means womenswear. */
export type FormKind = 'womenswear' | 'menswear';
/** The menswear form has no bust shaping, so these are never asked: the chest stands in for the high bust. */
export const MENSWEAR_SKIPS: MeasurementId[] = ['high_bust', 'bust_depth', 'apex_separation'];
/** A top's across back and armhole are guessed from the bust, which suits most people. Where the high bust is as big as
 *  the bust or bigger (a broad, athletic upper body), the guesses come out an average back and armhole for that bust,
 *  and a tester shaped that way found the upper back and armholes tight (row 158, Nov 24). So a top asks for both from
 *  those makers only, and everyone else measures as before (Cat, Nov 24: "Ask only those makers"). They are asked on the measuring
 *  pages and shown on the list, never made a must: saved work and "Estimate it for me" still draft from the guess. */
const UPPER_NEEDS: MeasurementId[] = ['across_back', 'armscye'];
const broadUpper = (v: MeasurementValues = {}) => v.high_bust !== undefined && v.full_bust !== undefined && v.high_bust >= v.full_bust;
const askUpper = (fields: MeasurementField[]) => fields.map((f) => (UPPER_NEEDS.includes(f.id) ? { ...f, optional: undefined } : f));

/** The measurements a garment takes on a form, as asked of someone measured `v` (a top asks more of a broad upper body). */
export const fieldsFor = (garment: Garment, form: FormKind = 'womenswear', v?: MeasurementValues) =>
  // (The menswear form has no bust shaping to place, so its top and dress keep estimating the front length.)
  form === 'menswear' ? (garment === 'bodice' ? BODICE_FIELDS : garment === 'dress' ? DRESS_BASE : FIELDS[garment]).filter((f) => !MENSWEAR_SKIPS.includes(f.id)) : garment === 'bodice' && broadUpper(v) ? askUpper(FIELDS.bodice) : FIELDS[garment];
/** Copy about the bust, said of the chest for the menswear form. */
export const worded = (s: string, form: FormKind = 'womenswear') =>
  form === 'menswear' ? s.replace(/\b([Ff])ull bust\b/g, (_, f: string) => (f === 'F' ? 'Chest' : 'chest')).replace(/\bbust\b/g, 'chest').replace(/\bBust\b/g, 'Chest') : s;

export const EXAMPLE_VALUES: MeasurementValues = {
  height: 165,
  waist: 76,
  full_hip: 102,
  waist_to_hip: 20.5,
  waist_to_knee: 58,
  waist_to_floor: 104,
  crotch_depth: 27,
  crotch_length: 70,
  // Sample body A from the measurements thread, with the same waist.
  full_bust: 92,
  high_bust: 86,
  neck: 35,
  shoulder_width: 38,
  shoulder_length: 12,
  across_back: 35,
  across_front: 32,
  nape_to_waist: 41,
  front_hps_to_waist: 44,
  bust_depth: 26,
  apex_separation: 18,
  underbust: 76,
  torso_loop: 152,
  armscye: 40,
  arm_length: 59,
  upper_arm: 29,
  wrist: 16,
};

/** The body the app shows before anyone has measured: "Try with an example body", the Style page's first
 *  drawing and a look drafted before measuring. Slim and tall, as a fashion croquis is (Cat, 2026-10-24: the body the films use),
 *  with every measurement in proportion. The engine's tests keep EXAMPLE_VALUES, their original test body. */
export const EXAMPLE_BODY: MeasurementValues = {
  height: 176,
  waist: 62,
  full_hip: 90,
  waist_to_hip: 21.5,
  waist_to_knee: 62,
  waist_to_floor: 111,
  crotch_depth: 26,
  crotch_length: 65,
  full_bust: 82,
  high_bust: 79,
  neck: 33,
  shoulder_width: 38,
  shoulder_length: 12.5,
  across_back: 34,
  across_front: 31,
  nape_to_waist: 43,
  front_hps_to_waist: 44.5,
  bust_depth: 25,
  apex_separation: 17.5,
  underbust: 70,
  torso_loop: 150,
  armscye: 38,
  arm_length: 61,
  upper_arm: 25,
  wrist: 15,
};

export interface Check {
  id: MeasurementId;
  level: 'error' | 'warning';
  message: string;
}

// A range's ends in inches to the nearest quarter, as a tape marks them, not "9.8 in to 23.6 in" (pretend tester, Nov 18).
// Rounded inward, so a number typed at the end said is taken.
const fmt = (cm: number, unit: Unit, round: (n: number) => number = Math.round) => (unit === 'cm' ? `${cm} cm` : `${inchWords(round((cm / 2.54) * 4) / 4)} in`);

const has = (v: MeasurementValues, id: MeasurementId) => typeof v[id] === 'number' && !Number.isNaN(v[id]);

/** What is known about the body beyond the tape: the weight, in kg. Never drafted from; it only checks the girths. */
interface BodyInfo {
  weight?: number;
  /** The form the weight is read against, when the checks run on the womenswear path for the menswear form. */
  form?: FormKind;
}

/**
 * A number typed in inches while the form is in cm, caught by a cross-check rather than by its own range: a 48 in waist
 * typed as 48 cm passes the waist's range (from 45 cm) and only reads as small next to the bust, and the check then said
 * to breathe out and keep the tape snug (DW walk, Nov 21). When the number read as inches fits the other measurement,
 * the check says so instead, with the number in cm. Undefined when that isn't the likely slip.
 */
function inchSlip(v: MeasurementValues, unit: Unit, c: CrossCheck): string | undefined {
  const x = v[c.id];
  if (unit !== 'cm' || !x) return undefined;
  const asInches = { ...v, [c.id]: x * 2.54 };
  if (crossChecks(asInches).some((o) => o.id === c.id && o.with === c.with)) return undefined;
  const label = (id: MeasurementId) => ([...BODICE_ALL, ...SKIRT_FIELDS, ...TROUSERS_FIELDS].find((f) => f.id === id)?.label ?? id.replace(/_/g, ' ')).toLowerCase();
  return `Just checking your ${label(c.id)}: ${x} cm is small next to your ${label(c.with)}. Was it measured in inches? ${x} in is ${Math.round(x * 2.54)} cm, so type that if so.`;
}

export function checkMeasurements(v: MeasurementValues, unit: Unit, garment: Garment = 'skirt', form: FormKind = 'womenswear', body: BodyInfo = {}): Check[] {
  if (form === 'menswear') return checkMeasurements(v, unit, garment, 'womenswear', { ...body, form }).filter((c) => !MENSWEAR_SKIPS.includes(c.id)).map((c) => ({ ...c, message: worded(c.message, form) }));
  const out: Check[] = [];
  // (Run here for the menswear form too, on its own fields: its top and dress keep estimating the front length, see
  // fieldsFor. Only the top was named here, so a menswear dress with a bust dart said "Front length is needed" with no
  // page to give it on, and its Style button stayed off; nightly menswear screen check, Nov 27.)
  for (const f of body.form === 'menswear' ? fieldsFor(garment, 'menswear') : FIELDS[garment]) {
    const x = v[f.id];
    if (x === undefined || Number.isNaN(x)) {
      if (!f.optional) out.push({ id: f.id, level: 'error', message: `${f.label} is needed.` });
    } else if (x < f.hard[0] || x > f.hard[1]) {
      out.push({
        id: f.id,
        level: 'error',
        // Said about the number and the tape, never the body (a tester read a range note as "too fat", Nov 18).
        message: `${f.label} can be from ${fmt(f.hard[0], unit, Math.ceil)} to ${fmt(f.hard[1], unit, Math.floor)} here. Is the unit right?`,
      });
    } else if (x < f.typical[0] || x > f.typical[1]) {
      out.push({ id: f.id, level: 'warning', message: justChecking(f.label) });
    }
  }
  const { waist, full_hip, waist_to_hip, waist_to_knee, waist_to_floor } = v;
  const asked = new Set(FIELDS[garment].map((f) => f.id));
  for (const c of weightChecks(v, body.weight, body.form ?? form)) if (asked.has(c.id) && !out.some((o) => o.id === c.id)) out.push(c);
  // Measurements checked against each other, after each has passed on its own.
  // A cross-check names what to look at, so it replaces the plain "is unusual" on the same measurement.
  const crossed = () => {
    for (const c0 of crossChecks(v)) {
      if (!asked.has(c0.id) || !asked.has(c0.with)) continue;
      const c = { ...c0, message: inchSlip(v, unit, c0) ?? c0.message };
      const at = out.findIndex((o) => o.id === c.id);
      if (at < 0) out.push({ id: c.id, level: 'warning', message: c.message });
      else if (out[at].level === 'warning' && out[at].message.startsWith('Just checking your ') && out[at].message.endsWith(JUST_CHECKING_END)) out[at] = { id: c.id, level: 'warning', message: c.message };
    }
  };
  // A T-shirt (and a hoodie, built on it) hangs from the shoulders and is cut from the bust down, so only the top's
  // checks apply. A knit dress stretches over the hip, so a waist larger than the hip drafts too.
  if (garment !== 'bodice' && garment !== 'tee' && garment !== 'hoodie') {
    // Skirts and dresses are drafted from the waist down for these bodies (Cat, Nov 10, 2026); trousers can't be yet.
    // A jacket or coat hangs past the waist from the shoulders, so it drafts as usual and needs no word.
    const legs = garment === 'trousers' || garment === 'jumpsuit';
    if (waist && full_hip && waist > full_hip && (legs || garment === 'skirt' || garment === 'dress')) {
      out.push({
        id: 'waist',
        level: 'warning',
        message: legs
          ? "Your waist measures more than your hip. Our trouser draft can't follow that shape yet (we're working on it), so for now a skirt or dress is drafted from your waist down."
          : "Your waist measures more than your hip, so the skirt is drafted from your waist down. As with any new pattern, a quick toile first is worth it.",
      });
    }
    if (waist_to_knee && waist_to_floor && waist_to_knee >= waist_to_floor) {
      out.push({ id: 'waist_to_knee', level: 'error', message: 'Waist to knee should be shorter than waist to floor. Are they swapped?' });
    }
    if (waist_to_hip && waist_to_knee && waist_to_hip >= waist_to_knee) {
      out.push({ id: 'waist_to_hip', level: 'error', message: 'Waist to hip should be shorter than waist to knee.' });
    }
    // The centre measurements usually sit within a few cm of the side; beyond 4 cm the draft stops following them, so
    // say so, as what the pattern does with a real shape, not as a number to redo (a tester rounder in front, Nov 18).
    for (const id of ['front_waist_to_hip', 'back_waist_to_hip'] as const) {
      const c = v[id];
      if (c && waist_to_hip && Math.abs(c - waist_to_hip) > 4) {
        out.push({ id, level: 'warning', message: `This is more than 4 cm from your waist to hip at the side. That can be your shape; the pattern follows up to 4 cm of difference, and your toile shows the rest. If you're sure of both, carry on.` });
      }
    }
    const { crotch_depth } = v;
    // A seat whose fullness sits low brings the two close: said only when the crotch depth is clearly the shorter
    // (a tester's real shape was flagged, Nov 18), and with a way to be sure.
    // Past 1 cm shorter it also asked a fuller-hipped tester whose numbers were right (Dec 5), so only past 3 cm.
    if (crotch_depth && waist_to_hip && crotch_depth < waist_to_hip - 3) {
      out.push({ id: 'crotch_depth', level: 'warning', message: "Just checking your crotch depth against your waist to hip. If both are right, carry on; if not, measure it seated, from the side waist straight down to the chair." });
    }
    if (crotch_depth && waist_to_knee && crotch_depth >= waist_to_knee - 12) {
      out.push({ id: 'crotch_depth', level: 'error', message: 'Crotch depth looks long next to waist to knee. Measure it seated, from the waist down to the chair.' });
    }
    if (isLowerBody(garment)) {
      crossed();
      return out;
    }
  }
  const { full_bust, high_bust, shoulder_width, across_back, front_hps_to_waist, bust_depth } = v;
  const { underbust } = v;
  if (full_bust && underbust && underbust >= full_bust) {
    out.push({ id: 'underbust', level: 'error', message: 'Underbust should be smaller than full bust. Are they swapped?' });
  } else if (full_bust && underbust && full_bust - underbust > 40) {
    out.push({ id: 'underbust', level: 'warning', message: 'Just checking your full bust against your underbust. If both are right, carry on; if not, keep each tape level all the way round.' });
  }
  if (full_bust && high_bust && high_bust > full_bust + 2) {
    // Said as the top's own pages say it: the note that took a high bust over the bust as a broad back, and then this
    // asking whether they were swapped, left a tester unsure which to believe (EL walk, Nov 27).
    out.push({ id: 'high_bust', level: 'warning', message: 'Your high bust is more than your full bust, as it can be with a broad back. If both are right, carry on: a top also asks for your across back and armhole to fit your shoulders. If they are swapped, change them.' });
  } else if (full_bust && high_bust && full_bust - high_bust > 20) {
    out.push({ id: 'high_bust', level: 'warning', message: 'Just checking your full bust against your high bust. If both are right, carry on; if not, take the high bust up under the arms, above the bust.' });
  }
  if (bust_depth && front_hps_to_waist && bust_depth >= front_hps_to_waist) {
    out.push({ id: 'bust_depth', level: 'error', message: 'Bust depth should be shorter than front length, which carries on down to the waist.' });
  }
  const { nape_to_waist, front_shoulder_slope, back_shoulder_slope } = v;
  if (back_shoulder_slope && nape_to_waist && back_shoulder_slope <= nape_to_waist) {
    out.push({ id: 'back_shoulder_slope', level: 'warning', message: 'Back shoulder slope runs diagonally, so it is usually longer than your back length. Please check both.' });
  }
  if (front_shoulder_slope && front_hps_to_waist && front_shoulder_slope >= front_hps_to_waist + 4) {
    out.push({ id: 'front_shoulder_slope', level: 'warning', message: 'Front shoulder slope is usually about the same as your front length or a little shorter. Please check both.' });
  }
  if (shoulder_width && across_back && across_back > shoulder_width) {
    out.push({ id: 'across_back', level: 'warning', message: 'Across back is usually narrower than shoulder width. Please check both.' });
  }
  crossed();
  return out;
}

interface CrossCheck {
  /** The measurement most likely to be off, and the one it was checked against. */
  id: MeasurementId;
  with: MeasurementId;
  message: string;
}

/**
 * Measurements checked against each other, the way a pattern cutter glances down a measurement
 * sheet: bodies vary a lot, but some proportions hold for nearly everyone, and one far outside them
 * is usually a slipped tape, a misread number or two measurements swapped. Each names the one most
 * often taken wrong, with how to take it again. Warnings only: an unusual body is still drafted.
 */
export function crossChecks(v: MeasurementValues): CrossCheck[] {
  return proportions(v, 'out');
}

/** How far into each proportion's range, from either edge, a measurement is worth a second look (of the range's width). */
const NEAR = 0.15;

/**
 * The quieter tier under the cross-checks (Cat, 2026-10-24: help people get it right): proportions still inside the
 * range most bodies fall in, but near its edge, said gently at the end of measuring. Often just right, so it never
 * marks the number or stands in the way; it only offers one more look, with how to take it.
 */
function proportions(v: MeasurementValues, mode: 'out' | 'near'): CrossCheck[] {
  const out: CrossCheck[] = [];
  const ratio = (a: MeasurementId, b: MeasurementId, lo: number, hi: number, low: string, high: string) => {
    const x = v[a];
    const y = v[b];
    if (!x || !y) return;
    const q = x / y;
    if (mode === 'out') {
      if (q < lo) out.push({ id: a, with: b, message: low });
      else if (q > hi) out.push({ id: a, with: b, message: high });
      return;
    }
    const band = (hi - lo) * NEAR;
    const soft = q >= lo && q < lo + band ? gently(low) : q <= hi && q > hi - band ? gently(high) : undefined;
    if (soft) out.push({ id: a, with: b, message: soft });
  };
  ratio('armscye', 'full_bust', 0.34, 0.55,
    'Just checking your armhole against your bust. If both are right, carry on; if not, round the top of your arm through the armpit, the tape snug but not tight.',
    'Just checking your armhole against your bust. If both are right, carry on; if not, keep the tape close up in the armpit and snug, not loose over the shoulder.');
  // Up to 0.47: the size tables' smallest sizes run a 35 to 36 cm neck on an 80 cm bust (0.44 to 0.45), so 0.45 called a
  // real neck large (found with the neck estimate, Nov 10 2026).
  ratio('neck', 'full_bust', 0.22, 0.47,
    'Just checking your neck against your bust. If both are right, carry on; if not, round the base of the neck, where a necklace sits, not round the throat.',
    'Just checking your neck against your bust. If both are right, carry on; if not, round the base of the neck with the tape flat, not over a collar.');
  ratio('apex_separation', 'full_bust', 0.11, 0.26,
    'Bust point to bust point looks narrow for your bust. Measure straight across between the fullest points, in the bra you will wear.',
    'Bust point to bust point looks wide for your bust. Measure straight across between the fullest points, not round the curve.');
  ratio('shoulder_length', 'shoulder_width', 0.2, 0.42,
    'Your shoulder length looks short next to your shoulder width. It runs from the side of the neck to the shoulder point, on one side only.',
    'Your shoulder length looks long next to your shoulder width. It is one shoulder only, from the side of the neck to the shoulder bone.');
  ratio('bust_depth', 'front_hps_to_waist', 0.42, 0.78,
    'Bust depth looks short next to your front length. Measure from the side of the neck down to the fullest point of the bust.',
    'Bust depth looks long next to your front length. It stops at the bust point; front length carries on to the waist.');
  ratio('waist_to_knee', 'waist_to_floor', 0.47, 0.65,
    'Waist to knee looks short next to waist to floor. Measure down the side to the middle of the knee, standing straight.',
    'Waist to knee looks long next to waist to floor. Measure to the middle of the knee, and to the floor in bare feet.');
  ratio('crotch_length', 'full_hip', 0.56, 0.84,
    'Crotch length looks short for your hips. It runs from the centre front waist, right through between your legs, to the centre back waist. It is easiest with someone holding the tape at the back.',
    'Crotch length looks long for your hips. Keep the tape snug between the legs, and stop at the waist front and back. It is easiest with someone holding the tape at the back.');
  ratio('crotch_length', 'crotch_depth', 2.1, 3.3,
    'Crotch length looks short next to your crotch depth. Take the tape from the centre front waist right through between the legs to the centre back waist.',
    'Crotch length looks long next to your crotch depth. Keep the tape snug between the legs, and stop at the waist front and back.');
  // Lengths against the height: the body's proportions vary, but a length far off its share of the height is
  // usually a tape that started or stopped in the wrong place, or a height typed in the wrong unit.
  ratio('nape_to_waist', 'height', 0.2, 0.3,
    'Back length looks short next to your height. Measure from the bone at the back of the neck (bow your head to find it, then look ahead again) straight down to the waist.',
    'Back length looks long next to your height. It stops at the waist, where a ribbon tied round settles; check your height too.');
  ratio('waist_to_floor', 'height', 0.55, 0.68,
    'Waist to floor looks short next to your height. Measure down the side from the waist to the floor in bare feet; check your height too.',
    'Waist to floor looks long next to your height. It starts at the natural waist, not the hip; check your height too.');
  ratio('waist_to_knee', 'height', 0.29, 0.4,
    'Waist to knee looks short next to your height. Measure down the side from the waist to the middle of the knee.',
    'Waist to knee looks long next to your height. It stops at the middle of the knee, not below it.');
  ratio('arm_length', 'height', 0.29, 0.42,
    'Arm length looks short next to your height. Measure from the shoulder bone over a slightly bent elbow to the wrist bone.',
    'Arm length looks long next to your height. It ends at the wrist bone, not the knuckles.');
  ratio('crotch_depth', 'height', 0.12, 0.22,
    'Crotch depth looks short next to your height. Sit on a hard chair and measure from the side waist straight down to the seat.',
    'Crotch depth looks long next to your height. Measure seated, from the side waist straight down to the chair seat, not to the floor.');
  ratio('shoulder_width', 'height', 0.17, 0.31,
    'Shoulder width looks narrow next to your height. Measure across the back from one shoulder point to the other.',
    'Shoulder width looks wide next to your height. Measure between the shoulder points, not round the arms.');
  ratio('full_hip', 'full_bust', 0.8, 1.4,
    'Just checking your hip against your bust. If both are right, carry on; if not, round the fullest part of the seat, usually about 20 cm below the waist.',
    'Just checking your hip against your bust. If both are right, carry on; if not, keep the tape level all the way round, at the fullest part of the seat.');
  // The base girths against each other, as they come in (measuring accuracy, 2026-10-21): bodies vary a lot here,
  // so only a gap few bodies have is said, and it names the tape most often taken wrong (a waist pulled in, a bust
  // tape riding up at the back).
  ratio('waist', 'full_bust', 0.58, 1.2,
    'Just checking your waist against your bust. If both are right, carry on; if not, breathe out normally and keep the tape snug, not pulled in; one finger should slide under it.',
    'Just checking your waist against your bust. If both are right, carry on; if not, check the bust tape is level across your back, at the fullest part, and the waist tape is at the narrowest part, not the hip.');
  // A waist larger than the hip is said already, for the skirts that can't draft it.
  if (v.waist && v.full_hip && v.waist / v.full_hip < 0.5)
    out.push({ id: 'waist', with: 'full_hip', message: 'Just checking your waist against your hip. If both are right, carry on; if not, breathe out normally and keep the waist tape snug, not pulled in.' });
  ratio('waist_to_hip', 'height', 0.075, 0.19,
    'Waist to hip looks short next to your height. Run the tape down your side from the waist to the fullest part of your seat, over the curve.',
    'Waist to hip looks long next to your height. Stop at the fullest part of your seat, usually about 20 cm below the waist; check your height too.');
  ratio('shoulder_width', 'full_bust', 0.26, 0.56,
    'Just checking your shoulder width against your bust. If both are right, carry on; if not, measure across the back from one shoulder bone to the other, over the top of the shoulders.',
    'Just checking your shoulder width against your bust. If both are right, carry on; if not, measure between the shoulder bones, where the arm meets the shoulder, not round the outside of the arms.');
  ratio('across_back', 'full_bust', 0.24, 0.5,
    'Just checking your across back against your bust. If both are right, carry on; if not, measure from crease to crease where the arms meet the back, with your arms relaxed.',
    'Just checking your across back against your bust. If both are right, carry on; if not, measure between the arm creases, halfway between the shoulder and the underarm, arms relaxed.');
  // Against the shoulders too (a peplum tester's back was drafted 3.8 cm narrow from a typed across back, Nov 25): the
  // back's width sits a little inside the shoulder points on nearly every body, so far narrower or any wider is
  // most often the tape's place.
  ratio('across_back', 'shoulder_width', 0.8, 1.02,
    'Just checking your across back against your shoulder width. If both are right, carry on; if not, measure from crease to crease where the arms meet the back, halfway between the shoulder and the underarm, arms relaxed.',
    'Just checking your across back against your shoulder width. If both are right, carry on; if not, across back stops at the creases where the arms meet the back, and shoulder width runs between the shoulder bones.');
  ratio('upper_arm', 'full_bust', 0.2, 0.45,
    'Just checking your upper arm against your bust. If both are right, carry on; if not, measure round the fullest part of the arm, relaxed at your side, the tape just touching.',
    'Just checking your upper arm against your bust. If both are right, carry on; if not, measure round the arm itself, not over the shoulder or a sleeve.');
  ratio('arm_length', 'nape_to_waist', 1.15, 1.75,
    'Arm length looks short next to your back length. Measure from the shoulder bone over a slightly bent elbow to the wrist bone.',
    'Arm length looks long next to your back length. It ends at the wrist bone, not the knuckles.');
  ratio('upper_arm', 'armscye', 0.5, 0.95,
    'Just checking your upper arm against your armhole. If both are right, carry on; if not, measure round the fullest part of the arm, between shoulder and elbow, arm relaxed.',
    'Just checking your upper arm against your armhole. If both are right, carry on; if not, measure round the arm, not round the shoulder.');
  ratio('wrist', 'upper_arm', 0.3, 0.8,
    'Just checking your wrist against your upper arm. If both are right, carry on; if not, measure round the wrist bone, the tape just touching.',
    'Just checking your wrist against your upper arm. If both are right, carry on; if not, measure round the wrist bone, not the forearm.');
  const { across_front, across_back, front_hps_to_waist, nape_to_waist, high_hip, waist, full_hip } = v;
  if (across_front && across_back && across_front > across_back + 4)
    out.push({ id: 'across_front', with: 'across_back', message: 'Across front is usually a little narrower than across back. Measure it higher, halfway between the shoulder and the underarm, crease to crease.' });
  if (front_hps_to_waist && nape_to_waist && front_hps_to_waist < nape_to_waist - 1)
    out.push({ id: 'front_hps_to_waist', with: 'nape_to_waist', message: 'Front length is usually longer than back length, since it goes over the bust. Measure from the side of the neck over the bust point to the waist.' });
  else if (front_hps_to_waist && nape_to_waist && front_hps_to_waist > nape_to_waist + 14)
    out.push({ id: 'front_hps_to_waist', with: 'nape_to_waist', message: 'Front length looks long next to your back length. Tie a ribbon round your waist and measure to its top edge on both.' });
  if (mode === 'near') return out;
  // A rounder front or straighter hips can make the high hip as large as the full hip, or a little larger (a tester, Nov
  // 18): only a gap few bodies have is said.
  if (high_hip && waist && full_hip && (high_hip < waist - 2 || high_hip > full_hip + 4))
    out.push({ id: 'high_hip', with: 'full_hip', message: 'Just checking your high hip against your waist and full hip. If all three are right, carry on; if not, measure about 10 cm below the waist, round the top of the hip bones.' });
  // The low waist is never smaller than the waist (the waist is the narrowest part), and a rounder front can make it
  // larger than the hip (the Dec 2026 tester's was), so only a low waist under the waist is asked about.
  if (v.low_waist && waist && v.low_waist < waist - 1)
    out.push({ id: 'low_waist', with: 'waist', message: 'Just checking your low waist against your waist. If both are right, carry on; if not, measure 6 cm (2\u00bd in) below your waist, level all the way round.' });
  return out;
}

/** A cross-check's "looks short" said as "is on the short side", and offered as one more look rather than a mistake. */
function gently(message: string): string | undefined {
  const m = /^(.*?) looks (short|long|small|large|narrow|wide) (.*?\.) (.*)$/.exec(message);
  if (!m) return undefined;
  return `${m[1]} is on the ${m[2]} side ${m[3]} That's often just right, but it's worth one more look. ${m[4]}`;
}

/**
 * Measurements worth a second look once measuring is done: in range, and they agree with the rest, but sit near the edge
 * of what most bodies measure, or front and back disagree in the usual way round. Said only for this garment's own
 * measurements, and never more than a few, so it stays a gentle nudge.
 */
export function secondLooks(v: MeasurementValues, garment: Garment = 'skirt', form: FormKind = 'womenswear'): CrossCheck[] {
  const asked = new Set(fieldsFor(garment, form).map((f) => f.id));
  const out = proportions(v, 'near');
  const { front_waist_to_hip, back_waist_to_hip } = v;
  // The waist dips at the back, so the back waist to hip is often the same as the front or longer. A rounder front or
  // a flatter seat turns that round, and a tester shaped that way was asked again and again to redo them (Nov 18): said
  // as a shape the pattern follows, with how to be sure, never as a mistake.
  if (front_waist_to_hip && back_waist_to_hip && front_waist_to_hip > back_waist_to_hip + 0.5)
    out.push({
      id: 'front_waist_to_hip',
      with: 'back_waist_to_hip',
      message: "Your front waist to hip is longer than the back. That's common with a rounder front or a flatter seat, and the pattern follows it. If you measured both straight down from the waist ribbon to the level of the fullest part of your seat, they're right as they are.",
    });
  // The back is the wider of the two on most bodies. The other way round by a little is a shape some shoulders have,
  // and also what a back taken too high or with the arms forward gives; the back's width decides how freely the arms
  // reach, so it gets one more look (by more than 4 cm the cross-check above already asks).
  const { across_front, across_back } = v;
  if (across_front && across_back && across_front > across_back + 1.5 && across_front <= across_back + 4)
    out.push({
      id: 'across_back',
      with: 'across_front',
      message: "Your across back is narrower than your across front. Some shoulders are shaped that way, and the pattern follows it. It's worth one more look, because this width decides how freely you can reach forward. Measure from crease to crease where the arms meet the back, halfway between the shoulder and the underarm, arms relaxed at your sides.",
    });
  return out.filter((c) => asked.has(c.id) && asked.has(c.with)).map((c) => ({ ...c, message: worded(c.message, form) }));
}

/**
 * The girths against the height and weight, the way a pattern cutter reads a measurement sheet alongside the
 * person in front of them. At a given height and weight the bust, waist and hip each vary a lot with the body's
 * shape, but taken together they vary much less, so the check reads them together: all of them off the same
 * way means the height or weight slipped (or the unit did), and one standing far out from the others means
 * that tape did. Only ever a warning, worded about the measurement, never about the body, and nothing is said
 * without both the height and the weight.
 */
export function weightChecks(v: MeasurementValues, weight: number | undefined, form: FormKind = 'womenswear'): Check[] {
  const { height } = v;
  if (!height || !weight) return [];
  const bmi = weight / (height / 100) ** 2;
  if (bmi < 12 || bmi > 75) {
    return [{ id: 'height', level: 'warning', message: 'Just checking your height and weight: is one of them in the wrong unit?' }];
  }
  // Expected girths at this BMI (cm), from population averages.
  const expect: Partial<Record<MeasurementId, number>> =
    form === 'menswear'
      ? { full_bust: 2.4 * bmi + 45, waist: 2.5 * bmi + 30, full_hip: 1.6 * bmi + 60 }
      : { full_bust: 2.3 * bmi + 40, waist: 2.2 * bmi + 27, full_hip: 2.0 * bmi + 55 };
  const res = (Object.keys(expect) as MeasurementId[]).filter((id) => v[id]).map((id) => ({ id, r: v[id]! - expect[id]! }));
  if (!res.length) return [];
  const mean = res.reduce((a, b) => a + b.r, 0) / res.length;
  const name: Partial<Record<MeasurementId, string>> = { full_bust: 'Full bust', waist: 'Waist', full_hip: 'Full hip' };
  const one = (id: MeasurementId): Check => ({
    id,
    level: 'warning',
    message: `Just checking your ${name[id]!.toLowerCase()}, as a slipped tape is easy to do. If it's right, carry on; if not, keep the tape level all the way round, snug but not tight.`,
  });
  // One girth standing far out from the others, whichever way the rest lean: the one furthest from its
  // expected value is the one to look at (with two girths each stands out from the other).
  if (res.length > 1) {
    const far = [...res].sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];
    const rest = res.filter((o) => o.id !== far.id).reduce((a, b) => a + b.r, 0) / (res.length - 1);
    if (Math.abs(far.r - rest) > 28) return [one(far.id)];
  }
  if (Math.abs(mean) > 12) {
    return res.length === 1
      ? [one(res[0].id)]
      : [{ id: 'height', level: 'warning', message: 'Just checking your height and weight, as a unit mix-up is easy to do. If they are right, carry on.' }];
  }
  return [];
}

/** The note on a number outside what most people measure: about the tape and the unit, never about the body, and
 *  plain that a right number is fine (a tester read the old "is unusual" as being told she was too big, Nov 18). */
const JUST_CHECKING_END = ", as a slipped tape or the wrong unit is easy to do. If it's right, carry on: the pattern is drafted from your own numbers.";
function justChecking(label: string): string {
  return `Just checking your ${label.toLowerCase()}${JUST_CHECKING_END}`;
}

/** True when every measurement the garment always needs is filled in. */
/** `skip`: what this design doesn't draft from, so isn't needed (a vest's arms). */
export function isComplete(v: MeasurementValues, garment: Garment = 'skirt', form: FormKind = 'womenswear', skip: readonly MeasurementId[] = []): boolean {
  return fieldsFor(garment, form).every((f) => f.optional || skip.includes(f.id) || has(v, f.id));
}

export const hasHip = (v: MeasurementValues) => has(v, 'full_hip') && has(v, 'waist_to_hip');
