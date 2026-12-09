import { expect, openCollection, startWithExample, test } from './fixtures';

// FP walk (Dec 9): the Ice Peplum Top's Shape step said "Darts: Bust and waist", but its pattern has princess seams and
// no dart to sew. With princess seams on, the question is Shaping and its pick says the seams carry it.
test('the Ice Peplum Top names its shaping as sewn in the princess seams', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'every question of the step shows on a computer');
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  const card = main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first();
  await card.getByRole('button', { name: /^Make the top|^Make this look/i }).first().click();
  await main.getByRole('button', { name: 'Change a detail' }).click();
  // Folded, its line says the question and the pick.
  const head = main.locator('.fold-head').filter({ hasText: /^Shaping/ }).first();
  await expect(head).toBeVisible({ timeout: 30_000 });
  await expect(head).toContainText('In the princess seams');
  await expect(main.locator('.fold-head').filter({ hasText: /^Darts/ })).toHaveCount(0);
  await head.click();
  const pick = main.getByRole('button', { name: /^In the princess seams/ }).first();
  await expect(pick).toBeVisible({ timeout: 30_000 });
  await expect(pick).toHaveAttribute('aria-pressed', 'true');
  await expect(main.getByText('Shaping', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('Darts', { exact: true })).toHaveCount(0);
  await expect(main.locator('.explain-full:visible, .explain-short:visible').filter({ hasText: 'princess seams shape it' }).first()).toBeVisible();
  await expect(main.getByText('Small folds sewn shut')).toHaveCount(0);
  await expect(main.getByText('needs bust and waist darts')).toHaveCount(0);
});
