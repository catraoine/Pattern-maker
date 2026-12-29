import type { Page } from '@playwright/test';
import { expect, headerBack, openAccount, openFresh, test } from './fixtures';

// Cat's pick (Dec 28): a door tapped before measuring still opens on the example body, but the app calls it that. Measure
// stays dark on the house and Your account says nothing is measured yet.
const main = (page: Page) => page.getByRole('main');

test('the example body never reads as your own measurements', async ({ page }) => {
  test.setTimeout(90_000);
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await main(page).getByRole('button', { name: /look around first with an example body/i }).click();
  await expect(page.locator('.example-tag')).toBeVisible();
  await openAccount(page);
  await expect(main(page).getByText('Nothing measured yet.')).toBeAttached();
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(main(page).getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Measure', exact: true })).toBeVisible();
  await expect(main(page).getByRole('button', { name: /^Measure, been through/ })).toHaveCount(0);
});

test('a chapter page opened from the house keeps its Back arrow', async ({ page }) => {
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await main(page).getByRole('button', { name: /look around first with an example body/i }).click();
  await expect(page.locator('.example-tag')).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(main(page).getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await expect(headerBack(page)).toHaveCount(0);
  await page.getByRole('banner').getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Print' }).click();
  await expect(headerBack(page)).toBeVisible();
});
