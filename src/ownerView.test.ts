import { afterEach, describe, expect, it, vi } from 'vitest';

// The owner view is read once when the app loads, so each case loads the modules afresh on a device in a given state.
const KEY = 'pattern-maker:owner-view';
const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });

async function load(on: boolean) {
  store.clear();
  if (on) store.set(KEY, '1');
  vi.resetModules();
  return { view: await import('./ownerView'), launch: await import('./launch'), lingerie: await import('./lingerieFlag') };
}

describe('owner view', () => {
  afterEach(() => store.clear());

  it('on a device the server said is the owner: lingerie and swim show, and menswear opens', async () => {
    const { view, launch, lingerie } = await load(true);
    expect(view.ownerViewOn).toBe(true);
    expect(lingerie.lingerieShown).toBe(true);
    expect(launch.menswearOpen()).toBe(true);
  });

  it('picking menswear on the owner view leaves nothing open after sign-out', async () => {
    const { launch } = await load(true);
    launch.keepMenswear();
    expect(store.has('maison-trace-menswear')).toBe(false);
  });

  it('everywhere else nothing new shows', async () => {
    const { view, launch, lingerie } = await load(false);
    expect(view.ownerViewOn).toBe(false);
    expect(lingerie.lingerieShown).toBe(false);
    expect(launch.menswearOpen()).toBe(false);
  });

  it('asks for a reload only when the answer differs from how the app loaded', async () => {
    const { view } = await load(true);
    expect(view.rememberOwnerView(true)).toBe(false);
    expect(view.rememberOwnerView(false)).toBe(true);
    expect(store.has(KEY)).toBe(false);
  });

  it('lists every hidden collection the owner asked to see', async () => {
    const { view } = await load(false);
    expect(view.HIDDEN_COLLECTIONS.map((c) => c.name)).toEqual(['Swim and lingerie', 'Menswear', 'Kids', 'Home']);
  });
});
