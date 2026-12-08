import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOwnerEmail } from './owner';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

// The counters run in memory here; in production they are Netlify Blobs.
vi.mock('./blobCounts', () => {
  const data = new Map<string, number>();
  return {
    blobCounts: (name: string) => ({
      get: async (k: string) => data.get(`${name}:${k}`) ?? 0,
      take: async (k: string, cap: number) => {
        const n = data.get(`${name}:${k}`) ?? 0;
        if (n >= cap) return false;
        data.set(`${name}:${k}`, n + 1);
        return true;
      },
    }),
  };
});

const env: Record<string, string | undefined> = { SUPABASE_URL: 'https://example.supabase.test', SUPABASE_SERVICE_ROLE_KEY: 'service-key', OWNER_EMAILS: ' Owner@Example.com , second@example.com' };
(globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (n: string) => env[n] } };

/** Supabase answering "who is this token?" with `user`, or with a refusal when null. */
const supabaseSays = (user: { email?: string; email_confirmed_at?: string | null } | null) =>
  vi.stubGlobal('fetch', async () => (user ? Response.json(user) : new Response('no', { status: 401 })));

const call = async (token?: string, ip = '203.0.113.9') => {
  const { default: handler } = await import('../../netlify/functions/owner.mjs');
  const req = new Request('https://example.test/.netlify/functions/owner', { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const res = await handler(req, { ip });
  return { status: res.status, body: (await res.json()) as { ok: boolean; owner: boolean; error?: string } };
};

describe('isOwnerEmail', () => {
  it('matches a listed address whatever its case and spaces', () => {
    expect(isOwnerEmail('OWNER@example.com', ' owner@example.com, other@example.com ')).toBe(true);
  });
  it('says no to everyone when the list is missing or empty', () => {
    expect(isOwnerEmail('owner@example.com', undefined)).toBe(false);
    expect(isOwnerEmail('owner@example.com', ' , ')).toBe(false);
    expect(isOwnerEmail('', 'owner@example.com')).toBe(false);
  });
  it('never matches part of an address', () => {
    expect(isOwnerEmail('wner@example.com', 'owner@example.com')).toBe(false);
    expect(isOwnerEmail('owner@example.com.evil.test', 'owner@example.com')).toBe(false);
  });
});

describe('owner function', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says yes to the owner, by the email Supabase confirmed for the token', async () => {
    supabaseSays({ email: 'owner@example.com', email_confirmed_at: '2026-12-01T00:00:00Z' });
    expect(await call('good-token')).toEqual({ status: 200, body: { ok: true, owner: true } });
  });

  it('says no to anyone else signed in', async () => {
    supabaseSays({ email: 'sewist@example.com', email_confirmed_at: '2026-12-01T00:00:00Z' });
    expect((await call('good-token')).body.owner).toBe(false);
  });

  it("says no to the owner's address when it was never confirmed", async () => {
    supabaseSays({ email: 'owner@example.com', email_confirmed_at: null });
    expect((await call('good-token')).body.owner).toBe(false);
  });

  it('says no without a token, or with one Supabase refuses', async () => {
    expect(await call()).toEqual({ status: 401, body: { ok: false, owner: false, error: 'signed_out' } });
    supabaseSays(null);
    expect((await call('forged-token')).body.owner).toBe(false);
  });

  it("answers 'failed', not a clear no, when Supabase is down or busy, so the app changes nothing", async () => {
    for (const status of [500, 503, 429]) {
      vi.stubGlobal('fetch', async () => new Response('busy', { status }));
      expect(await call('good-token', `192.0.2.${status % 250}`)).toEqual({ status: 502, body: { ok: false, owner: false, error: 'failed' } });
    }
  });

  it('says no when Supabase cannot be reached (fails closed)', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('down');
    });
    expect(await call('good-token')).toEqual({ status: 502, body: { ok: false, owner: false, error: 'failed' } });
  });

  it('says no to everyone when the owner list is not set up', async () => {
    const was = env.OWNER_EMAILS;
    env.OWNER_EMAILS = undefined;
    try {
      supabaseSays({ email: 'owner@example.com', email_confirmed_at: '2026-12-01T00:00:00Z' });
      expect((await call('good-token')).body).toEqual({ ok: false, owner: false, error: 'not_set_up' });
    } finally {
      env.OWNER_EMAILS = was;
    }
  });

  it('turns away a script hammering it from one visitor', async () => {
    supabaseSays({ email: 'owner@example.com', email_confirmed_at: '2026-12-01T00:00:00Z' });
    for (let i = 0; i < 60; i++) await call('good-token', '198.51.100.7');
    expect(await call('good-token', '198.51.100.7')).toEqual({ status: 429, body: { ok: false, owner: false, error: 'limit_reached' } });
  });
});
