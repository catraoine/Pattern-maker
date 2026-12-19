import { useMemo } from 'react';
import { buildBody } from '../engine/body3d';
import type { MeasurementValues } from '../measurements';

/** The person's own form, front on, drawn from their numbers in the app's fine contour lines: on Your form with the
 *  padding bands on it, and on measuring's check as the shape the numbers make (Dec 18). */
export function BodyContour({ values, bands = [], label }: { values: MeasurementValues; bands?: { h: number; label: string }[]; label: string }) {
  const body = useMemo(() => buildBody(values), [values]);
  const top = body.rings[0].h, bottom = body.rings[body.rings.length - 1].h;
  const widest = Math.max(...body.rings.map((r) => r.half));
  const H = 300, s = H / (top - bottom), cx = widest * s + 4;
  // Room on the right for the band labels, when there are any.
  const W = cx + widest * s + (bands.length ? 104 : 4);
  const Y = (h: number) => 10 + (top - h) * s;
  const lines = 11;
  const paths = Array.from({ length: lines }, (_, k) => {
    const f = -1 + (2 * k) / (lines - 1);
    return {
      f,
      d: body.rings.map((r, i) => `${i ? 'L' : 'M'}${(cx + f * r.half * s).toFixed(1)},${Y(r.h).toFixed(1)}`).join(''),
    };
  });
  const halfAt = (h: number) => {
    const r = body.rings.reduce((a, b) => (Math.abs(b.h - h) < Math.abs(a.h - h) ? b : a));
    return r.half * s;
  };
  return (
    <svg viewBox={`0 0 ${W} ${H + 40}`} role="img" aria-label={label}>
      {paths.map(({ f, d }) => (
        <path key={f} d={d} fill="none" style={{ stroke: 'var(--gild)' }} strokeOpacity={0.35 + 0.65 * (1 - Math.abs(f))} strokeWidth={0.9 * (1 - 0.35 * Math.abs(f))} />
      ))}
      <line x1={cx} x2={cx} y1={Y(bottom)} y2={Y(bottom) + 26} style={{ stroke: 'var(--guide)' }} strokeWidth={1.2} />
      {bands.map((b) => (
        <g key={b.label}>
          <line x1={cx - halfAt(b.h)} x2={cx + halfAt(b.h)} y1={Y(b.h)} y2={Y(b.h)} style={{ stroke: 'var(--gild)' }} strokeWidth={1.4 * 1.3} />
          <text x={cx + widest * s + 10} y={Y(b.h) + 3} fontSize="9" style={{ fill: 'var(--muted)', fontFamily: 'var(--mono)', letterSpacing: '0.12em' }}>
            {b.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
