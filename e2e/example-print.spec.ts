import { expect, goPrint, startWithExample, test } from './fixtures';

// Printing the example body asks first (Cat, 2026-10-21): Measure me, or print the example anyway.
test('printing the example body asks before it prints', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  const pdf = main.getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ });
  await expect(pdf).toBeEnabled({ timeout: 45_000 });
  const before = await page.evaluate(() => window.scrollY);
  await pdf.click();
  const ask = main.getByRole('alertdialog');
  await expect(ask).toContainText('drafted to an example body');
  // The ask is in view, so the tap visibly did something (EO walk, Nov 29), and it opens by the button: it was under
  // Other ways, and the page scrolled about 400 px down to it (EQ walk, Nov 29).
  await expect(ask).toBeInViewport();
  await page.waitForTimeout(600);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(150);
  await expect(ask.getByRole('button', { name: 'Measure me' })).toBeFocused();
  await ask.getByRole('button', { name: 'Measure me' }).click();
  await expect(main.getByRole('heading', { name: /Your waist/i })).toBeVisible();
});
