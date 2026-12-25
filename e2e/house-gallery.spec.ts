import { expect, startWithExample, test } from './fixtures';
import type { Page } from '@playwright/test';

// The house gallery (Cat's 1A 2A 3A, Dec 25): the Print and Sew pages hang a piece in their frame; a tap opens its museum
// card, with the piece, its credit and what to look at; the close mark, Escape or a tap closes it, leaving the page.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maison-trace-no-covers'));
});
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name, exact: true });
const cover = (page: Page) => page.getByRole('main').locator('.chapter-cover');

test('the art on the Print and Sew walls opens its museum card', async ({ page }) => {
  await startWithExample(page);
  // A first look shows each room's own piece, the one its film ends on.
  for (const [name, title] of [
    ['Print', 'Cloak and doublet, laid out'],
    ['Sew', 'Chemise'],
  ]) {
    await tab(page, name).click();
    const art = cover(page).getByRole('button', { name: `The art on the wall, ${title}` });
    await expect(art).toBeVisible();
    await art.click();
    const card = page.getByRole('dialog', { name: title });
    await expect(card).toBeVisible();
    await expect(card.getByText('The Metropolitan Museum of Art.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    await expect(cover(page).getByRole('heading', { level: 1, name })).toBeVisible();
  }
});

test('a later visit hangs another piece from the month’s show', async ({ page }) => {
  await startWithExample(page);
  await tab(page, 'Sew').click();
  await expect(cover(page).getByRole('button', { name: 'The art on the wall, Chemise' })).toBeVisible();
  // A new visit (a new tab of the app): the chemise has been seen, so another piece hangs.
  await page.evaluate(() => sessionStorage.removeItem('maison-trace-gallery-sew'));
  await page.reload();
  await tab(page, 'Sew').click();
  const art = cover(page).getByRole('button', { name: /^The art on the wall, / });
  await expect(art).toBeVisible();
  await expect(art).not.toHaveAccessibleName('The art on the wall, Chemise');
});
