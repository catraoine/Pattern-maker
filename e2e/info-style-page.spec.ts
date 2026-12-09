import { test, expect, startWithExample } from './fixtures';

// Style's info page has a clip of the real window, like the tools' pages, and says nothing that only fits a skirt
// (FP walk, Dec 8: three lines and an empty page, and "Drag the hem" where the Ice Peplum's dot moves its peplum seam).
test("the Style i opens Style's page with its clip", async ({ page }) => {
  await startWithExample(page);
  await page.getByRole('main').getByRole('button', { name: 'About Style', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Styling your pattern' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('video')).toHaveAttribute('src', /info\/style\.mp4$/);
  await expect(dialog).not.toContainText('Drag the hem');
});

// Under every clip, a quiet line on to Help & feedback (Cat, Dec 9): it closes the page and opens the Help screen.
test('the line under an info clip opens Help & feedback', async ({ page }) => {
  await startWithExample(page);
  await page.getByRole('main').getByRole('button', { name: 'About Style', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Styling your pattern' });
  await dialog.getByRole('button', { name: 'Help & feedback' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Help & feedback' })).toBeVisible();
});
