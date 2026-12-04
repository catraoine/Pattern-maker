import { expect, openReview, startWithExample, test } from './fixtures';

// Save this pattern sat inside the folded Pieces and fabric on Review, so a maker who didn't open it never saw a way to
// keep the pattern (EY walk, Dec 3): it stands under Print, outside the fold.
test('Review shows Save this pattern with the pieces folded', async ({ page }) => {
  await startWithExample(page);
  await openReview(page);
  const main = page.getByRole('main');
  const fold = main.locator('details.review-fold').first();
  if (await fold.evaluate((d) => (d as HTMLDetailsElement).open)) await fold.locator('> summary').click();
  const save = main.getByRole('button', { name: 'Save this pattern' });
  await expect(save).toHaveCount(1);
  await expect(save).toBeVisible();
  await expect(fold.getByRole('button', { name: 'Save this pattern' })).toHaveCount(0);
  await save.click();
  await expect(main.getByRole('button', { name: 'Saved patterns' })).toBeVisible();
});
