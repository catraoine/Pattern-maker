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

// A double tap on Next went on twice, its second tap landing on the next page's button in the same spot: it skipped
// Measure and Print, and on the last page closed the walk (nightly bug hunt, Dec 27). Each double tap is one step now.
test('a double tap on Next goes on one step', async ({ page }, info) => {
  await openFresh(page);
  await page.getByRole('main').getByRole('button', { name: 'Begin' }).click();
  const journey = page.getByRole('dialog', { name: 'Welcome to the Maison' });
  await expect(journey.getByRole('heading', { name: 'Welcome to the Maison' })).toBeVisible();
  const next = journey.locator('.wj-next');
  const twice = async () => {
    // A person reads the page first: taps in the first moment after a page opens count as part of the tap that opened it.
    await page.waitForTimeout(600);
    const b = (await next.boundingBox())!;
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    if (info.project.use.hasTouch) {
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(150);
      await page.touchscreen.tap(x, y);
    } else await page.mouse.dblclick(x, y);
  };
  for (const name of ['Measure', 'Style', 'Print', 'Sew', 'Find your way']) {
    await twice();
    await expect(journey.getByRole('heading', { name })).toBeVisible();
  }
  // The last page's button still ends the walk, on its own tap.
  await page.waitForTimeout(600);
  await next.click();
  await expect(journey).toHaveCount(0);
});
