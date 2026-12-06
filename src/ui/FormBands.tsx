// A trim band on the Front view (trimBands.ts): drawn across each sleeve as it hangs on the form, at its height above
// the sleeve's hem, following the hem's curve and cut to the sleeve's outline. Each row of the band is a stroke along
// the curve as wide as the row is deep: a row of stitches is that stroke broken into close bars, the open strip between
// them a soft dark stroke crossed by its bundles of threads. The same rows as All round's picture (bandTile.ts); at the
// Front drawing's size a photo's stitches would not show, so the band is always drawn here.
import { useId, useMemo } from 'react';
import type { P } from '../engine/geometry';
import { BAND_ROWS, type TrimBand, hemLine } from '../engine/trimBands';

/** The band across each sleeve. `sleeves` are the sleeves as worn, in the form's cm; `at` draws a line of them. */
export function FormBands({ band, sleeves, at }: { band: TrimBand; sleeves: P[][]; at: (pts: P[]) => string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rows = useMemo(() => {
    let up = band.above;
    return BAND_ROWS[band.kind].rows.map((r) => {
      const mid = up + r.cm / 2;
      up += r.cm;
      return { ...r, mid };
    });
  }, [band]);
  const drawn = useMemo(
    () => (band.place === 'sleeve' ? sleeves.map((s) => ({ outline: `${at(s)} Z`, rows: rows.map((r) => ({ ...r, d: at(along(s, r.mid)) })) })) : []),
    [sleeves, rows, at, band.place],
  );
  return (
    <g className="trim-band" pointerEvents="none">
      {drawn.map((sl, i) => (
        <g key={i} clipPath={`url(#bandclip${uid}${i})`}>
          <defs>
            <clipPath id={`bandclip${uid}${i}`}>
              <path d={sl.outline} />
            </clipPath>
          </defs>
          {sl.rows.map((r, j) =>
            r.kind === 'open' ? (
              <g key={j}>
                <path d={r.d} fill="none" stroke="rgb(40, 34, 28)" strokeOpacity={0.5} strokeWidth={r.cm} />
                <path d={r.d} fill="none" stroke="rgb(236, 230, 216)" strokeOpacity={0.7} strokeWidth={r.cm} strokeDasharray="0.04 0.21" />
              </g>
            ) : (
              <g key={j}>
                <path d={r.d} fill="none" stroke="rgb(252, 251, 246)" strokeWidth={r.cm} strokeDasharray="0.16 0.09" />
                <path d={r.d} fill="none" stroke="rgb(150, 140, 125)" strokeOpacity={0.35} strokeWidth={r.cm} strokeDasharray="0.02 0.23" strokeDashoffset={-0.16} />
              </g>
            ),
          )}
        </g>
      ))}
    </g>
  );
}

/** A line across the sleeve `up` cm above its hem, following the hem, a little past each side (the clip trims it). */
function along(outline: P[], up: number): P[] {
  const hem = hemOf(outline);
  const xs = outline.map((q) => q.x);
  const x0 = Math.min(...xs) - 1;
  const x1 = Math.max(...xs) + 1;
  return Array.from({ length: 25 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 24;
    return { x, y: hem(x) - up };
  });
}

/** The sleeve's hem as worn: its lowest point at each x, along the outline's lower edge. */
const hemOf = (outline: P[]) => hemLine(outline, 1.5);
