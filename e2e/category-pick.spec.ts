import type { Page } from '@playwright/test';
import { expect, openFresh, test } from './fixtures';

const main = (page: Page) => page.getByRole('main');

// What are you sewing? (Cat picked E Big type, Dec 5 2026): before the first measurement, only once there's more than
// womenswear to pick on this device. Everywhere else Begin still goes straight to the waist (the other walks check that).
test('with menswear open, Begin asks what you are sewing first, and the pick sets the form', async ({ page }) => {
  await openFresh(page);
  await page.evaluate(() => localStorage.setItem('maison-trace-menswear', 'on'));
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await expect(page.getByRole('heading', { name: 'What are you sewing?' })).toBeVisible();
  const rows = main(page).locator('.category-row');
  await expect(rows).toHaveText([/^Womenswear/, /^Menswear\s*In testing/]);
  await main(page).getByRole('button', { name: /^Menswear/ }).click();
  await expect(main(page).locator('.who-line')).toContainText('Menswear, for me');
  // Back from the first measurement returns to the question, not the welcome.
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'What are you sewing?' })).toBeVisible();
  await main(page).getByRole('button', { name: /^Womenswear/ }).click();
  await expect(main(page).locator('.who-line')).toContainText('Womenswear, for me');
});
