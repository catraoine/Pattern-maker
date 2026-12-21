import { afterEach, describe, expect, it, vi } from 'vitest';
import { orNothing, partFile, reloadForNewRelease } from './load';

// The label sheet on the Print screen crashed for a tester (Nov 23): a release went out while the page was open, the
// reload started, and the label sheet's file came back empty.
describe('a file loaded for part of a screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hands over the file when it arrives', async () => {
    await expect(partFile(Promise.resolve({ a: 1 }))).resolves.toEqual({ a: 1 });
  });

  it('is an error when it comes back empty with no reload under way', async () => {
    await expect(partFile(Promise.resolve(undefined))).rejects.toThrow('came back empty');
  });

  it('waits for the reload, with no error, when a new release is loading', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    vi.stubGlobal('window', { location: { reload: vi.fn() } });
    expect(reloadForNewRelease()).toBe(true);
    const settled = vi.fn();
    partFile(Promise.resolve(undefined)).then(settled, settled);
    await new Promise((r) => setTimeout(r, 20));
    expect(settled).not.toHaveBeenCalled();
  });
});

// A tester's iPhone showed the error screen when Hold to leave a note's file was gone after a release and the page had
// reloaded for one in the minute before (crash report, Dec 8). The notes are an extra: without their file, they're left out.
describe('an extra on top of a screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is the extra itself when its file arrives', async () => {
    const Notes = () => null;
    await expect(orNothing(Promise.resolve(Notes))).resolves.toBe(Notes);
  });

  it('is left out, with no error, when its file is gone and the page already reloaded', async () => {
    const store = new Map<string, string>([['pattern-maker-reloaded', String(Date.now())]]);
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    // A page fresh from its reload: nothing under way in this module yet.
    vi.resetModules();
    const { orNothing: fromFresh } = await import('./load');
    const Shown = await fromFresh(Promise.reject(new TypeError("'text/html' is not a valid JavaScript MIME type.")));
    expect(typeof Shown).toBe('function');
    expect((Shown as () => unknown)()).toBeNull();
  });
});

// Offline in the first seconds after opening the app, before its screens had loaded in the background, a tap on Print
// asked for the PDF maker's file, which failed, and the page reloaded for a "new release": with no connection the
// browser showed its own offline page and the app was gone (bug hunt journey 12, Dec 18). Offline, a missing file is
// no new release: the page waits for the connection and reloads then, keeping its place.
describe('a file that fails to load while offline', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('waits for the connection before reloading', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const reload = vi.fn();
    const heard = new Map<string, () => void>();
    vi.stubGlobal('window', { location: { reload }, addEventListener: (type: string, f: () => void) => heard.set(type, f) });
    vi.stubGlobal('navigator', { onLine: false });
    vi.resetModules();
    const { reloadForNewRelease: fresh, reloadPending } = await import('./load');
    expect(fresh()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
    expect(reloadPending()).toBe(true);
    vi.stubGlobal('navigator', { onLine: true });
    heard.get('online')!();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

// A tester's iPhone reported "Cannot destructure property 'toTechPack'" on the Print screen (crash report, Dec 20): the
// page was reloading for a new release, main.tsx's preload handler had the file come back empty, and the tech pack's
// load used it as if it had arrived. Every file the app loads on demand goes through one of the guards above.
describe('the files the app loads on demand', () => {
  it('each go through a guard that waits for a reload', async () => {
    const { readFileSync, readdirSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [join(dir, f)] : []));
    const bare: string[] = [];
    for (const f of files('src')) {
      const lines = readFileSync(f, 'utf8').split('\n');
      lines.forEach((ln, i) => {
        // A load on its own line counts the line before it, where its guard opens.
        if (/\bimport\(['"]/.test(ln) && !/(partFile|screen|extra|fresh|orNothing)\(/.test(`${lines[i - 1] ?? ''} ${ln}`) && !f.endsWith('load.tsx')) bare.push(`${f}:${i + 1}`);
      });
    }
    expect(bare).toEqual([]);
  });
});
