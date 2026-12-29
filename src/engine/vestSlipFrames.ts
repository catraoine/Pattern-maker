// Close-ups for the Black Vest's welt pockets and the Ivory Slip's stay tape, binding and baby hem (promised to testers
// with the other pieces, Nov 27; drawn Dec 29), coloured by side like the rest (Cat's B, Dec 5). Each drawing is picked
// by the words of its sentence, as in stepFrames.ts, so a reworded step falls back to its usual picture.
import { p } from './geometry';
import { type Diagram, type DiagramPart, arrow, as, curve, line, rect } from './diagrams';
import type { Frame, FrameSet } from './stepFrames'; // Types only: stepFrames.ts lists these sets, so nothing else comes back from it.

const dg = (caption: string, parts: DiagramPart[], notes: Diagram['notes'] = []): Diagram => ({ w: 40, h: 24, caption, parts, notes });

// The welt pocket at the same scale as the trousers' (stepFrames.ts): 2 units to the cm across, so the box runs from 7
// to 33, and 4 units to the cm up and down, so its 1.2 cm depth shows its corners.
const X0 = 7;
const X1 = 33;
const V = 4;
const UP = 8.6;
const LO = UP + 1.2 * V;
const MID = (UP + LO) / 2;
const box = (): DiagramPart => ({ pts: [p(X0, UP), p(X1, UP), p(X1, LO), p(X0, LO)], kind: 'chalk', closed: true });
/** The finished welt, turned and pressed, lying below the box with its raw edges on the lower line: its ends were sewn
 *  closed 1 cm in, so it is exactly as long as the box, not past it as the trousers' welt is. */
const weltDown = (): DiagramPart[] => [...as('right', rect(X0, LO - V, X1, LO + 1.2 * V, 'fold')), line('edge', p(X0, LO + 1.2 * V), p(X1, LO + 1.2 * V))];
/** Small slanting hand stitches down a short edge, from y0 to y1. */
const slips = (x: number, y0: number, y1: number): DiagramPart[] => Array.from({ length: Math.floor((y1 - y0) / 0.9) }, (_, i) => line('hand', p(x - 0.5, y0 + 0.4 + i * 0.9), p(x + 0.5, y0 + i * 0.9)));

const VEST_WELT: Frame[] = [
  {
    match: /^Fold each welt in half lengthwise, right sides together\b/i,
    dg: dg(
      'The welt folded in half along its length, right sides together, and stitched across both ends 1 cm in.',
      [...as('wrong', rect(4, 6, 36, 18)), line('edge', p(4, 18), p(36, 18)), line('machine', p(6, 6), p(6, 18)), line('machine', p(34, 6), p(34, 18))],
      [
        { at: p(20, 12.6), text: 'WRONG SIDE OUT', mid: true },
        { at: p(20, 20.8), text: 'FOLD', mid: true },
        { at: p(20, 4.4), text: 'STITCH BOTH ENDS', mid: true },
      ],
    ),
  },
  {
    match: /^Trim the corners, turn it right side out\b/i,
    dg: dg(
      'The corners trimmed, the welt turned right side out with its ends closed, and pressed.',
      [...as('right', rect(6, 7, 34, 17)), line('edge', p(6, 17), p(34, 17)), ...arrow(curve(p(37, 6), p(39.4, 12), p(35, 15.6), 6))],
      [
        { at: p(20, 12.6), text: 'RIGHT SIDE OUT', mid: true },
        { at: p(20, 20), text: 'ENDS CLOSED, PRESSED', mid: true },
      ],
    ),
  },
  {
    match: /^Lay it on the front below its box\b/i,
    dg: dg(
      "The welt below the chalked box, its raw edges toward the box and its ends level with the box's ends, stitched along the box's lower line from end to end.",
      [...as('right', rect(2, 2, 38, 22)), box(), ...weltDown(), line('machine', p(X0, LO), p(X1, LO))],
      [
        { at: p(20, UP - 1.6), text: 'POCKET BOX', mid: true },
        { at: p(20, LO + 1.2 * V - 1.3), text: 'WELT', mid: true },
        { at: p(37, 21), text: 'FRONT, RIGHT SIDE', end: true },
      ],
    ),
  },
  {
    match: /^Lay a pocket facing above the box\b/i,
    dg: dg(
      'The pocket facing laid above the box, its edge toward it, stitched along the upper line, stopping 0.5 cm short of each end.',
      [...as('right', rect(2, 2, 38, 22)), ...weltDown(), ...as('wrong', rect(5, 2, 35, UP + V, 'fold')), line('machine', p(X0, LO), p(X1, LO)), line('machine', p(X0 + 1, UP), p(X1 - 1, UP))],
      [
        { at: p(20, 5.6), text: 'POCKET FACING', mid: true },
        { at: p(X1 - 1, UP + 3.2), text: 'STOP 0.5 SHORT', end: true },
      ],
    ),
  },
  {
    match: /^Cut through the front between the lines\b/i,
    dg: dg(
      'From the wrong side: cut along the middle of the box through the front only, then into each corner in a small V, just short of the stitching.',
      [
        ...as('wrong', rect(2, 2, 38, 22)),
        line('machine', p(X0, LO), p(X1, LO)),
        line('machine', p(X0 + 1, UP), p(X1 - 1, UP)),
        line('edge', p(X0 + 3, MID), p(X1 - 3, MID)),
        line('edge', p(X0 + 1.4, UP + 0.5), p(X0 + 3, MID), p(X0 + 0.4, LO - 0.5)),
        line('edge', p(X1 - 1.4, UP + 0.5), p(X1 - 3, MID), p(X1 - 0.4, LO - 0.5)),
      ],
      [
        { at: p(20, UP - 1.6), text: 'CUT, THEN SNIP A V', mid: true },
        { at: p(20, LO + 3.4), text: 'FRONT ONLY', mid: true },
        { at: p(37, 21), text: 'WRONG SIDE', end: true },
      ],
    ),
  },
  {
    match: /\bflip the welt up\b/i,
    dg: dg(
      'From the right side: the facing pushed through to the inside and the welt flipped up over the opening, then pressed.',
      [...as('right', rect(2, 2, 38, 22)), ...as('right', rect(X0, UP - 0.4, X1, LO, 'fold')), line('edge', p(X0, UP - 0.4), p(X1, UP - 0.4)), ...arrow([p(20, 20), p(20, LO + 1)])],
      [
        { at: p(20, UP - 2), text: 'WELT FLIPPED UP', mid: true },
        { at: p(37, 21), text: 'RIGHT SIDE', end: true },
      ],
    ),
  },
  {
    match: /^Sew a pocket bag to the welt\b/i,
    dg: dg(
      'From the wrong side: a bag sewn to the welt and one to the facing, then the two bags sewn together round their edges, catching the little triangles at the ends.',
      [
        ...as('wrong', rect(2, 2, 38, 22)),
        ...as('lining', { pts: [p(5, 5), p(5, 19), ...curve(p(5, 19), p(5, 22), p(8, 22), 6), p(32, 22), ...curve(p(32, 22), p(35, 22), p(35, 19), 6), p(35, 5)], kind: 'fold', closed: true }),
        { pts: [p(6, 5), p(6, 19), ...curve(p(6, 19), p(6, 21), p(8, 21), 6), p(32, 21), ...curve(p(32, 21), p(34, 21), p(34, 19), 6), p(34, 5)], kind: 'machine' },
        ...as('wrong', { pts: [p(X0, UP), p(X0 + 1.6, MID), p(X0, LO)], kind: 'cloth', closed: true }),
        ...as('wrong', { pts: [p(X1, UP), p(X1 - 1.6, MID), p(X1, LO)], kind: 'cloth', closed: true }),
        line('under', p(X0, UP), p(X1, UP)),
        line('under', p(X0, LO), p(X1, LO)),
      ],
      [
        { at: p(20, 18.5), text: 'BAGS SEWN TOGETHER', mid: true },
        { at: p(X0 + 0.4, UP - 1.4), text: 'CATCH THE TRIANGLES' },
      ],
    ),
  },
  {
    match: /^Slip-stitch the welt's ends down\b/i,
    dg: dg("From the right side: each end of the welt slip-stitched down to the front by hand, so the stitches barely show.", [...as('right', rect(2, 2, 38, 22)), ...as('right', rect(X0, UP - 0.4, X1, LO, 'fold')), line('edge', p(X0, UP - 0.4), p(X1, UP - 0.4)), ...slips(X0, UP - 0.4, LO), ...slips(X1, UP - 0.4, LO)], [
      { at: p(20, UP - 2), text: 'SLIP-STITCH BOTH ENDS', mid: true },
      { at: p(37, 21), text: 'RIGHT SIDE', end: true },
    ]),
  },
];

// The slip's neckline, seen flat from the inside, as a gentle curve across the drawing, with the seam line 1 cm (2
// units) inside the cut edge.
const neck = (dy = 0) => curve(p(3, 6 + dy), p(20, 16 + dy), p(37, 6 + dy), 20);
/** Where the neckline `dy` below the cut edge crosses x: the clips run from the trimmed edge almost to the stitching. */
const neckY = (x: number, dy: number) => 6 + dy + 20 * ((x - 3) / 34) * (1 - (x - 3) / 34);
const slipNeck = (): DiagramPart[] => as('wrong', { pts: [...neck(), p(37, 22), p(3, 22)], kind: 'cloth', closed: true });

const STAY: Frame[] = [
  {
    match: /\blength of each neckline and armhole measured on the paper pattern\b/i,
    dg: dg(
      'The stay tape cut to the neckline measured on the paper pattern, not on the cloth, which has stretched on the bias.',
      [{ pts: [...curve(p(3, 4), p(20, 14), p(37, 4), 20), p(37, 22), p(3, 22)], kind: 'cloth', closed: true }, rect(4, 18.4, 36, 19.6, 'fold')],
      [
        { at: p(20, 13.6), text: 'MEASURE THE PAPER', mid: true },
        { at: p(20, 21.6), text: 'STAY TAPE, SAME LENGTH', mid: true },
      ],
    ),
  },
  {
    match: /^Sew it to the wrong side just inside the seam line\b/i,
    dg: dg(
      'The tape sewn to the wrong side just inside the seam line, the cloth eased back to the tape where it had grown.',
      [...slipNeck(), { pts: [...neck(1.6), ...neck(2.8).reverse()], kind: 'fold', closed: true }, { pts: neck(2.2), kind: 'machine' }, { pts: neck(2), kind: 'under' }],
      [
        { at: p(20, 15.2), text: 'STAY TAPE', mid: true },
        { at: p(20, 21), text: 'EASE THE CLOTH TO THE TAPE', mid: true },
        { at: p(37, 3.6), text: 'WRONG SIDE', end: true },
      ],
    ),
  },
];

// The bias binding along the neckline, seen flat: its creases 1 cm (2 units) from the cloth's edge.
const BIND: Frame[] = [
  {
    match: /^Open out one fold of the bias binding\b/i,
    dg: dg(
      'One fold of the binding opened out and pinned to the neckline right sides together, its crease 1 cm from the edge, starting at a shoulder seam.',
      [...as('right', { pts: [...neck(), p(37, 22), p(3, 22)], kind: 'cloth', closed: true }), ...as('wrong', { pts: [...neck(-1.4), ...neck(3).reverse()], kind: 'fold', closed: true }), { pts: neck(2), kind: 'chalk' }, line('edge', p(20, 4), p(20, 13.4))],
      [
        { at: p(20, 20), text: 'NECKLINE, RIGHT SIDE', mid: true },
        { at: p(21, 5.6), text: 'SHOULDER SEAM' },
        { at: p(37, 3), text: 'CREASE 1 FROM THE EDGE', end: true },
      ],
    ),
  },
  {
    match: /^Sew along the crease, trim the seam\b/i,
    dg: dg(
      'Sewn along the crease, the seam trimmed to 0.5 cm and the curve clipped into the trimmed edge, short of the stitching.',
      [...as('right', { pts: [...neck(1), p(37, 22), p(3, 22)], kind: 'cloth', closed: true }), ...as('wrong', { pts: [...neck(1), ...neck(3).reverse()], kind: 'fold', closed: true }), { pts: neck(2), kind: 'machine' }, ...[8, 13, 20, 27, 32].map((x) => line('edge', p(x, neckY(x, 1)), p(x, neckY(x, 1.8))))],
      [
        { at: p(20, 20), text: 'TRIM TO 0.5, CLIP THE CURVE', mid: true },
        { at: p(37, 3.6), text: 'SEW ON THE CREASE', end: true },
      ],
    ),
  },
  {
    match: /^Where the ends meet, fold the top end under\b/i,
    dg: dg(
      'Where the ends meet the top end folded under and lapped 1 cm over the other; then the binding turned to the inside, pressed flat and stitched down close to its folded edge.',
      [...as('wrong', rect(2, 9, 38, 22)), ...as('wrong', rect(2, 4, 38, 9, 'fold')), line('edge', p(2, 9), p(38, 9)), line('edge', p(18, 4), p(18, 9)), line('edge', p(20, 4), p(20, 9)), line('machine', p(2, 8.2), p(38, 8.2))],
      [
        { at: p(19, 2.8), text: 'LAP 1, END FOLDED UNDER', mid: true },
        { at: p(20, 12.6), text: 'TURNED TO THE INSIDE', mid: true },
        { at: p(20, 16.4), text: 'STITCH CLOSE TO THE FOLD', mid: true },
        { at: p(37, 21), text: 'WRONG SIDE', end: true },
      ],
    ),
  },
];

// The baby hem in section, magnified: the cloth's edge on the right, the hem turned up to the left of the drawing's
// middle. 3 units to the mm would not fit, so the turns are drawn large and only their order is to scale.
const BABY: Frame[] = [
  {
    match: /^Try it on with the shoes you will wear\b/i,
    dg: dg(
      'Pins put in all the way round, measured 10 cm up from the floor, however far the bias has dropped.',
      [...as('right', { pts: [p(8, 2), p(32, 2), p(35, 14), ...curve(p(35, 14), p(20, 17), p(5, 13), 12)], kind: 'cloth', closed: true }), ...[9, 15, 20, 25, 31].map((x) => line('hand', p(x, 11), p(x, 12.2))), line('edge', p(2, 22), p(38, 22)), ...arrow([p(20, 22), p(20, 12.6)])],
      [
        { at: p(21, 19), text: '10 FROM THE FLOOR' },
        { at: p(37, 21), text: 'FLOOR', end: true },
        { at: p(9, 9.8), text: 'PINS' },
      ],
    ),
  },
  {
    match: /\bfine baby hem\b/i,
    dg: dg(
      'A row of stitching 0.6 cm from the cut edge, the edge pressed up along it, and a second row 2 mm from the fold.',
      [...as('right', rect(2, 12, 38, 20)), ...as('wrong', rect(2, 6, 38, 12, 'fold')), line('edge', p(2, 12), p(38, 12)), line('under', p(2, 10), p(38, 10)), line('machine', p(2, 11), p(38, 11))],
      [
        { at: p(20, 4.6), text: 'PRESSED UP ON THE FIRST ROW', mid: true },
        { at: p(20, 15.6), text: 'SECOND ROW 2 MM FROM THE FOLD', mid: true },
        { at: p(37, 22.6), text: 'RIGHT SIDE', end: true },
      ],
    ),
  },
  {
    match: /^Trim the spare close to this row\b/i,
    dg: dg('The spare trimmed close to the second row, the edge turned up once more and stitched over the last row, about 3 mm deep.', [...as('right', rect(2, 12, 38, 20)), ...as('wrong', rect(2, 9.6, 38, 12, 'fold')), line('edge', p(2, 12), p(38, 12)), line('machine', p(2, 11), p(38, 11))], [
      { at: p(20, 7.6), text: 'TRIMMED, TURNED ONCE MORE', mid: true },
      { at: p(20, 15.6), text: 'STITCH OVER THE LAST ROW', mid: true },
      { at: p(37, 22.6), text: 'RIGHT SIDE', end: true },
    ]),
  },
];

/** Built in stepFrames.ts's list, by title. */
export const VEST_SLIP_FRAME_SETS: FrameSet[] = [
  { title: /^Make the welt pockets$/i, frames: VEST_WELT },
  { title: /^Stay the neckline and armholes$/i, frames: STAY },
  { title: /^Bind the neckline$/i, frames: BIND },
  { title: /^Hem$/i, frames: BABY },
];
