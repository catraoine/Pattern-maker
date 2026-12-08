import type { Piece } from './engine/piece';
import type { Printable } from './screens/ExportScreen';

// The top's own name on its pieces and in its steps. The garment is a Top in the app (copy review, Nov 14), but its
// pieces still printed as "BODICE FRONT" and its steps said "the bodice", while every other garment names its pieces
// after itself (Dress front, Vest front, Skirt front). A dress with a waist seam keeps "bodice": there it is the part
// above the skirt, and the sewist needs it to tell the bodice front from the skirt front (dress.ts, instructions.ts).
// Only the words change; the drafting still names its pieces "Bodice ...", which the steps and checks look for.

/** "Top", or "Dress" for a house shirt long enough to be a shirt dress (its title says "shirt dress"). */
type TopKind = 'Top' | 'Dress';

// "The top edge of the top front" read twice over: that edge is its upper edge.
const upper = (t: string) => t.replace(/\ba top edge of the bodice\b/g, 'an upper edge of the bodice').replace(/\btop edge(s?) of the bodice\b/g, 'upper edge$1 of the bodice');
const say = (kind: TopKind) => (t: string) => upper(t).replace(/\bBODICE\b/g, kind.toUpperCase()).replace(/\bBodice\b/g, kind).replace(/\bbodice\b/g, kind.toLowerCase());

/** A piece's name in the top's words, as Style lists it and Draft it names it ("Drafting the top side front"). */
export const topName = (name: string, kind: TopKind): string => say(kind)(name);

/** A piece as it is drawn: its printed name on the cloth. A piece named for its place alone ("SIDE FRONT" on the Ice
 *  Peplum's Top side front) says whose it is as well, so the piece, the page map and the cutting layout all read "TOP
 *  SIDE FRONT" (Cat, Dec 6). */
export const topLabels = (pc: Piece, kind: TopKind): Piece => {
  const own = say(kind)(pc.name).toUpperCase();
  const place = own.startsWith(`${kind.toUpperCase()} `) ? own.slice(kind.length + 1) : undefined;
  return { ...pc, labels: pc.labels.map((l) => ({ ...l, text: place && l.text === place ? own : say(kind)(l.text) })) };
};

/** The whole printed pattern in the top's words: piece names and labels, cutting layouts, notes and steps. */
export function topWords(made: Printable, kind: TopKind): Printable {
  const s = say(kind);
  return {
    ...made,
    // Names one piece gives another (a side panel's seam partner, a pocket's piece) follow the names.
    pieces: made.pieces.map((pc) => ({ ...topLabels(pc, kind), name: s(pc.name), meta: Object.fromEntries(Object.entries(pc.meta).map(([k, v]) => [k, (k === 'partOf' || k === 'panelSeam') && typeof v === 'string' ? s(v) : v])) as Piece['meta'] })),
    lays: made.lays.map((l) => ({ ...l, placements: l.placements.map((p) => ({ ...p, name: s(p.name) })) })),
    notes: made.notes.map(s),
    guide: { ...made.guide, ...(made.guide.fabric ? { fabric: made.guide.fabric.map(s) } : {}), notions: made.guide.notions.map(s), steps: made.guide.steps.map((st) => ({ ...st, title: s(st.title), text: s(st.text) })) },
  };
}
