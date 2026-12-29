import { describe, expect, it, vi } from 'vitest';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

// The counter can be made unreachable, to check the cap fails closed.
const counter = vi.hoisted(() => ({ down: false, stores: [] as string[] }));
vi.mock('./blobCounts', () => ({
  blobCounts: (name: string) => ({
    get: async () => {
      if (counter.down) throw new Error('store unreachable');
      return 0;
    },
    take: async () => {
      if (counter.down) throw new Error('store unreachable');
      counter.stores.push(name);
      return true;
    },
  }),
}));
// Never reaches the API in a test: the reader is checked on its own in fitFlags.test.ts.
const read = vi.hoisted(() => vi.fn(async () => ({ ok: true, flags: {}, score: 0 })));
vi.mock('../photo/fitFlags', async (orig) => ({ ...(await orig<object>()), readFitPhotos: read }));

// Example codes only: never live ones.
const env: Record<string, string | undefined> = { ANTHROPIC_API_KEY: 'test-key', TESTER_CODES: 'tester-example', EVAL_CODES: 'eval-example' };
(globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (n: string) => env[n] } };

const call = async (code?: string) => {
  const { default: handler } = await import('../../netlify/functions/analyze-photo.mjs');
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(code ? { 'x-tester-code': code } : {}) };
  const req = new Request('https://example.test/.netlify/functions/analyze-photo', { method: 'POST', headers, body: JSON.stringify({ image: 'aGVsbG8=', mediaType: 'image/jpeg', view: 'fit' }) });
  const res = await handler(req, { ip: '203.0.113.9' });
  return { status: res.status, body: (await res.json()) as { ok: boolean; error?: string } };
};

describe('fit flags through analyze-photo', () => {
  it('turns away a visitor and a tester code without reading', async () => {
    expect(await call()).toEqual({ status: 403, body: { ok: false, error: 'limit_reached' } });
    expect(await call('tester-example')).toEqual({ status: 403, body: { ok: false, error: 'limit_reached' } });
    expect(read).not.toHaveBeenCalled();
  });

  it('reads with the photo reader\'s own code, counted apart from everyone\'s readings', async () => {
    counter.stores = [];
    expect((await call('eval-example')).status).toBe(200);
    expect(read).toHaveBeenCalledTimes(1);
    expect(counter.stores).toContain('fit-flag-limits');
    expect(counter.stores).not.toContain('photo-limits');
  });

  it('says no when the counter cannot be reached', async () => {
    counter.down = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // The code check can't be counted either, so the code isn't taken: nothing is read.
    expect((await call('eval-example')).body).toEqual({ ok: false, error: 'limit_reached' });
    expect(read).toHaveBeenCalledTimes(1);
    counter.down = false;
  });
});
