import { expect, startWithExample, stepButton, test } from './fixtures';

// On Measure, the garment's drop-down ("YOUR SKIRT ⌄") held only "Start a new garment", and starting one there didn't keep
// the current piece in Saved patterns first; Cat asked whether it was broken (Dec 5). It now offers what Style's does.
test("Measure's garment drop-down offers what Style's does", async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await stepButton(page, 'Measure').click();
  const drop = main.locator('.measure-head .garment-drop');
  await expect(drop).toContainText(/your skirt/i);
  // The name opens the menu; the picture beside it is the door into Style (Cat, Dec 9).
  await drop.locator('.drop-button').click();
  for (const item of ['A new garment', 'The collection', 'From a photo', 'Saved patterns']) await expect(drop.getByText(new RegExp(`^${item}`))).toBeVisible();
  await drop.getByText(/^The collection/).click();
  await expect(main.getByRole('button', { name: /^Make the skirt/i }).first()).toBeVisible();
  // Back from the collection is Measure again, where it was opened.
  await page.goBack();
  await expect(main.locator('.measure-head .garment-drop')).toBeVisible();
});
