import type { Flat } from '../engine/flat';

// One hanger everywhere a garment hangs (Cat, Dec 8: "consistent hanger style", as in the house's room drawings): a thin
// dark wire hook curled over the rail, and a pale wooden bar bowed across the shoulders with a dark line down its middle.

const WIRE = '#5a4c3c';
const WOOD = '#c4a273';
const GRAIN = '#2a2420';
/** How far down from its top a garment's shoulders reach out, in cm. */
const SHOULDER_CM = 8;

/** The wire's curl over the rail and its stem down to the top of the drawing. Sized in CSS; its stem is at 40% across. */
export function HangerHook({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 20 24" aria-hidden="true" focusable="false">
      <path d="M8 25 V9 A5.5 5.5 0 0 1 19 9 V11.5" fill="none" stroke={WIRE} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** The wooden bar, as a bow from one end to the other through the top of its curve, drawn in px over any size. */
function Bar({ from, to, top }: { from: [number, number]; to: [number, number]; top: number }) {
  const d = `M${from[0].toFixed(2)} ${from[1].toFixed(2)} Q${((from[0] + to[0]) / 2).toFixed(2)} ${top.toFixed(2)} ${to[0].toFixed(2)} ${to[1].toFixed(2)}`;
  return (
    <>
      <path d={d} fill="none" stroke={GRAIN} strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke={WOOD} strokeWidth="4.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke={GRAIN} strokeWidth="1.1" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </>
  );
}

/**
 * The hanger over one view of a flat, in the flat's own centimetres, laid over its drawing (the same width, from the
 * top of TechFlatView's space round it, `pad`): the stem down from the hook to the bar, the bar across the shoulders.
 */
export function HangerOver({ flat, pad, className }: { flat: Flat; pad: number; className: string }) {
  const v = flat.views[0];
  const body = v.shapes.filter((_, i) => !v.sleeves?.includes(i)).flat();
  if (!body.length) return null;
  const top = Math.min(...body.map((q) => q.y));
  // The bar lies on the shoulders: as far out as the body reaches in its top few centimetres (the sleeves hang below).
  const near = body.filter((q) => q.y < top + SHOULDER_CM);
  // Centred under the hook, which hangs at the middle of the drawing.
  const mid = flat.width / 2;
  const outL = near.reduce((a, q) => (q.x < a.x ? q : a));
  const outR = near.reduce((a, q) => (q.x > a.x ? q : a));
  const half = Math.max(mid - outL.x, outR.x - mid) - 0.4;
  const ends = Math.min(outL.y, outR.y) - 0.2;
  const bow = ends - 0.3 * half;
  return (
    <svg className={className} viewBox={`${-pad} ${-pad} ${flat.width + 2 * pad} ${pad + top + 3}`} aria-hidden="true" focusable="false">
      <path d={`M${mid.toFixed(2)} ${(-pad - 1).toFixed(2)} V${bow.toFixed(2)}`} fill="none" stroke={WIRE} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
      <Bar from={[mid - half, ends]} to={[mid + half, ends]} top={2 * bow - ends} />
    </svg>
  );
}

/**
 * The hanger over a picture of a garment `w` px wide, its shoulders from `left` to `right` across it and `down` below its
 * top (as parts of its width): the stem down from the hook and the bar across the shoulders, in px.
 */
export function HangerOnPicture({ w, left, right, down, className }: { w: number; left: number; right: number; down: number; className: string }) {
  const mid = w / 2;
  const half = Math.max(mid - left * w, right * w - mid);
  const ends = down * w;
  const bow = ends - 0.3 * half;
  const lo = Math.min(0, bow) - 4;
  return (
    <svg className={className} viewBox={`0 ${lo.toFixed(2)} ${w} ${(ends + 6 - lo).toFixed(2)}`} style={{ width: w, height: ends + 6 - lo, top: lo }} aria-hidden="true" focusable="false">
      {bow > 0 && <path d={`M${mid} -1 V${bow.toFixed(2)}`} fill="none" stroke={WIRE} strokeWidth="2.2" />}
      <Bar from={[mid - half, ends]} to={[mid + half, ends]} top={2 * bow - ends} />
    </svg>
  );
}
