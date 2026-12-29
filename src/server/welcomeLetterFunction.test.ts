import { beforeEach, describe, expect, it, vi } from 'vitest';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

// The counters run in memory here; in production they are Netlify Blobs. `down` makes the counter unreachable.
const state = vi.hoisted(() => ({ down: false, storeDown: false, letters: new Map<string, unknown>() }));
vi.mock('./blobCounts', () => {
  const data = new Map<string, number>();
  return {
    blobCounts: (name: string) => ({
      get: async (k: string) => {
        if (state.down) throw new Error('counter down');
        return data.get(`${name}:${k}`) ?? 0;
      },
      take: async (k: string, cap: number) => {
        if (state.down) throw new Error('counter down');
        const n = data.get(`${name}:${k}`) ?? 0;
        if (n >= cap) return false;
        data.set(`${name}:${k}`, n + 1);
        return true;
      },
    }),
  };
});
vi.mock('@netlify/blobs', () => ({
  getStore: ({ name }: { name: string }) => ({
    get: async (key: string) => {
      if (state.storeDown) throw new Error('store down');
      return name === 'welcome-letters' ? (state.letters.get(key) ?? null) : null;
    },
  }),
}));

// Made-up ids and words; none is a live letter.
const KNOWN = 'exampleLetterIdKKKKKKKKK';
const UNKNOWN = 'exampleLetterIdUUUUUUUUU';
const LETTER = { first: 'Sam', paragraphs: ['A made-up paragraph for the test.'], signoff: 'With thanks,\nA. Writer' };

const call = async (body: unknown, ip: string, method = 'POST') => {
  const { default: handler } = await import('../../netlify/functions/welcome-letter.mjs');
  const req = new Request('https://example.test/.netlify/functions/welcome-letter', { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  const res = await handler(req, { ip });
  return { status: res.status, body: res.status === 405 ? null : ((await res.json()) as { ok: boolean; letter?: unknown; error?: string }), cache: res.headers.get('Cache-Control') };
};

beforeEach(() => {
  state.down = false;
  state.storeDown = false;
  state.letters.clear();
  state.letters.set(KNOWN, LETTER);
});

describe('the welcome letter function', () => {
  it('gives the letter for its id, never kept in a cache', async () => {
    expect(await call({ id: KNOWN }, '203.0.113.1')).toEqual({ status: 200, body: { ok: true, letter: LETTER }, cache: 'no-store' });
  });

  it('says there is no letter for an id it does not know, or a stored entry that is not a letter', async () => {
    expect((await call({ id: UNKNOWN }, '203.0.113.2')).body).toEqual({ ok: true, letter: null });
    state.letters.set(KNOWN, { first: 'Sam' });
    expect((await call({ id: KNOWN }, '203.0.113.2')).body).toEqual({ ok: true, letter: null });
  });

  it('turns away anything but a POST with a long random id', async () => {
    expect((await call(null, '203.0.113.3', 'GET')).status).toBe(405);
    for (const body of ['not json', {}, { id: 'short' }, { id: 42 }, { id: `${KNOWN}/../x` }, { id: 'x'.repeat(65) }]) {
      const r = await call(body, '203.0.113.3');
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(r.body?.error).toBe('bad_id');
    }
  });

  it('stops reading letters for an address after 20 a day', async () => {
    await Promise.all(Array.from({ length: 20 }, () => call({ id: UNKNOWN }, '203.0.113.4')));
    expect(await call({ id: KNOWN }, '203.0.113.4')).toMatchObject({ status: 429, body: { ok: false, error: 'limit_reached' } });
    // Another address still reads its letter.
    expect((await call({ id: KNOWN }, '203.0.113.5')).body?.letter).toEqual(LETTER);
  });

  it('says no when the counter cannot be reached, and never gives the letter uncounted', async () => {
    state.down = true;
    expect(await call({ id: KNOWN }, '203.0.113.6')).toMatchObject({ status: 503, body: { ok: false, error: 'busy' } });
  });

  it('says busy, not "no letter", when the letters cannot be read, so the app tries again next visit', async () => {
    state.storeDown = true;
    expect(await call({ id: KNOWN }, '203.0.113.7')).toMatchObject({ status: 503, body: { ok: false } });
  });

  it('is rate limited by Netlify before it starts', async () => {
    const { config } = (await import('../../netlify/functions/welcome-letter.mjs')) as { config?: { rateLimit?: { windowLimit: number } } };
    expect(config?.rateLimit?.windowLimit).toBeGreaterThan(0);
  });
});
