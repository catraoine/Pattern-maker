import { beforeEach, describe, expect, it, vi } from 'vitest';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

// Counts kept in memory, by key, so a test can see which allowance a reading came out of.
const counts = vi.hoisted(() => new Map<string, number>());
vi.mock('./blobCounts', () => ({
  blobCounts: (store: string) => ({
    get: async (k: string) => counts.get(`${store}:${k}`) ?? 0,
    take: async (k: string, cap: number) => {
      const n = counts.get(`${store}:${k}`) ?? 0;
      if (n >= cap) return false;
      counts.set(`${store}:${k}`, n + 1);
      return true;
    },
  }),
}));
// Never reaches the API in a test: the reader is checked on its own in analyze.test.ts.
vi.mock('../photo/analyze', async (real) => ({
  ...(await real<typeof import('../photo/analyze')>()),
  analyzePhoto: async (_input: unknown, _client: unknown, tally?: { in: number; out: number }) => {
    if (tally) Object.assign(tally, { in: 1200, out: 300 });
    return { ok: true, reading: { garment: 'dress', missing: [] } };
  },
}));

// Made-up codes, never live ones.
const env: Record<string, string | undefined> = { ANTHROPIC_API_KEY: 'test-key', TESTER_CODES: 'EXAMPLE-TESTER-1', EVAL_CODES: 'EXAMPLE-EVAL-1' };
(globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (n: string) => env[n] } };

const send = async (code?: string) => {
  const { default: handler } = await import('../../netlify/functions/analyze-photo.mjs');
  const req = new Request('https://example.test/.netlify/functions/analyze-photo', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(code ? { 'x-tester-code': code } : {}) }, body: JSON.stringify({ image: 'aGVsbG8=', mediaType: 'image/jpeg' }) });
  return handler(req, { ip: '203.0.113.7' });
};
const read = async (code?: string) => (await send(code)).status;
const testerReads = () => [...counts.entries()].filter(([k]) => k.startsWith('photo-limits:') && k.includes('/testers/all')).reduce((t, [, n]) => t + n, 0);

describe('analyze-photo function, the test-set code', () => {
  beforeEach(() => counts.clear());
  it('counts a test-set code in the testers\' allowance, like a tester code', async () => {
    expect(await read('EXAMPLE-EVAL-1')).toBe(200);
    expect(await read('EXAMPLE-TESTER-1')).toBe(200);
    expect(testerReads()).toBe(2);
  });
  it('gives no one without a code more than the everyday five', async () => {
    for (let i = 0; i < 5; i++) expect(await read()).toBe(200);
    expect(await read()).toBe(429);
    expect(await read('NOT-A-CODE')).toBe(429);
    expect(testerReads()).toBe(0);
  });
  it('still takes tester codes when there is no test-set code set', async () => {
    env.EVAL_CODES = undefined;
    expect(await read('EXAMPLE-TESTER-1')).toBe(200);
    expect(await read('EXAMPLE-EVAL-1')).toBe(200);
    expect(testerReads()).toBe(1);
    env.EVAL_CODES = 'EXAMPLE-EVAL-1';
  });

  it('tells only the test-set code what a reading cost', async () => {
    expect((await (await send('EXAMPLE-EVAL-1')).json()).tokens).toEqual({ in: 1200, out: 300 });
    expect((await (await send('EXAMPLE-TESTER-1')).json()).tokens).toBeUndefined();
    expect((await (await send()).json()).tokens).toBeUndefined();
  });
});
