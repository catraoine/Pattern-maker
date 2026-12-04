import { test, expect, openFresh, expectStyle } from './fixtures';

// A tester wanted to see the patterns before taking her measurements (Dec 2), and didn't find "Try it with an example
// body" on the waist page. The welcome now has a quiet line under Begin that opens Style on the example body (Cat's B,
// Dec 3), and Begin still goes to measuring.
test('the welcome opens the patterns on the example body before measuring', async ({ page }) => {
  await openFresh(page);
  const look = page.getByRole('main').getByRole('button', { name: 'Or look around first with an example body' });
  await expect(look).toBeVisible();
  await expect(look).toBeInViewport();
  await look.click();
  await expectStyle(page, 'Skirt');
});
