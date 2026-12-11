import { expect, expectStyle, goPrint, startWithExample, stepButton, test } from './fixtures';

// Style's cover (Cat picked 21B, Dec 8): the Style tab, tapped from another chapter, opens a page with the chapter's
// name, its room in a square on the wall, and rows to its places; a row walks in through the square.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.removeItem('maison-trace-no-covers'); localStorage.setItem('maison-trace-chapter-films-seen', '["measure","style","export","sew"]'); });
});

test('the Style tab opens Style’s cover, and its rows go to the chapter’s places', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const cover = page.getByRole('main').locator('.chapter-cover');
  await expect(cover.getByRole('heading', { level: 1, name: 'Style' })).toBeVisible();
  await expect(stepButton(page, 'Style')).toHaveAttribute('aria-current', 'step');
  const rows = cover.getByRole('navigation', { name: 'Style' }).getByRole('button');
  await expect(rows).toHaveText(['What to make›', 'The collection›', 'Style your piece›']);
  // Style your piece: through the door and on to the garment's style screen.
  await rows.filter({ hasText: 'Style your piece' }).click();
  await expectStyle(page, 'Skirt');
  await expect(cover).toHaveCount(0);

  // From Print again, The collection.
  await goPrint(page);
  await stepButton(page, 'Style').click();
  await cover.getByRole('button', { name: /^The collection/ }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'The collection' })).toBeVisible();
});

test('a cover closes with another tab or the header back, onto the screen it opened over', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const cover = page.getByRole('main').locator('.chapter-cover');
  await expect(cover).toBeVisible();
  await stepButton(page, 'Print').click();
  await expect(cover).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: /^Download pattern/ })).toBeVisible();
  // The header's back arrow closes it too, back to the screen it opened over.
  await stepButton(page, 'Style').click();
  await expect(cover).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(cover).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: /^Download pattern/ })).toBeVisible();
});

// The way back to the chapter films (Cat, Dec 9): under How it works on a cover, and all four in the Maison.
test('a chapter film plays again from its cover and from the Maison, and ends where it started', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const cover = page.getByRole('main').locator('.chapter-cover');
  await cover.getByRole('button', { name: 'Watch the film again' }).click();
  const film = page.getByRole('dialog', { name: 'Chapter film' });
  await expect(film.locator('video')).toHaveAttribute('src', /\/chapters\/style(-wide)?\.mp4$/);
  // The film may already have ended (a test browser without the film's codec ends it at once): Skip or Done.
  await film.getByRole('button', { name: /^(Skip|Done)/ }).click();
  await expect(film).toHaveCount(0);
  await expect(cover).toBeVisible();

  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  const rows = page.getByRole('main').getByRole('navigation', { name: 'In the house' });
  await rows.getByText('The house films').click();
  await rows.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(film.locator('video')).toHaveAttribute('src', /\/chapters\/export(-wide)?\.mp4$/);
  // The film may already have ended (a test browser without the film's codec ends it at once): Skip or Done.
  await film.getByRole('button', { name: /^(Skip|Done)/ }).click();
  await expect(film).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: 'The Maison' })).toBeVisible();
});
