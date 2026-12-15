// The pattern geometry check (Quality: Automated checks, Cat 2026-11-04): every option of every garment, on its own,
// drafted to the example body and built into the printed pattern the print screen makes, then walked the way a pattern
// cutter walks a pattern before it is cut. Seams that sew together are the same length (checkPattern: side seams,
// shoulders, the sleeve crown into the armhole, waist seams, collars, yokes, princess lines), the notches on two edges
// that sew together sit at the same place along them, and no piece's stitching or cutting line crosses itself.
// patternSweep.test.ts runs it on every pull request and nightly, held to src/patternOptions.json.
import { EXAMPLE_BODY, FormKind, Garment, MeasurementValues } from './measurements';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { DEFAULT_TEE_CHOICES, DEFAULT_TROUSERS_CHOICES, TEE_GROUPS, TROUSER_GROUPS, TrousersChoices, trouserAllowed, validTrousers } from './garments';
import { optionDesigns } from './drapeSweep';
import { rangeDesigns } from './rangeDesigns';
import { printableFor } from './printable';
import { checkPattern } from './engine/qc';
import { isWaistRow } from './engine/spec';
import { Piece } from './engine/piece';
import { notchProblems, pieceProblems } from './engine/patternGeometry';

// Where a closed line crosses itself; it lives with the rest of the walk, which Print runs too.
export { selfCrossing } from './engine/patternGeometry';

/** One design whose pattern is walked: the garment, its choices as a saved pattern keeps them, and how it's finished. */
export interface PatternDesign {
  key: string;
  garment: Garment;
  saved: Partial<Saved>;
  finish?: Partial<Finish>;
}

/** Every option of every garment on its own: All round's list (skirt, top, dress, jacket, coat), the trousers' and the
 *  T-shirt's, and the finishes that add pieces (a lined skirt or trousers; faced and lined tops). */
export function patternDesigns(): PatternDesign[] {
  const out: PatternDesign[] = optionDesigns().map(({ key, design }) => ({ key, garment: design.garment, saved: design.saved }));
  for (const g of TROUSER_GROUPS)
    for (const [o] of g.options) {
      if (!trouserAllowed(DEFAULT_TROUSERS_CHOICES, g.id, o)) continue;
      const trousers = validTrousers({ ...DEFAULT_TROUSERS_CHOICES, [g.id]: o } as TrousersChoices);
      out.push({ key: `trousers ${g.id}=${o}`, garment: 'trousers', saved: { trousers } });
    }
  out.push({ key: 'trousers waist=elastic pockets=slant', garment: 'trousers', saved: { trousers: { ...DEFAULT_TROUSERS_CHOICES, waist: 'elastic', pockets: 'slant' } } });
  for (const g of TEE_GROUPS) for (const [o] of g.options) out.push({ key: `tee ${g.id}=${o}`, garment: 'tee', saved: { tee: { ...DEFAULT_TEE_CHOICES, [g.id]: o } as Saved['tee'] } });
  // The Garment range (2026-11-07): every option and the fifteen Looks.
  out.push(...rangeDesigns());
  out.push({ key: 'skirt finish lined', garment: 'skirt', saved: {}, finish: { skirtLined: true } });
  out.push({ key: 'trousers finish lined', garment: 'trousers', saved: {}, finish: { skirtLined: true } });
  out.push({ key: 'trousers finish lined pleats=double', garment: 'trousers', saved: { trousers: { ...DEFAULT_TROUSERS_CHOICES, pleats: 'double', loops: 'loops', backPockets: 'welt' } }, finish: { skirtLined: true } });
  for (const edges of ['facings', 'lined'] as const) {
    out.push({ key: `bodice finish ${edges}`, garment: 'bodice', saved: {}, finish: { bodiceEdges: edges } });
    out.push({ key: `bodice finish ${edges} sleeve=long`, garment: 'bodice', saved: { bodice: { ...INITIAL.bodice, sleeve: 'long' } }, finish: { bodiceEdges: edges } });
    out.push({ key: `dress finish ${edges}`, garment: 'dress', saved: {}, finish: { bodiceEdges: edges } });
  }
  out.push({ key: 'skirt finish couture', garment: 'skirt', saved: {}, finish: { allowances: 'couture' } });
  out.push({ key: 'bodice finish couture sleeve=long', garment: 'bodice', saved: { bodice: { ...INITIAL.bodice, sleeve: 'long' } }, finish: { allowances: 'couture' } });
  return out.filter((x, i) => out.findIndex((y) => y.key === x.key) === i);
}

/** The design's drafts and its printed pattern, as the app and the print screen build them. */
export function printedPattern(d: Omit<PatternDesign, 'key'>, values: MeasurementValues = EXAMPLE_BODY, form: FormKind = 'womenswear') {
  const saved = { ...INITIAL, ...d.saved } as Saved;
  const finish: Finish = { ...DEFAULT_FINISH, ...d.finish };
  const inputs: DraftInputs = { saved, form, fabric: undefined };
  const result = GARMENT_DRAFTING[d.garment].draft(values, inputs, undefined);
  const made = printableFor({
    result,
    values,
    finish,
    fabric: undefined,
    garment: d.garment,
    ownFitting: undefined,
    carriedNotes: [],
    saved: { choices: saved.choices, bodice: saved.bodice },
    dress: dressOf(saved),
    skirtStyle: skirtStyleOf(inputs, undefined),
    trousersChoices: trousersChoicesOf(saved),
  });
  if (!made) throw new Error('no printed pattern');
  return { result, made };
}

/** The printed pattern's pieces and its finished waist, as the print screen builds them. */
function patternOf(d: PatternDesign, values: MeasurementValues, form: FormKind): { pieces: Piece[]; finishedWaist?: number } {
  const { made } = printedPattern(d, values, form);
  const waist = (made.spec.find((r) => /^Waist seam, /.test(r.label)) ?? made.spec.find((r) => isWaistRow(r.label)))?.finished;
  return { pieces: made.pieces, finishedWaist: typeof waist === 'number' ? waist : undefined };
}

/** Everything wrong with a printed pattern's geometry, in words; empty when it is sound. */
export function patternProblems(pieces: Piece[], finishedWaist?: number): string[] {
  const out = pieceProblems(pieces);
  // The seam walk the print screen shows: the garment's own pieces, its collar and its pockets.
  for (const c of checkPattern(
    pieces.filter((pc) => !pc.kind || pc.kind === 'collar' || pc.kind === 'pocket'),
    { finishedWaist, bands: pieces.filter((pc) => pc.kind === 'waistband') },
  ))
    if (!c.ok) out.push(`${c.label}: ${c.detail}`);
  out.push(...notchProblems(pieces));
  return out;
}

/** One design's result: its problems, or why it didn't draft. */
export interface PatternResult {
  key: string;
  problems: string[];
  error?: string;
}

/** A problem with its numbers taken out, so the same fault matches the file when it moves a millimetre. */
const problemKind = (p: string) => p.replace(/-?\d+(\.\d+)?/g, '#');

/** Held to the file of known faults: the problems that are new (not in the file for that design), the designs that are
 *  new (not in the file at all), and the faults in the file that are now fixed. */
export function checkPatterns(results: PatternResult[], known: Record<string, string[]>) {
  const now: Record<string, string[]> = {};
  const worse: string[] = [];
  const unseen: string[] = [];
  const fixed: string[] = [];
  for (const r of results) {
    const kinds = [...new Set(r.error ? [`does not draft: ${r.error}`] : r.problems.map(problemKind))];
    now[r.key] = kinds;
    if (!(r.key in known)) {
      unseen.push(r.key);
      continue;
    }
    for (const k of kinds) if (!known[r.key].includes(k)) worse.push(`${r.key}: ${r.problems.find((p) => problemKind(p) === k) ?? k}`);
    for (const k of known[r.key]) if (!kinds.includes(k)) fixed.push(`${r.key}: ${k}`);
  }
  return { now, worse, unseen, fixed };
}

/** The report: the faults by design, and what changed against the file. */
export function patternReport(results: PatternResult[], c: ReturnType<typeof checkPatterns>, title = 'Pattern geometry'): string {
  const bad = results.filter((r) => r.error || r.problems.length);
  const lines = [`## ${title}`, '', `${results.length - bad.length} of ${results.length} patterns sound. ${c.worse.length} new faults, ${c.fixed.length} fixed, ${c.unseen.length} new designs.`, ''];
  if (c.worse.length) lines.push('### New faults', '', ...c.worse.map((w) => `- ${w}`), '');
  if (c.fixed.length) lines.push('### Fixed', '', ...c.fixed.map((w) => `- ${w}`), '');
  if (c.unseen.length) lines.push('### New designs', '', ...c.unseen.map((w) => `- ${w}`), '');
  if (bad.length) lines.push('### Faults', '', ...bad.flatMap((r) => [`- ${r.key}`, ...(r.error ? [`  - does not draft: ${r.error}`] : r.problems.map((p) => `  - ${p}`))]), '');
  return lines.join('\n');
}

/** One design's pattern walked; on the menswear form when asked (the nightly menswear pass, Nov 21). */
export function walkDesign(d: PatternDesign, values: MeasurementValues = EXAMPLE_BODY, form: FormKind = 'womenswear'): PatternResult {
  try {
    const { pieces, finishedWaist } = patternOf(d, values, form);
    return { key: d.key, problems: patternProblems(pieces, finishedWaist) };
  } catch (e) {
    return { key: d.key, problems: [], error: String(e) };
  }
}
