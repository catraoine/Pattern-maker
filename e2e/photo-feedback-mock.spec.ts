import { readFileSync } from 'node:fs';
import { expect, openPhoto, startWithExample, test } from './fixtures';

// Stills of the "Did we read it right?" mock (Cat, Dec 18). Not a CI test: STILLS=<dir> takes them.
const OUT = process.env.STILLS;
test.skip(!OUT, 'Set STILLS to a folder to take the stills');

const PHOTO = readFileSync(new URL('../scripts/tour/photo-python-dress.jpg', import.meta.url));
const reading = JSON.parse(readFileSync(new URL('./photo-no-seam.spec.ts', import.meta.url), 'utf8').match(/const reading = (\{[\s\S]*?\n\});/)![1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"').replace(/,(\s*[}\]])/g, '$1'));

test('did we read it right', async ({ page }, info) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const main = page.getByRole('main');
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await expect(main.getByText('Did we read it right?')).toBeVisible();
  const shot = (n: string) => page.screenshot({ path: `${OUT}/${info.project.name}-${n}.png`, fullPage: true });
  await shot('1-ask');
  await main.getByRole('button', { name: 'Not quite' }).click();
  await main.getByRole('button', { name: 'The waist seam' }).click();
  await main.getByRole('button', { name: 'The length' }).click();
  await shot('2-what-was-off');
  await main.getByRole('button', { name: 'Send' }).click();
  await shot('3-thanks');
});
