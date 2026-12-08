// Finding a garment's collars and the lines they roll along (a shirt collar, a polo, a bent roll), so they can be sewn
// on and turned over. Moved out of garment.ts unchanged when it was split (Dec 2026).
import { P, p as pt } from '../geometry';
import { Piece } from '../piece';
import { knob } from './knob';
import { capeForDrape } from './cape';
import type { CollarPart } from './drapeTypes';
import { reflect } from './bodyRing';

/** A shirt collar, which rises from its stand and turns down a little above it. */
function shirtCollar(pc: Piece): [P, P] | undefined {
  const { pts, tags } = pc.outline.taggedPoints(8);
  const st = pts.filter((_, i) => tags[i] === 'stand');
  if (st.length < 2) return undefined;
  const a = st.reduce((u, v) => (v.x < u.x ? v : u));
  const b = st.reduce((u, v) => (v.x > u.x ? v : u));
  return [
    { x: a.x, y: a.y - 0.6 },
    { x: b.x, y: b.y - 0.6 },
  ];
}

/** An open polo collar (no stand) rolls up off the neck and turns down: its roll line runs from a stand's height
 * above the neck edge at the centre back down to the neck edge at the front, where the slit opens. */
function poloRoll(pc: Piece): [P, P] | undefined {
  const { pts, tags } = pc.outline.taggedPoints(8);
  const nk = pts.filter((_, i) => tags[i] === 'neck');
  if (nk.length < 2) return undefined;
  const cb = nk.reduce((u, v) => (v.x < u.x ? v : u));
  const cf = nk.reduce((u, v) => (v.x > u.x ? v : u));
  const stand = knob('__poloStand') ?? 2.5;
  const front = knob('__poloFront') ?? 0.6;
  return [
    { x: cb.x - 1, y: cb.y - stand - ((cf.y - front - (cb.y - stand)) / (cf.x - cb.x || 1)) * 1 },
    { x: cf.x + 1, y: cf.y - front + ((cf.y - front - (cb.y - stand)) / (cf.x - cb.x || 1)) * 1 },
  ];
}

/** A tailored collar's roll line, as worn, holds the stand's height round the back neck to just past the neck point,
 *  then bends down toward the gorge, where the lapel's roll line meets the neck seam: there its stand dies away to
 *  1.5 cm, as the lapel's does. (Run straight on as drafted, it stood 4 to 5 cm at the front end, up beside the neck in a
 *  point; run straight to the gorge, the stand was only 1.5 cm at the side of the neck.) The bend is a second fold line,
 *  from the drafted roll line past the neck point to the gorge end (Cat's "lay them from the pattern", 2026-11-07). */
function bentRoll(pc: Piece, roll: [P, P]): [P, P] {
  const f = pc.meta.fromFront as { E: P; hpsX: number };
  const x = f.hpsX + (f.E.x - f.hpsX) * (knob('__bendAt') ?? 0.25);
  const t = (x - roll[0].x) / (roll[1].x - roll[0].x || 1);
  return [{ x, y: roll[0].y + (roll[1].y - roll[0].y) * t }, { x: f.E.x, y: f.E.y - (knob('__wornStand') ?? 1.5) }];
}

/** A turned collar point's mirror at the roll line it is turned at: past the bend toward the gorge, the bent line. */
export function reflectRoll(q: P, roll: [P, P], roll2?: [P, P]): P {
  if (roll2 && q.x > roll2[0].x && (roll2[1].x - roll2[0].x) * (q.y - roll2[0].y) - (roll2[1].y - roll2[0].y) * (q.x - roll2[0].x) < -1e-6) return reflect(q, roll2[0], roll2[1]);
  return reflect(q, roll[0], roll[1]);
}

export function collarsOf(pieces: Piece[], jacketRoll?: [P, P]): CollarPart[] {
  return pieces
    .filter((pc) => pc.kind === 'collar' || pc.meta.hood)
    .map((pc) => (knob('__noCapeSew') ? pc : capeForDrape(pc)))
    .map((pc) => {
      const cl = pc.lines[0]?.points();
      const hasStand = pc.outline.tags.includes('stand');
      const onStand = hasStand && !pc.outline.tags.includes('neck');
      // A neck ruffle is a strip folded along its middle, both edges sewn into the neck: it stands as the doubled
      // half, so the half past the fold turns back over the other.
      const ruffleFold = (): [P, P] | undefined => {
        if (!pc.meta.ruffle || !knob('__ruffleFold')) return undefined;
        const ys = pc.outline.points(2).map((q) => q.y);
        const y = (Math.min(...ys) + Math.max(...ys)) / 2;
        const xs = pc.outline.points(2).map((q) => q.x);
        return [pt(Math.min(...xs) - 1, y), pt(Math.max(...xs) + 1, y)];
      };
      const roll: [P, P] | undefined = pc.outline.tags.includes('gorge') && cl ? [cl[0], knob('__rollEnd') !== undefined ? { x: cl[cl.length - 1].x, y: -knob('__rollEnd')! } : cl[cl.length - 1]] : onStand ? shirtCollar(pc) : pc.meta.polo ? poloRoll(pc) : ruffleFold();
      void jacketRoll;
      const roll2 = roll && pc.meta.fromFront && !knob('__noWornLay') ? bentRoll(pc, roll) : undefined;
      return { pc, roll, onStand, ...(roll2 ? { roll2 } : {}) };
    })
    .sort((x, y) => Number(!!x.onStand) - Number(!!y.onStand));
}
