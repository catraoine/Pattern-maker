// A trim band on the Front view (trimBands.ts): drawn across each sleeve as it hangs on the form, at its height above
// the sleeve's hem, following the hem's curve and cut to the sleeve's outline. Each row of the band is a stroke along
// the curve as wide as the row is deep: a row of stitches is a white line; the open strip between them a pale wash.
// The same rows as All round's picture (bandTile.ts); at the Front drawing's size a photo's stitches would not show, so
// the band is always drawn here.
import { useId, useMemo } from 'react';
import type { P } from '../engine/geometry';
import { BAND_ROWS, type TrimBand, hemLine } from '../engine/trimBands';

/** The band across each sleeve. `sleeves` are the sleeves as worn, in the form's cm; `at` draws a line of them. */
export function FormBands({ band, sleeves, at }: { band: TrimBand; sleeves: P[][]; at: (pts: P[]) => string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rows = useMemo(() => bandRows(band), [band]);
  const drawn = useMemo(
    () => (band.place === 'sleeve' ? sleeves.map((s) => ({ outline: `${at(s)} Z`, rows: rows.map((r) => ({ ...r, d: at(along(s, r.mid)) })) })) : []),
    [sleeves, rows, at, band.place],
  );
  return (
    <g className="trim-band" pointerEvents="none">
      {drawn.map((sl, i) => (
        <BandStrip key={i} clip={`bandclip${uid}${i}`} outline={sl.outline} rows={sl.rows} />
      ))}
    </g>
  );
}

/** Each row of a band at its height above the hem, from its lower edge up, with `mid` the middle of the row. */
export function bandRows(band: TrimBand): { kind: 'stitch' | 'open'; cm: number; mid: number }[] {
  let up = band.above;
  return BAND_ROWS[band.kind].rows.map((r) => {
    const mid = up + r.cm / 2;
    up += r.cm;
    return { ...r, mid };
  });
}

/** One band on one sleeve: each row a stroke along its line `d`, cut to the sleeve's `outline`. Shared by Front and the
 *  flats (FlatBands.tsx). */
export function BandStrip({ clip, outline, rows }: { clip: string; outline: string; rows: { kind: 'stitch' | 'open'; cm: number; d: string }[] }) {
  return (
    <g clipPath={`url(#${clip})`}>
      <defs>
        <clipPath id={clip}>
          <path d={outline} />
        </clipPath>
      </defs>
      {rows.map((r, j) =>
        // Each row of stitches is a white line with a fine shadow edge on both sides, so it shows on a white cloth: at
        // this size single stitches are under a pixel and blur to grey (only a shadow below was under a pixel on a phone).
        // The open strip between them is a pale wash, lighter than the cloth as the drawn threads let the light through:
        // drawn dark, the band read as a grey stripe on white linen, and left as the cloth, at phone size the band read
        // as two fine pale lines rather than one band (the From above film's recordings, Dec 6).
        r.kind === 'open' ? (
          <g key={j}>
            <path d={r.d} fill="none" stroke="rgb(253, 252, 248)" strokeOpacity={0.55} strokeWidth={r.cm} />
            {/* The drawn threads: fine bars across the strip, in the shadow's colour, the gaps between them where the light
                comes through. On white linen the pale wash alone had nothing to show against, and enlarged on a phone the
                band still read as two fine lines (the From above film, 360 wide, Dec 6). Thin and well apart, so the strip
                reads as open work, not the grey stripe a solid fill made. */}
            <path d={r.d} fill="none" stroke="rgb(70, 62, 52)" strokeOpacity={0.4} strokeWidth={r.cm * 0.9} strokeDasharray="0.07 0.2" />
          </g>
        ) : (
          <g key={j}>
            <path d={r.d} fill="none" stroke="rgb(70, 62, 52)" strokeOpacity={0.45} strokeWidth={r.cm * 0.8 + 0.3} transform="translate(0 0.1)" />
            <path d={r.d} fill="none" stroke="rgb(253, 252, 248)" strokeWidth={r.cm * 0.8} />
          </g>
        ),
      )}
    </g>
  );
}

/** A line across the sleeve `up` cm above its hem, following the hem, across the hem's own width only (the clip
 *  trims it to the sleeve). Past the hem's ends a sleeve whose head stands out wider than its hem (a puff, a full
 *  elbow sleeve) has only its head below the line, and read there the band ran up the sleeve's top (the FG walk at
 *  1366, Dec 6). */
function along(outline: P[], up: number): P[] {
  const hem = hemOf(outline);
  const { x0, x1 } = hemSpan(outline);
  const pts = Array.from({ length: 25 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 24;
    return { x, y: hem(x) };
  });
  // Laid along a smooth curve through the hem, not the hem read point by point: where an elbow sleeve's hem turns up
  // into its underseam, the read point jumped up and the band's top row bent up in a hook at the sleeve's inner edge
  // (360 enlarged, Dec 6). A band of embroidery is a straight strip of cloth: it bends with the hem, never in a kink.
  // Fitted to the hem's middle only: its ends, where it turns into the sleeve's sides, would bow the curve.
  const fit = smooth(pts.slice(4, -4));
  return pts.map((q) => ({ x: q.x, y: fit(q.x) - up }));
}

/** The least-squares curve y = a + bx + cx² through the points: the hem's gentle curve without its kinks. */
function smooth(pts: P[]): (x: number) => number {
  const n = pts.length;
  const mx = pts.reduce((s, q) => s + q.x, 0) / n;
  let s2 = 0, s3 = 0, s4 = 0, sy = 0, sxy = 0, sx2y = 0;
  for (const q of pts) {
    const x = q.x - mx;
    s2 += x * x;
    s3 += x * x * x;
    s4 += x * x * x * x;
    sy += q.y;
    sxy += x * q.y;
    sx2y += x * x * q.y;
  }
  // Normal equations for a, b, c with the x's centred (so the sum of x is 0).
  const m = [
    [n, 0, s2, sy],
    [0, s2, s3, sxy],
    [s2, s3, s4, sx2y],
  ];
  for (let i = 0; i < 3; i++) {
    const piv = m[i][i];
    if (Math.abs(piv) < 1e-9) return () => sy / n;
    for (let j = 0; j < 3; j++) {
      if (j === i) continue;
      const f = m[j][i] / piv;
      for (let k = i; k < 4; k++) m[j][k] -= f * m[i][k];
    }
  }
  const [a, b, c] = [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
  return (x) => a + b * (x - mx) + c * (x - mx) * (x - mx);
}

/** How far across the sleeve its hem runs: the outline's points near its lowest. Not past them: a cm past, the line
 *  met the sleeve's underarm edge and left a short white stub standing up beside the body (390 check, Dec 6). */
function hemSpan(outline: P[]): { x0: number; x1: number } {
  const lowY = Math.max(...outline.map((q) => q.y));
  const xs = outline.filter((q) => q.y > lowY - 1.5).map((q) => q.x);
  return { x0: Math.min(...xs), x1: Math.max(...xs) };
}

/** The sleeve's hem as worn: its lowest point at each x, along the outline's lower edge. */
const hemOf = (outline: P[]) => hemLine(outline, 1.5);
