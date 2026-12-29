import { ReactNode, useId } from 'react';
import type { P } from '../engine/geometry';
import type { Piece } from '../engine/piece';
import type { Lay } from '../engine/layplan';
import { type StepPicture, isDart, zipEndOf } from '../engine/stepPictures';
import { DIAGRAMS } from '../engine/diagrams';
import { DiagramKey, StepDiagram } from './StepDiagram';

// A sewing step's picture (Cat's C, Nov 21), on its own so Print can show one without loading the whole of Sewing mode.

const W = 160;
const H = 100;

interface Placed {
  pc: Piece;
  /** Added to the piece's own cm to put it in its place along the row. */
  dx: number;
  dy: number;
  /** Where it starts along the row, and its size, in cm. */
  x: number;
  w: number;
  h: number;
}

/** The pieces laid side by side, tops level, a little apart, in their own cm. */
function arrange(shown: Piece[]): Placed[] {
  const gap = 8;
  let x = 0;
  return shown.map((pc) => {
    const pts = pc.outline.points(12);
    const xs = pts.map((q) => q.x);
    const ys = pts.map((q) => q.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const at = { pc, dx: x - x0, dy: -y0, x, w: x1 - x0, h: y1 - y0 };
    x += x1 - x0 + gap;
    return at;
  });
}

/** A line of machine stitches along `d`, sewn in from its start as you watch: the stitches show through a line that
 *  draws itself, so they read as stitching, not as the piece's own edge. */
function Stitch({ d, delay, fine }: { d: string; delay: number; fine?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <g>
      <mask id={`sew${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
        <path d={d} className="sp-sew sp-reveal" pathLength={1} style={{ animationDelay: `${delay}s` }} />
      </mask>
      <path d={d} className={fine ? 'sp-seam fine' : 'sp-seam'} />
      <path d={d} className={fine ? 'sp-stitch fine' : 'sp-stitch'} mask={`url(#sew${id})`} />
    </g>
  );
}

const line = (pts: P[]) => pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(2)},${q.y.toFixed(2)}`).join('');

/** The runs of an outline whose edges carry one of `tags`, as separate lines. */
function runs(pc: Piece, tags: string[]): P[][] {
  const { pts, tags: t } = pc.outline.taggedPoints(16);
  const out: P[][] = [];
  let cur: P[] | undefined;
  t.forEach((tag, i) => {
    if (tags.includes(tag)) {
      if (!cur) {
        cur = [pts[i]];
        out.push(cur);
      }
      cur.push(pts[i + 1] ?? pts[0]);
    } else cur = undefined;
  });
  return out;
}

/** The runs to stitch on a piece. With `part`, its centre back runs are cut at the zip's end: their top part for the
 *  zip, the rest for the seam below it. The top is the outline's highest point, however a piece's edges are tagged. */
function sewnRuns(pc: Piece, tags: string[], part: 'zip' | 'below' | undefined): P[][] {
  const end = zipEndOf(pc);
  if (!part || end === undefined || !tags.includes('centre')) return runs(pc, tags);
  const top = Math.min(...pc.outline.points().map((q) => q.y));
  const above = (q: P) => Math.abs(q.y - top) <= Math.abs(end - top);
  const keep = (q: P) => (part === 'zip' ? above(q) : !above(q));
  // A straight centre back is one segment from hem to neck, so the cut falls between its points: split it there.
  const clip = (r: P[]) =>
    r.flatMap((q, i) => {
      const prev = r[i - 1];
      if (!prev || keep(prev) === keep(q) || prev.y === q.y) return keep(q) ? [q] : [];
      const t = (end - prev.y) / (q.y - prev.y);
      const at = { x: prev.x + (q.x - prev.x) * t, y: end };
      return keep(q) ? [at, q] : [at];
    });
  const cut = runs(pc, ['centre']).map(clip);
  return [...runs(pc, tags.filter((t) => t !== 'centre')), ...cut].filter((r) => r.length > 1);
}

/** FOLD written along a cut-on-the-fold edge, just inside the piece and turned to read along it. The key said
 *  "dashed edge: cut on the fold" while the close-ups' key said "black dashes: machine stitching", and the two keys
 *  read as one disagreeing with the other (EN walk, Nov 28). */
function FoldWord({ ends: [a, b], centre }: { ends: P[]; centre: P }) {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  if (deg <= -90) deg += 180;
  // A step of 2.2 along the edge's normal, toward the piece's middle.
  const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  const side = (centre.x - mid.x) * n.x + (centre.y - mid.y) * n.y >= 0 ? 1 : -1;
  const at = { x: mid.x + n.x * 2.2 * side, y: mid.y + n.y * 2.2 * side };
  return (
    <text x={at.x} y={at.y} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${deg.toFixed(1)} ${at.x.toFixed(2)} ${at.y.toFixed(2)})`}>
      FOLD
    </text>
  );
}

/** One step's picture, ink on chalk. `still` draws it finished, for the small pictures along the foot. */
export function SewPicture({ picture, pieces, lays, flat, label, still }: { picture: StepPicture; pieces: Piece[]; lays: Lay[]; flat: ReactNode; label?: string; still?: boolean }) {
  const cls = still ? 'sewpic still' : 'sewpic';
  // A pattern with no flat drawing (one read from a file) shows its pieces instead.
  if (picture.kind === 'flat' && !flat) picture = { kind: 'sew', pieces: pieces.map((_, i) => i), edges: [], darts: false };
  if (picture.kind === 'diagram') return <div className={`${cls} sewpic-diagram`}><StepDiagram id={picture.id} />{!still && <DiagramKey dgs={[DIAGRAMS[picture.id]]} />}</div>;
  if (picture.kind === 'flat') return <div className={`${cls} sewpic-flat`}>{flat}</div>;
  if (picture.kind === 'prep')
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className={cls} role="img" aria-label={label ?? 'Fabric straightened on the grain'}>
        <rect x="8" y="18" width="144" height="64" className="sp-cloth" />
        <path d="M8 18H152M8 82H152" className="sp-selvedge" />
        <text x="10" y="13">SELVEDGE</text>
        <text x="10" y="92">SELVEDGE</text>
        <path d="M30 18V82" className="sp-sew" pathLength={1} />
        <text x="34" y="51">PULL A THREAD</text>
        <path d="M140 30l8-6m0 0h-3.5m3.5 0v3.5M140 70l8 6m0 0h-3.5m3.5 0v-3.5" className="sp-edge sp-come" />
        <text x="138" y="52" textAnchor="end">ON THE BIAS</text>
      </svg>
    );
  if (picture.kind === 'print')
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className={cls} role="img" aria-label={label ?? 'The 10 cm test square, measured with a ruler'}>
        <rect x="48" y="6" width="64" height="88" className="sp-paper" />
        <path d="M52 6V94M48 10H112" className="sp-ghost" />
        <rect x="62" y="28" width="36" height="36" className="sp-edge" />
        <text x="80" y="48" textAnchor="middle">10 CM</text>
        <g className="sp-come">
          <rect x="58" y="70" width="44" height="7" className="sp-ruler" />
          {Array.from({ length: 21 }, (_, i) => (
            <path key={i} d={`M${62 + (i * 36) / 20} 70v${i % 10 ? 1.8 : 3.4}`} className="sp-tick" />
          ))}
        </g>
      </svg>
    );
  if (picture.kind === 'cut') {
    // The layout these pieces are cut from: the fabric's, or the lining's for the lining.
    const names = picture.names;
    const lay = [...lays].sort((a, b) => b.placements.filter((pl) => names.includes(pl.name)).length - a.placements.filter((pl) => names.includes(pl.name)).length)[0];
    if (!lay) return <div className={`${cls} sewpic-flat`}>{flat}</div>;
    // The layout as on Print, turned so the fabric runs across: the fold along the top.
    const L = lay.length + 4;
    // Single layer: the folded layout opened out about its fold, each piece cut once on each side of it.
    const open = picture.single && lay.folded;
    const A = open ? lay.across * 2 : lay.across;
    const s = Math.min((W - 8) / L, (H - 16) / A);
    const ox = (W - L * s) / 2;
    const oy = 9;
    const pts = (ps: P[], flip = false) => ps.map((q) => ({ x: ox + (q.y + 2) * s, y: oy + (open ? lay.across + (flip ? -q.x : q.x) : q.x) * s }));
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className={cls} role="img" aria-label={label ?? 'Cutting layout'}>
        <rect x={ox} y={oy} width={L * s} height={A * s} className="sp-fabric" />
        {!open && <path d={`M${ox} ${oy}H${ox + L * s}`} className="sp-ghost" />}
        <text x={ox} y={oy - 2.5}>{open ? 'SELVEDGE, SINGLE LAYER' : lay.folded ? 'FOLD' : 'SELVEDGE'}</text>
        <text x={ox} y={oy + A * s + 5}>{open ? 'SELVEDGE' : 'SELVEDGES'}</text>
        {(open ? [false, true] : [false]).flatMap((flip) =>
          lay.placements.map((pl, i) => {
            const on = picture.names.includes(pl.name);
            const d = line(pts(pl.pts, flip)) + 'Z';
            return (
              <g key={`${flip}${i}`}>
                <path d={d} className={on ? 'sp-cloth' : 'sp-faint'} />
                {on && <path d={d} className="sp-sew" pathLength={1} style={{ animationDelay: `${(i % 4) * 0.25}s` }} />}
              </g>
            );
          }),
        )}
      </svg>
    );
  }
  // Sewing: the pieces in play, side by side, the edges being sewn drawn in.
  const shown = picture.pieces.map((i) => pieces[i]).slice(0, 5);
  const placed = arrange(shown);
  const tall = Math.max(...placed.map((a) => a.h), 1);
  const wide = Math.max(...placed.map((a) => a.x + a.w), 1);
  // Each piece's name under it, without the word they all share ("BODICE"), a word a line: four princess panels side by
  // side ran their names into each other (EJ walk, Nov 27).
  const words = shown.map((pc) => pc.name.toUpperCase().split(' '));
  const shared = words.length > 1 && words.every((w) => w.length > 1 && w[0] === words[0][0]) ? 1 : 0;
  const names = words.map((w) => (w.length - shared > 1 && placed.length > 2 ? w.slice(shared) : [w.slice(shared).join(' ')]));
  // Each extra line of a name takes its room from the drawing, so the names sit below the pieces, not over their hems.
  const extra = (Math.max(...names.map((n) => n.length), 1) - 1) * 4.2;
  const s = Math.min((W - 16) / wide, (H - 14 - extra) / tall);
  const ox = (W - wide * s) / 2;
  const oy = (H - extra - tall * s) / 2;
  const to = (a: Placed) => (ps: P[]) => ps.map((q) => ({ x: ox + (q.x + a.dx) * s, y: oy + (q.y + a.dy) * s }));
  // A key for the two lines a first-time reader can't name (cold read, Nov 27), left off the small pictures along the foot.
  // The thick line only where something is sewn: interfacing, pressing and marking steps draw none.
  const sewn = picture.darts ? shown.some((pc) => pc.lines.some(isDart)) : false;
  const stitched = sewn || shown.some((pc, k) => picture.around?.includes(picture.pieces[k]) || runs(pc, picture.edgesOn?.[picture.pieces[k]] ?? picture.edges).length > 0);
  // Worded for what the step does there and for the stitches drawn beside the line, and the fold as an edge, so it
  // can't be read against the close-ups' 'black dashes: machine stitching' (EL cold read, Nov 27).
  // The step's own lines, each kind keyed in the words the step uses.
  const drawn = picture.lines?.filter((ln) => picture.pieces.indexOf(ln.piece) >= 0 && picture.pieces.indexOf(ln.piece) < shown.length) ?? [];
  const has = (as: string) => drawn.some((ln) => ln.as === as);
  const key = still
    ? []
    : [
        ...(stitched ? [picture.neaten ? 'Thick line and stitches: where this step neatens' : 'Thick line and stitches: where this step sews'] : []),
        ...(has('fold') ? ['Solid line: fold here'] : []),
        ...(has('place') ? ['Fine dots: bring the fold to here'] : []),
        ...(has('stitch') ? ['Thick line and stitches: stitch down here'] : []),
        ...(has('press') ? ['Solid line: press the crease here'] : []),
      ];
  const pic = (
    <svg viewBox={`0 0 ${W} ${H}`} className={cls} role="img" aria-label={label ?? 'The pieces for this step'}>
      {placed.map((a, k) => {
        const f = to(a);
        const outline = line(f(a.pc.outline.points(16))) + 'Z';
        const fold = a.pc.fold ? line(f(a.pc.fold)) : undefined;
        return (
          <g key={k}>
            <path d={outline} className="sp-cloth" />
            {fold && <path d={fold} className="sp-ghost" />}
            {a.pc.fold && <FoldWord ends={f(a.pc.fold)} centre={{ x: ox + (a.x + a.w / 2) * s, y: oy + (a.h / 2) * s }} />}
            {!picture.darts && !picture.lines && a.pc.lines.map((ln, j) => <path key={j} d={line(f(ln.points(8)))} className="sp-mark" />)}
            {picture.darts && a.pc.lines.map((ln, j) => (isDart(ln) ? <Stitch key={j} d={line(f(ln.points(8)))} delay={j * 0.2} fine /> : <path key={j} d={line(f(ln.points(8)))} className="sp-mark" />))}
            {picture.around?.includes(picture.pieces[k]) && <Stitch d={outline} delay={k * 0.3} />}
            {sewnRuns(a.pc, picture.edgesOn?.[picture.pieces[k]] ?? picture.edges, picture.part).map((r, j) => (
              <Stitch key={j} d={line(f(r))} delay={k * 0.3} />
            ))}
            {drawn
              .filter((ln) => ln.piece === picture.pieces[k])
              .map((ln, j) => (ln.as === 'stitch' ? <Stitch key={`l${j}`} d={line(f(ln.pts))} delay={0.6} /> : <path key={`l${j}`} d={line(f(ln.pts))} className={ln.as === 'place' ? 'sp-dot' : 'sp-edge'} />))}
            <text x={ox + (a.x + a.w / 2) * s} y={Math.min(H - 1.5 - (names[k].length - 1) * 4.2, oy + a.h * s + 5)} textAnchor="middle">
              {names[k].map((w, j) => (
                <tspan key={j} x={ox + (a.x + a.w / 2) * s} dy={j ? 4.2 : 0}>
                  {w}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
  if (!key.length) return pic;
  // Drawing and key in one column that shrinks the drawing, so on a short laptop screen the key isn't cut off below it.
  return (
    <div className="sewpic-keyed">
      {pic}
      <ul className="dg-key">
        {key.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}
