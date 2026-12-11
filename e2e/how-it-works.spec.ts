import { expect, goPrint, startWithExample, stepButton, test } from './fixtures';

// How it works for each chapter (Cat's 1C 2A 3D, Dec 9): the handwritten label on Style's cover plays the walkthrough
// in a phone on the wall, with the words beside it; Skip and the phone's back close it onto the cover. Every chapter's
// page has its own (Dec 10).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.removeItem('maison-trace-no-covers'); localStorage.setItem('maison-trace-chapter-films-seen', '["measure","style","export","sew"]'); });
});

test('Style’s cover plays How styling works, and Skip or back closes it', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const cover = page.getByRole('main').locator('.chapter-cover');
  await cover.getByRole('button', { name: 'How styling works' }).click();
  const film = page.getByRole('dialog', { name: 'How styling works' });
  await expect(film).toBeVisible();
  await expect(film.locator('video')).toHaveAttribute('src', '/how/style.mp4');
  await expect(film.locator('.how-says')).toHaveText('Each step covers one detail of your piece.');
  await film.getByRole('button', { name: /Skip/ }).click();
  await expect(film).toHaveCount(0);
  await expect(cover).toBeVisible();
  // The phone's back closes it too, and leaves the cover open.
  await cover.getByRole('button', { name: 'How styling works' }).click();
  await expect(film).toBeVisible();
  await page.goBack();
  await expect(film).toHaveCount(0);
  await expect(cover).toBeVisible();
});

test('Print’s and Sew’s pages play How printing works and How sewing works', async ({ page }) => {
  await startWithExample(page);
  for (const [tab, how, file] of [['Print', 'How printing works', '/how/print.mp4'], ['Sew', 'How sewing works', '/how/sew.mp4'], ['Measure', 'How measuring works', '/how/measure.mp4']]) {
    await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: tab, exact: true }).click();
    await page.getByRole('main').locator('.chapter-cover').getByRole('button', { name: how }).click();
    const film = page.getByRole('dialog', { name: how });
    await expect(film.locator('video')).toHaveAttribute('src', file);
    await film.getByRole('button', { name: /Skip/ }).click();
    await expect(film).toHaveCount(0);
  }
});

// E + C on the art (Cat's 8A, Dec 9): a tap on the art in Style's room sticks the note on, a second takes it off.
test('tapping the art sticks the E + C note on its glass', async ({ page }, info) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const art = page.getByRole('main').locator('.chapter-cover').getByRole('button', { name: 'The art on the wall' });
  await expect(page.locator('.art-note')).toHaveCount(0);
  await art.click();
  await expect(page.locator('.art-note')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.cover-door').screenshot({ path: info.outputPath('evan-note.png') });
  await art.click();
  await expect(page.locator('.art-note')).toHaveCount(0);
});

// The room's light on each chapter's first spot (Cat's 9B, Dec 9): Style's first choices, then Download pattern.
test('the room light sits on the first thing to tap', async ({ page }) => {
  await startWithExample(page);
  await expect(page.locator('.style-panel > .room-light')).toHaveCount(1);
  await goPrint(page);
  await expect(page.locator('.print-go > .room-light')).toHaveCount(1);
  // The light never makes the page wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

// The chapter films play only in the house (Cat, Dec 10): a chapter's first visit by its step plays none.
test('coming into a chapter plays no film', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maison-trace-chapter-films-seen'));
  await startWithExample(page);
  await goPrint(page);
  await expect(page.getByRole('main').locator('.chapter-cover').getByRole('heading', { level: 1, name: 'Print' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Chapter film' })).toHaveCount(0);
});
