// Fixed amounts the garment sewing in garment.ts uses in more than one place: stiffness of faced and structured cloth,
// how gathers are sewn, and how pressed pleats are shaded. Moved out of garment.ts unchanged when it was split (Dec 2026).
import { Piece } from '../piece';
import { knob } from './knob';

export const TAU = Math.PI * 2;

/** How much stiffer a coat's faced front edge bends than its cloth: about 1.4 times plain wool's stiffness, which
 *  the sim holds steady (much past that it blows up). */
export const FACED = (o: { bendK?: number }) => Math.min(12, 1.4 / (o.bendK ?? 0.05));

/** The most a stiff jacket's bend is pulled back toward its rest in one pass: past 2 the sim overshoots and the cloth
 *  flies apart (2026-11-07). */
export const STIFF_BEND_MAX = 1.4;

/** A jacket or coat in a crisp cloth holds its own shape: a boxy vest stands off the body, its seams straight, not
 *  draped onto it (Cat, 2026-11-07); 1.4 since Cat's "stiffer" (2026-11-08), every option passing. Past that a vest's
 *  shoulders flared out like wings and its armholes gaped. */
const STIFF_BEND = 1.4;

/** A stiff jacket's hood bends no harder than this: at STIFF_BEND it stretched round the face (2026-11-08). */
export const HOOD_BEND = 1;

export const stiffBendNow = () => knob('__stiffBend') ?? STIFF_BEND;

/** How far off the body a stiff jacket's cloth lies, at most, in cm: a leather's 0.6 left a high lapel's laid collar
 *  rippled along its edges (2026-11-08), where at a wool's 0.5 it lies flat and straight. */
export const STIFF_THICK = 0.5;

/** A full circle skirt (more than a half circle round its waist): its hem's fullness starts in flutes clear of the
 *  body, and a fluid cloth's softer bend and harder fall folded them through each other into fins (39 times the limit
 *  on a silk circle dress, Fabric behaviour 2026-11-07), so it hangs as before. (Each piece here is a half piece: a
 *  half circle's front and back cover 90 degrees between them, a full circle's 180.) */
export const fullCircle = (skirt: Piece[] | undefined) => (skirt ?? []).filter((pc) => pc.meta.waistRadius).reduce((t, pc) => t + ((pc.meta.angleDeg as number) ?? 0), 0) > 135;

/** A heavily gathered panel, drawn in across its width for the sim: cloth this full folds over itself, which the sim
 *  (no cloth-on-cloth contact) shows as tears. It hangs as a panel of SIM_GATHER fullness, and its folds are laid on
 *  for drawing at the real fullness. */
export const SIM_GATHER = 1.8;

/** A gathered skirt's mesh, in cm, and how often (in iterations) its folds are held apart. At 0.8 cm and every second
 *  iteration a gathered midi dress took 26 s to sew, and the How it works film's dress fell back to the drawing; at
 *  1.1 cm and every third it sews in about 7 s, its folds still several points across (Nov 15). */
export const GATHER_MESH = 1.1;

export const GATHER_SELF_EVERY = 3;

/** How wide the shadow under a knife pleat's fold edge is, on cloth pleated s cm apart. */
export const shadowW = (s: number) => Math.min(1, s * 0.19);

// (Wider than the mesh drops as a duplicate point, h × 0.3, so the strip keeps its own edge points.)
export const SHADOW_CORE = 0.45;

/** How wide the light caught along a pressed fold edge is, on the face just past it. */
export const FOLD_SHINE = 0.45;

/** Where a sleeved dress holds its shoulder seam on the form, cm in front of the side (behind when negative). */
export const SLEEVED_DRESS_HOLD_Z = -2;
