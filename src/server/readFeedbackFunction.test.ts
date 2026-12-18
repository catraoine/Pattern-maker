import { beforeEach, describe, expect, it, vi } from 'vitest';
// A test file can't sit beside the function: Netlify would deploy it as a function of its own.

const counter = vi.hoisted(() => ({ down: false }));
vi.mock('./blobCounts', () => ({
  blobCounts: () => ({
    get: async () => {
      if (counter.down) throw new Error('store unreachable');
      return 0;
    },
    take: async () => {
      if (counter.down) throw new Error('store unreachable');
      return true;
    },
  }),
}));
const saved = vi.hoisted(() => new Map<string, Map<string, unknown>>());
vi.mock('@netlify/blobs', () => ({
  getStore: (name: string) => {
    const s = saved.get(name) ?? new Map<string, unknown>();
    saved.set(name, s);
    return { set: async (k: string, v: unknown) => void s.set(k, v), setJSON: async (k: string, v: unknown) => void s.set(k, v) };
  },
}));

const call = async (body: object) => {
  const { default: handler } = await import('../../netlify/functions/read-feedback.mjs');
  const req = new Request('https://example.test/.netlify/functions/read-feedback', { method: 'POST', body: JSON.stringify(body) });
  const res = await handler(req, { ip: '203.0.113.9' });
  return { status: res.status, body: (await res.json()) as { ok: boolean; error?: string } };
};

const no = { verdict: 'no', off: ['seam'], note: 'no seam on it', reading: { garment: 'top' }, piece: 'dress', drafted: {} };

describe('read-feedback function, end to end', () => {
  beforeEach(() => {
    counter.down = false;
    saved.clear();
  });

  it('keeps a shared photo apart from the answer, under the same key', async () => {
    expect(await call({ ...no, photo: { image: 'aGVsbG8=', mediaType: 'image/jpeg' } })).toEqual({ status: 200, body: { ok: true } });
    const [[key, answer]] = [...saved.get('read-feedback')!];
    expect(answer).toMatchObject({ verdict: 'no', off: ['seam'], photo: true });
    expect(JSON.stringify(answer)).not.toContain('aGVsbG8=');
    expect(saved.get('read-feedback-photos')!.get(key)).toBe('aGVsbG8=');
  });

  it('stores an answer without a photo when none was shared', async () => {
    expect((await call(no)).status).toBe(200);
    expect([...saved.get('read-feedback')!.values()][0]).toMatchObject({ photo: false });
    expect(saved.get('read-feedback-photos')).toBeUndefined();
  });

  it('stores nothing when the counter is down', async () => {
    counter.down = true;
    expect(await call(no)).toEqual({ status: 502, body: { ok: false, error: 'failed' } });
    expect(saved.size).toBe(0);
  });

  it('turns away a body that is not an answer', async () => {
    expect((await call({ verdict: 'maybe' })).status).toBe(400);
  });
});
