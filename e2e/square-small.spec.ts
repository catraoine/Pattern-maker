import { expect, goPrint, startWithExample, test } from './fixtures';

// A tester gave up when her test square printed a little under 10 cm and her printer had no size setting (Dec 1).
// Under Check the size, Print says what shrank it and where the setting is on each kind of device.
test('Print says what to do when the test square is not 10 cm', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  const help = main.locator('details.square-small');
  await expect(help.locator('summary')).toHaveText('Square not 10 cm?');
  await help.locator('summary').click();
  await expect(help.getByText(/not on the printer/)).toBeVisible();
  for (const device of ['Mac.', 'Windows.', 'iPhone, iPad or Android.']) await expect(help.getByText(device, { exact: true })).toBeVisible();
});
