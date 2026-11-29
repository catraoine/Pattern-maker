// The bodice sketch, shaped by hand: the top as cloth on your form, the same drawing as every other
// garment's Form view, front or back. Drag the hem to change the length, drag the side to change the
// fit, or draw a new neckline with a finger.
import { PointerEvent, useMemo, useRef, useState } from 'react';
import { bodiceFlat, wornLines, wornShapes } from '../engine/flat';
import type { P } from '../engine/geometry';
import type { SleeveDraft } from '../engine/sleeve';
import {
  BODICE_FIT_EASE,
  BodiceDraft,
  BodiceFit,
  BodiceMeasurements,
  BUST_EASE_RANGE,
  DROP_MIN,
  DrawnNeck,
  LONG_BELOW_HIP,
  OVERSIZED,
  NECKLINES,
  Neckline,
  bodiceEase,
  blockOf,
  dropRange,
} from '../engine/bodice';
import { BODICE_GROUPS, BodiceChoices, DARTS_FOR_FIT, dartsFor } from '../garments';
import { COWL_DEPTH, PEPLUM_SEAM_MAX, peplumLengthOk } from '../engine/drape';
import { hemOffsetAt } from '../engine/bodiceHem';
import { unevenEdge } from '../engine/uneven';
import type { Side } from './ShapeSketch';
import { LengthTap, useSaid } from './LengthEntry';
import { fingerTravel } from './HemMarks';
import { FormArm, formWidth } from './DrawOnForm';
import { FormLayers, SQUEEZE, clothReach, drawnPointBack, formFrame, neckLift, squeezeX, wornCloth, wornFolds, wornMapper } from './FormSketch';
import { landmarks } from './formLines';
import { useNarrow } from './StyleLayout';

interface Worn {
  /** One half from the centre neck round the shoulder and armhole, down the side to the centre hem. */
  pts: P[];
  /** The widest point of the half, and the hem at the centre. */
  widest: P;
  hemCentre: P;
  /** Dart fold lines, already mirrored, as an SVG path given the centre x. */
  darts: (cx: number) => string;
  /** The style seams (yoke, empire, panels) on this side, mirrored, as an SVG path given the centre x. */
  seams: (cx: number) => string;
  /** The piece's own outline, for placing the body round it. */
  top: { pts: P[]; tags: (string | undefined)[] };
  /** How many points of `pts` are the top edge, from the centre neck to the underarm. */
  topCount: number;
}

const f = (q: P) => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`;

/** The hem as worn, `u` from 0 at the centre to 1 at the side seam: level, or shaped as drafted, its
 * offsets measured from where the level hem would hang. */
export function wornHem(draft: BodiceDraft, side: Side): (u: number) => P {
  const land = side === 'front' ? draft.front : draft.back;
  const shaped = draft.hem;
  const offset = (u: number) => (shaped ? hemOffsetAt(shaped, side, u, draft.front.hemSide.x, draft.back.hemSide.x) : 0);
  const level = land.hemCentre.y - offset(0);
  return (u: number) => ({ x: land.hemSide.x * u, y: level + offset(u) });
}

/** One half of the bodice as worn: the piece's top edge, then a straight side down to a level waist,
 * and below the waist the hem, level or shaped as drafted. */
export function worn(draft: BodiceDraft, side: Side): Worn {
  const pc = blockOf(draft)[side === 'front' ? 0 : 1];
  const land = side === 'front' ? draft.front : draft.back;
  const { pts, tags } = pc.outline.taggedPoints(16);
  // The top edge runs to the end of the armhole, or on a top cut below the shoulders, to the side seam.
  const lastArm = tags.includes('armhole') ? tags.lastIndexOf('armhole') : tags.lastIndexOf('neck');
  const top = pts.slice(0, lastArm + 2);
  const waist = { x: land.waistSide.x, y: land.waistCentre.y };
  const hemAt = wornHem(draft, side);
  const hem = hemAt(1);
  const below = land.hemCentre.y - land.waistCentre.y > 0.5;
  const out = [...top, waist];
  if (below) {
    // The same hip curve the pattern uses, drawn as points so the outline is one polyline.
    const dy = hem.y - waist.y;
    const c1 = { x: waist.x + (hem.x - waist.x) * 0.5, y: waist.y + dy * 0.3 };
    const c2 = { x: hem.x, y: hem.y - dy * 0.4 };
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const u = 1 - t;
      out.push({
        x: u ** 3 * waist.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * hem.x,
        y: u ** 3 * waist.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * hem.y,
      });
    }
  }
  if (draft.hem) for (let i = 15; i > 0; i--) out.push(hemAt(i / 16));
  out.push(land.hemCentre);
  const under = top[top.length - 1];
  const widest = top.reduce((a, b) => (b.x > a.x ? b : a));
  // Each dart as its fold line: tip to the middle of its mouth, or point to point for a fish-eye dart.
  const folds = pc.lines
    .filter((ln) => ln.segs.length === 2 || ln.segs.length === 4)
    .map((ln) => {
      const q = ln.points();
      const [a, b] = ln.segs.length === 4 ? [q[0], q[2]] : [q[1], { x: (q[0].x + q[2].x) / 2, y: (q[0].y + q[2].y) / 2 }];
      // Waist darts end on the level waist; a bust dart ends on the straight side seam drawn here.
      const sideX = (y: number) => under.x + ((waist.x - under.x) * (y - under.y)) / (waist.y - under.y);
      const end = ln.segs.length !== 2 ? b : b.y > land.waistCentre.y - 0.5 ? { x: b.x, y: land.waistCentre.y } : { x: Math.min(b.x, sideX(b.y)), y: b.y };
      return [a, end];
    });
  const darts = (cx: number) =>
    folds.flatMap(([a, b]) => ([1, -1] as const).map((s) => `M${f({ x: cx + s * a.x, y: a.y })} L${f({ x: cx + s * b.x, y: b.y })}`)).join(' ');
  const lines = (draft.styleSeams ?? []).filter((sm) => sm.side === side).map((sm) => sm.pts);
  const seams = (cx: number) => lines.flatMap((q) => ([1, -1] as const).map((s) => q.map((r, i) => `${i ? 'L' : 'M'}${f({ x: cx + s * r.x, y: r.y })}`).join(' '))).join(' ');
  return { pts: out, widest, hemCentre: land.hemCentre, darts, seams, top: { pts, tags }, topCount: top.length };
}

/**
 * A draped bodice as worn, as an SVG path given the centre x, or undefined for the block's own: the
 * one-shoulder's covered half, its bare half from under the arm and the top edge as drafted between;
 * the cowl front's neckline hanging in a soft curve between the neck points; an uneven front's
 * neckline as drafted, across both halves.
 */
export function drapedOutline(draft: BodiceDraft, side: Side, w: Worn, cx: number): string | undefined {
  const path = (pts: P[]) => pts.map((q, i) => `${i ? 'L' : 'M'}${f(q)}`).join(' ') + ' Z';
  const near = (q: P) => w.pts.slice(0, w.topCount).reduce((b, r, i) => (Math.hypot(r.x - q.x, r.y - q.y) < Math.hypot(w.pts[b].x - q.x, w.pts[b].y - q.y) ? i : b), 0);
  if (draft.drape?.kind === 'one_shoulder') {
    // As worn, the wearer's left is on the right of the front and the left of the back, as each piece lies.
    // Cut for the right shoulder, it is all turned over.
    const turn = draft.drape.side === 'right' ? -1 : 1;
    const k = (side === 'front' ? 1 : -1) * turn;
    const pc = draft.pieces[side === 'front' ? 0 : 1];
    const { pts, tags } = pc.outline.taggedPoints(16);
    const N = pts[0];
    const edge = [...pts.filter((_, i) => tags[i] === 'neck' || (i > 0 && tags[i - 1] === 'neck')), N].map((q) => ({ x: cx + turn * q.x, y: q.y }));
    const covered = w.pts.slice(near({ x: Math.abs(N.x), y: N.y })).map((q) => ({ x: cx + k * q.x, y: q.y }));
    const bare = w.pts.slice(w.topCount, -1).map((q) => ({ x: cx - k * q.x, y: q.y })).reverse();
    return path([...covered, ...bare, ...edge.slice(0, -1)]);
  }
  if (draft.drape?.kind === 'uneven' && side === 'front') {
    // Seen from the front, the wearer's left is on the right, as the whole front lies right side up.
    const edge = unevenEdge(draft);
    const N = edge[edge.length - 1];
    const half = w.pts.slice(near(N));
    const pts = [...half.map((q) => ({ x: cx + q.x, y: q.y })), ...half.map((q) => ({ x: cx - q.x, y: q.y })).reverse().slice(1), ...edge.slice(1, -1).map((q) => ({ x: cx + q.x, y: q.y }))];
    return path(pts);
  }
  if (draft.drape?.kind === 'cowl' && side === 'front') {
    const pc = blockOf(draft)[0];
    const { pts, tags } = pc.outline.taggedPoints(16);
    const N = pts[tags.indexOf('shoulder')];
    const Y = draft.neckBlock.front.neckY + (draft.drape.depthCm ?? COWL_DEPTH);
    const hang = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      const c = { x: N.x * 0.55, y: Y };
      return { x: 2 * t * (1 - t) * c.x + t * t * N.x, y: (1 - t) ** 2 * Y + 2 * t * (1 - t) * c.y + t * t * N.y };
    });
    const half = [...hang, ...w.pts.slice(near(N) + 1)];
    return path([...half.map((q) => ({ x: cx + q.x, y: q.y })), ...half.map((q) => ({ x: cx - q.x, y: q.y })).reverse()]);
  }
  return undefined;
}

// Boxy and oversized are cuts, not amounts of ease: a dragged fit snaps only to the other three, and a dragged
// oversized top stays oversized.
const FITS = (Object.keys(BODICE_FIT_EASE) as BodiceFit[]).filter((f) => f !== 'boxy' && f !== 'oversized');
// (By the group's id, not its place in the list: a group added before Length (the plunge's depth, 2026-11-06) put the
// wrong group at that place and crashed the screen for a top cut to the high hip.)
const fitName = (id: BodiceFit) => BODICE_GROUPS.find((g) => g.id === 'fit')!.options.find((o) => o[0] === id)?.[1] ?? 'Boxy';
const lengthName = (id: BodiceChoices['length']) => BODICE_GROUPS.find((g) => g.id === 'length')!.options.find((o) => o[0] === id)![1];

/** Keeps the darts to what the fit allows, the way picking a fit chip does. */
const withDarts = (c: BodiceChoices): BodiceChoices => (DARTS_FOR_FIT[c.fit].includes(c.darts) ? c : { ...c, darts: dartsFor(c) });

/** A dragged hem: on the waist, or snapping to the high hip or hip within 1.5 cm, otherwise kept to
 * the half centimetre. A top with a peplum stops where its peplum can still hang (PEPLUM_SEAM_MAX below the waist):
 * dragged past it, the peplum fell off the drawing and the pattern, and the Ice Peplum read as a plain hip-length
 * top (demo film sweep, Nov 14). */
export function dragDrop(m: BodiceMeasurements, c: BodiceChoices, cm: number, typed = false): BodiceChoices {
  // A peplum's seam stops at its least drop, as the box to type it does: dragged up, the Ice Peplum's dot went on to
  // the waist, below the 6 cm the box then refused, and the top read as "Waist-length" (DP walk, Nov 20; Cat chose to
  // stop it at 6 cm, Nov 21). A waist-seamed peplum is still there on the Length row's Waist.
  if ((c.peplum ?? 'none') !== 'none') cm = Math.max(DROP_MIN, cm);
  const out = dropAt(m, c, cm, typed);
  if ((c.peplum ?? 'none') === 'none' || peplumLengthOk(out) || !peplumLengthOk(c)) return out;
  const { dropCm: _d, ...rest } = c;
  const WH = m.waist_to_hip ?? 0;
  return { ...rest, length: PEPLUM_SEAM_MAX < WH * 0.75 ? 'high_hip' : 'hip', dropCm: PEPLUM_SEAM_MAX };
}

/** How far below the waist a top's length can be typed: from the waist (a peplum's seam from its least drop) to the
 *  longest a drag reaches. A peplum's seam stops at PEPLUM_SEAM_MAX, as its drag does: the box offered up to 25 cm and
 *  then quietly kept 12 (pretend tester, Nov 17). */
const dropLimits = (m: BodiceMeasurements, c: BodiceChoices) => {
  const max = dropRange(m, c.length, c.shirtCut).max;
  return (c.peplum ?? 'none') === 'none' ? { min: 0, max } : { min: DROP_MIN, max: Math.min(max, PEPLUM_SEAM_MAX) };
};

// `typed`: a length typed in the box is kept as typed. A drag catches on a named length within 1.5 cm, but a typed 9 cm
// peplum seam became "High hip" at 10 cm, and the 9 was shown nowhere (pretend tester, Nov 18).
function dropAt(m: BodiceMeasurements, c: BodiceChoices, cm: number, typed = false): BodiceChoices {
  const { dropCm: _d, ...rest } = c;
  if (cm < DROP_MIN / 2) return { ...rest, length: 'waist' };
  const range = dropRange(m, c.length, c.shirtCut);
  const v = Math.min(range.max, Math.max(range.min, cm));
  const WH = m.waist_to_hip ?? 0;
  if (!typed && Math.abs(v - WH / 2) < 1.5) return { ...rest, length: 'high_hip' };
  if (!typed && Math.abs(v - WH) < 1.5) return { ...rest, length: 'hip' };
  if (!typed && Math.abs(v - WH - LONG_BELOW_HIP) < 1.5) return { ...rest, length: 'long' };
  return { ...rest, length: v < WH * 0.75 ? 'high_hip' : v < WH + LONG_BELOW_HIP / 2 ? 'hip' : 'long', dropCm: typed ? Math.round(v * 100) / 100 : Math.round(v * 2) / 2 };
}

/** A dragged fit: bust ease moves between the fits, snapping to each one's own ease within 1 cm. */
export function dragEase(c: BodiceChoices, ease: number): BodiceChoices {
  const { bustEase: _e, ...rest } = c;
  const v = Math.min(BUST_EASE_RANGE.max, Math.max(BUST_EASE_RANGE.min, ease));
  if (c.fit === 'boxy') return { ...rest, fit: 'boxy', bustEase: Math.round(v * 2) / 2 };
  if (c.fit === 'oversized') {
    const o = Math.min(OVERSIZED.range.max, Math.max(OVERSIZED.range.min, ease));
    return Math.abs(o - BODICE_FIT_EASE.oversized.bust) < 1 ? rest : { ...rest, bustEase: Math.round(o * 2) / 2 };
  }
  const nearest = [...FITS].sort((a, b) => Math.abs(BODICE_FIT_EASE[a].bust - v) - Math.abs(BODICE_FIT_EASE[b].bust - v))[0];
  if (Math.abs(BODICE_FIT_EASE[nearest].bust - v) < 1) return withDarts({ ...rest, fit: nearest });
  return withDarts({ ...rest, fit: nearest, bustEase: Math.round(v * 2) / 2 });
}

/** How full each named neckline's curve is, so drawing only the back keeps the front's shape. */
export const FULLNESS: Record<Neckline, number> = { crew: 0.75, scoop: 0.6, v: 0, plunge: 0, square: 1, boat: 0.6, one_shoulder: 0.75, cowl: 0.6, strapless: 1, sweetheart: 0.6, cami: 0, halter: 0.6 };

/** The neckline as it stands, as a drawn one, so a stroke can change part of it. */
export const currentNeck = (c: BodiceChoices): DrawnNeck => c.neck ?? { ...NECKLINES[c.neckline], fullness: FULLNESS[c.neckline] };

/**
 * Turn a finger stroke over the neck into a neckline. Both halves count, mirrored about the centre.
 * On the front, the lowest point sets the depth, the highest the width along the shoulder, and how far
 * out the stroke is halfway down sets how full the curve is. On the back, only the depth is taken.
 */
export function strokeToNeck(stroke: P[], side: Side, draft: BodiceDraft, current: DrawnNeck): DrawnNeck | undefined {
  const pts = stroke.map((q) => ({ x: Math.abs(q.x), y: q.y }));
  const block = draft.neckBlock[side];
  const low = pts.reduce((a, b) => (b.y > a.y ? b : a));
  const high = pts.reduce((a, b) => (b.y < a.y ? b : a));
  if (low.y - high.y < 1) return undefined;
  const round1 = (v: number) => Math.round(v * 10) / 10;
  if (side === 'back') return { ...current, backDepth: round1(Math.min(draft.backNeckMost, Math.max(0, low.y - block.neckY))) };
  const neckX = Math.max(high.x, block.neckX);
  // However far it was drawn, the neckline stays 8 cm above the waist and leaves 3 cm of shoulder.
  const top = worn(draft, 'front').top;
  const sh = top.pts.filter((_, i) => top.tags[i] === 'shoulder' || (i > 0 && top.tags[i - 1] === 'shoulder'));
  // The shoulder left by the neckline drawn now, plus what that neckline already took, is the whole shoulder: a
  // boat neck must not leave the next line only the 5 cm it kept.
  const shoulderLen = (sh.length > 1 ? Math.hypot(sh[sh.length - 1].x - sh[0].x, sh[sh.length - 1].y - sh[0].y) : 12 - current.width) + current.width;
  const maxDepth = draft.front.waistCentre.y - 8 - block.neckY;
  const mid = (low.y + high.y) / 2;
  const near = pts.filter((q) => Math.abs(q.y - mid) < (low.y - high.y) * 0.12);
  const u = near.length ? near.reduce((s, q) => s + q.x, 0) / near.length / neckX : 0.75;
  // A neck she draws herself is cut where she drew it: a look's lift for a fuller bust no longer applies to it.
  const { rises: _rises, ...kept } = current;
  return {
    ...kept,
    frontDepth: round1(Math.min(maxDepth, Math.max(0, low.y - block.neckY))),
    width: round1(Math.min(Math.max(0, shoulderLen - 3), Math.max(0, high.x - block.neckX))),
    fullness: Math.round(Math.min(1, Math.max(0, (u - 0.5) / 0.45)) * 100) / 100,
  };
}

interface Props {
  draft: BodiceDraft;
  m: BodiceMeasurements;
  choices: BodiceChoices;
  side: Side;
  drawing: boolean;
  label: string;
  /** The drafted sleeve, drawn hanging on the arms; none for a sleeveless top. */
  sleeve?: SleeveDraft;
  /** The arms beside the form, from your arm measurements, once they are given. */
  arms?: FormArm;
  /** Called as a drag moves, to redraft live. */
  onLive: (c: BodiceChoices) => void;
  /** Called when a drag or a drawn stroke finishes, with the choices from before it, for undo. */
  onDone: (before: BodiceChoices, after: BodiceChoices) => void;
}

type Drag = { kind: 'hem' | 'side'; start: P; before: BodiceChoices; drop: number; ease: number; touch: boolean };

/** Words set out on as few lines as fit, each line as long as `fits` allows; undefined when a single word doesn't fit. */
function wrapWords(text: string, fits: (t: string) => boolean): string[] | undefined {
  const lines: string[] = [];
  for (const w of text.split(' ')) {
    if (lines.length && fits(`${lines[lines.length - 1]} ${w}`)) lines[lines.length - 1] += ` ${w}`;
    else lines.push(w);
  }
  return lines.every(fits) ? lines : undefined;
}

export function BodiceShape({ draft, m, choices, side, drawing, label, sleeve, arms, onLive, onDone }: Props) {
  const said = useSaid();
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag>();
  const [stroke, setStroke] = useState<P[]>();
  const live = useRef<BodiceChoices>(choices);
  live.current = choices;
  const hip = Boolean(m.full_hip && m.waist_to_hip);

  const land = useMemo(() => landmarks(draft), [draft]);
  const waistY = (side === 'front' ? draft.front : draft.back).waistCentre.y;
  const body = useMemo(() => formWidth(draft, m), [draft, m]);
  // The top as cloth on the form: its technical flat's shapes for this side, laid on the form as worn, the
  // sleeves left to hang on the arms.
  const flat = useMemo(() => bodiceFlat(draft, 'binding', sleeve), [draft, sleeve]);
  const view = side === 'front' ? 0 : 1;
  const flatCloth = useMemo(() => wornShapes(flat, view), [flat, view]);
  // The pattern's finished widths: the drawing cinches only as much as the pattern does (Cat, 2026-10-27).
  const sewn = useMemo(
    () => [{ y: land.apex.y, half: draft.finishedBust / 4 }, { y: waistY, half: draft.finishedWaist / 4 }, ...(draft.finishedHip && m.waist_to_hip ? [{ y: waistY + m.waist_to_hip, half: draft.finishedHip / 4 }] : [])],
    [land, draft, waistY, m.waist_to_hip],
  );
  const cloth = useMemo(() => wornCloth(flatCloth, body, land.underarm.y, sewn), [flatCloth, body, land, sewn]);
  const folds = useMemo(() => wornFolds(flatCloth, cloth), [flatCloth, cloth]);
  const lines = useMemo(() => {
    const map = wornMapper(flatCloth, body, land.underarm.y, sewn);
    return { seam: wornLines(flat, view).map((run) => run.map(map)) };
  }, [flat, view, flatCloth, body, land, sewn]);

  // The frame stays put while dragging, sized for the roomiest fit and the longest hem, so the handle
  // stays under the finger.
  const frame = useMemo(() => {
    // Room at the sides for the arms.
    const half = SQUEEZE * ((m.full_bust + (choices.fit === 'oversized' ? OVERSIZED.range.max : BUST_EASE_RANGE.max)) / 4 + 6 + 0.2 * (m.armscye ?? 0.43 * m.full_bust));
    const deepest = Math.max(draft.front.waistCentre.y, draft.back.waistCentre.y) + (hip ? dropRange(m, choices.length, choices.shirtCut).max : 0);
    const base = formFrame(m, body, deepest + 7, arms, cloth);
    return { half: Math.max(half, base.half), top: Math.min(-8, base.top), bottom: base.bottom };
  }, [m, hip, choices.fit, choices.length, choices.shirtCut, draft.front.waistCentre.y, draft.back.waistCentre.y, body, arms, cloth]);

  const k = (frame.bottom - frame.top) / 80; // handle and label size, in proportion to the sketch
  // On a phone the top is cropped like a lookbook photo, from mid-head down, as the other Front drawings are, so the
  // garment fills its window (clarity review C8, Nov 22). The frame below stays put for dragging.
  const narrow = useNarrow();
  const clothTop = Math.min(...cloth.flat().map((q) => q.y));
  const top = narrow && Number.isFinite(clothTop) ? Math.max(frame.top, clothTop - 13) : frame.top;
  // The handles sit on the top as drawn: its hem at the centre, and its side under the arm.
  const piece = cloth[0] ?? [];
  const hemCentre = piece.length ? piece.reduce((a, b) => (b.y > a.y ? b : a)) : { x: 0, y: waistY };
  const underarmY = land.underarm.y;
  const widest = piece.filter((q) => q.x > 0 && q.y >= underarmY - 1 && q.y <= waistY).reduce((a, b) => (b.x > a.x ? b : a), { x: body.width(underarmY), y: underarmY });
  // The ease word's room beside the disc, on its longest line of two: an oversized top's disc sits out near the frame's
  // edge, and with no room there its word was laid across the cloth (the Leopard Shirt Dress, Nov 12). The frame widens
  // just enough to keep it on the ground.
  const easeWords = choices.bustEase !== undefined ? `${choices.bustEase} cm ease` : fitName(choices.fit);
  const longest = Math.max(...easeWords.split(' ').length > 1 ? [easeWords.slice(0, easeWords.lastIndexOf(' ')).length, easeWords.slice(easeWords.lastIndexOf(' ') + 1).length] : [easeWords.length]);
  const cx = Math.max(frame.half, squeezeX(body, widest.x, widest.y) + 2.4 * k + 3.2 * k + longest * 2.6 * k * 0.85 + 1.5 * k);

  const toSvg = (e: PointerEvent): P => {
    const ctm = svg.current!.getScreenCTM()!.inverse();
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm);
    return { x: pt.x, y: pt.y };
  };

  const startDrag = (kind: Drag['kind']) => (e: PointerEvent) => {
    if (drawing) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    setDrag({ kind, start: toSvg(e), before: choices, drop: draft.drop, ease: bodiceEase(choices).bust, touch: e.pointerType === 'touch' });
  };

  const move = (e: PointerEvent) => {
    if (drag) {
      const at = toSvg(e);
      // Moving one side out by a centimetre widens all four quarters of the bodice by as much.
      const next =
        drag.kind === 'hem'
          ? // Finer for a finger, as on the other drawings (see fingerTravel).
            dragDrop(m, drag.before, drag.drop + fingerTravel(at.y - drag.start.y, drag.touch, svg.current))
          : dragEase(drag.before, drag.ease + (4 * (at.x - drag.start.x) * (drag.start.x >= cx ? 1 : -1)) / (squeezeX(body, widest.x + 1, widest.y) - squeezeX(body, widest.x, widest.y)));
      onLive(next);
    } else if (stroke) {
      setStroke([...stroke, toSvg(e)]);
    }
  };

  const end = () => {
    if (drag) {
      onDone(drag.before, live.current);
      setDrag(undefined);
    } else if (stroke) {
      const neck = stroke.length > 2 ? strokeToNeck(stroke.map((q) => drawnPointBack(body, neckLift(body), { x: q.x - cx, y: q.y })), side, draft, currentNeck(choices)) : undefined;
      if (neck) onDone(choices, { ...choices, neck });
      setStroke(undefined);
    }
  };

  // Says below what: on a phone the description isn't on screen, and the WAIST guide's word is across the drawing, so
  // "6 cm below" alone meant nothing (EG cold read, Nov 24).
  const lengthLabel = choices.dropCm !== undefined ? `${Math.round(draft.drop * 10) / 10} cm below waist` : lengthName(choices.length);
  const easeLabel = easeWords;
  const guide = (y: number, text: string) => (
    <g className="guide">
      <line x1={0} x2={2 * cx} y1={y} y2={y} strokeWidth={0.12} strokeDasharray={`${k} ${k}`} />
      <text x={1} y={y - 0.8} fontSize={2 * k}>
        {text}
      </text>
    </g>
  );
  const handle = (at: P, kind: Drag['kind'], text: string) => {
    const r = 2.4 * k;
    const c = 1.1 * k;
    const o = r + 1.2 * k;
    // About how wide the word is: Chakra Petch caps with 0.2em tracking run close to 0.85 of the type size each.
    const fits = (t: string) => at.x + r + 3.2 * k + t.length * 2.6 * k * 0.85 < 2 * cx - k;
    // (Too wide for one line, on two beside the disc ("36 CM" over "EASE"), still on the ground: dropped below the disc,
    // an oversized shirt's ease word lay across its cloth, the Leopard Shirt Dress, Nov 12.)
    const cut = text.lastIndexOf(' ');
    const halves = cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : undefined;
    // The hem's word starts past the garment at its height, out on the ground: on a peplum and its sleeves each word sat
    // on its own chalk patch (the Ice Peplum, Nov 13). On one line if it fits there, else on two; with no room past the
    // garment at all, it stays beside the disc.
    const past = kind === 'hem' ? cx + Math.max(...[-1.8, 0, 1.8].map((d) => squeezeX(body, clothReach(at.y + d * k, body, cloth, arms, sleeve), at.y + d * k))) + 1.6 * k : 0;
    const fitsPast = (t: string) => past + t.length * 2.6 * k * 0.85 < 2 * cx - k;
    // Past the garment the words wrap to as many lines as they need, up to three ("6 CM" / "BELOW" / "WAIST"): on two,
    // "6 cm below waist" didn't fit, and fell back on to the cloth beside the disc.
    const pastLines = kind === 'hem' ? wrapWords(text, fitsPast) : undefined;
    const out = kind === 'hem' && past > at.x + r + 3.2 * k && !!pastLines && pastLines.length <= 3;
    const x = out ? past : at.x + r + 3.2 * k;
    // With no room past the garment the length's words wrap beside the disc the same way, rather than run off the edge.
    const besideLines = kind === 'hem' && !out ? wrapWords(text, fits) : undefined;
    const lines = out ? pastLines : besideLines && besideLines.length <= 3 ? besideLines : undefined;
    const two = kind === 'hem' ? (lines && lines.length > 1 ? lines : undefined) : !fits(text) && halves && halves.every(fits) ? halves : undefined;
    // How far the first line sits above the disc's middle, and the box round them all, so the lines centre on the disc.
    const rise = two ? (two.length - 1) * 1.55 - 0.15 : 0;
    const roomRight = fits(text) || !!two;
    const arrows =
      kind === 'hem'
        ? `M${at.x - c} ${at.y - o + c} L${at.x} ${at.y - o} L${at.x + c} ${at.y - o + c} M${at.x - c} ${at.y + o - c} L${at.x} ${at.y + o} L${at.x + c} ${at.y + o - c}`
        : `M${at.x + o - c} ${at.y - c} L${at.x + o} ${at.y} L${at.x + o - c} ${at.y + c} M${at.x - o + c} ${at.y - c} L${at.x - o} ${at.y} L${at.x - o + c} ${at.y + c}`;
    return (
      <g className={drag?.kind === kind ? 'handle on' : 'handle'}>
        <circle cx={at.x} cy={at.y} r={r} strokeWidth={0.22} />
        <circle cx={at.x} cy={at.y} r={0.45 * k} className="dot" />
        <path d={arrows} strokeWidth={0.22} fill="none" />
        {/* Beside the disc with a clear gap, out on the ground where no seam or dart line runs through it (Cat, Nov 11
            sweep: the disc sat on the W of WAIST and the bodice's lines crossed REGULAR). Too wide for the room to the
            right, the ease word drops below the disc as before. */}
        <text
          x={kind === 'hem' || roomRight ? x : at.x + r}
          y={kind === 'hem' || roomRight ? at.y + 0.9 * k : at.y + r + 4.6 * k}
          fontSize={2.6 * k}
          textAnchor={kind === 'hem' || roomRight ? 'start' : 'end'}
          className={kind === 'hem' && !drawing ? 'typeable' : undefined}
        >
          {two ? two.map((line, i) => (
                <tspan key={i} x={x} dy={i ? 3.1 * k : -rise * k}>
                  {line.toUpperCase()}
                </tspan>
              ))
            : text.toUpperCase()}
        </text>
        {/* Tapped, the length's words open a box to type it (testers, Nov 17). Under the disc's own hit area, so a drag
            still starts wherever it did. */}
        {kind === 'hem' && !drawing && (
          <LengthTap
            x={x}
            y={at.y - (3 + rise) * k}
            width={Math.max(...(two ?? [text]).map((t) => t.length)) * 2.6 * k * 0.85}
            height={(5 + (two ? two.length - 1 : 0) * 3) * k}
            // On a peplum top the dot is the peplum's seam, not its hem: a tester typed her real length, 20 cm, and was told
            // "This one goes 6 cm to 12 cm" (pretend tester, Nov 18). So it's asked as the seam, with the peplum's own depth.
            ask={{ name: draft.peplum ? 'Peplum seam' : 'Top length', from: 'below the waist', cm: draft.drop, ...dropLimits(m, choices), onCm: (cm) => onDone(choices, dragDrop(m, choices, cm, true)), ...(draft.peplum ? { below: { what: 'The peplum', cm: draft.peplum.depthCm } } : {}) }}
          />
        )}
        <circle
          cx={at.x}
          cy={at.y}
          r={6.5 * k}
          className="hit"
          role="slider"
          aria-label={kind === 'hem' ? 'Bodice length below the waist' : 'Ease at the bust'}
          aria-valuetext={said(text)}
          aria-valuenow={kind === 'hem' ? draft.drop : bodiceEase(choices).bust}
          tabIndex={0}
          onPointerDown={startDrag(kind)}
          onKeyDown={(e) => {
            const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (step === undefined) return;
            e.preventDefault();
            const next = kind === 'hem' ? dragDrop(m, choices, draft.drop + step * 2) : dragEase(choices, bodiceEase(choices).bust + step);
            onDone(choices, next);
          }}
        />
      </g>
    );
  };

  return (
    <svg
      ref={svg}
      viewBox={`0 ${top} ${2 * cx} ${frame.bottom - top}`}
      // A group, not an image: an image hides the length and flare handles inside it from screen readers.
      role="group"
      aria-label={label}
      className={drawing ? 'preview-svg sketch shape form-still drawing' : 'preview-svg sketch shape form-still'}
      onPointerDown={(e) => {
        if (!drawing) return;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        setStroke([toSvg(e)]);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <FormLayers body={body} m={m} legs={false} cx={cx} top={frame.top} bottom={frame.bottom} arms={arms} lines={lines} worn={cloth} folds={folds} sleeve={arms ? sleeve : undefined} />
      {guide(waistY, 'WAIST')}
      {hip && guide(waistY + m.waist_to_hip!, 'HIP')}
      {!drawing && hip && handle({ x: cx + squeezeX(body, hemCentre.x, hemCentre.y), y: hemCentre.y }, 'hem', lengthLabel)}
      {!drawing && handle({ x: cx + squeezeX(body, widest.x, widest.y), y: widest.y }, 'side', easeLabel)}
      {drawing && !stroke && (
        <text x={cx} y={frame.bottom - 3 * k} fontSize={2.1 * k} textAnchor="middle" className="hint">
          {side === 'front' ? 'DRAW THE NECKLINE YOU WANT' : 'DRAW THE BACK NECKLINE'}
        </text>
      )}
      {stroke && (
        <polyline
          points={stroke.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')}
          className="stroke"
          strokeWidth={0.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
