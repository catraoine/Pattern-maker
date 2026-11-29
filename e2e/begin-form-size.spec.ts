import { expect, openFresh, skipLoading, test } from './fixtures';
import type { Page } from '@playwright/test';

// On a phone, Begin drew the whole form above its button, about a third smaller than the waitlist's, which keeps the
// form large and crops it (Cat, Nov 29: "stay consistent with the larger size"): both now draw it at the same size.
const canvasOf = async (page: Page) => {
  const c = page.getByRole('main').locator('.welcome-hero canvas');
  await expect(c).toBeVisible();
  return (await c.boundingBox())!;
};

test.describe('waitlist', () => {
  test.use({ waitlist: true });
  test('the waitlist form, for comparing', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone');
    await page.goto('/?fresh');
    await skipLoading(page);
    await expect(page.getByRole('main').getByRole('button', { name: 'Join the waitlist' })).toBeVisible();
    expect((await canvasOf(page)).height).toBeGreaterThan(400);
  });
});

test('Begin draws the form as large as the waitlist on a phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await openFresh(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Begin' })).toBeInViewport();
  await expect(main.getByRole('button', { name: 'Terms' })).toBeInViewport();
  const c = await canvasOf(page);
  const hero = (await main.locator('.welcome-hero').boundingBox())!;
  // Drawn larger than the room above Begin, cropped from the bottom.
  expect(c.height).toBeGreaterThan(hero.height + 20);
  expect(c.height).toBeGreaterThan(400);
  // The measuring pages draw the form at the welcome's canvas height, so it stays the same size going on.
  expect(await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--welcome-hero-h')))).toBeCloseTo(c.height, 0);
});
