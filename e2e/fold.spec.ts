import { expect, fillStepPages, openFresh, pickToMake, test } from './fixtures';
import type { Page } from '@playwright/test';

// The owner's rule (2026-10-18): on the welcome and the measuring pages the main button is always on the screen,
// never a scroll away, on every phone. Sizes are what the page gets with the browser's bars showing.
const PHONES = [
  [320, 454], // iPhone SE (1st), Safari
  [360, 560], // small Android, Chrome
  [375, 553], // iPhone SE (2nd/3rd), Safari
  [390, 664], // iPhone 12 to 15, Safari
  [412, 732], // Pixel, Chrome
  [430, 739], // iPhone Pro Max, Safari
] as const;

// eslint-disable-next-line no-empty-pattern -- Playwright reads the fixtures from this pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'phones only'));

async function onScreen(page: Page, name: string | RegExp, where: string) {
  const button = page.getByRole('main').getByRole('button', { name }).first();
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  const h = page.viewportSize()!.height;
  expect(box.y + box.height, `${where}: "${name}" ends on the screen (${h}px tall) without scrolling`).toBeLessThanOrEqual(h);
  // And the page has nothing below to scroll to, so it never looks like there's more to reach.
  const extra = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(extra, `${where}: the page fits the screen (over by ${extra}px)`).toBeLessThanOrEqual(1);
}

for (const [width, height] of PHONES) {
  test(`the main button needs no scrolling at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openFresh(page);
    const main = page.getByRole('main');
    await onScreen(page, 'Begin', 'welcome');
    await main.getByRole('button', { name: 'Begin' }).click();
    await expect(main.getByRole('heading', { name: /Your waist/i })).toBeVisible();
    await onScreen(page, /^Next/, 'the waist page, with who it is for over it');
  });
}

// Every measuring page, not just the waist: at 375x553 Next sat 24 to 48 px below the screen on High bust, Shoulder
// width and Back length (FH walk, Dec 6). A page that long lets its picture step aside (Cat's B, Dec 6) so Next is on
// the screen; what comes after Next (how many are left, Finish later) may sit a short scroll below it there.
for (const [width, height] of PHONES) {
  test(`every measuring page's Next needs no scrolling at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openFresh(page);
    await page.getByRole('main').getByRole('button', { name: 'Begin' }).click();
    const missed: string[] = [];
    const look = async (label: string) => {
      const next = page.getByRole('main').getByRole('button', { name: /^Next\b/ }).first();
      const box = (await next.boundingBox())!;
      if (box.y + box.height > height) missed.push(`${label}: Next ends at ${Math.round(box.y + box.height)}, past the screen's ${height}`);
    };
    await fillStepPages(page, look);
    // Then a top's own measurements, asked after the basics.
    await page.getByRole('main').getByRole('button', { name: 'Choose what to make' }).click();
    await pickToMake(page, 'Bodice');
    await fillStepPages(page, look);
    expect(missed).toEqual([]);
  });
}
