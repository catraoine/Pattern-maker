import type { Page } from '@playwright/test';
import { expect, openFresh, skipLoading, test } from './fixtures';

// Home (Product: Build the home collection, Dec 5 2026), on the owner's device only while it's built: Home on What are
// you sewing? skips body measuring for the window's shape, its numbers and the cutting plan. Signed in through the
// development stand-in, as e2e/owner-view.spec.ts does.
const OWNER = 'owner@example.com';
const main = (page: Page) => page.getByRole('main');

test('the owner picks Home, measures a pointed window and gets a cutting plan for each panel', async ({ page }, info) => {
  await openFresh(page);
  await page.evaluate((email) => {
    localStorage.setItem('pattern-maker:cloud-fake', JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
    localStorage.setItem('pattern-maker:owner-fake', email);
  }, OWNER);
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/?signin=preview');
  await expect.poll(() => loads).toBe(2);
  await skipLoading(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await main(page).getByRole('button', { name: /^Home/ }).click();
  await expect(page.getByRole('heading', { name: 'What shape is the window?' })).toBeVisible();
  await main(page).getByRole('button', { name: /^Pointed top/ }).click();
  for (const [label, v] of [['Whole width', 400], ['Left slope across', 120], ['Level top across', 160], ['Right slope across', 120], ['Top height', 520], ['Left corner height', 400], ['Right corner height', 410]] as const) {
    await main(page).getByLabel(label).fill(String(v));
  }
  await expect(page.getByRole('heading', { name: 'Cutting plan' })).toBeVisible();
  await expect(main(page).locator('.home-panel summary')).toHaveText([/^Left slope/, /^Middle/, /^Right slope/]);
  await page.screenshot({ path: info.outputPath('home-window.png'), fullPage: true });
  // A misread width shows instead of a plan.
  await main(page).getByLabel('Level top across').fill('150');
  await expect(main(page).locator('.home-problems')).toContainText('10.0 cm less than the whole width');
  // Back goes to What are you sewing? (Another shape is the way back to the shapes).
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'What are you sewing?' })).toBeVisible();
});

test('nobody else sees Home', async ({ page }) => {
  await openFresh(page);
  await page.evaluate(() => localStorage.setItem('maison-trace-menswear', 'on'));
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await expect(main(page).locator('.category-row')).toHaveText([/^Womenswear/, /^Menswear/]);
});
