// The finished measurements marked on the printed pieces (F5 Marked on the Paper, Cat, 2026-10-28): a
// bullseye at the bust, waist and hip levels of the front piece, with the garment's finished round, the
// body's and the ease between, so the numbers sit where a toile is measured.
import { p } from './geometry';
import type { P } from './geometry';
import { MARK_TEXT, type FinishedMark, type Piece } from './piece';
import type { SpecRow } from './techpack';
import { isWaistRow } from './spec';
import { crossings } from './easeMap';
import { textWidth } from './export';
import { toInches } from '../units';

/** The pieces of the garment's own shell, fronts first: not its facings, linings, sleeves or bands. */
function shells(pieces: Piece[]): Piece[] {
  const own = pieces.filter((pc) => !pc.kind && !pc.fabric && !/back|lining|sleeve|collar|cuff|band|pocket|facing|belt|tie|yoke|strap|godet|tier|flounce/i.test(pc.name));
  return [...own.filter((pc) => /front/i.test(pc.name)), ...own.filter((pc) => !/front/i.test(pc.name))];
}

const balanceY = (pc: Piece, label: string) => pc.balance?.find((b) => b.label === label)?.pts[0].y;

/** The bust point, where the draft names it. */
const apexOf = (pc: Piece): P | undefined => pc.draft?.points.find((d) => /^Bust point/.test(d.note))?.at;

/** The waist seam's middle level, when the piece has one. */
function waistSeam(pc: Piece): number | undefined {
  const { pts, tags } = pc.outline.taggedPoints(8);
  const ys = tags.flatMap((t, i) => (t === 'waist' && pts[i + 1] ? [pts[i].y, pts[i + 1].y] : [])).sort((a, b) => a - b);
  return ys.length ? ys[Math.floor(ys.length / 2)] : undefined;
}

/** How far in from the stitching line a seam's name reaches, in cm. */
const EDGE_WORDS = 1;
/** How far the words keep off the grain arrow's line, in cm. */
const GRAIN_CLEAR = 0.9;
/** How far the words keep off the piece's own label, in cm. */
const LABEL_CLEAR = 1;

/**
 * Where across the piece a mark at level y sits: the middle of the widest stretch that no dart, grain
 * arrow or fold bracket crosses anywhere in the band its words take, so the words keep off the lines.
 */
function across(pc: Piece, y: number, band: [number, number]): { x: number; w: number } | undefined {
  const edge = crossings(pc.outline.points(), y);
  if (edge.length < 2) return undefined;
  // The seam names run just inside each edge: the words keep off them too, or a narrow piece's words ran into its
  // princess seam's name (pretend tester DO walk, Nov 20).
  const [x0, x1] = [edge[0] + EDGE_WORDS, edge[edge.length - 1] - EDGE_WORDS];
  if (x1 <= x0) return undefined;
  const lines = [...pc.lines.map((ln) => ln.points()), ...(pc.grain ? [pc.grain] : [])];
  const cuts: number[] = pc.fold ? [pc.fold[0].x + 3.4] : [];
  for (let k = 0; k <= 6; k++) {
    const yy = y + band[0] + ((band[1] - band[0]) * k) / 6;
    for (const ln of lines) cuts.push(...crossings(ln.length === 2 ? [...ln, ...ln.slice().reverse()] : ln, yy));
    // The grain arrow is drawn with its heads and its word beside it: the words keep a little way off its line, or a
    // waist mark's words that fitted beside it by a hair printed over it (EL walk fix, Nov 27).
    if (pc.grain) for (const x of crossings([...pc.grain, ...pc.grain.slice().reverse()], yy)) cuts.push(x - GRAIN_CLEAR, x + GRAIN_CLEAR);
    // The outline itself narrows or widens across the band.
    const e = crossings(pc.outline.points(), yy);
    if (e.length >= 2) cuts.push(e[0] + EDGE_WORDS, e[e.length - 1] - EDGE_WORDS);
  }
  // The piece's own name and cutting words, and the lines printed under them: the words keep off those too. On a wider
  // side front the waist words, moved up to where they fitted whole, printed over the piece's label (Ice Peplum Top
  // with more room at the bust, Dec 8).
  const taken: [number, number][] = [];
  for (const l of pc.labels) {
    const long = textWidth(l.text, l.size, 0.12) / 2 + LABEL_CLEAR;
    const [hx, hy] = l.rotate ? [l.size * 2 + LABEL_CLEAR, long] : [long, l.size * 2 + LABEL_CLEAR];
    if (y + band[1] > l.at.y - hy && y + band[0] < l.at.y + hy) taken.push([l.at.x - hx, l.at.x + hx]);
  }
  for (const [a, b] of taken) cuts.push(Math.max(x0, a), Math.min(x1, b));
  const xs = [x0, ...cuts.filter((x) => x > x0 && x < x1).sort((u, v) => u - v), x1];
  let best = { w: 0, x: (x0 + x1) / 2 };
  const free = (x: number) => !taken.some(([a, b]) => x > a && x < b);
  for (let i = 0; i + 1 < xs.length; i++) if (xs[i + 1] - xs[i] > best.w && free((xs[i] + xs[i + 1]) / 2)) best = { w: xs[i + 1] - xs[i], x: (xs[i] + xs[i + 1]) / 2 };
  return best;
}

// The note under each mark says its unit, so an inch pattern rewrites it too: "YOU 99.1 · EASE +2.5" stayed in cm
// beside "FINISHED WAIST 40 IN" (pretend tester, Nov 17).
const fmt = (v: number) => `${Math.round(v * 10) / 10}`;
const signed = (v: number) => (v > 0 ? `+${fmt(v)}` : v < 0 ? `-${fmt(-v)}` : '0');

/** The pieces with their finished measurement marks: bust, waist and hip, each on the first front piece that reaches it. */
export function withFinishedMarks(pieces: Piece[], spec: SpecRow[]): Piece[] {
  const row = (label: string) => spec.find((r) => (label === 'Waist' ? isWaistRow(r.label) : r.label === label) && typeof r.finished === 'number' && r.body !== undefined && r.ease !== undefined);
  const fronts = shells(pieces);
  const marks = new Map<Piece, FinishedMark[]>();
  // The level is tried as given, then a little either side, until the words fit clear of the lines.
  // `roomy`: only where the words fit whole, so a narrower piece can be passed over for one with room.
  // `fixed`: the bullseye stays at the level and only its words move to where they fit.
  const add = (pc: Piece, y: number, name: string, r: SpecRow, above = false, tries = [0, 1.5, -1.5, 3], roomy = false, fixed = false) => {
    const title = `FINISHED ${name} ${fmt(r.finished as number)} CM`;
    const need = textWidth(title, MARK_TEXT, 0.12) * 1.3 + 0.6;
    const spots = tries.map((dy) => ({ y: y + dy, at: across(pc, y + dy, above ? [-2.4, 0.8] : [-0.8, 2.6]) }));
    // A bullseye held at its level sits where its words are centred, so that place must be clear at the level too.
    const clearAt = (x: number) => {
      if (!fixed) return true;
      const edge = crossings(pc.outline.points(), y);
      const lines = [...pc.lines.map((ln) => ln.points()), ...(pc.grain ? [pc.grain] : [])];
      const near = lines.flatMap((ln) => crossings(ln.length === 2 ? [...ln, ...ln.slice().reverse()] : ln, y));
      return edge.length >= 2 && x > edge[0] + EDGE_WORDS && x < edge[edge.length - 1] - EDGE_WORDS && near.every((c) => Math.abs(c - x) > 0.8);
    };
    const spot = spots.find((s) => s.at && s.at.w >= need && clearAt(s.at.x)) ?? (roomy ? undefined : spots.find((s) => s.at && s.at.w >= 4));
    if (!spot?.at) return false;
    // A low rise's waist is read against the body where its top sits: "YOU 89.9 CM" on a 79 cm waist read as a
    // mistake (pretend tester DN walk, Nov 20), so the note says where.
    const low = /^Top edge, ([\d.]+) cm (below|above) your waist$/.exec(r.label);
    const you = low ? `YOU ${fmt(r.body!)} CM, ${low[1]} CM ${low[2].toUpperCase()} YOUR WAIST` : `YOU ${fmt(r.body!)} CM`;
    // In inches the ease is the finished size less the body, each to the eighth, as the booklet's table works it: the
    // ease rounded on its own read +1-5/8 in beside 36 in and 37-1/2 in, where the booklet said +1-1/2 (EK walk, Nov 27).
    const eighth = 2.54 / 8;
    const e8 = Math.round((r.finished as number) / eighth) - Math.round(r.body! / eighth);
    const inch = (cm: number) => toInches(cm).toUpperCase();
    const youIn = low ? `YOU ${inch(r.body!)}, ${inch(Number(low[1]))} ${low[2].toUpperCase()} YOUR WAIST` : `YOU ${inch(r.body!)}`;
    const easeIn = e8 === 0 ? '0' : `${e8 > 0 ? '+' : '-'}${inch(Math.abs(e8) * eighth)}`;
    const mark = { at: p(spot.at.x, fixed ? y : spot.y), ...(fixed ? { wordsDy: spot.y - y } : {}), title, note: `${you} · EASE ${signed(r.ease!)} CM`, inch: { title: `FINISHED ${name} ${inch(r.finished as number)}`, note: `${youIn} · EASE ${easeIn}` } };
    marks.set(pc, [...(marks.get(pc) ?? []), above ? { ...mark, above } : mark]);
    return true;
  };

  const bust = row('Bust');
  let upper: Piece | undefined;
  if (bust) {
    // The front with the bust point first, then any front reaching the underarm. A princess top's centre front is too
    // narrow at the bust for the words, which printed over PLACE ON FOLD and its seam label (pretend tester DO walk,
    // Nov 20): the side front, with room, takes them.
    // A princess side front has no bust point of its own; cut from the same draft, it shares the centre front's level.
    const apex = fronts.map(apexOf).find((q) => q);
    const spans = (pc: Piece, y: number) => pc.outline.points().some((q) => q.y < y) && pc.outline.points().some((q) => q.y > y);
    const levelOf = (pc: Piece) => apexOf(pc)?.y ?? (balanceY(pc, 'UNDERARM LINE') !== undefined ? balanceY(pc, 'UNDERARM LINE')! + 2.5 : apex!.y);
    const reach = [
      ...fronts.filter((pc) => apexOf(pc)),
      ...fronts.filter((pc) => !apexOf(pc) && balanceY(pc, 'UNDERARM LINE') !== undefined),
      ...(apex ? fronts.filter((pc) => !apexOf(pc) && balanceY(pc, 'UNDERARM LINE') === undefined && spans(pc, apex.y)) : []),
    ];
    upper = reach.find((pc) => add(pc, levelOf(pc), 'BUST', bust, false, undefined, true)) ?? reach[0];
    if (upper && !marks.has(upper)) add(upper, levelOf(upper), 'BUST', bust);
  }
  const waist = row('Waist');
  const markWaist = () => {
    if (!waist) return;
    // A top's waist is its lower edge, so its words go above the mark; a skirt's or trousers' waist is its
    // upper edge. The mark sits 3 cm inside.
    // Not on a peplum: its waist edge is sewn at the peplum seam, below the waist, so "FINISHED WAIST" there named a
    // round the piece doesn't have (EK walk, Nov 27). A top whose own waist is no seam goes without the mark.
    const pc = (upper && waistSeam(upper) !== undefined ? upper : undefined) ?? fronts.find((x) => waistSeam(x) !== undefined && !/peplum/i.test(x.name));
    const wy = pc && waistSeam(pc);
    // A top that runs on past the waist to a peplum seam is measured at the waist its draft marks, the words above:
    // the booklet listed its waist ease with no mark on the paper to check it against (EL walk, Nov 27).
    const draftedWaist = (x: Piece) => x.draft?.points.find((d) => /^(Centre front|Side) waist\b/.test(d.note))?.at.y;
    const drafted = (level: (x: Piece) => number | undefined, tries: [boolean, number[]][] = [[true, [0, -1, -2]], [false, [0, 1, 2]], [true, [-3, -4, -5]], [false, [3]]]) => {
      const at = [...(upper ? [upper] : []), ...fronts.filter((x) => x !== upper && !/peplum/i.test(x.name))].filter((x) => level(x) !== undefined);
      // Only where the words fit whole, above the level or below it: squeezed in, they ran over the side front's grain
      // arrow on a small body. The bullseye itself stays on the waist and only its words move: moved with them, it sat
      // up to 3 cm below the waist (EM walk, Nov 28).
      // Nearest first, so the words stay close to their bullseye: above it or below it by up to 2 cm, then further up.
      return at.some((x) => tries.some(([above, dys]) => add(x, level(x)!, 'WAIST', waist, above, dys, true, true)));
    };
    if (pc && wy !== undefined) {
      const ys = pc.outline.points().map((q) => q.y);
      const low = wy > (Math.min(...ys) + Math.max(...ys)) / 2;
      // A top sewn to a peplum at the waist is shaped right down to that seam, and 3 cm inside it a princess panel is
      // already wider: it is marked on the waist seam, like a top that runs on past the waist, the words wherever they
      // fit (the Ice Peplum Top once its seam moved up to the waist, Dec 31). The seam slopes a little across a panel,
      // so the mark sits level with the seam's upper end, where a level line still crosses the whole panel.
      // Any other top keeps the mark 3 cm inside.
      const toPeplum = low && pieces.some((x) => /peplum/i.test(x.name));
      const seamTop = (x: Piece) => {
        const { pts, tags } = x.outline.taggedPoints(8);
        const on = tags.flatMap((t, i) => (t === 'waist' && pts[i + 1] ? [pts[i].y, pts[i + 1].y] : []));
        return on.length ? Math.min(...on) - 0.05 : undefined;
      };
      // The words go above only, the seam being the panel's lower edge, and 2 cm up first: nearer, they crowd the
      // seam's own name along that edge.
      const up = [-2, -4, -5, -3, -1];
      if (toPeplum && drafted(seamTop, [[true, up]])) return;
      if (toPeplum && add(pc, seamTop(pc)!, 'WAIST', waist, true, up, false, true)) return;
      add(pc, low ? wy - 3 : wy + 3, 'WAIST', waist, low, low ? [0, -1.5, -3, -4.5] : [0, 1.5, 3, 4.5]);
    } else drafted(draftedWaist);
  };
  markWaist();
  const hip = row('Hip');
  if (hip) {
    const pc = fronts.find((x) => balanceY(x, 'HIP LINE') !== undefined);
    if (pc) add(pc, balanceY(pc, 'HIP LINE')!, 'HIP', hip);
  }
  return pieces.map((pc) => (marks.has(pc) ? { ...pc, finished: marks.get(pc) } : pc));
}
