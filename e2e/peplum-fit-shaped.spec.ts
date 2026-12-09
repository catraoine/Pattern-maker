import { expect, openCollection, startWithExample, test } from './fixtures';

// FQ walk (Dec 9): the Ice Peplum carries its own bust ease since fit week, so no fit chip is pressed. On a phone its Fit
// question showed four fits, none picked and no line under them, while the computer's folded line said Fitted.
test('the Ice Peplum Top says which fit it is when its ease is its own', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the open Fit question on a phone');
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  const card = main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first();
  await card.getByRole('button', { name: /^Make the top|^Make this look/i }).first().click();
  await main.getByRole('button', { name: 'Change a detail' }).click();
  const why = main.locator('.shaped-why:visible');
  await expect(why).toBeVisible({ timeout: 30_000 });
  await expect(why).toContainText(/^Fitted, with .* of ease at the bust/);
});
