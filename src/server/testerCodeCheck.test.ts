import { describe, expect, it } from 'vitest';
import type { CountStore } from '../photo/limit';
import { CODE_CHECKS, codeKindCounted, testerCodeCounted } from './testerCodeCheck';

const memory = (): CountStore => {
  const data = new Map<string, number>();
  return {
    get: async (k) => data.get(k) ?? 0,
    take: async (k, cap) => {
      const n = data.get(k) ?? 0;
      if (n >= cap) return false;
      data.set(k, n + 1);
      return true;
    },
  };
};

describe('a tester code sent with a photo, an idea or fit words', () => {
  it('stops checking codes from an address after 30 a day, so a right one cannot be told apart', async () => {
    const store = memory();
    // A tester sending their code with each of their 20 requests is never cut off.
    for (let i = 0; i < 20; i++) expect(await testerCodeCounted('example-code', 'example-code', store, 't', 'photo')).toBe(true);
    expect(await testerCodeCounted('example-code', 'example-code', store, 'a', 'photo')).toBe(true);
    // Guesses sent all at once are each counted before they are checked.
    await Promise.all(Array.from({ length: CODE_CHECKS - 1 }, (_, i) => testerCodeCounted(`guess-${i}`, 'example-code', store, 'a', 'photo')));
    expect(await testerCodeCounted('example-code', 'example-code', store, 'a', 'photo')).toBe(false);
    // Another address, and the next day, are checked as before.
    expect(await testerCodeCounted('example-code', 'example-code', store, 'b', 'photo')).toBe(true);
    expect(await testerCodeCounted('example-code', 'example-code', store, 'a', 'photo', new Date(Date.now() + 86_400_000))).toBe(true);
  });

  it('counts each place apart, so a tester reading photos with their checks keeps her whole allowance', async () => {
    const store = memory();
    // A tester's 20 readings, each with its self-check, and her fit words and ideas, all with her code.
    for (let i = 0; i < 20; i++) for (const place of ['photo', 'check', 'fit-words', 'idea'] as const) expect(await testerCodeCounted('example-code', 'example-code', store, 't', place), `${place} ${i}`).toBe(true);
  });

  it('counts nothing when no code is sent, and never lets a code through when the counter is down', async () => {
    const store = memory();
    for (let i = 0; i < 20; i++) expect(await testerCodeCounted(null, 'example-code', store, 'c', 'photo')).toBe(false);
    expect(await testerCodeCounted('example-code', 'example-code', store, 'c', 'photo')).toBe(true);
    const down: CountStore = { get: async () => Promise.reject(new Error('down')), take: async () => Promise.reject(new Error('down')) };
    expect(await testerCodeCounted('example-code', 'example-code', down, 'c', 'photo')).toBe(false);
  });

  it('says whether a code is a tester code or the test-set code, counting it once', async () => {
    const seen: string[] = [];
    const store = { get: async () => 0, take: async (k: string) => (seen.push(k), true) };
    expect(await codeKindCounted('example-tester', 'example-tester', 'example-eval', store, 'v', 'photo')).toBe('tester');
    expect(await codeKindCounted('example-eval', 'example-tester', 'example-eval', store, 'v', 'photo')).toBe('eval');
    expect(await codeKindCounted('example-wrong', 'example-tester', 'example-eval', store, 'v', 'photo')).toBe(null);
    expect(await codeKindCounted('example-eval', 'example-tester', undefined, store, 'v', 'photo')).toBe(null);
    expect(seen).toHaveLength(4);
  });

  it('is used by the photo, idea and fit words functions', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['analyze-photo', 'describe-idea', 'describe-fit']) {
      const src = readFileSync(new URL(`../../netlify/functions/${f}.mts`, import.meta.url), 'utf8');
      expect(src, f).toContain('testerCodeCounted(');
      expect(src, f).not.toContain('isTesterCode(');
    }
  });
});
