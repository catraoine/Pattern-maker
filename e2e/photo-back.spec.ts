import { expect, fillStepPages, headerBack, measureMe, openFresh, startWithExample, test } from './fixtures';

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

// Reached by "Choose what to make" on "Do these look right?", back from Upload a photo went to that check, at 390 and
// 1366, and the browser's back did the same (FG walk, Dec 6).
test('back from Upload a photo returns to the list when it was reached from the check page', async ({ page }) => {
  const main = page.getByRole('main');
  await openFresh(page);
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await expect(main.getByRole('heading', { name: 'Do these look right?' })).toBeVisible();
  await main.getByRole('button', { name: 'Choose what to make' }).click();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
  await main.getByText('Upload a photo', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toHaveCount(0);
  await headerBack(page).click();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
  await main.getByText('Upload a photo', { exact: true }).click();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
});
