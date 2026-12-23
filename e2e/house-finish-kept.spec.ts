import { expect, openCollection, startWithExample, test } from './fixtures';

// Pretend-tester walk (Dec 22): opening More for this pattern on Print turns on all the tools, and the Blush Shift, lined
// to the hem as made, turned bias-bound, so the booklet already printed no longer matched Cut it and Sew it.
test('opening More for this pattern keeps the Blush Shift lined', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const print = main.getByRole('heading', { name: 'Print it' });
  // The look opens on itself, ready to print.
  await main.getByRole('button', { name: 'Print my pattern' }).click({ timeout: 30_000 });
  await expect(print).toBeVisible();
  await main.getByText('More for this pattern').click();
  await main.getByRole('button', { name: /^Next: Cut and sew/ }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();
  await expect(main.getByText(/lining/i).first()).toBeVisible();
});
