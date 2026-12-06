import { expect, startWithExample, test } from './fixtures';

// Upload a photo, opened from "What would you like to make?": back skipped the list and landed on Style for the last
// piece, at every size, and the browser's back did the same (FE walk, Dec 6). It returns to the list now.
test('back from Upload a photo returns to What would you like to make?', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await main.locator('.garment-drop').first().getByRole('button').first().click();
  await main.getByText(/^Start a new garment/).first().click();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
  await main.getByText('Upload a photo', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
});
