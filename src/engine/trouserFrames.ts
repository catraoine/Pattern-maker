// Close-up drawings for the barrel trouser's everyday steps (darts, pleat, crotch seam, belt loops, waistband, hem). A
// trouser tester new to sewing found the steps hard to follow with only a picture of the whole piece beside them, and
// asked for better pictures (fit form, Dec 4). Same rules and style as the close-ups in stepFrames.ts: each drawing is
// found by the words of its sentence, and a step only gets them when every one is found, in order.
import { p } from './geometry';
import { type Diagram, type DiagramPart, arrow, as, curve, line, rect } from './diagrams';
import type { Frame } from './stepFrames';

const W = 40;
const H = 24;
const dg = (caption: string, parts: DiagramPart[], notes: Diagram['notes'] = []): Diagram => ({ w: W, h: H, caption, parts, notes });

// A dart seen from the wrong side, the waist edge along the top: 3 cm wide at the waist, 10 cm long, at 1.6 units to
// the cm, so its point is low enough to read.
const DX = 20;
const DW = 2.4;
const DP = 18;
const DARTS: Frame[] = [
  {
    match: /^Fold each dart with right sides together\b/i,
    dg: dg(
      'The dart\'s two chalked lines, from the waist edge to the point, brought together by folding the dart along its centre, right sides together.',
      [
        ...as('wrong', rect(2, 2, 38, 22)),
        line('chalk', p(DX - DW, 2), p(DX, DP), p(DX + DW, 2)),
        line('edge', p(DX, 3.4), p(DX, DP - 1.2)),
        ...arrow(curve(p(DX - DW - 1, 7), p(DX - 4.4, 9.6), p(DX - 1, 10.6), 6)),
      ],
      [
        { at: p(3, 5), text: 'WAIST' },
        { at: p(DX + DW + 1.4, 9), text: 'FOLD HERE' },
        { at: p(DX, 20.8), text: 'POINT', mid: true },
        { at: p(37, 20.8), text: 'WRONG SIDE', end: true },
      ],
    ),
  },
  {
    match: /^Stitch from the waist to the point\b/i,
    dg: dg(
      'Folded, the dart is stitched along its chalked line from the waist edge to the point, the last stitches running off the fold, and the threads knotted.',
      [
        ...as('wrong', rect(2, 2, 38, 22)),
        ...as('wrong', { pts: [p(DX, 2), p(DX + DW, 2), p(DX, DP)], kind: 'fold', closed: true }),
        line('machine', p(DX + DW - 0.3, 2.4), p(DX + 0.1, DP - 0.4), p(DX, DP + 0.8)),
        { pts: curve(p(DX, DP + 0.8), p(DX + 0.6, DP + 2), p(DX + 1.6, DP + 2.6), 6), kind: 'hand' },
        { pts: curve(p(DX, DP + 0.8), p(DX - 0.6, DP + 2), p(DX + 1.6, DP + 2.6), 6), kind: 'hand' },
        ...arrow([p(DX + 7, 6), p(DX + 7, 13)]),
      ],
      [
        { at: p(37, 4.6), text: 'WAIST TO POINT', end: true },
        { at: p(DX + 2.8, 21.2), text: 'KNOT' },
        { at: p(3, 20.8), text: 'WRONG SIDE' },
      ],
    ),
  },
  {
    match: /^Press front darts toward\b/i,
    dg: dg(
      'The stitched dart pressed flat to one side: front darts toward the centre front, back darts toward the centre back.',
      [
        ...as('wrong', rect(2, 2, 38, 22)),
        ...as('wrong', { pts: [p(DX, 2), p(DX - 2.2, 2), p(DX, DP)], kind: 'fold', closed: true }),
        line('machine', p(DX, 2), p(DX, DP)),
        ...arrow(curve(p(DX + 1.6, 9), p(DX - 1, 7.4), p(DX - 4.6, 9), 6)),
      ],
      [
        { at: p(3, 20.8), text: 'PRESS TO THE CENTRE' },
      ],
    ),
  },
];

// The front's top, from the right side, the waist edge along the top and the centre front on the left.
const PLEAT: Frame[] = [
  {
    match: /\bfold along the chalked fold lines?\b/i,
    dg: dg(
      'From the right side: fold along the chalked fold line and bring the fold over to its placement notch, toward the centre front.',
      [
        ...as('right', rect(2, 2, 38, 22)),
        line('chalk', p(24, 2), p(24, 22)),
        line('edge', p(16, 0.6), p(16, 3.4)),
        line('edge', p(24, 0.6), p(24, 3.4)),
        ...arrow(curve(p(24, 9), p(20, 5.6), p(16.4, 9), 6)),
      ],
      [
        { at: p(3, 20.8), text: 'CENTRE FRONT' },
        { at: p(25, 14), text: 'FOLD LINE' },
        { at: p(15, 6.4), text: 'NOTCH', end: true },
        { at: p(37, 20.8), text: 'RIGHT SIDE', end: true },
      ],
    ),
  },
  {
    match: /^Pin, then stitch each pleat down\b/i,
    dg: dg(
      'The pleat folded to its notch, stitched down just inside the fold for a short way below the waist, and basted across the top inside the seam allowance.',
      [
        ...as('right', rect(2, 2, 38, 22)),
        ...as('right', rect(16, 2, 24, 22, 'fold')),
        line('edge', p(16, 2), p(16, 22)),
        line('machine', p(16.8, 2), p(16.8, 9)),
        line('thread', p(3, 3.2), p(37, 3.2)),
        ...arrow([p(24.6, 11), p(17.6, 7.6)]),
      ],
      [
        { at: p(25, 12), text: 'STITCH DOWN' },
        { at: p(25, 6.6), text: 'BASTE ACROSS' },
        { at: p(3, 20.8), text: 'CENTRE FRONT' },
      ],
    ),
  },
  {
    match: /^Press the folded part flat\b/i,
    dg: dg(
      'Pressed flat toward the centre front: below the stitching, the pleat hangs free.',
      [
        ...as('right', rect(2, 2, 38, 22)),
        ...as('right', rect(16, 2, 24, 22, 'fold')),
        line('edge', p(16, 2), p(16, 22)),
        line('machine', p(16.8, 2), p(16.8, 9)),
        line('edge', p(14, 10), p(18, 10)),
      ],
      [
        { at: p(25, 16), text: 'HANGS FREE' },
        { at: p(13.6, 10.6), text: 'STOPS HERE', end: true },
      ],
    ),
  },
];

// Two legs, the trousers seen from the side, standing up: one leg slipped inside the other.
const legL = (x: number, kind: DiagramPart['kind'] = 'cloth'): DiagramPart => ({ pts: [p(x, 3), p(x + 7, 3), p(x + 7, 22), p(x, 22)], kind, closed: true });
// The crotch seam laid out: the front's centre edge down on the left, round under, and up the back on the right.
const CROTCH = [p(8, 3), ...curve(p(8, 13), p(8, 20), p(17, 20), 8), ...curve(p(17, 20), p(30, 20), p(32, 3), 10)];
const crotchIn = (d: number) => [p(8 + d, 3), ...curve(p(8 + d, 13), p(8 + d, 20 - d), p(17, 20 - d), 8), ...curve(p(17, 20 - d), p(30 - d, 20 - d), p(32 - d, 3), 10)];
const crotchSeam = (fly: boolean): Frame[] => [
  {
    match: /^Turn one leg right side out and slip it inside the other\b/i,
    dg: dg(
      'One leg turned right side out and slipped inside the other, which is still wrong side out, so the two are right sides together.',
      [...as('right', legL(6)), ...as('wrong', legL(25)), ...as('right', { pts: [p(25.8, 3), p(31.2, 3), p(31.2, 18), p(25.8, 18)], kind: 'fold', closed: true }), ...arrow([p(14.4, 12), p(23.6, 12)])],
      [
        { at: p(9.5, 1.6), text: 'RIGHT SIDE OUT', mid: true },
        { at: p(28.5, 1.6), text: 'WRONG SIDE OUT', mid: true },
        { at: p(19, 10.4), text: 'SLIP IN', mid: true },
      ],
    ),
  },
  {
    // Trousers with a fly start the seam at the fly's ZIP ENDS notch; those closed at the side or with elastic, at the
    // centre front waist (code review, Dec 5).
    match: fly ? /\bpin the crotch seam from the ZIP ENDS notch\b/i : /\bpin the crotch seam from the centre front waist\b/i,
    dg: dg(
      fly
        ? 'The crotch seam pinned from the ZIP ENDS notch on the front, round under where the inside leg seams meet, and up to the centre back waist.'
        : 'The crotch seam pinned from the centre front waist, round under where the inside leg seams meet, and up to the centre back waist.',
      [...as('wrong', { pts: [p(4, 3), p(36, 3), p(36, 23), p(4, 23)], kind: 'cloth', closed: true }), { pts: CROTCH, kind: 'edge' }, line('edge', p(17, 20), p(17, 23)), ...(fly ? [line('edge', p(6.6, 8), p(9.4, 8))] : [])],
      [
        fly ? { at: p(10.4, 8.8), text: 'ZIP ENDS' } : { at: p(9.4, 9), text: 'CENTRE FRONT' },
        { at: p(31, 5), text: 'CENTRE BACK', end: true },
        { at: p(18.4, 22.6), text: 'INSIDE LEGS MEET' },
      ],
    ),
  },
  {
    match: /^Sew it [\d.]+ cm from the edge\b/i,
    dg: dg(
      'The crotch seam sewn, round to the centre back waist.',
      [...as('wrong', { pts: [p(4, 3), p(36, 3), p(36, 23), p(4, 23)], kind: 'cloth', closed: true }), { pts: CROTCH, kind: 'edge' }, { pts: crotchIn(1), kind: 'machine' }],
      [{ at: p(20, 9), text: 'FIRST ROW', mid: true }],
    ),
  },
  {
    match: /\bsew the curve a second time\b/i,
    dg: dg(
      'A second row of stitching just inside the first, round the curve, where the seam takes the strain.',
      [
        ...as('wrong', { pts: [p(4, 3), p(36, 3), p(36, 23), p(4, 23)], kind: 'cloth', closed: true }),
        { pts: CROTCH, kind: 'edge' },
        { pts: crotchIn(1), kind: 'machine' },
        { pts: [...curve(p(9.6, 13), p(9.6, 18.4), p(17, 18.4), 8), ...curve(p(17, 18.4), p(26, 18.4), p(28, 10), 8)], kind: 'machine' },
      ],
      [{ at: p(20, 9), text: 'SECOND ROW', mid: true }],
    ),
  },
  {
    match: /^Clip the curve\b/i,
    dg: dg(
      'Small snips into the seam allowance round the lower curve, stopping short of the stitching, so it lies flat; the upper part pressed open.',
      [
        ...as('wrong', { pts: [p(4, 3), p(36, 3), p(36, 23), p(4, 23)], kind: 'cloth', closed: true }),
        { pts: CROTCH, kind: 'edge' },
        { pts: crotchIn(1), kind: 'machine' },
        // Short snips into the allowance on the lower curve, each square to the seam and stopping short of it.
        ...[5, 8, 11, 14].map((i) => {
          const a = CROTCH[i];
          const b = crotchIn(1)[i];
          return line('edge', p(a.x + (a.x - b.x) * 0.5, a.y + (a.y - b.y) * 0.5), p(a.x + (b.x - a.x) * 0.6, a.y + (b.y - a.y) * 0.6));
        }),
      ],
      [
        { at: p(20, 9), text: 'CLIP THE CURVE', mid: true },
        { at: p(20, 22.4), text: 'STOP SHORT OF THE STITCHING', mid: true },
      ],
    ),
  },
];

const BELT_LOOPS: Frame[] = [
  {
    // The strip is neatened along one edge first, then folded in three with that edge on top, so no raw edge shows.
    match: /^Press the strip in three along its length\b/i,
    dg: dg(
      'The strip pressed in three along its length: the raw edge folded in first, then the neatened edge over it. Seen end on, on the left.',
      [
        line('edge', p(3, 12), p(9, 12), p(9, 10), p(4, 10), p(4, 11), p(8, 11)),
        ...as('wrong', rect(13, 9, 38, 13)),
        ...as('right', rect(13, 9, 38, 11.2, 'fold')),
        { pts: [p(13, 11.2), p(15, 10.8), p(17, 11.6), p(19, 10.8), p(21, 11.6), p(23, 10.8), p(25, 11.6), p(27, 10.8), p(29, 11.6), p(31, 10.8), p(33, 11.6), p(35, 10.8), p(38, 11.2)], kind: 'edge' },
      ],
      [
        { at: p(6, 16), text: 'END VIEW', mid: true },
        { at: p(25.5, 7.4), text: 'NEATENED EDGE ON TOP', mid: true },
        { at: p(25.5, 16), text: 'RAW EDGE INSIDE', mid: true },
      ],
    ),
  },
  {
    match: /^Topstitch close to both long edges\b/i,
    dg: dg(
      'Topstitched close to both long edges. The neatened edge sits on the underside of each loop, where it does not show.',
      [...as('right', rect(3, 9, 38, 13)), line('machine', p(3, 9.6), p(38, 9.6)), line('machine', p(3, 12.4), p(38, 12.4))],
      [
        { at: p(20, 7.4), text: 'TOPSTITCH BOTH EDGES', mid: true },
        { at: p(20, 16), text: 'NEATENED EDGE UNDERNEATH', mid: true },
      ],
    ),
  },
  {
    match: /^Cut it into \d+ pieces\b/i,
    dg: dg(
      'The strip cut into pieces at its notches.',
      [
        ...[0, 1, 2, 3, 4].flatMap((i) => as('right', rect(3 + i * 7.2, 9, 8.6 + i * 7.2, 13))),
        ...[0, 1, 2, 3, 4].flatMap((i) => [line('machine', p(3 + i * 7.2, 9.6), p(8.6 + i * 7.2, 9.6)), line('machine', p(3 + i * 7.2, 12.4), p(8.6 + i * 7.2, 12.4))]),
      ],
      [{ at: p(20, 17), text: 'CUT AT THE NOTCHES', mid: true }],
    ),
  },
];

// Pinning the loops round the waist is a step of its own now (fit week, Dec 8).
const PIN_LOOPS: Frame[] = [
  {
    match: /^Pin the belt loops to the right side of the trousers waist\b/i,
    dg: dg(
      'A loop pinned to the right side of the trousers, its top end level with the waist edge and the loop hanging down the leg, so the waistband seam catches it.',
      [...as('right', rect(2, 4, 38, 22), rect(17.6, 4, 22.4, 13, 'fold')), line('machine', p(17.6, 4.6), p(22.4, 4.6)), line('edge', p(16, 5.6), p(24, 5.6))],
      [
        { at: p(3, 2.8), text: 'WAIST EDGE' },
        { at: p(24, 9), text: 'HANGS DOWN' },
        { at: p(37, 20.8), text: 'RIGHT SIDE', end: true },
      ],
    ),
  },
];

const WAISTBAND: Frame[] = [
  {
    match: /^Pin the outer band's longer, lower edge to the trousers waist\b/i,
    dg: dg(
      'The outer band laid on the trousers face down, its lower edge along the waist edge, its notches matched to the seams.',
      [
        ...as('right', rect(2, 10, 38, 22)),
        ...as('wrong', rect(2, 4, 38, 11.5, 'fold')),
        line('edge', p(20, 10), p(20, 22)),
        line('edge', p(20, 9.6), p(20, 12.4)),
      ],
      [
        { at: p(20, 7.8), text: 'BAND, FACE DOWN', mid: true },
        { at: p(21.4, 19), text: 'MATCH NOTCH' },
      ],
    ),
  },
  {
    match: /^Sew [\d.]+ cm from the edge and press the seam up into the band\b/i,
    dg: dg(
      'Sewn along the stitching line, then the band turned up and the seam pressed up into it.',
      [...as('right', rect(2, 2, 38, 10), rect(2, 10, 38, 22)), line('edge', p(2, 10), p(38, 10)), line('under', p(2, 7), p(38, 7)), ...arrow([p(26, 18), p(26, 12)])],
      [
        { at: p(20, 6), text: 'BAND', mid: true },
        { at: p(27.4, 16.4), text: 'SEAM UP' },
      ],
    ),
  },
];

// The band and its facing, laid open from the inside.
const FINISH_BAND: Frame[] = [
  {
    match: /^Pin the facing to the outer band along their shorter, top edges\b/i,
    dg: dg(
      'The facing on the outer band, right sides together, sewn along the top edge and across each end.',
      [...as('right', rect(2, 6, 38, 16)), ...as('wrong', rect(4, 6, 38, 16, 'fold')), line('machine', p(5.4, 7.4), p(38, 7.4)), line('machine', p(5.4, 7.4), p(5.4, 16))],
      [
        { at: p(20, 12), text: 'FACING ON THE BAND', mid: true },
        { at: p(5, 4.6), text: 'TOP EDGE AND ENDS' },
        { at: p(37, 20), text: 'RIGHT SIDES TOGETHER', end: true },
      ],
    ),
  },
  {
    match: /^Trim, clip the curve and the corners\b/i,
    dg: dg(
      'The allowance trimmed and the corner clipped across, so the band turns out flat and square.',
      [...as('right', rect(2, 6, 38, 16)), ...as('wrong', rect(4, 6, 38, 16, 'fold')), line('machine', p(5.4, 7.4), p(38, 7.4)), line('machine', p(5.4, 7.4), p(5.4, 16)), line('edge', p(4, 8.2), p(6.2, 6))],
      [
        { at: p(7.4, 4.6), text: 'CLIP THE CORNER' },
        { at: p(37, 20), text: 'THEN TURN RIGHT SIDE OUT', end: true },
      ],
    ),
  },
  {
    match: /^Press under [\d.]+ cm on the facing's lower edge\b/i,
    dg: dg(
      'From the inside: the facing\'s lower edge turned under and hand-stitched over the waist seam.',
      [...as('wrong', rect(2, 2, 38, 22), rect(2, 2, 38, 11.2, 'fold')), line('under', p(2, 12), p(38, 12)), ...Array.from({ length: 12 }, (_, i) => line('hand', p(4 + 3 * i, 10.8), p(4.6 + 3 * i, 12.2)))],
      [
        { at: p(20, 6.6), text: 'FACING, TURNED UNDER', mid: true },
        { at: p(20, 17), text: 'HAND-STITCH OVER THE SEAM', mid: true },
        { at: p(37, 21), text: 'INSIDE', end: true },
      ],
    ),
  },
  {
    match: /^Turn each belt loop up over the band\b/i,
    dg: dg(
      'Each belt loop turned up over the band, its top end turned under and stitched across the top of the band.',
      [...as('right', rect(2, 4, 38, 12), rect(2, 12, 38, 22), rect(17.6, 4, 22.4, 16, 'fold')), line('machine', p(17.6, 5), p(22.4, 5)), line('machine', p(17.6, 14.6), p(22.4, 14.6)), ...arrow([p(26, 21), p(26, 13)])],
      [
        { at: p(3, 9), text: 'BAND' },
        { at: p(27.4, 18.4), text: 'TURN UP' },
        { at: p(24, 2.8), text: 'STITCH ACROSS' },
      ],
    ),
  },
];

const HEM: Frame[] = [
  {
    match: /^Press up 1 cm, then turn up the rest\b/i,
    dg: dg(
      'From the inside: the raw edge pressed up 1 cm, the rest of the hem turned up, and the fold slip-stitched by hand so no stitches show outside.',
      [
        ...as('wrong', rect(2, 2, 38, 22), rect(2, 12, 38, 22, 'fold')),
        line('edge', p(2, 13.2), p(38, 13.2)),
        ...Array.from({ length: 11 }, (_, i) => line('hand', p(4 + 3.2 * i, 11.6), p(4.4 + 3.2 * i, 13.2))),
      ],
      [
        { at: p(20, 8), text: 'SLIP-STITCH THE FOLD', mid: true },
        { at: p(20, 18), text: 'HEM, TURNED UP', mid: true },
        { at: p(37, 4.6), text: 'INSIDE', end: true },
      ],
    ),
  },
];

/** The trouser's close-up sets, by step title, for FRAME_SETS. */
export const TROUSER_FRAME_SETS: { title: RegExp; frames: Frame[] }[] = [
  { title: /^Sew the \d+ darts?$/i, frames: DARTS },
  // With two pleats a side, each is folded the same way, so the one drawn stands for both.
  { title: /^Fold the front pleats?$/i, frames: PLEAT },
  { title: /^Sew the crotch seam$/i, frames: crotchSeam(true) },
  { title: /^Sew the crotch seam$/i, frames: crotchSeam(false) },
  { title: /^Make the belt loops$/i, frames: BELT_LOOPS },
  { title: /^Pin the belt loops on$/i, frames: PIN_LOOPS },
  { title: /^Attach the waistband$/i, frames: WAISTBAND },
  { title: /^Finish the waistband$/i, frames: FINISH_BAND },
  // Trousers without belt loops have no loops to turn up.
  { title: /^Finish the waistband$/i, frames: FINISH_BAND.slice(0, 3) },
  { title: /^Hem$/i, frames: HEM },
];
