import { expect, expectStyle, goPrint, startWithExample, test } from './fixtures';
import type { Page } from '@playwright/test';

// The chapter pages (Cat picked 21B, Dec 8, for Style; all four, 1A 2A 3A 4A, Dec 10): a top step opens its chapter's
// page at once, with no film, from anywhere; the page has the chapter's name, its room, three rows to its places and its
// handwritten How it works. Next at a chapter's end lands on the next page. One back arrow goes up one level.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maison-trace-no-covers'));
});

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name, exact: true });
const cover = (page: Page) => page.getByRole('main').locator('.chapter-cover');
const headerBack = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Back', exact: true });
/** Style's Print my pattern lands on Print's page (Cat's 2A): on into printing at home. */
const toPrint = async (page: Page) => {
  await goPrint(page);
  await expect(cover(page).getByRole('heading', { level: 1, name: 'Print' })).toBeVisible();
  await cover(page).getByRole('button', { name: /^Print at home/ }).click();
  await expect(cover(page)).toHaveCount(0);
};

test('each top step opens its chapter’s page, with its rows and How it works', async ({ page }) => {
  await startWithExample(page);
  const pages: [string, string[], string][] = [
    ['Measure', ['Measure me', 'My measurements', 'Try an example body'], 'How measuring works'],
    ['Style', ['What to make', 'The collection', 'Style your piece'], 'How styling works'],
    ['Print', ['Print at home', 'Print at a copy shop', 'More ways to print'], 'How printing works'],
    ['Sew', ['Cut it', 'Sew it', 'Fit your toile'], 'How sewing works'],
  ];
  for (const [name, rows, how] of pages) {
    await tab(page, name).click();
    await expect(cover(page).getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(tab(page, name)).toHaveAttribute('aria-current', 'step');
    await expect(cover(page).getByRole('navigation', { name }).getByRole('button')).toHaveText(rows.map((r) => `${r}›`));
    await expect(cover(page).getByRole('button', { name: how })).toBeVisible();
    // No film, and no way to one, on a chapter's page: films play only in the house (Cat, Dec 10).
    await expect(page.getByRole('dialog', { name: 'Chapter film' })).toHaveCount(0);
    await expect(cover(page).getByText('Watch the film again')).toHaveCount(0);
  }
  // Its own step, tapped on its page, leaves it as it is.
  await tab(page, 'Sew').click();
  await expect(cover(page).getByRole('heading', { level: 1, name: 'Sew' })).toBeVisible();
});

test('the rows go to the places they name', async ({ page }) => {
  await startWithExample(page);
  await tab(page, 'Style').click();
  await cover(page).getByRole('button', { name: /^Style your piece/ }).click();
  await expectStyle(page, 'Skirt');
  await expect(cover(page)).toHaveCount(0);

  await tab(page, 'Print').click();
  await cover(page).getByRole('button', { name: /^Print at a copy shop/ }).click();
  await expect(page.getByRole('main').getByRole('group', { name: 'Print at a copy shop' })).toBeVisible();
  await tab(page, 'Print').click();
  await cover(page).getByRole('button', { name: /^Print at home/ }).click();
  await expect(page.getByRole('main').getByRole('group', { name: 'Print at a copy shop' })).toHaveCount(0);

  await tab(page, 'Sew').click();
  await cover(page).getByRole('button', { name: /^Sew it/ }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Sew it' })).toBeVisible();
  // From Sew it, Sew's page again and Cut it.
  await tab(page, 'Sew').click();
  await cover(page).getByRole('button', { name: /^Cut it/ }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();

  await tab(page, 'Measure').click();
  await cover(page).getByRole('button', { name: /^My measurements/ }).click();
  await expect(cover(page)).toHaveCount(0);
  await expect(tab(page, 'Measure')).toHaveAttribute('aria-current', 'step');
});

test('the one back arrow goes up a level: a place to its chapter’s page, a page to the house', async ({ page }) => {
  await startWithExample(page);
  await toPrint(page);
  await headerBack(page).click();
  await expect(cover(page).getByRole('heading', { level: 1, name: 'Print' })).toBeVisible();
  await headerBack(page).click();
  await expect(cover(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: 'The Maison' })).toBeVisible();
  // What to make, from Style's page, goes back up to Style's page, not the measurements (navigation walk, Dec 10).
  await tab(page, 'Style').click();
  await cover(page).getByRole('button', { name: /^What to make/ }).click();
  await expect(cover(page)).toHaveCount(0);
  await headerBack(page).click();
  await expect(cover(page).getByRole('heading', { level: 1, name: 'Style' })).toBeVisible();
});

test('Next at the end of Style and of Print lands on the next chapter’s page, with no door or film', async ({ page }) => {
  await startWithExample(page);
  await toPrint(page);
  await page.getByRole('main').getByRole('button', { name: /^Next: Cut and sew/ }).click();
  await expect(cover(page).getByRole('heading', { level: 1, name: 'Sew' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Chapter film' })).toHaveCount(0);
  await cover(page).getByRole('button', { name: /^Cut it/ }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();
});

// The house films play again from the Maison, and end where they started.
test('a chapter film plays again from the Maison, and ends where it started', async ({ page }) => {
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  const rows = page.getByRole('main').getByRole('navigation', { name: 'In the house' });
  await rows.getByText('The house films').click();
  await rows.getByRole('button', { name: 'Print', exact: true }).click();
  const film = page.getByRole('dialog', { name: 'Chapter film' });
  await expect(film.locator('video')).toHaveAttribute('src', /\/chapters\/export(-wide)?\.mp4$/);
  // The film may already have ended (a test browser without the film's codec ends it at once): Skip or Done.
  await film.getByRole('button', { name: /^(Skip|Done)/ }).click();
  await expect(film).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: 'The Maison' })).toBeVisible();
});
