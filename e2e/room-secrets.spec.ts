import { expect, goCut, goPrint, startWithExample, stepButton, test } from './fixtures';

// Hidden things in the house (Cat's picks, Dec 9): small things in the room pictures move or appear when tapped, and a
// tap on one never closes the room it sits in.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.removeItem('maison-trace-no-covers'); localStorage.setItem('maison-trace-chapter-films-seen', '["measure","style","export","sew"]'); });
});

test('the orchid on Style’s cover drops petals, and the cat strolls off when tapped', async ({ page }, info) => {
  await page.addInitScript(() => sessionStorage.setItem('maison-trace-cat-room', 'style'));
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Style').click();
  const room = page.getByRole('main').locator('.chapter-cover .cover-room');
  // The chair and the dress are drawn on their own and move themselves.
  await room.getByRole('button', { name: 'The chair' }).click();
  await room.getByRole('button', { name: 'The pink dress' }).click();
  await expect(room.locator('.secret-prop.moved')).toHaveCount(2);
  await room.getByRole('button', { name: 'The orchid' }).click();
  await expect(room.locator('.petal')).toHaveCount(3);
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('style-petal.png') });
  await room.getByRole('button', { name: 'The cat' }).click();
  await expect(room.getByRole('button', { name: 'The cat' })).toHaveCount(0);
  // Gone for the rest of the visit.
  await stepButton(page, 'Print').click();
  await stepButton(page, 'Style').click();
  await expect(room.locator('.ink-cat')).toHaveCount(0);
});

test('the Sew room behind Finished has weather at the window and a pin that pops, and stays open', async ({ page }, info) => {
  await page.addInitScript(() => sessionStorage.setItem('maison-trace-cat-room', 'sew'));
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
  await expect(finished.locator('.ink-cat')).toBeVisible();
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
});
