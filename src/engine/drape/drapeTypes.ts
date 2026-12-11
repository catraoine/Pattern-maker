// The shapes the garment sewing in garment.ts works with: a piece laid as cloth (Panel), the sewn result (Draped), and
// the options and parts it is given. Moved out of garment.ts unchanged when that file was split (Dec 2026).
import { P } from '../geometry';
import { Piece } from '../piece';
import { Mesh2D } from './mesh2d';
import { SimInput } from './sim';
import type { TrousersDraft } from '../trousers';
import type { TierBand } from '../skirtVolume';

export type V3 = [number, number, number];

export interface Panel {
  pc: Piece;
  mesh: Mesh2D;
  /** Where on the body each point starts, and how far off the body it lies. */
  start: V3[];
  thick: number[];
  /** First point's index among all the garment's points. */
  base: number;
  role: 'front' | 'back' | 'sleeve' | 'collar' | 'peplum-front' | 'peplum-back';
  /** Points that are the turned-back side of the cloth (a lapel, a collar's fall). */
  turned: boolean[];
  /** The roll lines this piece turns back at. */
  folds?: [P, P][];
  /** Sewn in for the hang, not drawn: a layer the cloth over it hides (a balloon's underskirt). */
  hidden?: boolean;
  /** A raglan sleeve's shoulder piece: the points of it that lie on the body's shoulder, not round the arm. */
  yoke?: boolean[];
  /** Folded in half along its length and drawn as both its layers (a cuff band, a turned-back cuff). */
  folded?: boolean;
}

export interface Draped {
  panels: Panel[];
  pos: Float64Array;
  /** Seams to draw: runs of points, by kind. */
  lines: { kind: string; ids: number[] }[];
  buttons: { at: V3; r: number }[];
  /** How much each point lies in shadow its mesh is too coarse to cast (inside a pressed pleat), 0 to 1. */
  shade?: Float32Array;
  /** The seams as sewn: point i on the line between j and k, a share t along it (for the quality check). */
  seams?: SimInput['seams'];
  /** The settled points before a side slit was parted: what the mirrored half (the wearer's right, with no slit) is drawn
   *  from, so a slit up the left side seam shows on the left alone (the All round eye check, 2026-11-02). */
  posMirror?: Float64Array;
}

export interface Chain {
  ids: number[];
  s: number[];
}

export interface TorsoPiece {
  pc: Piece;
  back: boolean;
  waistY: number;
  folds?: [P, P][];
  /** Lines the cloth's mesh runs along without turning there: a seam drawn across a piece draped whole. */
  creases?: [P, P][];
}

export interface DrapeOptions {
  /** A sleeved top's or dress's shoulder seam held this far in front of the side (cm), in place of 0.5: run.ts's second
   *  try when the first sewing fails the quality check. */
  sleevedHoldZ?: number;
  /** How deep a tier's gathers start, at most, in cm (3; a second try starts them at 2: see runDrape). */
  tierFoldCap?: number;
  /** A shirt worn open above a button: the roll line (break at the front edge, to just inside the neck point) the
   *  fronts above it turn back along, as a soft lapel. */
  rollFront?: [P, P];
  /** A skirt's side slit drawn open (the drape is of one half, mirrored: a slit on one side only is drawn by draping
   *  the skirt both ways and showing each side from its own). */
  openSlit?: boolean;
  thick?: number;
  bendK?: number;
  /** Buttons at these levels (cm in the front's own frame), at the centre front. */
  buttons?: { y: number[]; r: number; waistY: number; /** A double-breasted front's two columns, across from the centre. */ x?: number[]; /** Its pair for show, above. */ show?: { y: number; x: number[] } };
  pad?: number;
  /** A front closed all the way down (buttons, a shirt): its centre front held on the centre plane. */
  closedFront?: boolean;
  /** Hold the centre front on the centre plane at these heights (the buttoned front of an open jacket). */
  pinFront?: { y: number; span: number }[];
  /** Buttoned only above this level (the front's own pattern y): below it the fronts hang open, as a cardigan worn
   *  with its lower buttons undone. */
  openBelowY?: number;
  /** Buttoned only below this level: above it the top buttons are undone and the fronts fall open. */
  openAboveY?: number;
  /** Below this level (the front's own pattern y) the fronts hang parted: each centre front edge held off the centre
   *  line by `cm` at the level `to` (its hem), in proportion between (a shirt worn with one button done up). */
  partBelow?: { y: number; cm: number; to: number };
  /** A jacket or coat's buttoned extension laid over the other front (see the drape's passes). */
  layExtension?: boolean;
  /** How much harder than the light pull a skirt's cloth hangs (clothCard.ts: a fluid or heavy cloth). */
  fall?: number;
  /** Which cloth the fall pulls: a skirt's every panel, or a dress's skirt (left off a top: see drape()). */
  fallOn?: 'all' | 'skirt';
  /** How the cloth the fall pulls bends against the rest (clothCard.ts: a fluid cloth pours in its skirt, a denim
   *  stands out; a bodice and sleeves bent as the skirt folded into fins). */
  skirtBend?: number;
  /** How much of its hold a woven skirt's cloth loses on the bias, at 45 degrees to its grain (clothCard.ts, B). */
  bias?: number;
  /** How far the cloth gives along its length (a knit), 0 to about 0.4. */
  stretch?: number;
  /** Crisp cloth (organza, taffeta): a peplum this many times stiffer, so it stands out rather than hangs. */
  crisp?: number;
  /** A jacket or coat in a stiff cloth (denim, leather), not crisp: bent this hard, held its own shape as a crisp one is
   *  (STIFF_BEND at most), Fabric behaviour round 6. */
  stiffBend?: number;
  /** An unshaped top: hangs from the bust and shoulder blades as a curtain, in a few long folds. */
  curtain?: boolean;
  /** A dress: its bodice carries the skirt's weight. */
  heavySkirt?: boolean;
  /** Cut boxy: the cloth falls straight from the bust to the hip rather than in under the bust. */
  boxy?: boolean;
  /** A jacket or coat in a crisp cloth: it stands away from the body below the underarm (structured.ts). */
  stiff?: boolean;
  /** A stiff jacket or coat cut with no waist shaping (boxy, oversized): held straight down past the waist (structured.ts). */
  boxCut?: boolean;
  /** How hard a stiff jacket's body bends, at most (STIFF_BEND; a hooded one's HOOD_BEND). */
  stiffMax?: number;
  /** Lapels and collar falls held pressed onto the cloth they turn over (a lapel breaking well above the waist). */
  lieLapel?: boolean;
  /** The skirt's hem is cut unlevel on purpose (a high-low, a diagonal, a shaped hem): it is not let down to level. */
  shapedHem?: boolean;
  /** The sleeve's crown is cut flat to a dropped shoulder (a knit tee's): it has next to nothing to ease, so none is
   *  shrunk away. */
  flatCrown?: boolean;
}

export interface CollarPart {
  pc: Piece;
  roll?: [P, P];
  /** A tailored collar's roll line where it bends down toward the gorge, past the neck point (see bentRoll). */
  roll2?: [P, P];
  /** Sewn to the top of a collar stand, not to the neck. */
  onStand?: boolean;
}

export type PleatFold = { top: P; hip: P; hem: P };

// The shapes below were written out in full on drape()'s own lines; named here (Dec 2026) so the passes moved out of
// garment.ts can say what they are handed.

/** What a garment has besides its top: its skirt, sleeves, collars, trousers and the rest, each as the pattern cuts it. */
export interface DrapeExtra { skirt?: Piece[]; drop?: number; /** A dress bodice's finished waist, for hugDroppedWaist. */ waistFin?: number; cropped?: boolean; slitCm?: number; sleeve?: Piece[]; collars?: CollarPart[]; trousers?: TrousersDraft; tiers?: TierBand[]; under?: Piece[]; puff?: number; cuff?: number; cuffBand?: Piece; cuffRuffle?: Piece; cuffTurn?: Piece; bishop?: boolean }

/** A side slit's open edges (each point's distance up the seam from the hem), for the parting drawn after the sim. */
export interface SlitEdge { p: Panel; ids: number[]; toHem: Map<number, number>; sign: number }

/** An interfaced collar or stand, kept in the shape it was set in round the neck: what it is sewn by, its roll line, and
 * what carries it (a bow, a ruffle or a hood is carried whole by its seam). */
export interface StiffPanel { p: Panel; by: string; roll?: [P, P]; key: (q: P) => number; target?: Chain; on?: { panel: Panel; key: (q: P) => number }; carry?: (q: P) => boolean; hang?: (q: P, c0: number, fracNeck: number, cSeam: number) => V3 }
