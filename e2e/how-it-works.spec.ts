import { expect, goPrint, pastChapterPage, startWithExample, stepButton, test } from './fixtures';

// How it works for each chapter (Cat's 1C 2A 3D, Dec 9): the handwritten label on Style's cover plays the walkthrough
// in a phone on the wall, with the words beside it; Skip and the phone's back close it onto the cover. Every chapter's
// page has its own (Dec 10).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.removeItem('maison-trace-no-covers'); });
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

// Carry on goes straight back to where you were, with no walk through the house (Cat's 4A, Dec 10).
test('Carry on goes straight to your chapter', async ({ page }) => {
  await startWithExample(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^Carry on with your/ }).click();
  await expect(page.getByRole('dialog', { name: 'Chapter film' })).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: /^Style your/ }).or(page.getByRole('main').getByRole('textbox')).first()).toBeVisible();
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

// The room's light (Cat's 9B, Dec 9) came off with her 6B on the Less cartoonish sheet (Dec 24): no glow behind
// Style's first choices or Download pattern, and the page still no wider than the screen.
test('no lamp glow on the first thing to tap', async ({ page }) => {
  await startWithExample(page);
  await expect(page.locator('.style-panel')).toBeVisible();
  await expect(page.locator('.room-light')).toHaveCount(0);
  await goPrint(page);
  await pastChapterPage(page, /^Print at home/);
  await expect(page.getByRole('main').getByRole('button', { name: /^Download/ }).first()).toBeVisible();
  await expect(page.locator('.room-light')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

// The chapter films play only inside the house (Cat, Dec 10): a step in the header goes straight in, with no film; a
// door tapped in the Maison plays its film every time, ending on the room with How it works and Go in.
test('a chapter’s film plays from its door in the house, never from the steps', async ({ page }, info) => {
  await startWithExample(page);
  await goPrint(page);
  const film = page.getByRole('dialog', { name: 'Chapter film' });
  await expect(film).toHaveCount(0);
  await stepButton(page, 'Sew').click();
  await expect(film).toHaveCount(0);
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await page.getByRole('main').locator('.maison-house').getByRole('button', { name: /^Print/ }).click();
  await expect(film).toBeVisible();
  await expect(film.locator('video')).toHaveAttribute('src', info.project.name === 'desktop' ? '/chapters/export-wide.mp4' : '/chapters/export.mp4');
  // Played to its end, it shows How printing works and Go in.
  await film.locator('video').evaluate((v: HTMLVideoElement) => {
    v.currentTime = v.duration || 99;
    v.dispatchEvent(new Event('ended'));
  });
  await expect(film.getByRole('button', { name: 'How printing works' })).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('film-end.png') });
  await film.getByRole('button', { name: /^Go in/ }).click();
  await expect(film).toHaveCount(0);
  await expect(stepButton(page, 'Print')).toHaveAttribute('aria-current', 'step');
});

// Cat's 2B (Dec 21; cold walk, Dec 20): a door's film plays the first time only; after that the door swings open and
// you step straight into the room.
test('a door’s film plays the first time; the second time the door swings open and you go straight in', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const film = page.getByRole('dialog', { name: 'Chapter film' });
  const house = page.getByRole('main').locator('.maison-house');
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await house.getByRole('button', { name: /^Sew/ }).click();
  await expect(film).toBeVisible();
  await film.getByRole('button', { name: /^(Skip|Go in)/ }).first().click();
  await expect(film).toHaveCount(0);
  await expect(stepButton(page, 'Sew')).toHaveAttribute('aria-current', 'step');

  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await house.getByRole('button', { name: /^Sew/ }).click();
  await expect(house.locator('.maison-swing')).toBeVisible();
  await expect(stepButton(page, 'Sew')).toHaveAttribute('aria-current', 'step');
  await expect(film).toHaveCount(0);
});
