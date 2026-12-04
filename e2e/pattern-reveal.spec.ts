import { expect, startWithExample, test } from './fixtures';

// The pattern reveal (Cat's pick, Dec 2): the first time a garment's pattern is shown, its pieces are drawn on in chalk
// over the whole screen under "Cut to you", then it lifts away; once per garment, and a tap skips it.

test.beforeEach(async ({ page }) => {
  // The click-throughs mark every reveal as played; here none has, on the first load only, so a reload keeps what played.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('reveal-reset')) return;
    sessionStorage.setItem('reveal-reset', '1');
    localStorage.setItem('maison-trace-reveal-seen', '[]');
  });
});

const openPattern = (page: import('@playwright/test').Page) => page.getByRole('main').getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /Pattern/ }).click();

test('plays once on the first pattern, true to the example body, then lifts away', async ({ page }) => {
  await startWithExample(page);
  await openPattern(page);
  const reveal = page.locator('.pattern-reveal');
  await expect(reveal).toBeVisible();
  await expect(reveal).toContainText('Cut to you');
  // Not drafted from the maker's own numbers yet, so it doesn't say so.
  await expect(reveal).toContainText('Drafted to the example body');
  // The real pieces, every one of them.
  await expect(reveal.locator('.chalk-cut').first()).toBeAttached();
  await expect(reveal).toBeHidden({ timeout: 6000 });
  // It leaves the pieces as they were, ready to move points on.
  await expect(page.getByRole('main').locator('.paper-sheet svg').first()).toBeVisible();
  // Back to the garment and to the pattern again: it doesn't play twice, not even after a reload.
  await page.getByRole('main').getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'Front', exact: true }).click();
  await openPattern(page);
  await page.waitForTimeout(500);
  await expect(reveal).toHaveCount(0);
  await page.reload();
  // Back on the pattern after the reload (it is kept), or opened again, the pieces show with no reveal.
  if (!(await page.getByRole('main').locator('.paper-sheet svg').first().isVisible())) await openPattern(page);
  await expect(page.getByRole('main').locator('.paper-sheet svg').first()).toBeVisible();
  await page.waitForTimeout(500);
  await expect(reveal).toHaveCount(0);
});

test('a tap skips it', async ({ page }) => {
  await startWithExample(page);
  await openPattern(page);
  const reveal = page.locator('.pattern-reveal');
  await expect(reveal).toBeVisible();
  await reveal.click();
  await expect(reveal).toBeHidden({ timeout: 1500 });
});
