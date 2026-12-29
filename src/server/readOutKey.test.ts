import { describe, expect, it, vi } from 'vitest';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

// The stand-in store has set() too: the read-out now counts each try before it checks the key (security pass, Dec 23).
vi.mock('@netlify/blobs', () => ({
  getStore: () => ({ get: async () => null, list: async () => ({ blobs: [] }), getWithMetadata: async () => null, set: async () => ({ modified: true }), setJSON: async () => ({ modified: true }) }),
}));
const env: Record<string, string | undefined> = { STATS_KEY: 'example-stats-key-0123456789', SUPABASE_URL: 'https://auth.example.test', SUPABASE_SERVICE_ROLE_KEY: 'example-service', OWNER_EMAILS: 'owner@example.com' };
(globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (n: string) => env[n] } };

const read = async (address: string, header?: string, token?: string) => {
  const { default: handler } = await import('../../netlify/functions/report.mjs');
  const headers: Record<string, string> = { ...(header ? { 'x-stats-key': header } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await handler(new Request(`https://example.test/.netlify/functions/report${address}`, { headers }));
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

  // So the owner can still open it from a browser, from the button in Your account's Owner view.
  it("opens for the owner's own confirmed sign-in, and for nobody else's", async () => {
    const who: Record<string, { email: string; email_confirmed_at: string | null }> = {
      'owner-token': { email: 'Owner@example.com', email_confirmed_at: '2026-12-01' },
      'unconfirmed-token': { email: 'owner@example.com', email_confirmed_at: null },
      'other-token': { email: 'someone@example.com', email_confirmed_at: '2026-12-01' },
    };
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (url.endsWith('/auth/v1/user')) {
        const t = (init.headers as Record<string, string>).Authorization.replace('Bearer ', '');
        return who[t] ? Response.json(who[t]) : new Response('{}', { status: 401 });
      }
      return Response.json({ users: [] });
    });
    expect((await read('?days=90&download=1', undefined, 'owner-token')).status).toBe(200);
    expect((await read('?days=90', undefined, 'unconfirmed-token')).status).toBe(401);
    expect((await read('?days=90', undefined, 'other-token')).status).toBe(401);
    expect((await read('?days=90', undefined, 'made-up')).status).toBe(401);
    vi.unstubAllGlobals();
  });
});
