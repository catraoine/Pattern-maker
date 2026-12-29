// The welcome back letter for round 2 fit testers (Cat, Dec 29): a returning tester's own link carries a letter id
// after a # (maisontrace.co/?tester=CODE#letter=ID), and the first time it opens, a short handwritten letter comes out of an
// envelope, thanking them and saying what was fixed from their round 1 notes. Every tester shares one code, so the code
// can't say who is who; the id does. It is long and random, so one letter can't be found by trying ids.
// The id sits after the #, which a browser never sends to the server, so it stays out of the site's page logs.
// The letters themselves are private: they live in Netlify Blobs (netlify/functions/welcome-letter.mts serves them,
// scripts/write-welcome-letters.ts writes them), never in this repo.

export interface Letter {
  /** The name it opens with: "Dear ...". */
  first: string;
  paragraphs: string[];
  /** How it ends, a line break allowed ("With thanks," then a name). */
  signoff: string;
}

/** Long enough that ids can't be guessed (22 base64url characters is 132 random bits), short enough to sit in a link. */
const ID = /^[A-Za-z0-9_-]{22,64}$/;

export const isLetterId = (id: unknown): id is string => typeof id === 'string' && ID.test(id);

// Bounds that keep a letter short enough to read on a phone, and stop a broken entry from filling the screen.
const MAX = { first: 40, paragraphs: 6, paragraph: 700, signoff: 80 };

/** A letter as stored, checked and trimmed, or null when it isn't one (an old or broken entry shows nothing). */
export function cleanLetter(value: unknown): Letter | null {
  if (!value || typeof value !== 'object') return null;
  const { first, paragraphs, signoff } = value as Record<string, unknown>;
  if (typeof first !== 'string' || typeof signoff !== 'string' || !Array.isArray(paragraphs)) return null;
  const paras = paragraphs.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean);
  const name = first.trim();
  const end = signoff.trim();
  if (!name || !end || !paras.length) return null;
  if (name.length > MAX.first || end.length > MAX.signoff || paras.length > MAX.paragraphs || paras.some((p) => p.length > MAX.paragraph)) return null;
  return { first: name, paragraphs: paras, signoff: end };
}

/** The letter id on a link (#letter=...), if it is one. */
export function letterFromLink(hash: string): string | undefined {
  const id = new URLSearchParams(hash.replace(/^#/, '')).get('letter')?.trim();
  return isLetterId(id) ? id : undefined;
}

/** The address without its letter id, so the id doesn't sit in the address bar or go out in a shared link. */
export function withoutLetter(path: string, search: string, hash: string): string {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  params.delete('letter');
  const rest = params.toString();
  return `${path}${search}${rest ? `#${rest}` : ''}`;
}

// What this device knows about letters: the ones waiting to be shown (kept, so a letter whose fetch failed offline, or
// whose tab was shut before it opened, still comes next visit, though the id is gone from the address) and the ones
// already shown, so each plays once. A list, so a second link opened on the same device doesn't lose the first.
// Outside the app's saved work ("pattern-maker:" keys), as the waitlist access is, so a fresh start doesn't play it again.
export const LETTER_KEY = 'maison-trace-letter';
const KEEP_SHOWN = 20;

type Store = Pick<Storage, 'getItem' | 'setItem'> | undefined;

interface Kept {
  pending: string[];
  shown: string[];
}

const local = (): Store => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

function read(storage: Store): Kept {
  try {
    const v = JSON.parse(storage?.getItem(LETTER_KEY) ?? 'null') as Partial<Kept> | null;
    // Anything missing or broken reads as nothing waiting and nothing shown yet.
    const ids = (x: unknown) => (Array.isArray(x) ? x.filter(isLetterId) : []);
    return { pending: ids(v?.pending), shown: ids(v?.shown) };
  } catch {
    return { pending: [], shown: [] };
  }
}

function write(storage: Store, kept: Kept) {
  try {
    storage?.setItem(LETTER_KEY, JSON.stringify(kept));
  } catch {
    // Storage off (a private window): the letter may play again next visit, which is better than never.
  }
}

/** Keeps a link's letter id to show, unless it has been shown here before; gives the letter to show now, if any (the
 *  link's own first, then any still waiting from before). */
export function letterToShow(hash: string, storage: Store = local()): string | undefined {
  const kept = read(storage);
  const id = letterFromLink(hash);
  if (id && !kept.shown.includes(id) && !kept.pending.includes(id)) write(storage, { ...kept, pending: [...kept.pending, id].slice(-KEEP_SHOWN) });
  return id && !kept.shown.includes(id) ? id : kept.pending[0];
}

/** The letter has opened (or there is none for its id): it won't play on this device again. */
export function letterDone(id: string, storage: Store = local()) {
  const kept = read(storage);
  write(storage, { pending: kept.pending.filter((p) => p !== id), shown: [...kept.shown.filter((s) => s !== id), id].slice(-KEEP_SHOWN) });
}

type Fetched = { letter: Letter | null } | 'failed';

/** Asks the welcome letter function for a letter. The id goes in the body, so it isn't kept in any address log. */
export async function fetchLetter(id: string): Promise<Fetched> {
  try {
    const res = await fetch('/.netlify/functions/welcome-letter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; letter?: unknown };
    if (!data.ok) return 'failed';
    return { letter: cleanLetter(data.letter) };
  } catch {
    return 'failed';
  }
}
