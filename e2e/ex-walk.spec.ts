import { expect, openLengthStep, openReview, startWithExample, test } from './fixtures';
import type { Page } from '@playwright/test';

// The release EX walk (Dec 2). A garment's Review read "Review your your top". On the skirt's Length & hem step on a
// phone, FLOOR sat on the length's own words in the window's corner. And a finger on a named length's dot moved nothing
// for about 50 px, then jumped (seen on the Blush Shift).

const main = (page: Page) => page.getByRole('main');

test('Review names the garment once', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Review is its own page on a phone');
  await startWithExample(page);
  await openReview(page);
  await expect(main(page).locator('.review-title .eyebrow')).toHaveText('Review your skirt');
});

test('on a phone FLOOR stays clear of the length words in the corner', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  for (const [w, h] of [[360, 740], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await startWithExample(page);
    await openLengthStep(page);
    const floor = (await page.locator('svg .guide text', { hasText: 'FLOOR' }).first().boundingBox())!;
    const words = (await main(page).getByRole('button', { name: 'Type the skirt length' }).boundingBox())!;
    const apart = floor.x > words.x + words.width + 4 || floor.y + floor.height < words.y - 2 || floor.y > words.y + words.height;
    expect(apart, `${w}px: FLOOR ${JSON.stringify(floor)} against ${JSON.stringify(words)}`).toBe(true);
  }
});

test('a finger on a named length moves the hem from its first few pixels', async ({ page, browserName }, info) => {
  test.skip(info.project.name !== 'phone' || browserName !== 'chromium', 'a finger drag, sent through Chromium');
  await startWithExample(page);
  const dot = main(page).getByRole('slider', { name: 'Skirt length' });
  await expect(dot).toHaveAttribute('aria-valuetext', /^Knee/);
  const box = (await dot.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, yy: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] });
  await touch('touchStart', y);
  for (let d = 4; d <= 24; d += 4) await touch('touchMove', y + d);
  // 24 px down by finger: a centimetre or two longer, and no longer caught on Knee.
  await expect(main(page).getByRole('button', { name: 'Type the skirt length' })).not.toContainText('Knee');
  await touch('touchEnd', y + 24);
});
