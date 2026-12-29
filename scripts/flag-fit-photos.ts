// Fit flags (Cat, Dec 25): reads each fit tester's toile photos (front, side and back together) with the photo reader,
// and lists them with the most to look at first, so Fit reads those first. It never changes a pattern and never writes
// to a tester. Run by Claude for Fit: Launch pieces fit audit:
//
//   FIT_FLAG_CODE=... npm run flag:fit -- --site https://whimsical-mooncake-2cf9a9.netlify.app --photos <folder> --out <folder>
//
// <folder> holds one folder per tester and piece, named by label and piece, such as "R2-01 shift dress", with that
// tester's photos in it (a name with front, side or back in it says which view; otherwise they are taken in order).
// Tester photos never go in this repo: keep both folders outside it, and never put a tester's name or code in a folder
// name. The code only goes in a request header, never in a file. Each set is read once: what was read is kept in
// <out>/flags.json, so running it again reads only new sets, and --fresh reads them all again.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import type { FitFlagsReading } from '../src/photo/fitFlags';

const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const site = arg('--site');
const photos = arg('--photos');
const out = arg('--out');
const fresh = args.includes('--fresh');
if (!site || !photos || !out) throw new Error('Give --site, --photos and --out.');
if (resolve(photos).startsWith(process.cwd()) || resolve(out).startsWith(process.cwd())) throw new Error('Keep tester photos and their flags outside the repo.');

// The cloud containers' own Chromium, as in e2e/playwright.config.ts; elsewhere Playwright's own.
const LOCAL_CHROMIUM = '/opt/pw-browsers/chromium';
const KINDS = ['.jpg', '.jpeg', '.png', '.webp'];
const VIEWS = ['front', 'side', 'back'];
// Each photo is shrunk to this before sending, as the app does: enough to see a fold, and three fit in one request.
const MAX_SIDE = 1280;

type Result = { ok: true; flags: FitFlagsReading; score: number } | { ok: false; error: string };

/** A set's photos, front first, then side, then back, then any others in name order. At most three. */
function setPhotos(dir: string): string[] {
  const files = readdirSync(dir)
    .filter((f) => KINDS.includes(extname(f).toLowerCase()))
    .sort();
  const rank = (f: string) => {
    const i = VIEWS.findIndex((v) => f.toLowerCase().includes(v));
    return i < 0 ? VIEWS.length : i;
  };
  return files.sort((a, b) => rank(a) - rank(b)).slice(0, 3).map((f) => join(dir, f));
}

/** The piece from the folder name: "R2-01 shift dress" is a shift dress. */
const pieceOf = (name: string) => name.replace(/^\S+\s*/, '').toLowerCase().replace(/[^a-z ]/g, '').trim() || undefined;

async function main() {
  mkdirSync(out!, { recursive: true });
  const saved: Record<string, Result> = existsSync(join(out!, 'flags.json')) ? JSON.parse(readFileSync(join(out!, 'flags.json'), 'utf8')) : {};
  const sets = readdirSync(photos!).filter((d) => statSync(join(photos!, d)).isDirectory());
  const browser = await chromium.launch(existsSync(LOCAL_CHROMIUM) ? { executablePath: LOCAL_CHROMIUM } : {});
  const page = await browser.newPage();
  // Shrinks a photo in the browser, as the app does on a phone, so no image library is needed here.
  const shrink = (file: string) =>
    page.evaluate(
      async ({ data, type, max }) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:${type};base64,${data}`)).blob());
        const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL('image/jpeg', 0.85);
        return url.slice(url.indexOf(',') + 1);
      },
      { data: readFileSync(file).toString('base64'), type: `image/${extname(file).slice(1).toLowerCase().replace('jpg', 'jpeg')}`, max: MAX_SIDE },
    );
  try {
    for (const set of sets) {
      if (saved[set]?.ok && !fresh) continue;
      const files = setPhotos(join(photos!, set));
      if (!files.length) {
        console.log(set, 'no photos (jpg, png or webp)');
        continue;
      }
      const [first, ...rest] = await Promise.all(files.map(async (f) => ({ image: await shrink(f), mediaType: 'image/jpeg' })));
      const code = process.env.FIT_FLAG_CODE;
      const res = await fetch(new URL('/.netlify/functions/analyze-photo', site), {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(code ? { 'x-tester-code': code } : {}) },
        body: JSON.stringify({ ...first, closeups: rest, view: 'fit', garment: pieceOf(set) }),
      });
      // Netlify's own refusals (a timeout, its rate limit) come back as a page, not JSON: noted for that set, and the run goes on.
      saved[set] = res.headers.get('content-type')?.includes('json') ? ((await res.json()) as Result) : { ok: false, error: `http_${res.status}` };
      console.log(set, saved[set].ok ? `score ${(saved[set] as { score: number }).score}` : `error: ${(saved[set] as { error: string }).error}`);
      writeFileSync(join(out!, 'flags.json'), JSON.stringify(saved, null, 2));
      // The reader turns away more than 10 requests a minute from one address.
      await new Promise((r) => setTimeout(r, 7000));
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(out!, 'flags.md'), report(saved));
  console.log(`Wrote ${join(out!, 'flags.md')}`);
}

/** One line per flag, in plain words. */
function lines(f: FitFlagsReading): string[] {
  const s = (x: { strength: string; confidence: string; view: string }) => `${x.strength}, ${x.view}${x.confidence === 'low' ? ', a guess' : ''}`;
  const w = (t: string) => t.replace(/_/g, ' ');
  return [
    ...(f.hem.level && !f.hem.flutes ? [] : [`Hem: ${f.hem.level ? '' : `higher at the ${f.hem.higherAt}`}${!f.hem.level && f.hem.flutes ? ', ' : ''}${f.hem.flutes ? 'flutes at the edge' : ''} (${f.hem.strength}${f.hem.confidence === 'low' ? ', a guess' : ''})`]),
    ...f.drags.map((d) => `Drag lines at the ${w(d.area)}, ${d.kind}, pointing to the ${d.pointsTo} (${s(d)})`),
    ...f.seams.map((d) => `${w(d.seam)}: ${d.sits} (${s(d)})`),
    ...f.standsAway.map((d) => `Stands away: ${w(d.area)} (${s(d)})`),
    ...f.gaping.map((d) => `Gapes: ${w(d.area)} (${s(d)})`),
    ...f.closure.map((d) => `${d.kind}: ${w(d.what)} (${s(d)})`),
    ...f.tooMuch.map((d) => `Too much ${d.kind} at the ${w(d.area)} (${s(d)})`),
    ...f.tooLittle.map((d) => `Too little at the ${w(d.area)}: ${w(d.what)} (${s(d)})`),
  ];
}

function report(saved: Record<string, Result>): string {
  const read = Object.entries(saved).filter((e): e is [string, Extract<Result, { ok: true }>] => e[1].ok);
  read.sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0]));
  const failed = Object.entries(saved).filter(([, r]) => !r.ok);
  const p = (f: FitFlagsReading) => f.photos;
  return [
    '# Fit flags, most to look at first',
    '',
    'Read by the photo reader to put the photos in order. A flag is a pointer to look, not a finding: Fit checks each one against the photo. A clear flag counts 2, a slight one 1, a guess 0.',
    '',
    ...read.flatMap(([set, r]) => [
      `## ${set}: ${r.score}`,
      '',
      r.flags.summary,
      '',
      ...lines(r.flags).map((l) => `- ${l}`),
      ...(p(r.flags).pose !== 'square' || !p(r.flags).hemInFrame || !p(r.flags).sideSeamsInFrame || p(r.flags).note
        ? [`- Photos: ${p(r.flags).views.join(', ')}; pose ${p(r.flags).pose.replace(/_/g, ' ')}${p(r.flags).hemInFrame ? '' : '; hem not all in frame'}${p(r.flags).sideSeamsInFrame ? '' : '; side seams not both in frame'}${p(r.flags).note ? `; ${p(r.flags).note}` : ''}`]
        : []),
      '',
    ]),
    ...(failed.length ? ['## Not read', '', ...failed.map(([set, r]) => `- ${set}: ${(r as { error: string }).error}`), ''] : []),
  ].join('\n');
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
