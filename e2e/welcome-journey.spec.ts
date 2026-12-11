import { expect, openFresh, test } from './fixtures';

// The welcome journey (Cat's 5A 7A, Dec 10): the first Begin walks through the house a step at a time, Enter then Next,
// or Skip; it ends on measuring and never shows again.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.removeItem('maison-trace-no-covers');
    localStorage.removeItem('maison-trace-welcome-journey');
  });
});

test('the first Begin walks through the house, then measuring opens', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('main').getByRole('button', { name: 'Begin' }).click();
  const journey = page.getByRole('dialog', { name: 'Welcome to the Maison' });
  await expect(journey.getByRole('heading', { name: 'Welcome to the Maison' })).toBeVisible();
  await journey.getByRole('button', { name: 'Enter' }).click();
  for (const name of ['Measure', 'Style', 'Print', 'Sew']) {
    await expect(journey.getByRole('heading', { name })).toBeVisible();
    await journey.getByRole('button', { name: 'Next' }).click();
  }
  await expect(journey.getByRole('heading', { name: 'Find your way' })).toBeVisible();
  // The last step has no Skip: its button is the way on.
  await expect(journey.getByRole('button', { name: 'Skip' })).toHaveCount(0);
  await journey.getByRole('button', { name: 'Start measuring' }).click();
  await expect(journey).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Measure' })).toHaveAttribute('aria-current', 'step');
});

test('Skip goes straight to measuring, and the journey shows only once', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('main').getByRole('button', { name: 'Begin' }).click();
  const journey = page.getByRole('dialog', { name: 'Welcome to the Maison' });
  await journey.getByRole('button', { name: 'Skip' }).click();
  await expect(journey).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('maison-trace-welcome-journey'))).toBe('1');
});
