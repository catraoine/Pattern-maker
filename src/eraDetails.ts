// Details from history (Cat, Dec 25 2026: "let era style details be easily mixed into modern designs so that designers
// can play with that and maybe allow for exaggeration and edits"; she picked a From history row with an Amount dial).
// Each detail is a famous piece of a past era's cut, picked onto any top or dress. It sets only the choices that make
// that detail, so everything else about the design stays modern, and every choice it set can still be changed in the
// usual steps after. The Amount dial says how far to take it: Subtle, True to era (as it was worn), Bold, or Runway,
// which goes past anything worn. Only the amounts that really cut differently are offered. Everything here is In
// testing until a tester sews it (launch.ts, history_details).
import type { BodiceChoices } from './garments';
import { isTop } from './engine/corset';

export type Amount = 'subtle' | 'era' | 'bold' | 'runway';

const AMOUNTS: [Amount, string][] = [
  ['subtle', 'Subtle'],
  ['era', 'True to era'],
  ['bold', 'Bold'],
  ['runway', 'Runway'],
];

export type DetailGroup = 'sleeves' | 'necks' | 'shape';

export const DETAIL_GROUPS: [DetailGroup, string][] = [
  ['sleeves', 'Sleeves'],
  ['necks', 'Necks and collars'],
  ['shape', 'Shape'],
];

export interface EraDetail {
  id: string;
  name: string;
  group: DetailGroup;
  /** When it was worn, in a few words. */
  era: string;
  /** One plain line on where it comes from. */
  line: string;
  /** What each amount sets on the design. The first amount listed is the one a tap starts at, True to era where it has
   *  one. */
  amounts: Partial<Record<Amount, Partial<BodiceChoices>>>;
  /** Whether the design has it now. */
  on: (c: BodiceChoices) => boolean;
  /** What taking it off puts back. */
  off: Partial<BodiceChoices>;
  /** Only on a top (a peplum hangs from a top's waist; a dress has its own waist seam). */
  topOnly?: boolean;
}

// A sleeve detail keeps a length the shape can take: the one chosen when it can, or the detail's own.
const sleeveAt = (c: BodiceChoices, lengths: NonNullable<BodiceChoices['sleeve']>[]) => (c.sleeve && lengths.includes(c.sleeve) ? c.sleeve : lengths[0]);

const PLAIN_SLEEVE: Partial<BodiceChoices> = { sleeveShape: 'straight', sleeveFullness: undefined, sleeveVolume: undefined, sleeveCuff: undefined };

export const ERA_DETAILS: EraDetail[] = [
  // Sleeves
  {
    id: 'gigot',
    name: 'Gigot sleeve',
    group: 'sleeves',
    era: '1830s and 1890s',
    line: 'The leg-of-mutton sleeve: huge and gathered at the shoulder, close from the elbow down.',
    amounts: { era: { sleeveShape: 'gigot', sleeveVolume: 1.9 }, subtle: { sleeveShape: 'gigot', sleeveVolume: 1.5 }, bold: { sleeveShape: 'gigot', sleeveVolume: 2.3 }, runway: { sleeveShape: 'gigot', sleeveVolume: 2.8 } },
    on: (c) => c.sleeveShape === 'gigot',
    off: { ...PLAIN_SLEEVE, sleeveShape: 'fitted' },
  },
  {
    id: 'puff',
    name: 'Puff sleeve',
    group: 'sleeves',
    era: '1940s and 1980s',
    line: 'A short sleeve gathered up at the head: neat in the forties, enormous in the eighties.',
    amounts: { era: { sleeveShape: 'puff', sleeveVolume: undefined, sleeveFullness: undefined }, subtle: { sleeveShape: 'puff', sleeveVolume: 1.2, sleeveFullness: undefined }, bold: { sleeveShape: 'puff', sleeveVolume: undefined, sleeveFullness: 'full' }, runway: { sleeveShape: 'puff', sleeveVolume: 2.6, sleeveFullness: undefined } },
    on: (c) => c.sleeveShape === 'puff',
    off: PLAIN_SLEEVE,
  },
  {
    id: 'bishop',
    name: 'Bishop sleeve',
    group: 'sleeves',
    era: '1840s and 1970s',
    line: 'Full below the elbow and gathered into the wrist, from Romantic day dresses to seventies blouses.',
    amounts: { era: { sleeveShape: 'bishop', sleeveFullness: undefined, sleeveCuff: 'shirt' }, subtle: { sleeveShape: 'bishop', sleeveFullness: undefined, sleeveCuff: undefined }, bold: { sleeveShape: 'bishop', sleeveFullness: 'full', sleeveCuff: 'shirt' }, runway: { sleeveShape: 'bishop', sleeveFullness: 'full', sleeveCuff: 'oversized' } },
    on: (c) => c.sleeveShape === 'bishop',
    off: PLAIN_SLEEVE,
  },
  {
    id: 'pagoda',
    name: 'Pagoda sleeve',
    group: 'sleeves',
    era: '1850s',
    line: 'Close at the shoulder and widening in a bell to below the elbow, worn over a white undersleeve.',
    amounts: { era: { sleeveShape: 'bell', sleeveFullness: undefined }, bold: { sleeveShape: 'bell', sleeveFullness: 'full' } },
    on: (c) => c.sleeveShape === 'bell',
    off: PLAIN_SLEEVE,
  },
  {
    id: 'engageante',
    name: 'Engageante frill',
    group: 'sleeves',
    era: '1700s and 1850s',
    line: 'A frill falling from a sleeve that stops below the elbow, once lace tacked inside the sleeve.',
    amounts: { era: { sleeveShape: 'straight', sleeveCuff: 'ruffle', sleeveFullness: undefined, sleeveVolume: undefined } },
    on: (c) => c.sleeveCuff === 'ruffle',
    off: { sleeveCuff: undefined },
  },
  {
    id: 'flutter',
    name: 'Flutter sleeve',
    group: 'sleeves',
    era: '1930s',
    line: 'A short sleeve that ripples, from bias-cut thirties tea dresses.',
    amounts: { era: { sleeveShape: 'flutter', sleeveFullness: undefined, sleeveVolume: undefined, sleeveCuff: undefined } },
    on: (c) => c.sleeveShape === 'flutter',
    off: PLAIN_SLEEVE,
  },
  {
    id: 'cap',
    name: 'Cap sleeve',
    group: 'sleeves',
    era: '1950s',
    line: 'Just over the top of the shoulder, as on a fifties blouse.',
    amounts: { era: { sleeveShape: 'cap', sleeveFullness: undefined, sleeveVolume: undefined, sleeveCuff: undefined } },
    on: (c) => c.sleeveShape === 'cap',
    off: PLAIN_SLEEVE,
  },
  // Necks and collars
  {
    id: 'high_collar',
    name: 'High collar',
    group: 'necks',
    era: '1900s',
    line: 'A collar standing up the neck, as on an Edwardian blouse.',
    amounts: { era: { neckline: 'crew', collar: 'funnel', back: undefined } },
    on: (c) => c.collar === 'funnel',
    off: { collar: undefined },
  },
  {
    id: 'peter_pan',
    name: 'Peter Pan collar',
    group: 'necks',
    era: '1920s to 1960s',
    line: 'A flat collar with round ends, named after the costume in a 1905 Peter Pan.',
    amounts: { era: { neckline: 'crew', collar: 'peter_pan', back: undefined } },
    on: (c) => c.collar === 'peter_pan',
    off: { collar: undefined },
  },
  {
    id: 'bow',
    name: 'Pussy bow',
    group: 'necks',
    era: '1930s and 1970s',
    line: 'A soft tie at the neck, knotted into a bow.',
    amounts: { era: { neckline: 'crew', collar: 'bow', back: undefined } },
    on: (c) => c.collar === 'bow',
    off: { collar: undefined },
  },
  {
    id: 'ruff',
    name: 'Ruff',
    group: 'necks',
    era: '1500s',
    line: 'A frill all round the neck, the modern cousin of the starched Tudor ruff.',
    amounts: { era: { neckline: 'crew', collar: 'ruffle', back: undefined } },
    on: (c) => c.collar === 'ruffle',
    off: { collar: undefined },
  },
  {
    id: 'pelerine',
    name: 'Pelerine cape',
    group: 'necks',
    era: '1840s',
    line: 'A little cape over the shoulders, as Romantic and early Victorian dresses wore.',
    amounts: { era: { neckline: 'crew', collar: 'cape', back: undefined } },
    on: (c) => c.collar === 'cape',
    off: { collar: undefined },
  },
  {
    id: 'square',
    name: 'Square neck',
    group: 'necks',
    era: '1500s and 1950s',
    line: 'A straight, wide neckline, from Tudor gowns to fifties sundresses.',
    amounts: { era: { neckline: 'square', neck: undefined, collar: undefined } },
    on: (c) => c.neckline === 'square',
    off: { neckline: 'crew' },
  },
  {
    id: 'sweetheart',
    name: 'Sweetheart neck',
    group: 'necks',
    era: '1940s and 1950s',
    line: 'Two curves over the bust meeting in a dip, the pin-up neckline.',
    amounts: { era: { neckline: 'sweetheart', neck: undefined, collar: undefined } },
    on: (c) => c.neckline === 'sweetheart',
    off: { neckline: 'crew', structure: undefined },
  },
  {
    id: 'halter',
    name: 'Halter neck',
    group: 'necks',
    era: '1930s',
    line: 'Held up from the back of the neck, bare at the shoulders, from thirties evening gowns.',
    amounts: { era: { neckline: 'halter', neck: undefined, collar: undefined, sleeve: 'none' } },
    on: (c) => c.neckline === 'halter',
    off: { neckline: 'crew' },
  },
  {
    id: 'cowl',
    name: 'Cowl neck',
    group: 'necks',
    era: '1930s',
    line: 'Soft folds falling at the front, the bias drape Vionnet made famous.',
    amounts: { era: { neckline: 'cowl', neck: undefined, collar: undefined } },
    on: (c) => c.neckline === 'cowl',
    off: { neckline: 'crew' },
  },
  // Shape
  {
    id: 'corset',
    name: 'Corset bodice',
    group: 'shape',
    era: '1700s to 1900s',
    line: 'Boned to hold its own shape, as fashionable bodices were all through the 1800s.',
    amounts: { era: { structure: 'boned' } },
    on: (c) => c.structure === 'boned',
    // A sweetheart or strapless top stays boned to stay up, so taking it off goes back to a crew neck.
    off: { structure: undefined, neckline: 'crew' },
  },
  {
    id: 'peplum',
    name: 'Peplum',
    group: 'shape',
    era: '1940s and 1980s',
    line: 'A flared frill below the waist, as on forties and eighties suit jackets.',
    amounts: { era: { peplum: 'flared', peplumSize: undefined, length: 'waist' }, subtle: { peplum: 'gathered', peplumSize: undefined, length: 'waist' }, bold: { peplum: 'flared', peplumSize: 'big', length: 'waist' }, runway: { peplum: 'balloon', peplumSize: 'big', length: 'waist' } },
    on: (c) => (c.peplum ?? 'none') !== 'none',
    off: { peplum: undefined, peplumSize: undefined, peplumHem: undefined },
    topOnly: true,
  },
  {
    id: 'princess',
    name: 'Princess seams',
    group: 'shape',
    era: '1870s',
    line: 'Long curved seams from the shoulder over the bust, made famous by the House of Worth.',
    amounts: { era: { princess: 'shoulder', darts: 'bust_waist' } },
    on: (c) => (c.princess ?? 'none') !== 'none',
    off: { princess: undefined },
  },
];

/** The amounts a detail offers, in dial order. */
export const amountsOf = (d: EraDetail) => AMOUNTS.filter(([a]) => d.amounts[a]);

/** The amount a tap starts at: True to era where the detail has it. */
export const startAmount = (d: EraDetail): Amount => (d.amounts.era ? 'era' : amountsOf(d)[0][0]);

/** Which amount the design is at now, when it matches one exactly. */
export function amountNow(d: EraDetail, c: BodiceChoices): Amount | undefined {
  if (!d.on(c)) return undefined;
  return amountsOf(d).find(([a]) => Object.entries(d.amounts[a]!).every(([k, v]) => (k === 'length' || k === 'neckline' || k === 'darts' ? true : (c as unknown as Record<string, unknown>)[k] === v)))?.[0];
}

/** A sleeve detail on a sleeveless design brings a sleeve the shape can take: a gigot, bishop or engageante a long or
 *  three-quarter one, a puff, flutter or cap a short one, a pagoda below the elbow. */
const SLEEVE_LENGTHS: Record<string, NonNullable<BodiceChoices['sleeve']>[]> = {
  gigot: ['long', 'three_quarter'],
  bishop: ['long', 'three_quarter'],
  pagoda: ['three_quarter', 'elbow', 'long'],
  engageante: ['three_quarter', 'elbow'],
  puff: ['short', 'elbow'],
  flutter: ['short'],
  cap: ['short'],
};

/** The design with the detail on, at an amount. Choices set to undefined are taken off, so the design reads as if they
 *  had never been picked. */
export function withDetail(c: BodiceChoices, d: EraDetail, amount: Amount): BodiceChoices {
  const patch = d.amounts[amount] ?? d.amounts[startAmount(d)]!;
  const lengths = SLEEVE_LENGTHS[d.id];
  const sleeve = lengths ? { sleeve: sleeveAt(c, lengths), sleeveCm: undefined } : {};
  // A sleeve needs shoulders to hang from: a strapless, cami or one-shoulder top goes back to a crew neck for it.
  const shoulders = lengths && (isTop(c.neckline) || c.neckline === 'one_shoulder') ? { neckline: 'crew' as const, structure: undefined } : {};
  // A corset bodice needs a top edge below the shoulders: a sweetheart, unless one is already chosen.
  const top = d.id === 'corset' && !isTop(c.neckline) ? { neckline: 'sweetheart' as const, sleeve: 'none' as const, collar: undefined } : {};
  return strip({ ...c, ...shoulders, ...sleeve, ...top, ...patch } as BodiceChoices);
}

/** The design with the detail taken off. */
export const withoutDetail = (c: BodiceChoices, d: EraDetail): BodiceChoices => strip({ ...c, ...d.off } as BodiceChoices);

function strip(c: BodiceChoices): BodiceChoices {
  const out = { ...c } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as unknown as BodiceChoices;
}

/** The details a design can take: all of them on a top, all but the top-only ones on a dress. */
export const detailsFor = (garment: 'bodice' | 'dress') => ERA_DETAILS.filter((d) => garment === 'bodice' || !d.topOnly);
