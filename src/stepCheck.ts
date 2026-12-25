// Pre-check P7 (pattern and fit playbook), done by code: the printed pieces and the sewing steps read together, the way
// a pattern cutter reads them before a tester sews, so a change to a piece or a step cannot leave the two disagreeing.
// It reads the steps as words, so it judges what the words say about the pieces: every piece used, every seam sewn
// once, each added piece given a step, a bias cut left to hang before its hem is levelled, the numbers the steps
// quote, and a few fixed order rules. It does not judge whether the order reads well to a home sewist, or whether a
// step is clear: that stays a reading by eye (P7), and the cold tester walks.
import { taggedLength } from './engine/geometry';
import type { Piece } from './engine/piece';
import { sewnCrownEase } from './engine/qc';
import type { Printable } from './screens/ExportScreen';

/** One thing the pieces and the steps disagree on, with the check it fails (1 to 6, as in the playbook's P7 test). */
interface StepFault {
  check: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

interface Step {
  n: number;
  title: string;
  text: string;
  /** The step's sentences, split again at semicolons and colons, so each reads as one instruction. */
  clauses: string[];
}

const steps = (p: Printable): Step[] => p.guide.steps.map((s, i) => ({ n: i + 1, title: s.title, text: s.text, clauses: clausesOf(s.text) }));

function clausesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+|;\s+|:\s+|,? and (?=(?:pin|sew|stitch|join|press)\b)/).map((c) => c.trim()).filter(Boolean);
}

const lower = (s: string) => s.toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A name as the steps write it: whole words, singular or plural, any case. */
const named = (name: string) => new RegExp(`\\b${escape(lower(name)).replace(/s$/, '')}(?:s|es)?\\b`, 'i');

// The words a piece's name opens with that the steps leave off once it is clear which garment it is ("the side
// front", not "the top side front").
const GARMENT_WORDS = /^(?:top|dress|skirt|vest|trousers|lining) /i;
/** The ways the steps may name a piece: its whole name, or its name without the garment's word. */
function namesOf(pc: Piece): RegExp[] {
  const name = lower(pc.name);
  const out = [named(name)];
  if (GARMENT_WORDS.test(name)) out.push(named(name.replace(GARMENT_WORDS, '')));
  // "Lining front" is the front lining.
  const lining = /^lining (front|back)$/.exec(name);
  if (lining) out.push(named(`${lining[1]} lining`));
  // Each lining piece is part of "the lining" once it is sewn up.
  if (pc.kind === 'lining') out.push(named('lining'));
  // "The ruffle", "the stand": a part named for where it goes, once it is clear which.
  const part = /^(?:neck|sleeve|collar) (\w+)$/.exec(name);
  if (part) out.push(named(part[1]));
  return out;
}

// Steps that only prepare: cutting, interfacing and neatening name pieces without sewing them.
const PREPARES = /^(?:prepare|print|lay|cut|interface|neaten|mark)\b/i;

/** How many of a piece are cut, counting a piece on the fold as its two halves. */
function cutCount(pc: Piece): number {
  const n = Number(/Cut (\d+)/.exec(pc.cut)?.[1] ?? 1);
  return /on fold|on the fold/i.test(pc.cut) ? n * 2 : n;
}

/** The whole length of an edge round the garment: every cut piece that has it, each half of a fold. */
const wholeLength = (pieces: Piece[], tag: string) => pieces.reduce((sum, pc) => sum + taggedLength(pc.outline, tag) * cutCount(pc), 0);

// ---- 1. Every printed piece is named in at least one step.

function piecesNamed(p: Printable, all: Step[]): StepFault[] {
  return p.pieces.filter((pc) => !all.some((s) => namesOf(pc).some((re) => re.test(s.text) || re.test(s.title)))).map((pc) => ({ check: 1, text: `${pc.name} is printed but no step names it` }));
}

// ---- 2. Every seam pair is sewn exactly once.

// The seams that join an edge to the same edge on another piece (or on the other of a pair), and the words a step
// uses for them. A new edge name on a garment piece fails the test until it is listed here or under OTHER_EDGES, so
// a new seam is never left unchecked.
const SEAM_WORDS: Record<string, RegExp> = {
  side: /\bside seams?\b|\bat the sides?\b|\bside and sleeve seams\b/,
  shoulder: /\bshoulders?\b(?! panels?)/,
  princess: /\bprincess seams?\b|\bside fronts?\b|\bside backs?\b/,
  centre: /\bcentre (?:back|front)(?: seams?| edges?)?\b|\bback edges\b/,
  inseam: /\binside legs?\b/,
  crotch: /\bcrotch\b/,
  yoke: /\byokes?\b|\bchest seam\b/,
  panel: /\bside panels?\b|\bpanel seams?\b|\bside fronts?\b|\bside backs?\b/,
  underarm: /\bunderarm seams?\b|\bsleeve seams?\b/,
};
// Edges that are hemmed, folded, finished or sewn to another kind of edge (a band, a collar, a facing): the added
// pieces' own steps cover them (check 3).
const OTHER_EDGES = new Set(['hem', 'fold', 'neck', 'armhole', 'dart', 'pleat', 'waist', 'end', 'band', 'ruffle', 'collar', 'stand', 'gorge', 'lapel', 'opening', 'opening-hem', 'opening-neck', 'facing', 'lining', 'welt', 'welt-end', 'pocket', 'pocket-end', 'pocket-edge', 'pocket-waist', 'pocket-side', 'bag', 'bag-top', 'fly', 'fly-edge', 'edge', 'sleeve-front', 'sleeve-back']);

// Words that are not part of a family's name: which part of it a piece is.
const PARTS = /\b(?:front|back|side|centre|yoke|upper|under|left|right)\b/g;
/** The garment part a piece belongs to ("top", "peplum", "sleeve", "lining"), so the peplum's side seams and the top's
 *  are two seams. */
function family(pc: Piece): string {
  if (pc.kind === 'lining') return 'lining';
  return lower(pc.name).replace(PARTS, '').replace(/\s+/g, ' ').trim() || lower(pc.name);
}

/** The part of the garment a hem step hems: "Hem" alone is the garment's own body, "Hem the peplum" the peplum.
 *  A hem of something that is not a part (the sleeves of a one-piece body, the flutters) belongs to none. */
function hemmed(title: string, families: string[]): string | undefined {
  const word = /^hem(?: the ([a-z]+))?\b/i.exec(title);
  if (!word) return undefined;
  if (!word[1]) return families[0];
  return families.find((f) => named(f).test(word[1]));
}

interface Seam {
  family: string;
  tag: string;
  pieces: Piece[];
}

/** The seams a pattern has: an edge on two pieces of one family, or on a piece cut as a pair (its centre back). */
function seamsOf(pieces: Piece[]): Seam[] {
  const out: Seam[] = [];
  const main = pieces.filter((pc) => !pc.kind || pc.kind === 'lining');
  for (const fam of [...new Set(main.map(family))]) {
    const own = main.filter((pc) => family(pc) === fam);
    const tags = new Set(own.flatMap((pc) => pc.outline.tags.filter((t): t is string => !!t)));
    // A sleeve's two underarm edges are one seam.
    if (tags.has('sleeve-front') && tags.has('sleeve-back')) out.push({ family: fam, tag: 'underarm', pieces: own });
    for (const tag of tags) {
      if (OTHER_EDGES.has(tag)) continue;
      const on = own.filter((pc) => pc.outline.tags.includes(tag));
      if (on.length > 1 || on.some((pc) => cutCount(pc) > 1)) out.push({ family: fam, tag, pieces: on });
    }
  }
  return out;
}

const SEW = /^(?:then |and )?(?:sew|stitch|join|close)\b/i;
const PIN = /^(?:pin)\b/i;
/** The first words of a clause: what it sews is named there, not further on ("..., keeping the lining out of the way"). */
const head = (clause: string, words = 14) => lower(clause.split(/\s+/).slice(0, words).join(' '));

/** A clause that sews this seam: the seam's words close after the verb, as its object, not as a place along another
 *  seam ("with its notches on the shoulder seams"). */
function sewsWords(clause: string, words: RegExp): boolean {
  const h = head(clause);
  const m = words.exec(h);
  return !!m && !/\b(?:on|to|with|from|over|across|beside|level with) (?:the |its |each |both |one )?$/.test(h.slice(0, m.index));
}

/** Whether a clause is about this seam's part of the garment: the part it names, the lining when it names the lining,
 *  and otherwise the first part that has such a seam (the garment's own body). */
function about(clause: string, s: Step, seam: Seam, seams: Seam[]): boolean {
  const h = head(clause);
  if (/\blining/.test(h)) return seam.family === 'lining';
  const parts = seams.filter((x) => x.tag === seam.tag && x.family !== 'lining').map((x) => x.family);
  const said = parts.filter((f) => new RegExp(`\\b${escape(f)}`).test(h));
  if (said.length) return said.includes(seam.family);
  // "Sew its side seams" in the step that makes the lining is the lining's.
  if (/\blining\b/i.test(s.title)) return seam.family === 'lining';
  return seam.family === parts[0];
}

/** The steps that sew a seam: a clause opening with "Sew" naming it, or "Pin ... at the sides" with a bare "Sew" after. */
function stepsSewing(seam: Seam, all: Step[], seams: Seam[]): Step[] {
  const words = SEAM_WORDS[seam.tag];
  return all.filter((s) => {
    if (PREPARES.test(s.title)) return false;
    // A title that says "Sew the side seams" sews them, whatever the step's words go on to say.
    return [s.title, ...s.clauses].some((c, i, cs) => {
      if (!about(c, s, seam, seams)) return false;
      if (SEW.test(c)) return sewsWords(c, words);
      if (PIN.test(c) && sewsWords(c, words)) return cs.slice(i + 1).some((d) => SEW.test(d) && !Object.values(SEAM_WORDS).some((w) => w.test(head(d))));
      return false;
    });
  });
}

/** Whether a step that leaves the centre back open is about this part: the part its title names, or the garment's own
 *  body when its title names none ("Close the back with buttons and loops"). */
function opens(s: Step, fam: string, families: string[]): boolean {
  const said = families.filter((f) => named(f).test(s.title));
  return said.length ? said.includes(fam) : fam === families[0];
}

function seamsSewn(p: Printable, all: Step[]): StepFault[] {
  const out: StepFault[] = [];
  const main = p.pieces.filter((pc) => !pc.kind || pc.kind === 'lining');
  const families = [...new Set(main.map(family))];
  for (const pc of main) for (const t of new Set(pc.outline.tags)) if (t && !OTHER_EDGES.has(t) && !SEAM_WORDS[t]) out.push({ check: 2, text: `${pc.name} has a "${t}" edge this check has no words for` });
  const seams = seamsOf(p.pieces).filter((x) => SEAM_WORDS[x.tag]);
  for (const seam of seams) {
    const by = stepsSewing(seam, all, seams);
    // A centre back left open (buttons and loops) is finished, not sewn: its own step closes it.
    if (seam.tag === 'centre' && !by.length && all.some((s) => /\bclose the back\b|\bcentre back open\b/i.test(`${s.title} ${s.text}`) && opens(s, seam.family, families))) continue;
    if (by.length !== 1) out.push({ check: 2, text: `the ${seam.family} ${seam.tag} seam is sewn in ${by.length ? `steps ${by.map((s) => s.n).join(' and ')}` : 'no step'}` });
  }
  return out;
}

// ---- 3. Each split or added piece (facing, lining, strip, welt, loop, band, collar, pocket) has its own step.

function addedPiecesSewn(p: Printable, all: Step[]): StepFault[] {
  const out: StepFault[] = [];
  const sewing = all.filter((s) => !PREPARES.test(s.title));
  for (const pc of p.pieces.filter((x) => x.kind || /strip|welt|loop/i.test(x.name))) {
    if (!sewing.some((s) => namesOf(pc).some((re) => re.test(s.text) || re.test(s.title)))) out.push({ check: 3, text: `${pc.name} is cut, but no sewing step uses it` });
  }
  // Strips cut by measurement, with no printed piece: each one the cutting step lists is taken up again later.
  for (const s of all.filter((x) => PREPARES.test(x.title))) {
    for (const m of s.text.matchAll(/(\d+) strips? ([\d.]+) cm long for the ([a-z' ]+?)(?: \(|,|\.|$)/g)) {
      const what = m[3].trim();
      const head = what.split(' ')[0].replace(/s$/, '');
      if (!sewing.some((x) => x.n > s.n && new RegExp(`\\b${escape(head)}`, 'i').test(`${x.title} ${x.text}`) && /\bstrip/i.test(x.text))) out.push({ check: 3, text: `the strips for the ${what} are cut in step ${s.n}, but no later step sews them` });
    }
  }
  return out;
}

// ---- 4. A bias-cut piece hangs before its hem is levelled.

function biasHangs(p: Printable, all: Step[]): StepFault[] {
  const bias = p.pieces.find((pc) => /bias/i.test(pc.cut) && pc.outline.tags.includes('hem'));
  if (!bias) return [];
  const families = [...new Set(p.pieces.filter((pc) => !pc.kind || pc.kind === 'lining').map(family))];
  // The hem of the bias-cut part itself, not a sleeve's or a lining's.
  const hem = all.find((s) => hemmed(s.title, families) === family(bias));
  // "Hang the cape up for a day: the hem runs round the bias" says it over two clauses.
  const hang = all.find((s) => /\bhang\b/i.test(s.text) && /\bhem|\blevel/i.test(s.text));
  if (!hang) return [{ check: 4, text: 'a piece is cut on the bias, but no step hangs it before the hem is levelled' }];
  if (hem && hang.n > hem.n) return [{ check: 4, text: `the bias-cut garment hangs in step ${hang.n}, after its hem in step ${hem.n}` }];
  return [];
}

// ---- 5. The numbers the steps quote match the pieces.

const num = (s: string | number | undefined) => Number(s);
const near = (a: number, b: number, tol = 0.25) => Math.abs(a - b) <= tol + 1e-9;
const allow = (pieces: Piece[], tag: string) => [...new Set(pieces.filter((pc) => pc.outline.tags.includes(tag)).map((pc) => pc.allowances[tag] ?? pc.seamAllowance))];

function numbersMatch(p: Printable, all: Step[]): StepFault[] {
  const out: StepFault[] = [];
  const fault = (text: string) => out.push({ check: 5, text });
  const text = all.map((s) => s.text).join(' ');
  const notions = p.guide.notions.join(' | ');
  const main = p.pieces.filter((pc) => !pc.kind || pc.kind === 'lining');
  const families = [...new Set(main.map(family))];

  // Zip: one length everywhere, and no longer than the edge it goes into. "A 20 cm metal trouser zip" is a length; "1.5 cm
  // past the zip" is not.
  const zips = new Set([...`${text} | ${notions}`.matchAll(/\b([\d.]+) cm (?:(?!(?:past|the|of|from|to|below|above|beyond|into|at)\b)[a-z-]+ ){0,3}zip\b/g)].map((m) => num(m[1])));
  if (zips.size > 1) fault(`the zip is given as ${[...zips].join(' and ')} cm`);
  for (const z of zips) {
    const into = Math.max(...p.pieces.map((pc) => Math.max(taggedLength(pc.outline, 'centre'), taggedLength(pc.outline, 'fly'))));
    if (into > 0 && z > into) fault(`the ${z} cm zip is longer than the ${into.toFixed(1)} cm edge it goes into`);
  }

  // Buttons, buttonholes and loops: one count everywhere.
  // "Work 8 buttonholes on the right front ..., and one across the stand" is nine.
  const counts = new Set([...`${text} | ${notions}`.matchAll(/\b(?:(?:mark|work) (\d+) (?:buttonholes|points)((?:[^.]|\.\d)*?\band one across the)?|into (\d+) loops|(\d+) (?:covered )?buttons\b)/gi)].map((m) => num(m[1] ?? m[3] ?? m[4]) + (m[2] ? 1 : 0)));
  for (const r of p.spec.filter((row) => /^buttons/i.test(row.label))) counts.add(num(/\d+/.exec(String(r.finished))?.[0]) + (/and 1 on the collar stand/.test(r.label) ? 1 : 0));
  if (counts.size > 1) fault(`the buttons are counted as ${[...counts].join(' and ')}`);

  // Rouleau loops: the strip is long enough for all of them.
  const loops = /into (\d+) loops, each ([\d.]+) cm long/.exec(text);
  const loopStrip = /(\d+) cm bias strip/.exec(text);
  if (loops && loopStrip && num(loops[1]) * num(loops[2]) > num(loopStrip[1])) fault(`${loops[1]} loops of ${loops[2]} cm do not come out of a ${loopStrip[1]} cm strip`);

  // Belt loops: as many cut as are pinned on, each long enough to go round the band.
  const cutLoops = /belt loop strip[\s\S]*?Cut it into (\d+) pieces/.exec(text);
  const pinned = all.find((s) => /pin the belt loops/i.test(s.title));
  if (cutLoops && pinned) {
    const where = /: (one [^.]+)\./.exec(pinned.text)?.[1] ?? '';
    const n = where.split(/, | and /).reduce((sum, part) => sum + (/\beach\b/.test(part) ? 2 : /^one\b/.test(part.trim()) ? 1 : 0), 0);
    if (n !== num(cutLoops[1])) fault(`${cutLoops[1]} belt loops are cut, but ${n} places are given for them`);
    // The strip is drawn with a notch between loops, each the band's depth plus what turns under and is sewn at its ends.
    const strip = p.pieces.find((pc) => /belt loops/i.test(pc.name));
    if (strip && strip.meta.loops !== num(cutLoops[1])) fault(`the belt loop strip is drawn for ${String(strip.meta.loops)} loops, but the steps cut ${cutLoops[1]}`);
    const each = Number(strip?.meta.eachCm);
    if (strip && each && taggedLength(strip.outline, 'edge') / 2 < num(cutLoops[1]) * each) fault(`the belt loop strip is too short for ${cutLoops[1]} loops of ${each} cm`);
  }

  // Shoulder ease: the back shoulder is longer than the front by what the step says.
  const longer = /back shoulder is ([\d.]+) cm longer|\(it is ([\d.]+) cm longer\)/.exec(text);
  if (longer) {
    const fam = main.filter((pc) => family(pc) === families[0]);
    const side = (re: RegExp) => fam.filter((pc) => re.test(pc.name)).reduce((s, pc) => s + taggedLength(pc.outline, 'shoulder'), 0);
    const diff = side(/back/i) - side(/front/i);
    if (!near(num(longer[1] ?? longer[2]), diff, 0.3)) fault(`the back shoulder is said to be ${longer[1] ?? longer[2]} cm longer, but it is ${diff.toFixed(1)} cm longer`);
  }

  // Crown ease, front and back.
  const crown = /by its ease, ([\d.]+) cm at the front and ([\d.]+) cm at the back/.exec(text);
  const ease = sewnCrownEase(p.pieces);
  if (crown && ease && !(near(num(crown[1]), ease.front, 0.05) && near(num(crown[2]), ease.back, 0.05))) fault(`the crown ease is said to be ${crown[1]} and ${crown[2]} cm, but the pieces give ${ease.front} and ${ease.back} cm`);

  // A gathered sleeve hem drawn up to its band.
  const drawn = /the ([\d.]+) cm sleeve hem is drawn up to the ([\d.]+) cm band/.exec(text);
  const sleeve = p.pieces.find((pc) => /^sleeve$/i.test(pc.name));
  const band = p.pieces.find((pc) => /^sleeve band$/i.test(pc.name));
  if (drawn && sleeve && !near(num(drawn[1]), taggedLength(sleeve.outline, 'hem'), 0.1)) fault(`the sleeve hem is said to be ${drawn[1]} cm, but it is ${taggedLength(sleeve.outline, 'hem').toFixed(1)} cm`);
  if (drawn && band && !near(num(drawn[2]), taggedLength(band.outline, 'band') / 2, 0.1)) fault(`the sleeve band is said to be ${drawn[2]} cm, but it is ${(taggedLength(band.outline, 'band') / 2).toFixed(1)} cm folded`);

  // Hem allowance.
  // Hem allowance, in each step that hems a part, against that part's pieces.
  for (const s of all) {
    const fam = hemmed(s.title, families);
    if (!fam) continue;
    const hems = allow(main.filter((pc) => family(pc) === fam), 'hem');
    for (const m of s.text.matchAll(/(?:whole |rest of the )([\d.]+) cm hem allowance|hem by ([\d.]+) cm/g)) {
      const said = num(m[1] ?? m[2]);
      if (hems.length && !hems.some((h) => near(h, said, 0.01))) fault(`step ${s.n} gives the ${fam} hem allowance as ${said} cm, but its pieces have ${hems.join(' and ')} cm`);
    }
  }

  // Horsehair braid: the width the step sews is the width bought, and enough of it to go round the hem.
  const braid = /([\d.]+) m of ([\d.]+) cm horsehair braid/.exec(notions);
  const sewn = /with ([\d.]+) cm horsehair braid/.exec(text);
  if (braid && sewn && braid[2] !== sewn[1]) fault(`the braid is bought ${braid[2]} cm wide but sewn ${sewn[1]} cm wide`);
  if (braid) {
    const hem = wholeLength(p.pieces.filter((pc) => /peplum/i.test(pc.name)), 'hem');
    if (num(braid[1]) * 100 < hem) fault(`${braid[1]} m of braid does not go round a ${hem.toFixed(0)} cm hem`);
  }

  // Where the peplum is sewn on: the step and the first page give the same distance below the waist.
  const below = /sits ([\d.]+) cm below your waist/.exec(text);
  const first = /sewn on ([\d.]+) cm below the waist/.exec(p.notes.join(' '));
  if (below && first && below[1] !== first[1]) fault(`the peplum seam sits ${below[1]} cm below the waist in the steps, ${first[1]} cm on the first page`);

  // Bias strips cut to length: long enough for the edge they bind, and the length the later step takes up.
  const listed = new Map<string, { each: number; total: number }>();
  for (const m of text.matchAll(/(\d+) strips? ([\d.]+) cm long for the ([a-z' ]+?)(?: \(|,|\.|$)/g)) listed.set(m[3].trim(), { each: num(m[2]), total: num(m[1]) * num(m[2]) });
  const edges: Record<string, () => number> = {
    neck: () => wholeLength(main.filter((pc) => family(pc) === families[0]), 'neck'),
    armholes: () => wholeLength(main.filter((pc) => family(pc) === families[0]), 'armhole'),
    'peplum seam': () => wholeLength(main.filter((pc) => /^peplum/i.test(pc.name)), 'waist'),
  };
  for (const [what, { total }] of listed) {
    const edge = edges[what]?.();
    if (edge && total < edge) fault(`the strips for the ${what} add up to ${total} cm, shorter than its ${edge.toFixed(1)} cm edge`);
  }
  for (const m of text.matchAll(/Take the (\d+) cm bias strip/g)) if (![...listed.values()].some((l) => l.each === num(m[1]) || l.total === num(m[1]))) fault(`a step takes up a ${m[1]} cm strip that the cutting list does not have`);

  // Seam distances: a step that sews a seam sews it at that seam's allowance.
  const seams = seamsOf(p.pieces).filter((x) => SEAM_WORDS[x.tag]);
  for (const seam of seams) {
    const allowances = allow(seam.pieces, seam.tag === 'underarm' ? 'sleeve-front' : seam.tag);
    for (const s of stepsSewing(seam, all, seams)) {
      const at = distanceSewn(s, SEAM_WORDS[seam.tag]);
      if (at !== undefined && !allowances.some((a) => near(a, at, 0.01))) fault(`step ${s.n} sews the ${seam.family} ${seam.tag} seam ${at} cm from the edge, but its allowance is ${allowances.join(' and ')} cm`);
    }
  }
  return out;
}

/** How far from the edge a step sews the seam it names: the first distance at or after the seam's words. A French
 *  seam's two rows add up to its allowance. */
function distanceSewn(s: Step, words: RegExp): number | undefined {
  const i = s.clauses.findIndex((c) => words.test(lower(c)));
  if (i < 0) return undefined;
  const rest = s.clauses.slice(i).join(' ');
  const french = /([\d.]+) cm from the cut edges[\s\S]*?([\d.]+) cm from the fold/.exec(rest);
  if (french) return Math.round((num(french[1]) + num(french[2])) * 10) / 10;
  const m = /([\d.]+) cm from the (?:cut )?edges?\b/.exec(rest);
  // Only a distance in this seam's own sewing, not one further on for a binding or a hem.
  return m && !/\bstrip|\bbinding|\bband\b/.test(rest.slice(0, m.index)) ? num(m[1]) : undefined;
}

// ---- 6. Fixed order rules.

function orderHolds(p: Printable, all: Step[]): StepFault[] {
  const out: StepFault[] = [];
  const fault = (text: string) => out.push({ check: 6, text });
  const main = p.pieces.filter((pc) => !pc.kind || pc.kind === 'lining');
  const families = [...new Set(main.map(family))];
  const seams = seamsOf(p.pieces).filter((s) => SEAM_WORDS[s.tag]);
  const firstSewn = (seam: Seam) => stepsSewing(seam, all, seams)[0]?.n;

  // Darts before the seams that cross them.
  const dartStep = all.find((s) => /\bdarts\b/i.test(s.title) && !/\blining\b/i.test(s.title));
  if (dartStep) {
    for (const seam of seams.filter((x) => x.family === families[0] && ['side', 'shoulder', 'princess', 'centre', 'inseam', 'crotch'].includes(x.tag))) {
      const n = firstSewn(seam);
      if (n !== undefined && n < dartStep.n) fault(`the ${seam.tag} seam is sewn in step ${n}, before the darts in step ${dartStep.n}`);
    }
  }

  // A zip goes in before the facing, lining or waistband that covers its ends.
  const zip = all.find((s) => /\bzip\b/i.test(s.title));
  if (zip) {
    for (const s of all.filter((x) => /\b(?:lining|facings?|waistband|line the)\b/i.test(x.title) && !/\bzip\b/i.test(x.title) && !PREPARES.test(x.title))) {
      if (s.n < zip.n && !/pocket/i.test(s.title)) fault(`"${s.title}" (step ${s.n}) comes before the zip goes in (step ${zip.n})`);
    }
  }

  // Each hem after the seams that run down into it.
  for (const s of all) {
    const fam = hemmed(s.title, families);
    if (!fam) continue;
    for (const seam of seams.filter((x) => x.family === fam && ['side', 'centre', 'princess', 'panel', 'inseam'].includes(x.tag))) {
      const n = firstSewn(seam);
      if (n !== undefined && n > s.n) fault(`the ${fam} ${seam.tag} seam is sewn in step ${n}, after "${s.title}" (step ${s.n})`);
    }
  }

  // Nothing is sewn to a part before the step that makes it.
  for (const s of all) {
    const what = /^make the (.+)$/i.exec(s.title)?.[1];
    if (!what) continue;
    const re = named(what);
    // "a pocket lining" is another piece, not the lining.
    const others = p.pieces.map((pc) => lower(pc.name)).filter((n) => n !== lower(what) && re.test(n));
    const sews = (c: string) => (SEW.test(c) || /^(?:pin|attach|baste|lay)\b/i.test(c)) && re.test(head(c, 6)) && !others.some((n) => head(c, 6).includes(n.replace(/s$/, '')));
    const early = all.find((x) => x.n < s.n && !PREPARES.test(x.title) && x.clauses.some(sews));
    if (early) fault(`step ${early.n} sews the ${what} before step ${s.n} makes it`);
  }
  return out;
}

/** Each seam the pattern has ("dress side"), and the titles of the steps that sew it: what check 2 counts. */
export function seamSteps(p: Printable): Record<string, string[]> {
  const all = steps(p);
  const seams = seamsOf(p.pieces).filter((x) => SEAM_WORDS[x.tag]);
  return Object.fromEntries(seams.map((seam) => [`${seam.family} ${seam.tag}`, stepsSewing(seam, all, seams).map((s) => s.title)]));
}

/** Everything the pieces and the steps of one printed pattern disagree on. */
export function stepFaults(p: Printable): StepFault[] {
  const all = steps(p);
  return [...piecesNamed(p, all), ...seamsSewn(p, all), ...addedPiecesSewn(p, all), ...biasHangs(p, all), ...numbersMatch(p, all), ...orderHolds(p, all)];
}
