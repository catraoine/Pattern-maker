import { CSSProperties, useEffect, useId, useRef, useState } from 'react';
import type { Flat } from '../engine/flat';
import { SHADE_STOPS } from './FormSketch';
import { ClothDefs, ClothOverlay, SheerEdges, laceMask, throughOpacity, borderHems, useFabricLook } from './ClothLook';
import { useEnlarged } from './EnlargeSketch';
import { FlatBands } from './FlatBands';
import { useMedia } from './StyleLayout';

const d = (pts: { x: number; y: number }[], close = false) =>
  pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(2)},${q.y.toFixed(2)}`).join('') + (close ? 'Z' : '');

/** Where a tucked back starts, across the front's width: past the front's body, so the back's near sleeve lies under
 *  the front's and the back's own body shows whole beside it. */
const TUCK_AT = 0.6;

/** The technical flat: front and back side by side, drawn to scale in fine lines, in the fabric and under the
 *  same light as the garment on the form, so the two drawings read as one piece. */
export function TechFlatView({ flat, title, labelCm, style, part, tuck }: { flat: Flat; title: string; labelCm?: number; style?: CSSProperties; part?: boolean; tuck?: boolean }) {
  const pad = 4;
  // (The label's size in cm: given, when several drawings are shown at one scale, so their labels match.)
  const size = labelCm ?? Math.max(1.8, flat.width / 45);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const look = useFabricLook();
  // Enlarged on a tall phone, front and back side by side filled only a third of the window (Cat's phone, Nov 23), so
  // there the back goes under the front, each drawn bigger.
  const big = useEnlarged();
  // (Watched, so turning the phone while it is enlarged lays the two views out again.)
  const tall = useMedia('(max-aspect-ratio: 3/4)');
  // FRONT and BACK are drawn to the drawing's scale, and a small drawing (the phone's Print page) printed them 6.8 px
  // high (bug hunt, Dec 1). The words are kept at 11 px or more on screen, the least anywhere in the app (clarity B7).
  const svg = useRef<SVGSVGElement>(null);
  const [cmPerPx, setCmPerPx] = useState(0);
  /** The window's width over its height, for `tuck`. */
  const [box, setBox] = useState(0);
  useEffect(() => {
    const el = svg.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const box = el.viewBox.baseVal;
      const r = el.getBoundingClientRect();
      if (!box?.width || !r.width || !r.height) return;
      // Drawn to fit (the default "meet"): the scale is the smaller of the two.
      const next = Math.max(box.width / r.width, box.height / r.height);
      setCmPerPx((was) => (Math.abs(next - was) > was * 0.02 ? next : was));
      // (The window, not the flat's parent: in a chosen fabric that is a display: contents wrapper, with no size.)
      const win = el.closest<HTMLElement>('.preview') ?? el.parentElement;
      const w = win?.clientWidth ?? 0;
      const h = win?.clientHeight ?? 0;
      if (tuck && w && h) setBox((was) => (Math.abs(w / h - was) > was * 0.02 ? w / h : was));
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, [flat, big, tall, tuck]);
  // At most four times its drawn size: the words' row makes the drawing taller, so where the height holds it back a bigger
  // label draws it smaller, and would ask for a bigger label again.
  const label = Math.min(size * 4, Math.max(size, 11 * cmPerPx));
  const spans = flat.views.map((v) => {
    const xs = v.shapes.flat().map((q) => q.x);
    return [Math.min(...xs), Math.max(...xs)];
  });
  // A label's height more between the rows, so FRONT reads with the drawing above it, not the back below (cold read EF).
  const rowH = flat.height + size * 2 + label + pad;
  const stackW = flat.views.length === 2 ? Math.max(spans[0][1], spans[0][0] + spans[1][1] - spans[1][0]) : flat.width;
  // Only when it draws them bigger: a wide garment (the peplum top, sleeves out) stacked into a narrow column, no larger
  // than side by side and with black either side (pretend tester EE walk, Nov 24).
  const aspect = typeof window !== 'undefined' && window.innerHeight ? window.innerWidth / window.innerHeight : 1;
  const scaleOf = (w: number, h: number) => Math.min(aspect / (w + 2 * pad), 1 / (h + 2 * pad));
  const stack = big && tall && flat.views.length === 2 && scaleOf(stackW, flat.height + size + label + rowH) > 1.2 * scaleOf(flat.width, flat.height + size + label);
  // In the Style window, a garment much wider than its window (a coat with its sleeves out) has its back tucked
  // behind the front, the back's near sleeve under the front's, so both draw bigger: side by side on a phone they
  // filled the window's width and left its top empty (Cat, Dec 2: "Too much dead space"; she picked the tuck). Only
  // when the sleeves stick out and that draws them at least 15% bigger: a dress, skirt or trousers stays side by side.
  const vw = spans[0][1] - spans[0][0];
  const tuckBy = tuck && !stack && flat.views.length === 2 && !!flat.views[1].sleeves?.length && box ? spans[1][0] - (spans[0][0] + TUCK_AT * vw) : 0;
  const fit = (w: number) => Math.min(box / (w + 2 * pad), 1 / (flat.height + 2 * pad + size + label));
  const tucked = tuckBy > 0 && fit(flat.width - tuckBy) > 1.15 * fit(flat.width);
  const shift = (k: number) => (stack && k === 1 ? `translate(${(spans[0][0] - spans[1][0]).toFixed(2)} ${rowH.toFixed(2)})` : tucked && k === 1 ? `translate(${(-tuckBy).toFixed(2)} 0)` : undefined);
  const width = stack ? stackW : tucked ? flat.width - tuckBy : flat.width;
  // Tucked, the back goes on first, so the front lies over it.
  const order = flat.views.map((v, k) => [v, k] as const);
  return (
    <svg
      ref={svg}
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${flat.height + 2 * pad + size + label + (stack ? rowH : 0)}`}
      className="techflat"
      style={style}
      // (One view of several, drawn apart: the group they are in carries the name.)
      aria-hidden={part || undefined}
      role={part ? undefined : 'img'}
      aria-label={part ? undefined : `Technical flat of the ${title}, ${flat.views.length > 1 ? 'front and back' : 'front'}`}
    >
      {(tucked ? [...order].reverse() : order).map(([v, k]) => {
        const xs = v.shapes.flat().map((q) => q.x);
        const left = Math.min(...xs);
        const right = Math.max(...xs);
        const shade = `flatshade${uid}${k}`;
        const hems = look?.border ? borderHems(v.shapes) : [];
        return (
          <g key={v.label} transform={shift(k)}>
            <ClothDefs uid={`${uid}${k}`} x1={left + (right - left) * 0.1} x2={right - (right - left) * 0.1} look={look} flat />
            <defs>
              <linearGradient id={shade} gradientUnits="userSpaceOnUse" x1={(left + (right - left) * 0.1).toFixed(2)} x2={(right - (right - left) * 0.1).toFixed(2)} y1="0" y2="0">
                {SHADE_STOPS.map(([offset, color, opacity]) => (
                  <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
                ))}
              </linearGradient>
            </defs>
            {v.shapes.map((s, i) => (
              <g key={i}>
                {/* A lace is drawn through its net and motifs; a sheer's edges lie double (ClothLook). */}
                <g mask={laceMask(look, `${uid}${k}`)}>
                  <path d={d(s, true)} className="flat-shape" fillOpacity={throughOpacity(look)} />
                  <ClothOverlay d={d(s, true)} uid={`${uid}${k}`} k={`s${i}`} look={look} hemY={hems[i]} />
                  <path d={d(s, true)} className="flat-shade" style={{ fill: `url(#${shade})` }} opacity={look?.faint ? 0.9 : look?.sheer ? 0.6 : undefined} />
                </g>
                <SheerEdges d={d(s, true)} uid={`${uid}${k}`} k={`s${i}`} look={look} />
              </g>
            ))}
            {look?.band && v.sleeves?.length ? <FlatBands band={look.band} shapes={v.shapes} sleeves={v.sleeves} d={d} /> : null}
            {v.lines.map((l, i) => (
              <path key={i} d={d(l.pts)} className={`flat-${l.kind}`} />
            ))}
            <text x={(left + right) / 2} y={v.at.y + size * 0.9 + label} fontSize={label} textAnchor="middle" className="flat-label">
              {/* Sentence case like every small label (Cat's 2B, Dec 29): "Front", not spaced capitals. */}
              {v.label[0] + v.label.slice(1).toLowerCase()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
