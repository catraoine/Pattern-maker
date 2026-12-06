import { expect, goTab, openCollection, startWithExample, test } from './fixtures';

// The From above film walk (Dec 6): on the Leopard Shirt Dress, after "Take the photo off", picking Linen and then White
// changed nothing: the dress stayed a grey one-way print, "LINEN, One-way". The house print's one-way print goes with
// its photo now, so the cloth and colour picked after show.
test('after the house print comes off, linen in white shows', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Leopard Shirt Dress' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  await goTab(page, 'Fabric');
  await main.getByRole('button', { name: 'Take the photo off' }).click();
  await main.getByRole('radio', { name: /^Linen/ }).first().click();
  await main.getByRole('radiogroup', { name: 'Colour' }).getByRole('radio', { name: 'White' }).click();
  await expect(main.getByRole('radiogroup', { name: 'Colour' }).getByRole('radio', { name: 'White' })).toHaveAttribute('aria-checked', 'true');
  await expect(main.locator('.garment-fabric pattern image').first()).not.toHaveAttribute('href', /oneway/);
});
