import type { Page } from '@playwright/test';
import { expect, goPrint, skipLoading, startWithExample, stepButton, test } from './fixtures';

// Learning in the house (Cat's 4E and 5A, Dec 25): in the owner view, the hidden things teach one line, a room's tag
// moves along its deck each visit, more sewing words open their meaning, and the Maison keeps a notebook of what you
// found. Everyone else sees the rooms exactly as before.
const OWNER = 'owner@example.com';

/** Starts with the example body on a device that is the owner's, signed in through the development stand-in for the
 *  account service (as owner-view.spec.ts does), back on the Style screen once the app has opened again in the owner view. */
async function startAsOwner(page: Page) {
  await startWithExample(page);
  await page.evaluate((email) => {
    localStorage.setItem('pattern-maker:cloud-fake', JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
    localStorage.setItem('pattern-maker:owner-fake', email);
  }, OWNER);
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/?signin=preview');
  await expect.poll(() => loads).toBe(2);
  await skipLoading(page);
  const carryOn = page.getByRole('main').getByRole('button', { name: /^Carry on with your/ });
  const style = stepButton(page, 'Style');
  await expect(carryOn.or(style)).toBeVisible();
  await ((await carryOn.isVisible()) ? carryOn : style).click();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maison-trace-no-covers'));
});

test('in the owner view the pincushion teaches a line, and the notebook in the house keeps it', async ({ page }, info) => {
  await startAsOwner(page);
  await goPrint(page);
  await stepButton(page, 'Sew').click();
  const room = page.getByRole('main').locator('.chapter-cover .cover-room');
  await room.getByRole('button', { name: 'The pincushion' }).click();
  await expect(room.locator('.secret-line')).toContainText('Glass-headed pins');
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath('pin-line.png') });
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await page.getByRole('button', { name: 'Your notebook' }).click();
  const book = page.getByRole('dialog', { name: 'Your notebook' });
  await expect(book).toContainText('The pincushion');
  await expect(book).toContainText(/1 of \d+ notes/);
  // Past the card's fade-in, so the still shows it whole.
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('notebook.png') });
});

test('the tag moves to the next note of its deck on the next visit', async ({ page }) => {
  await startAsOwner(page);
  // Seen once before on this device, on another visit: this visit is the deck's first note.
  await page.evaluate(() => {
    localStorage.setItem('maison-trace-lesson-at', JSON.stringify({ sew: -1 }));
    sessionStorage.removeItem('maison-trace-lesson-visit');
  });
  await goPrint(page);
  await stepButton(page, 'Sew').click();
  await page.getByRole('main').getByRole('button', { name: 'The tag on the sewing table' }).click();
  await expect(page.getByRole('dialog')).toContainText('Press as you go');
});

test('without the owner view the rooms teach nothing new and the house has no notebook', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  await stepButton(page, 'Sew').click();
  const room = page.getByRole('main').locator('.chapter-cover .cover-room');
  await room.getByRole('button', { name: 'The pincushion' }).click();
  await expect(room.locator('.secret-fx.pin')).toBeVisible();
  await expect(room.locator('.secret-line')).toHaveCount(0);
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(page.getByRole('button', { name: 'Your notebook' })).toHaveCount(0);
});
