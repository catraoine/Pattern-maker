import { readFileSync } from 'node:fs';
import { expect, openPhoto, startWithExample, test } from './fixtures';

// A dress cut in one (Cat, Dec 18: the film's python shift was drawn with a waist seam it doesn't have). The reading is
// the one the live reader gave for that photo: no seam at the waist, its place left at "natural". The server's reading
// is stubbed, so no photo is sent anywhere.

const PHOTO = readFileSync(new URL('../evals/photo/photos/04-a-line.jpg', import.meta.url));

const reading = {
  garment: 'dress',
  worn: false,
  pieces: [{ garment: 'dress', x: 0.5, y: 0.5 }],
  silhouette: { value: 'straight', confidence: 'low' },
  length: { value: 'mini', confidence: 'low' },
  fit: { value: 'relaxed', confidence: 'low' },
  shape: { hemAt: 0.2, hemFullness: 1, flareAt: null, confidence: 'low' },
  extras: { volume: 'none', asymHem: 'none', pockets: false, elasticWaist: false, slit: 'none' },
  top: { fit: { value: 'relaxed', confidence: 'medium' }, neckline: 'crew', sleeve: 'long', sleeveShape: 'straight', length: 'hip', seams: 'none', opening: 'back', collar: 'none', peplum: 'none', boned: false, knit: false, waistSeam: false, waistSeamAt: 'natural', dressCut: 'seam', belt: 'none' },
  trousers: null,
  outer: null,
  fabric: null,
  measures: { neckDepthCm: null, sleeveEndsAt: null, topHemAt: null, trouserHemAt: null },
  unsure: null,
  missing: [],
  details: '',
};

test('a dress with no waist seam is drafted in one', async ({ page }, info) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const main = page.getByRole('main');
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await expect(main.getByRole('heading', { name: /shift dress with a crew neck and long sleeves/i })).toBeVisible();
  // The reader's three seam answers disagreed, so the seam is marked as a guess, and one tap puts a seam back.
  await expect(main.getByText(/No waist seam \(best guess\)/)).toBeVisible();
  const dir = process.env.STILLS;
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-best-guess.png`, fullPage: true });
  await main.getByRole('button', { name: 'Change' }).click();
  await main.getByRole('group', { name: 'Waist' }).getByRole('button', { name: 'Waist seam', exact: true }).click();
  await expect(main.getByRole('heading', { name: /straight dress with a crew neck/i })).toBeVisible();
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-seam-picked.png`, fullPage: true });
  await main.getByRole('group', { name: 'Waist' }).getByRole('button', { name: 'No waist seam', exact: true }).click();
  await expect(main.getByRole('heading', { name: /shift dress with a crew neck/i })).toBeVisible();
  await main.getByRole('button', { name: 'Done' }).click();
  await main.getByRole('button', { name: /^Next: where it ends|^Draft my dress/ }).first().click();
  if (await main.getByRole('heading', { name: 'Where should it end on you?' }).isVisible().catch(() => false)) await main.getByRole('button', { name: /Draft my dress|Next/ }).first().click();
  await expect(main.getByRole('heading', { name: 'Style your dress' })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pattern-maker:skirt') ?? '{}'));
  expect(saved.dress?.skirt?.noSeam).toBe('shift');
});
