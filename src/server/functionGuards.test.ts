import { describe, expect, it, vi } from 'vitest';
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
// The read-out's stores, empty.
vi.mock('@netlify/blobs', () => ({
  getStore: () => ({ get: async () => null, list: async () => ({ blobs: [] }), getWithMetadata: async () => null, setJSON: async () => ({ modified: true }) }),
}));

const env: Record<string, string | undefined> = { TESTER_CODES: 'example-code,other-code', RESEND_API_KEY: 'test-resend', STATS_KEY: 'example-stats-key-0123456789' };
(globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (n: string) => env[n] } };

const pdf = Buffer.from('%PDF-1.7 test').toString('base64');

// Security pass, Dec 23: "Email me the PDF" checked the tester code in its header on every request without counting it,
// so codes could be tried there about 14,000 times a day from one address (the tester check allows 10), and a right
// guess let anyone send our email to any address.
describe('Email me the PDF, without signing in', () => {
  const call = async (code: string, ip: string) => {
    const { default: handler } = await import('../../netlify/functions/email-pdf.mjs');
    const body = JSON.stringify({ to: 'sewist@example.com', title: 'knee A-line skirt', fileName: 'knee-a-line-skirt-letter.pdf', pdf });
    const req = new Request('https://example.test/.netlify/functions/email-pdf', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-tester-code': code }, body });
    return (await handler(req, { ip })).status;
  };

  it('counts each tester code it checks, so codes cannot be guessed there', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ id: 'sent' }));
    expect(await call('guess-a', '203.0.113.1')).toBe(403);
    for (let i = 0; i < 9; i++) await call(`guess-${i}`, '203.0.113.1');
    // The address has had its 10 checks for the day: even a right code is no longer checked.
    expect(await call('example-code', '203.0.113.1')).toBe(429);
    // A signed-out visitor with no code is still asked to sign in, and nothing is counted for them.
    for (let i = 0; i < 12; i++) expect(await call('', '203.0.113.3')).toBe(403);
    expect(await call('example-code', '203.0.113.3')).toBe(200);
    // Another address still can check a code, and a tester's send goes out.
    expect(await call('example-code', '203.0.113.2')).toBe(200);
    vi.unstubAllGlobals();
  });
});

// The owner's read-out holds every sign-up's email: a wrong key could be tried without end.
describe('the report read-out', () => {
  const read = async (key: string, ip: string) => {
    const { default: handler } = await import('../../netlify/functions/report.mjs');
    const req = new Request('https://example.test/.netlify/functions/report', { headers: { 'x-stats-key': key } });
    return (await handler(req, { ip })).status;
  };

  it('stops checking keys from an address after 200 tries a day', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ users: [] }));
    expect(await read('wrong-0', '198.51.100.1')).toBe(401);
    // Sent all at once, so none can slip past the count.
    await Promise.all(Array.from({ length: 199 }, (_, i) => read(`wrong-${i + 1}`, '198.51.100.1')));
    expect(await read('example-stats-key-0123456789', '198.51.100.1')).toBe(429);
    // The right key from elsewhere still reads it.
    expect(await read('example-stats-key-0123456789', '198.51.100.2')).toBe(200);
    vi.unstubAllGlobals();
  });

  it('is rate limited by Netlify, so a script cannot flood the daily counts behind the weekly numbers', async () => {
    const { config } = (await import('../../netlify/functions/report.mjs')) as { config?: { rateLimit?: { windowLimit: number } } };
    expect(config?.rateLimit?.windowLimit).toBeGreaterThan(0);
  });
});

// The tester check's whole-site cap was 500 a day: junk sent from enough addresses locked every real tester out of
// their code check for the day, the lockout body-scan was fixed for on Nov 15.
describe('the tester code check', () => {
  const check = async (code: string, ip: string) => {
    const { default: handler } = await import('../../netlify/functions/tester.mjs');
    const req = new Request('https://example.test/.netlify/functions/tester', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const res = await handler(req, { ip });
    return { status: res.status, body: (await res.json()) as { tester?: boolean } };
  };

  it('still answers a real tester after 600 junk checks from 60 addresses', async () => {
    for (let a = 0; a < 60; a++) for (let i = 0; i < 10; i++) await check(`junk-${i}`, `192.0.2.${a}`);
    expect(await check('example-code', '192.0.2.250')).toEqual({ status: 200, body: { ok: true, tester: true } });
  });

  it('is rate limited by Netlify before it starts', async () => {
    const { config } = (await import('../../netlify/functions/tester.mjs')) as { config?: { rateLimit?: { windowLimit: number } } };
    expect(config?.rateLimit?.windowLimit).toBeGreaterThan(0);
  });
});
