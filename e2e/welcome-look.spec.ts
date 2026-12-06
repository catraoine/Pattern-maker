import type { Page } from '@playwright/test';
import { test, expect, openFresh, expectStyle } from './fixtures';

// A tester wanted to see the patterns before taking her measurements (Dec 2), and didn't find the grey "Try it with an
// example body" on the waist page. A line under Begin did the job (Cat's B, Dec 3), until Cat wanted the welcome clean
// (Dec 5): the line moved to the next page, under What are you sewing? when it shows and on the waist page always, in
// the welcome's words and champagne.
const LOOK = 'Or look around first with an example body';
const main = (page: Page) => page.getByRole('main');

test('the welcome is Begin alone, and the waist page opens the patterns on the example body', async ({ page }) => {
  await openFresh(page);
  await expect(main(page).getByRole('button', { name: LOOK })).toHaveCount(0);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  const look = main(page).getByRole('button', { name: LOOK });
  await expect(look).toBeInViewport();
  await look.click();
  await expectStyle(page, 'Skirt');
});

test('What are you sewing? has the same line under its list', async ({ page }) => {
  await openFresh(page);
  await page.evaluate(() => localStorage.setItem('maison-trace-menswear', 'on'));
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await expect(page.getByRole('heading', { name: 'What are you sewing?' })).toBeVisible();
  const look = main(page).getByRole('button', { name: LOOK });
  await expect(look).toBeInViewport();
  await look.click();
  await expectStyle(page, 'Skirt');
});
