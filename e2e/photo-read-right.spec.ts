import { readFileSync } from 'node:fs';
import { expect, openPhoto, startWithExample, test } from './fixtures';

// "Did we read it right?" (Cat, Dec 18): every read asks, a "Not quite" asks what was off, and the photo goes with the
// answer only when the sewist ticks Share. The reader and the answer's server are stubbed, so nothing is sent anywhere.
// STILLS=<dir> also takes stills of each step.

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

test('a "Not quite" sends what was off, and the photo only when shared', async ({ page }, info) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const sentAnswers: Record<string, unknown>[] = [];
  await page.route('**/.netlify/functions/read-feedback', (route) => (sentAnswers.push(route.request().postDataJSON()), route.fulfill({ json: { ok: true } })));
  const main = page.getByRole('main');
  const shot = (n: string) => process.env.STILLS && page.screenshot({ path: `${process.env.STILLS}/${info.project.name}-${n}.png`, fullPage: true });
  const read = async () => {
    await openPhoto(page);
    await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
    await expect(main.getByText('Did we read it right?')).toBeVisible();
  };

  await read();
  await shot('1-ask');
  await main.getByRole('button', { name: 'Not quite' }).click();
  const send = main.getByRole('button', { name: 'Send' });
  await expect(send).toBeDisabled();
  await main.getByRole('button', { name: 'The waist seam' }).click();
  await main.getByRole('button', { name: 'The length' }).click();
  await main.getByLabel('Anything else? (optional)').fill('It has no seam');
  await shot('2-what-was-off');
  await send.click();
  await expect(main.getByText('Thank you. That helps the reader learn.')).toBeVisible();
  await shot('3-thanks');
  expect(sentAnswers[0]).toMatchObject({ verdict: 'no', off: ['seam', 'length'], note: 'It has no seam', piece: 'dress', reading: { garment: 'dress' } });
  expect(sentAnswers[0].photo).toBeUndefined();

});

test('a shared photo goes with the answer', async ({ page }) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const sentAnswers: Record<string, unknown>[] = [];
  await page.route('**/.netlify/functions/read-feedback', (route) => (sentAnswers.push(route.request().postDataJSON()), route.fulfill({ json: { ok: true } })));
  const main = page.getByRole('main');
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await main.getByRole('button', { name: 'Not quite' }).click();
  await main.getByRole('button', { name: 'A detail' }).click();
  // Picking the right garment keeps the question open, so Send is still there.
  await main.getByRole('button', { name: 'The garment' }).click();
  await main.getByRole('group', { name: 'What was off?' }).getByRole('button', { name: 'Coat' }).click();
  await main.getByLabel(/Share this photo/).check();
  await main.getByRole('button', { name: 'Send' }).click();
  await expect(main.getByText('Thank you. That helps the reader learn.')).toBeVisible();
  expect(sentAnswers[0]).toMatchObject({ verdict: 'no', photo: { mediaType: 'image/jpeg' } });
  expect(sentAnswers[0].off).toEqual(['detail', 'garment']);
  expect(sentAnswers[0].piece).toBe('coat');
});

test('a "Yes" sends a thank you and no photo', async ({ page }) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const sentAnswers: Record<string, unknown>[] = [];
  await page.route('**/.netlify/functions/read-feedback', (route) => (sentAnswers.push(route.request().postDataJSON()), route.fulfill({ json: { ok: true } })));
  const main = page.getByRole('main');
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await main.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(main.getByText('Read right. Thank you.')).toBeVisible();
  await expect.poll(() => sentAnswers.length).toBe(1);
  expect(sentAnswers[0]).toMatchObject({ verdict: 'yes', off: [], note: '' });
  expect(sentAnswers[0].photo).toBeUndefined();
  // Answered, the garment can still be changed, and nothing more is sent.
  await main.getByRole('region', { name: 'Did we read it right?' }).getByRole('button', { name: 'Change' }).click();
  await main.getByRole('group', { name: 'What is it?' }).getByRole('button', { name: 'Top' }).click();
  await expect(main.getByRole('button', { name: 'Send' })).toHaveCount(0);
  expect(sentAnswers.length).toBe(1);
});

test('"Not now" folds the question to one link that opens it again', async ({ page }) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const main = page.getByRole('main');
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await main.getByRole('button', { name: 'Not now' }).click();
  await expect(main.getByRole('button', { name: 'Yes', exact: true })).toHaveCount(0);
  await main.getByRole('button', { name: 'Did we read it right?' }).click();
  await expect(main.getByRole('button', { name: 'Yes', exact: true })).toBeVisible();
});
