import { expect, goPrint, startWithExample, stepButton, test } from './fixtures';

// How it works for each chapter (Cat's 1C 2A 3D, Dec 9): the handwritten label on Style's cover plays the walkthrough
// in a phone on the wall, with the words beside it; Skip and the phone's back close it onto the cover. And the quick
// door (4A): Next into a new chapter opens a door, which a header tab never does.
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

test('Next into a new chapter walks through a door; the header tab does not', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  await page.getByRole('main').getByRole('button', { name: /^Next: Cut and sew/ }).click();
  await expect(page.locator('.chapter-door')).toBeVisible();
  await expect(page.locator('.chapter-door-name')).toHaveText('Sew');
  await expect(page.locator('.chapter-door')).toHaveCount(0);
  await stepButton(page, 'Print').click();
  await stepButton(page, 'Sew').click();
  await expect(page.locator('.chapter-door')).toHaveCount(0);
});

// Carry on through your door (Cat's 5A, Dec 9): Welcome back's Carry on walks through the house to the lit door of the
// chapter you go back to, then opens it; once a visit.
test('Carry on walks through the house to your chapter, once a visit', async ({ page }) => {
  await startWithExample(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^Carry on with your/ }).click();
  await expect(page.locator('.house-walk')).toBeVisible();
  await expect(page.locator('.house-walk')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: /^Style your/ }).or(page.getByRole('main').getByRole('textbox')).first()).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: /^Carry on with your/ }).click();
  await expect(page.locator('.house-walk')).toHaveCount(0);
});

// The brass plaque inside the front door (Cat's 1A, Dec 9): a tap holds the walk on what Maison Tracé means; closing it
// carries on into the chapter.
test('the plaque by the front door holds the walk and opens the Maison note', async ({ page }, info) => {
  await startWithExample(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^Carry on with your/ }).click();
  await page.locator('.house-plaque').click();
  const note = page.getByRole('dialog', { name: 'Maison Tracé' });
  await expect(note).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(page.locator('.house-walk')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('maison-note.png') });
  await note.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.house-walk')).toHaveCount(0);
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

// The room's light on each chapter's first spot (Cat's 9B, Dec 9): Style's first choices, then Download pattern.
test('the room light sits on the first thing to tap', async ({ page }) => {
  await startWithExample(page);
  await expect(page.locator('.style-panel > .room-light')).toHaveCount(1);
  await goPrint(page);
  await expect(page.locator('.print-go > .room-light')).toHaveCount(1);
  // The light never makes the page wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

// The chapter films (the house films, Dec 9): a chapter's film plays on its first visit, a tap ends it, and it ends on
// the room with How it works and Go in; never twice.
test('a chapter’s film plays on its first visit, once', async ({ page }, info) => {
  await startWithExample(page);
  await page.evaluate(() => localStorage.setItem('maison-trace-chapter-films-seen', '["measure","style","sew"]'));
  await goPrint(page);
  const film = page.getByRole('dialog', { name: 'Chapter film' });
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
  await stepButton(page, 'Style').click();
  await stepButton(page, 'Print').click();
  await expect(film).toHaveCount(0);
});
