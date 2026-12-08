// What drape() in garment.ts hands the passes moved out of it: its own locals, each named as drape() names it, so a
// moved pass reads exactly as it did inside drape(). A pass takes the few it uses (Pick<DrapeState, ...>).
import type { Builder } from './builder';
import type { P } from '../geometry';
import type { Piece } from '../piece';
import type { SimInput } from './sim';
import type { Space } from './space';
import type { V3, Panel, Draped, TorsoPiece, DrapeOptions, DrapeExtra } from './drapeTypes';

export interface DrapeState {
  B: Builder;
  res: Float64Array;
  foldA: number;
  soft: boolean;
  FLARE_ON: number;
  sp: Space;
  o: DrapeOptions;
  seatOn: (p: Panel, tag: string, reach?: number, smoothAbove?: boolean) => void;
  centre: number[];
  seams: SimInput['seams'];
  outerB: Panel[];
  underB: Panel[];
  extra: DrapeExtra;
  cuffPanel: Panel | undefined;
  fullCuffed: boolean;
  bishopHere: { r: number; swell: number; } | undefined;
  bodArm: Panel[];
  thick: number;
  edges: number[];
  sewn: Uint8Array;
  relax: (p: Panel, held: number[]) => void;
  gatheredSkirt: boolean;
  poppedPanels: Panel[];
  torso: TorsoPiece[];
  ontoBody: (v: V3, off: number) => V3;
  fsIt: number;
  lapelled: boolean;
  plBand: number;
  surfaceAt: (p: Panel, r: P, withTurned: boolean) => V3 | undefined;
  collarOnly: boolean;
  shirtFalls: Piece[];
  toRelax: [Panel, number[], (() => void)?][];
  lieOf: Map<number, [number, number]>;
  settle: () => void;
  gwD: number;
  sewnIds: () => Set<number>;
  lines: Draped['lines'];
  f0: Panel | undefined;
  buttons: Draped['buttons'];
  passes: number;
  legs: SimInput['legs'];
  FREE: string[];
  onCentre: Set<number>;
  widthAt: ((c: number) => number) | undefined;
  hemC: number;
  drawnY: (c: number) => number;
}
