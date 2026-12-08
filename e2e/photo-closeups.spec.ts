import { readFileSync } from 'node:fs';
import { expect, openPhoto, startWithExample, test } from './fixtures';

// Close-ups (Cat, Nov 28): after the front is read, up to two close-ups of details can be added. Each reads the front
// again with the close-ups alongside, in one request. The server's reading is stubbed, so no photo is sent anywhere.
// STILLS=<dir> saves the screens, for review.

const PHOTO = readFileSync(new URL('../evals/photo/photos/04-a-line.jpg', import.meta.url));

const reading = (sleeve: string) => ({
  garment: 'dress',
  worn: true,
  pieces: [{ garment: 'dress', x: 0.5, y: 0.5 }],
  silhouette: { value: 'a_line', confidence: 'medium' },
  length: { value: 'knee', confidence: 'high' },
  fit: { value: 'regular', confidence: 'medium' },
  shape: { hemAt: 0.56, hemFullness: 1.6, flareAt: null, confidence: 'medium' },
  extras: { volume: 'none', asymHem: 'none', pockets: false, elasticWaist: false },
  top: { fit: { value: 'regular', confidence: 'medium' }, neckline: 'v', sleeve, sleeveShape: 'straight', length: 'waist', seams: 'darts', opening: 'back', collar: 'none', peplum: 'none', boned: false, knit: false, waistSeam: true, waistSeamAt: 'natural', belt: 'none' },
  trousers: null,
  outer: null,
  fabric: null,
  measures: { neckDepthCm: null, sleeveEndsAt: null, topHemAt: null, trouserHemAt: null },
  unsure: null,
  missing: [],
  details: '',
});

test('a close-up is read with the front photo, up to two', async ({ page }, info) => {
  await startWithExample(page);
  const sent: { closeups?: unknown[] }[] = [];
  await page.route('**/.netlify/functions/analyze-photo', (route) => {
    const body = route.request().postDataJSON() as { closeups?: unknown[]; view?: string };
    if (body.view !== 'check') sent.push(body);
    return route.fulfill({ json: { ok: true, reading: reading(body.closeups?.length ? 'long' : 'short') } });
  });
  const main = page.getByRole('main');
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await expect(main.getByText('We see a dress')).toBeVisible();
  const dir = process.env.STILLS;
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-1-read.png`, fullPage: true });

  await main.getByRole('button', { name: 'Add a photo' }).click();
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-1b-add.png`, fullPage: true });
  await main.locator('.photoadd label', { hasText: 'Close-up' }).locator('input[type=file]').setInputFiles({ name: 'collar.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  // The first close-up shows long sleeves, so the pattern changes and the screen says so.
  await expect(main.getByText('Updated from your close-up.')).toBeVisible();
  await expect(main.getByRole('heading', { name: /long sleeves/i })).toBeVisible();
  expect(sent[sent.length - 1]?.closeups).toHaveLength(1);
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-2-closeup.png`, fullPage: true });

  await main.locator('.photoadd label', { hasText: 'Another close-up' }).locator('input[type=file]').setInputFiles({ name: 'buttons.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  // The second reads the same, so nothing changes, and the screen says that too.
  await expect(main.getByText('Your close-up agrees with the first reading, so nothing changed.')).toBeVisible();
  expect(sent[sent.length - 1]?.closeups).toHaveLength(2);
  await expect(main.getByText('Another close-up')).toHaveCount(0);
  await expect(main.getByText('Your 2 close-ups are in, the most for one photo.')).toBeVisible();
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-3-two.png`, fullPage: true });
  // Not right? opens its row in view, even when it lands below the fold on a laptop.
  await main.getByRole('button', { name: 'Not right?' }).click();
  await expect(main.getByRole('group', { name: 'What is it?' })).toBeInViewport({ ratio: 1 });
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-4-not-right.png` });
});
