import { describe, expect, it, vi } from 'vitest';

// Learning in the house is read once when the app loads, like the owner view it rides on, so each case loads afresh.
const KEY = 'pattern-maker:owner-view';
const local = new Map<string, string>();
const session = new Map<string, string>();
const fake = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
vi.stubGlobal('localStorage', fake(local));
vi.stubGlobal('sessionStorage', fake(session));

async function load(owner: boolean) {
  local.clear();
  session.clear();
  if (owner) local.set(KEY, '1');
  vi.resetModules();
  return import('./houseLessons');
}
/** A new visit: what the tab remembered is gone, what the device kept stays. */
const newVisit = () => session.clear();

describe('learning in the house', () => {
  it('stays shut outside the owner view, so testers see the rooms as they were', async () => {
    const h = await load(false);
    expect(h.lessonFor('style')).toBeUndefined();
    h.keep('lessons', 's-bias');
    expect(h.notebook().lessons).toEqual([]);
  });

  it("shows the room's own note first, then one more of the deck each visit, then round again", async () => {
    const h = await load(true);
    const deck = h.ALL_LESSONS.filter((l) => l.id.startsWith('p-')).map((l) => l.id);
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < deck.length + 3; i++) {
      seen.push(h.lessonFor('print')?.id);
      // The same card however often the tag is opened on one visit.
      expect(h.lessonFor('print')?.id).toBe(seen[i]);
      newVisit();
    }
    expect(seen).toEqual([undefined, ...deck, undefined, deck[0]]);
  });

  it('keeps each found thing once', async () => {
    const h = await load(true);
    h.keep('lessons', 't-pin');
    h.keep('lessons', 't-pin');
    h.keep('words', 'dart');
    expect(h.notebook()).toEqual({ lessons: ['t-pin'], words: ['dart'] });
  });

  it('writes plainly: unique ids, no colons, middle dots or emoji, short enough for a card', async () => {
    const h = await load(true);
    const ids = h.ALL_LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of h.ALL_LESSONS) {
      expect(l.line).not.toMatch(/[:·]|\p{Extended_Pictographic}/u);
      expect(l.line.length).toBeLessThan(160);
      // Every line cites where it was checked (Cat's standard, Dec 25: real sources only).
      expect(l.source).toMatch(/^https:\/\/[\w.-]+\.\w+\//);
    }
  });
});
