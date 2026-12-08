// Kids basic blocks (Cat, Nov 29 2026: "I want kids to have their own collection", started now rather than after launch).
// The four blocks every kids piece will grow from: a top, a skirt, a trouser and a dress, for ages 2 to 10. They're
// drafted by the same engine as the womenswear pieces, fed a child's measurements, so the drafting we already trust
// does the work; what changes for a child is here. In testing and not in the app: the blocks are made as DXFs for CLO's
// kid bodies (scripts/kids-blocks.ts) until they're checked and Cat picks the collection.
//
// Body numbers are CLO's own kids size files (project files, kids/clo-body-reference/), which look from their names to
// follow the US ASTM children's tables. A few measurements the engine needs aren't in those files; they're estimated
// below, each with the reason, and get checked on the CLO bodies before anything is built on them.
import { BodiceMeasurements, draftBodice } from './bodice';
import { DressMeasurements, draftDress } from './dress';
import { Elastic, SkirtMeasurements, draftSkirt } from './skirt';
import { SleeveMeasurements, draftSleeve } from './sleeve';
import { TrousersMeasurements, draftTrousers } from './trousers';

/** One row of the CLO kids size table, in cm (the names match the table's columns). */
export interface KidSize {
  height: number;
  neck_base: number;
  chest: number;
  waist: number;
  high_hip: number;
  hip: number;
  bicep: number;
  wrist: number;
  across_shoulder: number;
  across_back: number;
  across_front: number;
  cb_neck_to_waist: number;
  cf_neck_to_waist: number;
  arm: number;
  waist_to_hip: number;
  total_rise: number;
  waist_height: number;
  inseam: number;
}

/**
 * A child's elastic is cut KID_ELASTIC_LESS cm under the waist, not the adult 6: on a small waist 6 cm is a far bigger
 * share (about 11% at age 6 against 8% on an adult), and a toddler's waist sits over a forward tummy, so a tight band
 * climbs to the narrowest point above it (CLO, age 6 skirt, Dec 4). Never less than the elastic the hips need.
 */
export const KID_ELASTIC_LESS = 3;
const kidElastic = (e: Elastic | undefined, waist: number): Elastic | undefined => {
  if (!e) return e;
  const finishedCm = Math.max(e.finishedCm, Math.round((waist - KID_ELASTIC_LESS) * 2) / 2);
  return { ...e, finishedCm, cutCm: e.cutCm - e.finishedCm + finishedCm };
};

/** The kids neckline, in cm past the block's own neck (a crew already sits 1 below it, so this is 2.5 lower than a
 *  crew at the front), 1 wider along each shoulder, 0.5 lower at the back, with a round curve (a scoop's fullness). */
export const KID_NECK = { frontDepth: 3.5, width: 1, backDepth: 0.5, fullness: 0.6 };

/**
 * What a child's body needs that an adult block takes from a measurement (all estimates until CLO checks them):
 * - kneeHeight: the floor to the knee as a share of height. A child's knee sits a little lower on the body than an
 *   adult's; about 0.27 of height from 2 to 10 (from memory of growth references, not checked).
 * - frontNeck: the centre front neck sits this share of the neck girth below the front shoulder point, so the front
 *   shoulder-to-waist runs past the centre front neck-to-waist by that much.
 * - neckWidth: the neck's width across the shoulder line as a share of its girth, so the shoulder seam runs from there
 *   to the shoulder point.
 * - chestDepth, chestSpread: a child has no bust point, but the block still needs one to hang its front from. It goes
 *   well apart and 0.6 of the way down the front, where it shapes nothing (the block has no darts). Higher, the engine's
 *   rule that a neckline stops 5 cm above the bust point held a small child's neck up (CLO, age 4, Dec 5).
 * - toddlerHeight, toddlerCrotch: the toddler sizes 2 to 6 (CLO's table runs to 120.5 cm there, and its 7s start at
 *   125.4) are cut this much shorter in crotch depth and round the crotch, so a toddler's trouser carries 1 cm of depth
 *   and 2.5 cm round past the body, not the regular fit's 1.5 and 3 (CLO, age 4 still hung low, Dec 5). Ages 7 up hung
 *   right at the regular fit (girl 8, boy 10) and keep it.
 */
export const KID_BODY = { kneeHeight: 0.27, frontNeck: 1 / 6, neckWidth: 0.4, chestDepth: 0.6, chestSpread: 0.45, toddlerHeight: 125, toddlerCrotch: 0.5 };

/** A child's measurements in the shapes the engine's top, skirt, trouser and sleeve drafts take. */
export function kidMeasurements(k: KidSize): DressMeasurements & TrousersMeasurements & SleeveMeasurements {
  const toddler = k.height < KID_BODY.toddlerHeight ? KID_BODY.toddlerCrotch : 0;
  const frontToWaist = k.cf_neck_to_waist + k.neck_base * KID_BODY.frontNeck;
  const top: BodiceMeasurements = {
    full_bust: k.chest,
    high_bust: k.chest,
    waist: k.waist,
    neck: k.neck_base,
    shoulder_width: k.across_shoulder,
    shoulder_length: k.across_shoulder / 2 - (k.neck_base * KID_BODY.neckWidth) / 2,
    across_back: k.across_back,
    across_front: k.across_front,
    nape_to_waist: k.cb_neck_to_waist,
    front_hps_to_waist: frontToWaist,
    bust_depth: frontToWaist * KID_BODY.chestDepth,
    apex_separation: k.across_front * KID_BODY.chestSpread,
    full_hip: k.hip,
    waist_to_hip: k.waist_to_hip,
    high_hip: k.high_hip,
  };
  const lower: SkirtMeasurements & TrousersMeasurements = {
    waist: k.waist,
    full_hip: k.hip,
    waist_to_hip: k.waist_to_hip,
    waist_to_knee: k.waist_height - k.height * KID_BODY.kneeHeight,
    waist_to_floor: k.waist_height,
    // The crotch sits where the inside leg ends, so the depth is the waist height less the inseam (and a toddler's
    // toddlerCrotch less).
    crotch_depth: k.waist_height - k.inseam - toddler,
    crotch_length: k.total_rise - toddler,
  };
  return { ...top, ...lower, arm_length: k.arm, upper_arm: k.bicep, wrist: k.wrist };
}

/**
 * The four blocks. Children move all day and grow fast, so every block starts from the engine's relaxed fit (11 cm
 * round the chest), close to the ease children's wear blocks use, and the skirt and trouser pull on with elastic:
 * no zip or fly to manage, nothing to come off, and no drawstring ever (Health Canada treats drawstrings on children's
 * clothes as a strangling and dragging hazard). The top and dress have no darts: a child's body has nothing for a dart
 * to shape.
 *
 * Age 2's trouser doesn't draft yet: CLO's size 2 gives 17.7 cm from the waist to the crotch against 29.2 cm to the knee,
 * which the trouser draft refuses as a crotch measured wrong (it wants 12 cm or more between the crotch and the knee).
 * Size 3's crotch is shorter than size 2's in the same table, so the size 2 numbers are the likelier fault; they get
 * checked against a published chart before the trouser draft is changed for small children. The trouser draft is a
 * launch piece's, so it isn't touched during the Nov 16 to Dec 6 freeze.
 */
export function kidBlocks(k: KidSize) {
  const m = kidMeasurements(k);
  // Hip length, not high hip: on CLO's boy 10 (Dec 3) a high-hip top rode up to the waist with the arms out, and
  // children lift their arms all day.
  // The neck a little lower and wider than the block's own crew (KID_NECK): on CLO's age 4 and 6 bodies (Dec 4) the
  // crew stood up close round the neck, and a child's neck wants room to turn and to get a head through. A flat front,
  // as on the menswear form: no bust shaping, the little extra length left at the centre front.
  const top = { fit: 'relaxed', darts: 'none', neckline: 'crew', neck: { ...KID_NECK }, length: 'hip', fitting: { flatFront: true } } as const;
  const body = draftBodice(m, top);
  const skirt = draftSkirt(m, { fit: 'relaxed', silhouette: 'a_line', length: 'knee', waist: 'elastic' });
  // Regular, not relaxed: the relaxed fit's 2.5 cm of crotch depth and 5 cm of crotch extension are an adult's, and
  // on CLO's age 4 and 6 bodies (Dec 4) the crotch hung low. A pull-on waist still clears the hips.
  const trouser = draftTrousers(m, { fit: 'regular', leg: 'straight', length: 'full', waist: 'elastic' });
  return {
    top: body,
    // A straight long sleeve: the plainest sleeve that sets into the block's armhole, so CLO shows the armhole and
    // the reach before any sleeve style is drawn on it.
    sleeve: draftSleeve(body, m, { length: 'long', shape: 'straight', fit: 'relaxed', seamAllowance: body.pieces[0].seamAllowance, armholeAllowance: body.pieces[0].allowances.armhole ?? 1, hemAllowance: 2.5 }),
    skirt: { ...skirt, elastic: kidElastic(skirt.elastic, m.waist) },
    trouser: { ...trouser, elastic: kidElastic(trouser.elastic, m.waist) },
    dress: draftDress(m, { ...top, length: 'waist' }, { fit: 'relaxed', silhouette: 'a_line', length: 'knee' }),
  };
}
