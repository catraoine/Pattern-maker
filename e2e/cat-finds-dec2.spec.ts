import { expect, chooseDrop, openCollection, pickToMake, startWithExample, test } from './fixtures';
import type { Page } from '@playwright/test';

// Three of Cat's phone finds on Dec 2. Picking Top again as a new garment from the Ice Peplum opened a plain top still in
// the peplum's blue ("it loaded with the peplum fabric"). The garment tapped on What would you like to make? lost its
// drawing ("It's weird that the garment you select is blank"). And the dots on the Front window were twice as far apart
// as the Pattern window's paper ("size should be consistent with the pattern window").

const savedWork = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pattern-maker:skirt') ?? '{}') as { garment?: string; finish?: { fabric?: string }; house?: unknown; archive?: string });

test('a new top started from the Ice Peplum opens in calico, and the tapped garment keeps its drawing', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  const card = main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first();
  await card.getByRole('button', { name: /^Make the top|^Make this look/i }).first().click();
  await expect(main.getByRole('button', { name: 'Change a detail' })).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await savedWork(page)).finish?.fabric).toBeTruthy();
  await main.getByRole('button', { name: 'Change a detail' }).click();

  // Start a new garment, and pick a top again.
  await chooseDrop(page, 'Garment', 'Start a new garment ›');
  await expect(main.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
  const top = main.getByRole('group', { name: 'What would you like to make?' }).getByRole('button', { name: /^Top\b/ });
  // The tapped garment's drawing stays drawn, in a colour that shows on the page (not the page's own black).
  await top.evaluate((b) => b.classList.add('on'));
  const stroke = await top.locator('.make-pic path').first().evaluate((p) => getComputedStyle(p).stroke);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(stroke).not.toBe(bg);
  expect(stroke).not.toBe('rgb(0, 0, 0)');
  await top.evaluate((b) => b.classList.remove('on'));
  await pickToMake(page, 'Bodice' as never);
  await expect(main.getByRole('heading', { level: 1 }).first()).toContainText(/your top/i);
  const now = await savedWork(page);
  expect(now.garment).toBe('bodice');
  expect(now.finish?.fabric).toBeFalsy();
  expect(now.house).toBeFalsy();
  expect(now.archive).toBeFalsy();
  // And the Ice Peplum itself was kept, in its blue, in Saved patterns.
  const kept = await page.evaluate(() => (JSON.parse(localStorage.getItem('pattern-maker:account') ?? '{}').patterns ?? []).length);
  expect(kept).toBeGreaterThan(0);
});

test('the Front window has the same dotted paper as the Pattern window', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  const preview = main.locator("section[aria-label='Preview'] > .preview").first();
  const dots = () => preview.evaluate((el) => { const s = getComputedStyle(el); return [s.backgroundSize.split(',')[0].trim(), s.backgroundImage.split('),')[0]]; });
  const front = await dots();
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  await expect(preview.locator('.paper-sheet, .pattern-pane').first()).toBeVisible();
  expect(await dots()).toEqual(front);
  expect(front[0]).toBe('7px 7px');
});
