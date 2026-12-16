import { expect, startWithExample, test } from './fixtures';

// On a computer the drawing's box is as tall as the window leaves under the header (30-steady-view.css). The header
// can change height with nothing on Style drawing again (its words settle once their font loads), and the box has to
// follow at once: it stayed a few pixels off until the first view switch, so Front stood 1 to 3 px taller or shorter
// than the other views (screen check, Dec 15).
test('the drawing box follows the header when the header alone changes height', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'a phone sizes the box by the window, not the header');
  await startWithExample(page);
  const box = page.locator('.style-pin .preview').first();
  await expect(box).toBeVisible();
  const height = () => box.evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const before = await height();
  await page.locator('.topbar').evaluate((el) => {
    el.style.paddingBottom = `${parseFloat(getComputedStyle(el).paddingBottom) + 7}px`;
  });
  await expect.poll(height).toBe(before - 7);
});
