import { expect, openCollection, startWithExample, test } from './fixtures';

// A fit tester's form (Blush Shift, Dec 2): the tester couldn't find how to lengthen the dress and kept ending up in the
// fabric choices. On a phone the list had every question but the length, which the shift sets with the dot on the
// drawing. The list holds the steps now (Cat's 1B, Dec 21), and the length still has its row.
test('on a phone the list of steps has the dress length, and it says how to set it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a computer lists the steps, Length & hem among them');
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make/ }).first().click();
  await main.getByRole('button', { name: 'Change a detail' }).click();
  await main.locator('.q-head').click();
  const row = main.getByRole('button', { name: /^Dress length/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText(/Mini, [\d.]+ cm/);
  await row.click();
  // The list closes on the step where the length is set, with the hint pointing at the dot.
  await expect(main.locator('.q-head')).toHaveText('Length & hem');
  await expect(main.locator('.q-head')).toHaveAttribute('aria-expanded', 'false');
  await expect(main.getByText('Drag the dot, or tap the length to type it.')).toBeVisible();
  await expect(main.getByRole('button', { name: 'Type the dress length' })).toBeVisible();
});

// The EY walk (Dec 3): the Ice Peplum listed "Peplum seam" twice, its question and the dot's row; and Escape didn't
// close the list. Its length is asked on its Length & hem step, so the list has no row of its own for it.
test('on a phone the peplum has no length row of its own, and Escape closes the list', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the list of steps is a phone\'s');
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  await main.locator('.q-head').click();
  await expect(main.locator('#style-steps').getByRole('tab', { name: 'Length & hem' })).toBeVisible();
  await expect(main.locator('#style-steps > .q-length')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(main.locator('.q-head')).toHaveAttribute('aria-expanded', 'false');
});
