import type { Page } from '@playwright/test';
import { expect, openCollection, startWithExample, test } from './fixtures';

// The EY release walk (Dec 3): on the shift, T-shirt and trousers, the first pixel of a drag moved the hem dot 6 to 12 px
// up: the dot is drawn on the curved hem, a little below the length it sets, and hopped up to the length. With a mouse it
// then held still for 5 px, reading "Mini" with no number.

const main = (page: Page) => page.getByRole('main');

async function shift(page: Page) {
  await startWithExample(page);
  await openCollection(page);
  await main(page).getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const change = main(page).getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  const dot = main(page).getByRole('slider', { name: 'Dress length' });
  await expect(dot).toHaveAttribute('aria-valuetext', /^Mini/);
  return dot;
}
const centre = async (dot: ReturnType<Page['getByRole']>) => {
  const b = (await dot.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test('the shift\'s hem dot stays under the pointer as a drag starts, and says its length', async ({ page }) => {
  const dot = await shift(page);
  const at = await centre(dot);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + 1);
  const now = await centre(dot);
  // One pixel down moves the dot at most a pixel or two, and never up.
  expect(now.y - at.y).toBeGreaterThanOrEqual(-0.5);
  expect(now.y - at.y).toBeLessThan(3);
  for (let d = 2; d <= 8; d += 2) await page.mouse.move(at.x, at.y + d);
  // A few pixels on, the length has moved off Mini, and every reading says a number.
  const words = main(page).getByRole('button', { name: 'Type the dress length' });
  await expect(words).toContainText(/\d cm/);
  await expect(dot).not.toHaveAttribute('aria-valuetext', /^Mini, 4\d(\.\d)? cm$/);
  await page.mouse.up();
});
