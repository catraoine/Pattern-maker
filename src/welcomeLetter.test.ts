import { describe, expect, it } from 'vitest';
import { LETTER_KEY, cleanLetter, letterDone, letterFromLink, letterToShow, withoutLetter } from './welcomeLetter';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

// Made-up ids, the shape of the real ones (24 base64url characters); none is a live letter.
const A = 'exampleLetterIdAAAAAAAAA';
const B = 'exampleLetterIdBBBBBBBBB';

describe('the letter id on a link', () => {
  it('reads a long random id after the #, and nothing shorter or stranger', () => {
    expect(letterFromLink(`#letter=${A}`)).toBe(A);
    expect(letterFromLink('#letter=short')).toBeUndefined();
    expect(letterFromLink(`#letter=${A.slice(0, 20)}%2F%2F`)).toBeUndefined();
    expect(letterFromLink('')).toBeUndefined();
  });

  it('comes out of the address after the #, leaving the tester code and the rest', () => {
    expect(withoutLetter('/', '?tester=EXAMPLE', `#letter=${A}`)).toBe('/?tester=EXAMPLE');
    expect(withoutLetter('/', '', `#letter=${A}`)).toBe('/');
    expect(withoutLetter('/', '?src=ig', `#x=1&letter=${A}`)).toBe('/?src=ig#x=1');
  });
});

describe('a letter plays once on a device', () => {
  it('waits from the link until it has played, then never again', () => {
    const store = memory();
    expect(letterToShow(`#letter=${A}`, store)).toBe(A);
    // The address has lost the id (or the fetch failed offline): the next visit still has it waiting.
    expect(letterToShow('', store)).toBe(A);
    letterDone(A, store);
    expect(letterToShow('', store)).toBeUndefined();
    // The same link opened again, or its home-screen icon: nothing plays.
    expect(letterToShow(`#letter=${A}`, store)).toBeUndefined();
    // Another letter still plays.
    expect(letterToShow(`#letter=${B}`, store)).toBe(B);
  });

  it('keeps a first letter waiting when a second link opens on the same device', () => {
    const store = memory();
    letterToShow(`#letter=${A}`, store);
    expect(letterToShow(`#letter=${B}`, store)).toBe(B);
    letterDone(B, store);
    expect(letterToShow('', store)).toBe(A);
    letterDone(A, store);
    expect(letterToShow('', store)).toBeUndefined();
  });

  it('reads broken or missing storage as nothing shown, and still works with no storage at all', () => {
    const store = memory();
    store.setItem(LETTER_KEY, '{not json');
    expect(letterToShow(`#letter=${A}`, store)).toBe(A);
    store.setItem(LETTER_KEY, JSON.stringify({ pending: 'x', shown: 'no' }));
    expect(letterToShow('', store)).toBeUndefined();
    expect(letterToShow(`#letter=${A}`, undefined)).toBe(A);
    expect(() => letterDone(A, undefined)).not.toThrow();
  });

  it('keeps only the last 20 shown', () => {
    const store = memory();
    for (let i = 0; i < 25; i++) letterDone(`exampleLetterId${String(i).padStart(9, '0')}`, store);
    expect((JSON.parse(store.m.get(LETTER_KEY) ?? '{}') as { shown: string[] }).shown).toHaveLength(20);
  });
});

describe('a stored letter', () => {
  const good = { first: 'Sam', paragraphs: ['A made-up first paragraph.', '  ', 'A second.'], signoff: 'With thanks,\nA. Writer' };

  it('is trimmed, its empty paragraphs dropped', () => {
    expect(cleanLetter(good)).toEqual({ first: 'Sam', paragraphs: ['A made-up first paragraph.', 'A second.'], signoff: 'With thanks,\nA. Writer' });
  });

  it('keeps a one-line sign-off with a heart as it is', () => {
    expect(cleanLetter({ ...good, signoff: 'A. Writer \u{1F90D}' })?.signoff).toBe('A. Writer \u{1F90D}');
  });

  it('is nothing when a part is missing, the wrong kind or too long', () => {
    expect(cleanLetter(null)).toBeNull();
    expect(cleanLetter('text')).toBeNull();
    expect(cleanLetter({ ...good, first: '' })).toBeNull();
    expect(cleanLetter({ ...good, paragraphs: [] })).toBeNull();
    expect(cleanLetter({ ...good, paragraphs: 'one' })).toBeNull();
    expect(cleanLetter({ ...good, signoff: 3 })).toBeNull();
    expect(cleanLetter({ ...good, paragraphs: ['x'.repeat(701)] })).toBeNull();
    expect(cleanLetter({ ...good, paragraphs: Array(7).fill('x') })).toBeNull();
  });
});
