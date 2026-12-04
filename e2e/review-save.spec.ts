import { expect, openCollection, openReview, startWithExample, test } from './fixtures';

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

// At 1440 the last style step's Save was about 2,500 px down the side, under the shop's tiles, and on a look's Review it
// stood in the other column from Print (release walk, Dec 3): on both it sits under Print, on screen.
test('on a computer Save sits under Print, on the last step and on Review', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.setViewportSize({ width: 1440, height: 900 });
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Black Pleated Skirt' }).first().getByRole('button', { name: /^Make the skirt/i }).first().click();
  const save = main.getByRole('button', { name: 'Save this pattern' });
  const print = main.getByRole('button', { name: /^Print my pattern/ }).first();
  const under = async () => {
    const [s, p] = [(await save.boundingBox())!, (await print.boundingBox())!];
    expect(s.y).toBeGreaterThan(p.y);
    expect(s.y - (p.y + p.height)).toBeLessThan(60);
    expect(s.y + s.height).toBeLessThanOrEqual(900);
  };
  await expect(save).toBeVisible();
  await under();
  await main.getByRole('button', { name: 'Change a detail' }).click();
  await main.getByRole('tablist').first().getByRole('tab').last().click();
  await expect(print).toBeVisible();
  await under();
});
