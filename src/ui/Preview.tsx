import { CSSProperties, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { P } from '../engine/geometry';
import { DraftStep, Sheet, textWidth } from '../engine/export';
import { ExampleTag, GarmentPick } from './GarmentSwitch';
import { PatternReveal } from './PatternReveal';

const STEPS: DraftStep[] = ['outline', 'darts', 'grain', 'allowance', 'labels'];
const STEP_MS = 1100;

/** Whether the pattern is drafting itself now, and whether it is held: Draft it turns into Pause while it plays, and
 *  into Play while held (Cat, Nov 30: "This should switch to a pause option while playing"). One at a time, so one
 *  store for the page. */
type DraftPlay = { on: boolean; paused: boolean };
let playState: DraftPlay = { on: false, paused: false };
const listeners = new Set<() => void>();
export const draftPlay = {
  get: () => playState,
  set(p: Partial<DraftPlay>) {
    playState = { ...playState, ...p };
    listeners.forEach((f) => f());
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  },
};
export const useDraftPlay = () => useSyncExternalStore(draftPlay.subscribe, draftPlay.get);

function caption(step: DraftStep, name: string, sheet: Sheet, piece: number): string {
  const has = (text: string) => sheet.prims.some((pr) => pr.piece === piece && pr.kind === 'text' && pr.text === text);
  return {
    outline: `Drafting the ${name.toLowerCase().replace('skirt ', '')}`,
    darts: 'Taking in darts',
    grain: has('PLACE ON FOLD') ? 'Grain and fold' : 'Marking the grain',
    allowance: 'Adding seam allowance',
    labels: 'Notches and labels',
  }[step];
}

/** The order the pattern is drawn in: each piece step by step, skipping steps a piece doesn't have. */
function timeline(sheet: Sheet) {
  const pieces = [...new Set(sheet.prims.map((pr) => pr.piece).filter((v): v is number => v !== undefined))];
  const out: { piece: number; step: DraftStep }[] = [];
  for (const piece of pieces) {
    for (const step of STEPS) if (sheet.prims.some((pr) => pr.piece === piece && pr.step === step)) out.push({ piece, step });
  }
  return out;
}

/** The point a fraction f of the way along a polyline. */
function along(pts: P[], f: number): P {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y));
  let left = f * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] || i === lens.length - 1) {
      const t = lens[i] ? Math.min(1, left / lens[i]) : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
    }
    left -= lens[i];
  }
  return pts[0];
}

/** A drafting pencil, its point at the origin, leaning back like a hand holding it. */
function Pencil({ at, size }: { at: P; size: number }) {
  const w = 0.11;
  return (
    <g className="pencil" transform={`translate(${at.x} ${at.y}) rotate(-35) scale(${size})`} aria-hidden="true">
      <polygon points="0,0 -0.045,-0.16 0.045,-0.16" className="pencil-lead" />
      <polygon points="-0.045,-0.16 0.045,-0.16 0.055,-0.22 -0.055,-0.22" className="pencil-wood" />
      <rect x={-w / 2} y={-1} width={w} height={0.78} className="pencil-body" />
    </g>
  );
}

/** A label's two ends along its line, and a size's height above it: where its words reach on the sheet. */
function textEnds(pr: Extract<Sheet['prims'][number], { kind: 'text' }>): P[] {
  const w = textWidth(pr.text, pr.size, pr.tracking ?? 0);
  const [from, to] = pr.anchor === 'middle' ? [-w / 2, w / 2] : [0, w];
  const r = ((pr.rotate ?? 0) * Math.PI) / 180;
  const along = (d: number, up: number) => ({ x: pr.at.x + d * Math.cos(r) + up * Math.sin(r), y: pr.at.y + d * Math.sin(r) - up * Math.cos(r) });
  return [along(from, 0), along(to, 0), along(from, pr.size), along(to, pr.size)];
}

/** The pieces' extent on a sheet, with a 1 cm border: everything drawn for a piece, its labels included. */
function piecesBox(sheet: Sheet): { x: number; y: number; w: number; h: number } | undefined {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pr of sheet.prims) {
    if (pr.piece === undefined) continue;
    for (const q of pr.kind === 'poly' ? pr.pts : textEnds(pr)) {
      x0 = Math.min(x0, q.x);
      y0 = Math.min(y0, q.y);
      x1 = Math.max(x1, q.x);
      y1 = Math.max(y1, q.y);
    }
  }
  if (x0 > x1) return undefined;
  return { x: x0 - 1, y: y0 - 1, w: x1 - x0 + 2, h: y1 - y0 + 2 };
}

/** Each piece's extent on a sheet, labels included, by piece number. */
function eachPieceBox(sheet: Sheet): Map<number, { x: number; y: number; w: number; h: number }> {
  const out = new Map<number, { x0: number; y0: number; x1: number; y1: number }>();
  for (const pr of sheet.prims) {
    if (pr.piece === undefined) continue;
    const b = out.get(pr.piece) ?? { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const q of pr.kind === 'poly' ? pr.pts : textEnds(pr)) {
      b.x0 = Math.min(b.x0, q.x);
      b.y0 = Math.min(b.y0, q.y);
      b.x1 = Math.max(b.x1, q.x);
      b.y1 = Math.max(b.y1, q.y);
    }
    out.set(pr.piece, b);
  }
  return new Map([...out].map(([k, b]) => [k, { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }]));
}

const PIECE_GAP = 3; // cm between pieces on screen

/**
 * The pieces in the rows that show them biggest in a window of this shape (width over height): in a row on a wide
 * computer window, one above the other in a tall phone window (clarity review C1 and C7, Nov 22: on a phone the
 * enlarged pieces used 41% of the window, on a computer they sat in its middle third). Each piece's move, and the
 * drawing's size.
 */
function fitPieces(boxes: Map<number, { x: number; y: number; w: number; h: number }>, aspect: number) {
  // Tallest first, so each row's pieces are of a height, filled to a row width; every row width that changes the rows
  // is tried, and the one that draws the pieces biggest in the window wins.
  const ids = [...boxes.keys()].sort((a, b) => boxes.get(b)!.h - boxes.get(a)!.h);
  const widths = new Set<number>();
  let run = -PIECE_GAP;
  for (const id of [...ids].sort((a, b) => boxes.get(b)!.w - boxes.get(a)!.w)) widths.add((run += boxes.get(id)!.w + PIECE_GAP));
  for (const id of ids) widths.add(boxes.get(id)!.w);
  const widest = Math.max(...ids.map((id) => boxes.get(id)!.w));
  let best: { move: Map<number, P>; w: number; h: number; scale: number } | undefined;
  for (const target of widths) {
    if (target < widest - 0.01) continue;
    const move = new Map<number, P>();
    let [x, y, rowH, w] = [0, 0, 0, 0];
    for (const id of ids) {
      const b = boxes.get(id)!;
      if (x > 0 && x + b.w > target + 0.01) {
        y += rowH + PIECE_GAP;
        [x, rowH] = [0, 0];
      }
      move.set(id, { x: x - b.x, y: y - b.y });
      x += b.w + PIECE_GAP;
      rowH = Math.max(rowH, b.h);
      w = Math.max(w, x - PIECE_GAP);
    }
    const h = y + rowH;
    const scale = Math.min(aspect / w, 1 / h);
    if (!best || scale > best.scale * 1.001) best = { move, w, h, scale };
  }
  return best;
}

/**
 * The real pattern pieces, drawn from the same sheet the PDF is printed from. Each time `play` changes
 * (from 0), the pattern draws itself step by step, the way it is drafted, with a caption for each step.
 */
export function PatternPreview({ sheet, label, play = 0, names = [], paper = false }: { sheet: Sheet; label: string; play?: number; names?: string[]; paper?: boolean }) {
  const pts = (ps: P[]) => ps.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ');
  const steps = useMemo(() => timeline(sheet), [sheet]);
  const [now, setNow] = useState<number>();
  // While it drafts, a pencil follows the longest line of each step.
  const routes = useMemo(
    () =>
      steps.map(({ piece, step }) => {
        const lines = sheet.prims.filter((pr) => pr.kind === 'poly' && pr.piece === piece && pr.step === step);
        const pick = lines.map((pr) => (pr.kind === 'poly' ? (pr.closed ? [...pr.pts, pr.pts[0]] : pr.pts) : [])).sort((a, b) => b.length - a.length)[0];
        return pick && pick.length > 1 ? pick : undefined;
      }),
    [sheet, steps],
  );
  // The pencil's point, and the piece its line is on (that piece's move on screen is the pencil's too).
  const [tip, setTip] = useState<{ at: P; piece: number }>();
  const frame = useRef<number>();

  const { paused } = useDraftPlay();
  const held = useRef(paused);
  held.current = paused;
  useEffect(() => {
    if (!play || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setNow(0);
    draftPlay.set({ on: true, paused: false });
    // One clock that stops while it is held, so the steps, the captions and the pencil all wait together (the lines'
    // own drawing waits too: their animations are paused by the same flag, below).
    let elapsed = 0;
    let before = performance.now();
    let last: { at: P; piece: number } | undefined;
    let shown = 0;
    const end = steps.length * STEP_MS;
    const tick = (t: number) => {
      if (!held.current) elapsed += t - before;
      before = t;
      if (elapsed >= end + 1600) {
        setNow(undefined);
        setTip(undefined);
        draftPlay.set({ on: false, paused: false });
        return;
      }
      const k = Math.min(steps.length, Math.floor(elapsed / STEP_MS));
      if (k !== shown) {
        shown = k;
        setNow(k);
      }
      if (k >= steps.length) setTip(undefined);
      else {
        const route = routes[k];
        if (route) {
          const f = Math.min(1, Math.max(0, (elapsed - k * STEP_MS) / 1000));
          last = { at: along(route, f * f * (3 - 2 * f)), piece: steps[k].piece };
        }
        setTip(last);
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      setTip(undefined);
      draftPlay.set({ on: false, paused: false });
    };
  }, [play, steps, routes]);

  const playing = now !== undefined;
  const at = (pr: Sheet['prims'][number]) => steps.findIndex((s) => s.piece === pr.piece && s.step === pr.step);
  const anim = (pr: Sheet['prims'][number]): { className?: string; style?: CSSProperties } => {
    if (!playing) return {};
    const k = at(pr);
    if (k < 0) return {};
    return { className: pr.kind === 'poly' && pr.style !== 'stitch' ? 'drawn' : 'faded', style: { animationDelay: `${k * STEP_MS}ms` } };
  };
  const current = now !== undefined && now < steps.length ? steps[now] : undefined;
  // On paper (the style screens) the drawing is cropped to the pieces: the print sheet's corner holds the test square
  // and the title card, empty here, and with its margins took a fifth of the box, so the pieces sat small in the middle
  // (Cat's film notes, Nov 18).
  const box = useMemo(() => (paper ? piecesBox(sheet) : undefined), [paper, sheet]);
  // On paper the pieces are laid out again for the window's shape, read from the window itself.
  const holder = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState<number>();
  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return;
    const read = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) setAspect(Math.round((el.clientWidth / el.clientHeight) * 10) / 10);
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [paper]);
  const fit = useMemo(() => (paper && aspect ? fitPieces(eachPieceBox(sheet), aspect) : undefined), [paper, aspect, sheet]);
  const example = !!useContext(ExampleTag);
  // Revealed once per garment (a dress, a coat), not per title: the title carries the length and the fit, and a
  // centimetre more would have played it again.
  const garment = useContext(GarmentPick)?.garment ?? label;
  const fitFor = useCallback((a: number) => fitPieces(eachPieceBox(sheet), a), [sheet]);
  const m = 1;
  const viewBox = fit ? `${-m} ${-m} ${fit.w + 2 * m} ${fit.h + 2 * m}` : box ? `${box.x} ${box.y} ${box.w} ${box.h}` : `0 0 ${sheet.width} ${sheet.height}`;
  const moveOf = (piece?: number) => (fit && piece !== undefined ? fit.move.get(piece) : undefined);
  const tipMove = moveOf(tip?.piece);

  const drawing = (
      <svg key={playing ? `play-${play}` : 'still'} viewBox={viewBox} role="img" aria-label={label} className={playing && paused ? 'preview-svg paused' : 'preview-svg'}>
        {sheet.prims.map((pr, i) => {
          // On paper only the pieces are drawn: the sheet's title card and test square sat beside them, inside the
          // pieces' box, sliced off at its edge (pretend tester EC walk, Nov 22). The PDF still prints them.
          if (box && pr.piece === undefined) return null;
          const a = anim(pr);
          const mv = moveOf(pr.piece);
          const shift = mv ? `translate(${mv.x} ${mv.y})` : undefined;
          if (pr.kind === 'poly') {
            const Tag = pr.closed ? 'polygon' : 'polyline';
            const stroke = pr.style === 'stitch' ? 'var(--muted)' : 'var(--ink)';
            const width = pr.style === 'cut' ? 0.12 : 0.07;
            return (
              <Tag
                key={i}
                points={pts(pr.pts)}
                className={a.className}
                pathLength={a.className === 'drawn' ? 1 : undefined}
                style={{ fill: pr.style === 'cut' && !playing ? 'var(--paper)' : 'none', stroke, ...a.style }}
                strokeWidth={width}
                strokeDasharray={pr.style === 'stitch' ? '0.5 0.3' : undefined}
                strokeLinejoin="round"
                transform={shift}
              />
            );
          }
          return (
            <text
              key={i}
              x={pr.at.x}
              y={pr.at.y}
              fontSize={pr.size}
              textAnchor={pr.anchor}
              className={a.className}
              style={{ fontFamily: 'var(--mono)', fill: 'var(--ink)', ...a.style }}
              transform={[shift, pr.rotate ? `rotate(${pr.rotate} ${pr.at.x} ${pr.at.y})` : undefined].filter(Boolean).join(' ') || undefined}
            >
              {pr.text}
            </text>
          );
        })}
        {/* Sized to the drawing shown: the screen's sheet lays every piece in one row, far wider than the window. */}
        {playing && tip && <Pencil at={tipMove ? { x: tip.at.x + tipMove.x, y: tip.at.y + tipMove.y } : tip.at} size={(fit ? Math.max(fit.w, fit.h) : box ? Math.max(box.w, box.h) : Math.max(sheet.width, sheet.height)) / 9} />}
      </svg>
  );

  return (
    <>
      {paper ? (
        <div className="paper-sheet" ref={holder}>
          {drawing}
          {/* On the style screens only: the first time this garment's pattern is shown, it is revealed (Cat, Dec 2). */}
          <PatternReveal key={garment} sheet={sheet} id={garment} example={example} fitFor={fitFor} />
        </div>
      ) : (
        drawing
      )}
      {playing && (
        <p className="draft-caption" role="status">
          {current ? (
            <>
              <span className="muted">
                {String((now ?? 0) + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
              </span>{' '}
              {caption(current.step, names[current.piece] ?? 'piece', sheet, current.piece)}
            </>
          ) : (
            'Drafted to fit you'
          )}
        </p>
      )}
    </>
  );
}
