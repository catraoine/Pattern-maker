// A window measured for curtains or sheers (Product: Build the home collection, Dec 5 2026): the shapes a shop can't
// serve come first. Every number is taken from the floor, with a tape or a laser, so nobody climbs to measure: the
// height to where the curtain hangs (track, batten or ceiling line) at each corner of the top, and the widths across.
import { CURTAIN_DEFAULT, planCurtain, slope, widthCheck } from '../engine/home/curtains';

export type WindowShape = 'straight' | 'raked' | 'pointed';

export const WINDOW_SHAPES: { id: WindowShape; name: string; hint: string }[] = [
  { id: 'straight', name: 'Straight top', hint: 'The top is level all the way across.' },
  { id: 'raked', name: 'Sloped top', hint: 'The top slopes from one side to the other, like an attic or a stair window.' },
  { id: 'pointed', name: 'Pointed top', hint: 'A level middle with a slope down each side, like a gable.' },
];

/** The numbers each shape asks for, in the order you take them. All cm, all from the floor. */
export type WindowNumbers = {
  /** Across the whole window. */
  width: number;
  /** Floor to the top line at its highest. */
  high: number;
  /** Raked: floor to the top line at its low side. Pointed: the left slope's low end. */
  low: number;
  /** Pointed: the right slope's low end. */
  lowRight: number;
  /** Pointed: across the level middle. */
  flat: number;
  /** Pointed: across the left slope. */
  leftRun: number;
  /** Pointed: across the right slope. */
  rightRun: number;
};

export const WINDOW_EMPTY: WindowNumbers = { width: 0, high: 0, low: 0, lowRight: 0, flat: 0, leftRun: 0, rightRun: 0 };

export const WINDOW_ASKS: Record<WindowShape, { key: keyof WindowNumbers; label: string; how: string }[]> = {
  straight: [
    { key: 'width', label: 'Width', how: 'Across where the curtain will hang, end to end of the track.' },
    { key: 'high', label: 'Height', how: 'From the floor up to the track or ceiling line.' },
  ],
  raked: [
    { key: 'width', label: 'Width', how: 'Straight across the window, level, not along the slope.' },
    { key: 'high', label: 'High side', how: 'From the floor up to the top line at its highest corner.' },
    { key: 'low', label: 'Low side', how: 'From the floor up to the top line at its lowest corner.' },
  ],
  pointed: [
    { key: 'width', label: 'Whole width', how: 'Straight across the window, level, outer corner to outer corner.' },
    { key: 'leftRun', label: 'Left slope across', how: 'Level, from the outer left corner to where the level top begins.' },
    { key: 'flat', label: 'Level top across', how: 'Along the level middle of the top.' },
    { key: 'rightRun', label: 'Right slope across', how: 'Level, from where the level top ends to the outer right corner.' },
    { key: 'high', label: 'Top height', how: 'From the floor up to the level top.' },
    { key: 'low', label: 'Left corner height', how: 'From the floor up to the outer left corner, where the slope ends.' },
    { key: 'lowRight', label: 'Right corner height', how: 'From the floor up to the outer right corner.' },
  ],
};

export type Fullness = 'full' | 'light';
export const FULLNESS: Record<Fullness, { name: string; times: number }> = {
  full: { name: 'Full', times: 2.5 },
  light: { name: 'Light', times: 2 },
};

type WindowMake = { fullness: Fullness; fabricWidth: number };
export const WINDOW_MAKE_DEFAULT: WindowMake = { fullness: 'full', fabricWidth: 140 };

/** The top line as points across the window from the left, for the drawing. */
export function windowOutline(shape: WindowShape, n: WindowNumbers): { x: number; h: number }[] {
  if (shape === 'straight') return [{ x: 0, h: n.high }, { x: n.width, h: n.high }];
  if (shape === 'raked') return [{ x: 0, h: n.high }, { x: n.width, h: n.low }];
  return [{ x: 0, h: n.low }, { x: n.leftRun, h: n.high }, { x: n.leftRun + n.flat, h: n.high }, { x: n.width, h: n.lowRight }];
}

/** What is still missing or doesn't add up, in plain words; empty when the plan can be drawn. */
export function windowProblems(shape: WindowShape, n: WindowNumbers): string[] {
  const out: string[] = [];
  for (const a of WINDOW_ASKS[shape]) if (!(n[a.key] > 0)) out.push(`${a.label} is still to measure.`);
  if (out.length) return out;
  const runs = shape === 'pointed' ? [n.leftRun, n.flat, n.rightRun] : [n.width];
  if (runs.some((r) => r < CURTAIN_DEFAULT.spacing)) out.push(`Every part of the window needs to be at least ${CURTAIN_DEFAULT.spacing} cm across to hold a pleat.`);
  if (shape === 'raked' && n.low >= n.high) out.push('The low side should be lower than the high side. Check which corner is which.');
  if (shape === 'pointed') {
    if (n.low >= n.high || n.lowRight >= n.high) out.push('Each outer corner should be lower than the level top. Check the heights.');
    const w = widthCheck(n.width, n.leftRun, n.flat, n.rightRun);
    if (!w.ok) out.push(`The two slopes and the level top add up to ${(n.leftRun + n.flat + n.rightRun).toFixed(1)} cm, ${Math.abs(w.off).toFixed(1)} cm ${w.off > 0 ? 'less' : 'more'} than the whole width. Measure them again; they should agree within 1 cm.`);
  }
  return out;
}

/** One panel the window is made in: a level one can be drawn open, a sloped one is fixed. */
type PanelPlan = { name: string; plan: ReturnType<typeof planCurtain> };

/**
 * The window made as panels: a straight window is one, a sloped one is one panel following the slope, a pointed one is
 * a fixed panel on each slope and the level middle. Each slope is read from its high corner outward, as the pleats are
 * numbered.
 */
export function windowPanels(shape: WindowShape, n: WindowNumbers, make: WindowMake = WINDOW_MAKE_DEFAULT): PanelPlan[] {
  const m = { ...CURTAIN_DEFAULT, fullness: FULLNESS[make.fullness].times, fabricWidth: make.fabricWidth };
  if (shape === 'straight') return [{ name: 'Curtain', plan: planCurtain([{ x: 0, h: n.high }, { x: n.width, h: n.high }], m) }];
  if (shape === 'raked') return [{ name: 'Sloped curtain', plan: planCurtain(slope(n.width, n.high - n.low, n.high), m) }];
  return [
    { name: 'Left slope', plan: planCurtain(slope(n.leftRun, n.high - n.low, n.high), m) },
    { name: 'Middle', plan: planCurtain([{ x: 0, h: n.high }, { x: n.flat, h: n.high }], m) },
    { name: 'Right slope', plan: planCurtain(slope(n.rightRun, n.high - n.lowRight, n.high), m) },
  ];
}
