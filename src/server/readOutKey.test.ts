import { describe, expect, it, vi } from 'vitest';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

vi.mock('@netlify/blobs', () => ({
  getStore: () => ({ get: async () => null, list: async () => ({ blobs: [] }), getWithMetadata: async () => null, setJSON: async () => ({ modified: true }) }),
}));
const env: Record<string, string | undefined> = { STATS_KEY: 'example-stats-key-0123456789' };
(globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (n: string) => env[n] } };

const read = async (address: string, header?: string) => {
  const { default: handler } = await import('../../netlify/functions/report.mjs');
  const res = await handler(new Request(`https://example.test/.netlify/functions/report${address}`, { headers: header ? { 'x-stats-key': header } : {} }));
  return { status: res.status, error: ((await res.json()) as { error?: string }).error };
};

// Coding rule 8: keys go in headers, never in web addresses. The read-out took its key in the address too, for opening
// in a browser, and an address stays in browser history and server logs (security review Dec 23, SR6).
describe('the report read-out key', () => {
  it('is taken from the header', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ users: [] }));
    expect((await read('?days=3', 'example-stats-key-0123456789')).status).toBe(200);
    vi.unstubAllGlobals();
  });
  it('is turned away in the address, even when right', async () => {
    expect(await read('?key=example-stats-key-0123456789')).toEqual({ status: 401, error: 'key_in_header' });
    expect(await read('?days=3')).toEqual({ status: 401, error: 'wrong_key' });
  });
});
