import { expect, goCut, goPrint, startWithExample, stepButton, test } from './fixtures';

// Hidden things in the house (Cat's picks, Dec 9): small things in the room pictures move or appear when tapped, and a
// tap on one never closes the room it sits in.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.removeItem('maison-trace-no-covers'); });
});

test('the orchid on Style’s cover drops petals, and the dress opens the closet', async ({ page }, info) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const room = page.getByRole('main').locator('.chapter-cover .cover-room');
  // The chair and the dress are drawn on their own and move themselves.
  await room.getByRole('button', { name: 'The chair' }).click();
  await expect(room.locator('.secret-prop.moved')).toHaveCount(1);
  await room.getByRole('button', { name: 'The orchid' }).click();
  await expect(room.locator('.petal')).toHaveCount(3);
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('style-petal.png') });
  // A piece on the rail: the dress swings on its hanger, then the closet opens into the collection (Cat, Dec 25).
  await room.getByRole('button', { name: 'The pink dress' }).click();
  await expect(room.locator('.secret-dress .secret-prop.moved')).toHaveCount(1);
  await expect(page.locator('.closet-open')).toBeVisible();
  await expect(page.getByRole('main').locator('.chapter-cover')).toHaveCount(0);
});

test('the other pieces on the Style rail open the closet too, even after it has played once this visit', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('maison-trace-closet-seen', '1'));
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const room = page.getByRole('main').locator('.chapter-cover .cover-room');
  await room.getByRole('button', { name: 'The collection on the rail' }).click();
  await expect(page.locator('.closet-open')).toBeVisible();
});

test('the Sew room behind Finished has weather at the window and a pin that pops, and stays open', async ({ page }, info) => {
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await mode.getByRole('button', { name: /^Close/ }).click();
  await main.getByRole('list').filter({ has: page.locator('.sew-index-pic') }).getByRole('button').last().click();
  await mode.getByRole('button', { name: 'Done' }).click();
  const finished = page.getByRole('dialog', { name: 'Finished' });
  await expect(finished).toBeVisible();
  await page.waitForTimeout(800);
  await finished.getByRole('button', { name: 'The window' }).click();
  await finished.getByRole('button', { name: 'The pincushion' }).click();
  await finished.getByRole('button', { name: 'The sewing machine' }).click();
  await expect(finished.locator('.secret-fx.stitch')).toBeVisible();
  await expect(finished.locator('.weather')).toBeVisible();
  await expect(finished.locator('.secret-fx.pin')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath('sew-weather-pin.png') });
  await expect(finished).toBeVisible();
  // The tag on the table opens Sew along; closing it leaves the room open.
  await finished.getByRole('button', { name: 'The tag on the sewing table' }).click();
  const note = page.getByRole('dialog', { name: 'Sew along' });
  await expect(note).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('sew-note.png') });
  await note.getByRole('button', { name: 'Close' }).click();
  await expect(note).toHaveCount(0);
  await expect(finished).toBeVisible();
});

// Notes to find in the house (Cat, Dec 9): the tag on Style's rail opens a note on where to start; the cover stays.
test('the tag on Style’s rail opens its note, and closing it keeps the cover', async ({ page }, info) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const cover = page.getByRole('main').locator('.chapter-cover');
  await cover.getByRole('button', { name: 'The tag on the rail' }).click();
  const note = page.getByRole('dialog', { name: 'Start anywhere' });
  await expect(note).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('style-note.png') });
  await page.keyboard.press('Escape');
  await expect(note).toHaveCount(0);
  await expect(cover).toBeVisible();
});

// The house's pets (Cat, Dec 25): in the room picked for the visit, the sphynx or the dragon walks across once, a moment
// after the room comes up, and out of sight; it never takes a tap, and it doesn't come back that visit.
test('a pet walks once through the room picked for this visit, without taking taps', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('maison-trace-pet-room', 'style'));
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const room = page.getByRole('main').locator('.chapter-cover .cover-room');
  const pet = room.locator('.house-pet-sphynx');
  await expect(pet).toBeVisible({ timeout: 5000 });
  await expect(pet).toHaveCSS('pointer-events', 'none');
  await stepButton(page, 'Print').click();
  await stepButton(page, 'Style').click();
  await page.waitForTimeout(3500);
  await expect(room.locator('.house-pet')).toHaveCount(0);
});
