import { useContext, type CSSProperties } from 'react';
import { DIAGRAMS, keyFor, type Diagram, type DiagramId } from '../engine/diagrams';
import { STITCH, shadeOf, sideFills } from '../engine/diagramColour';
import { DiagramColour } from './diagramColourContext';

/** How far the small capitals reach: 1.6 units high in the mono face, about 0.65 of that wide a capital, plus their 0.08em
 *  spacing (05-print-and-tools.css .dg-note). */
const NOTE_H = 1.6;
const letter = NOTE_H * 0.65 + NOTE_H * 0.08;
/** Room kept round the drawing, so no label touches the window's edge (tools walk, Dec 29). */
const MARGIN = 1.5;

/** The window round what is actually drawn, words included, across a whole set of drawings so each keeps one scale as
 *  you step through them. The drawings sat in a fixed 40 by 24 box with empty room round them, so on a phone the cloth
 *  filled a third of its window and its labels were 6 to 8 px high (tools walk, Dec 29); and a label could run past the
 *  box's edge. */
function boxOf(dgs: Diagram[]): [number, number, number, number] {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const dg of dgs) {
    for (const pt of dg.parts)
      for (const q of pt.pts) {
        xs.push(q.x);
        ys.push(q.y);
      }
    for (const n of dg.notes ?? []) {
      const w = n.text.length * letter;
      const x0 = n.end ? n.at.x - w : n.mid ? n.at.x - w / 2 : n.at.x;
      xs.push(x0, x0 + w);
      ys.push(n.at.y - NOTE_H, n.at.y + NOTE_H * 0.3);
    }
  }
  if (!xs.length) return [-1, -1, (dgs[0]?.w ?? 40) + 2, (dgs[0]?.h ?? 24) + 2];
  const [x0, y0] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN];
  return [x0, y0, Math.max(...xs) + MARGIN - x0, Math.max(...ys) + MARGIN - y0];
}

/** A sewing step's small drawing, in fine champagne lines: one of the step diagrams by name, or a close-up drawing.
 *  `set`: the drawings it is shown among, for one scale across them. */
export function StepDiagram(props: ({ id: DiagramId } | { dg: Diagram }) & { set?: Diagram[] }) {
  const dg = 'dg' in props ? props.dg : DIAGRAMS[props.id];
  const box = boxOf(props.set ?? [dg]);
  const fills = sideFills(useContext(DiagramColour));
  const style = {
    '--dg-right': fills.right,
    '--dg-wrong': fills.wrong,
    '--dg-lining': fills.lining,
    '--dg-right-fold': shadeOf(fills.right),
    '--dg-wrong-fold': shadeOf(fills.wrong),
    '--dg-lining-fold': shadeOf(fills.lining),
    '--dg-stitch': STITCH,
  } as CSSProperties;
  return (
    <svg viewBox={box.map((v) => v.toFixed(2)).join(' ')} className="stepdg" role="img" aria-label={dg.caption} style={style}>
      {dg.parts.map((pt, i) => (
        <path key={i} d={pt.pts.map((q, j) => `${j ? 'L' : 'M'}${q.x.toFixed(2)},${q.y.toFixed(2)}`).join('') + (pt.closed ? 'Z' : '')} className={pt.side ? `dg-${pt.kind} dg-side-${pt.side}` : `dg-${pt.kind}`} />
      ))}
      {dg.notes?.map((n, i) => (
        <text key={i} x={n.at.x} y={n.at.y} textAnchor={n.end ? 'end' : n.mid ? 'middle' : 'start'} className="dg-note">
          {n.text}
        </text>
      ))}
    </svg>
  );
}

/** A one-line key under a drawing, or above a list of them, for the dashed, grey, dotted and shaded lines. With `now`,
 *  the key is for all of `dgs` but shows only the entries `now` uses: the rest keep their room, so the drawing above
 *  keeps its size as Sewing mode moves through a step, and no entry names a line that isn't drawn (EL cold read). */
export function DiagramKey({ dgs, now }: { dgs: Diagram[]; now?: Diagram }) {
  const key = keyFor(...dgs);
  if (!key.length) return null;
  const shown = now ? keyFor(now) : key;
  // Always in the same order, so the key wraps the same way, and keeps one height, on every drawing of the step.
  return (
    <ul className="dg-key">
      {key.map((t) => (
        <li key={t} className={shown.includes(t) ? undefined : 'off'} aria-hidden={shown.includes(t) ? undefined : true}>
          {t}
        </li>
      ))}
    </ul>
  );
}
