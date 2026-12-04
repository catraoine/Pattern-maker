import { expect, openCollection, startWithExample, test } from './fixtures';

// A fit tester's form (Blush Shift, Dec 2): the tester couldn't find how to lengthen the dress and kept ending up in the
// fabric choices. On a phone the list of questions had every question but the length, which the shift sets with the dot
// on the drawing.
test('on a phone the list of questions has the dress length, and it says how to set it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a computer lists the steps, Length & hem among them');
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make/ }).first().click();
  await main.getByRole('button', { name: 'Change a detail' }).click();
  await main.getByRole('button', { name: /^Fit/ }).first().click();
  const row = main.getByRole('button', { name: /^Dress length/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText(/Mini, [\d.]+ cm/);
  await row.click();
  // The list closes on the question you were on (it opened Belt, EY walk), with the hint pointing at the dot.
  await expect(main.locator('.q-head')).toHaveText('Fit');
  await expect(main.locator('.q-head')).toHaveAttribute('aria-expanded', 'false');
  await expect(main.getByText('Drag the dot, or tap the length to type it.')).toBeVisible();
  await expect(main.getByRole('button', { name: 'Type the dress length' })).toBeVisible();
});

// The EY walk (Dec 3): the Ice Peplum listed "Peplum seam" twice, its question and the dot's row; and Escape didn't
// close the list.
test('on a phone the peplum lists its seam once, and Escape closes the list', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the list of questions is a phone\'s');
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  await main.locator('.q-head').click();
  await expect(main.locator('#style-steps > button').filter({ hasText: /^Peplum seam/i })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(main.locator('.q-head')).toHaveAttribute('aria-expanded', 'false');
});
