import { expect, openFresh, skipLoading, test } from './fixtures';

// The attic projector (Cat, Dec 11), owner view only: the drawn projector under the roof plays the attic film on the
// wall beside the house, and a tap or Escape stops it. Signed in through the development stand-in, as
// e2e/maison.spec.ts does.
test('the owner plays the attic film from the projector, and Escape stops it', async ({ page }) => {
  const OWNER = 'owner@example.com';
  await openFresh(page);
  await page.evaluate((email) => {
    localStorage.setItem('pattern-maker:cloud-fake', JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
    localStorage.setItem('pattern-maker:owner-fake', email);
  }, OWNER);
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/?signin=preview');
  await expect.poll(() => loads).toBe(2);
  await skipLoading(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await main.getByRole('button', { name: /^Womenswear/ }).click();
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await main.getByRole('button', { name: 'The projector in the attic' }).click();
  const film = page.locator('.attic-film video');
  await expect(film).toHaveAttribute('src', '/attic/reel.mp4');
  await page.keyboard.press('Escape');
  await expect(film).toHaveCount(0);
  await main.getByRole('button', { name: 'The projector in the attic' }).click();
  await page.getByRole('button', { name: 'Stop the film' }).click();
  await expect(film).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
});

test('everyone else has no projector in the house', async ({ page }) => {
  await openFresh(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'The projector in the attic' })).toHaveCount(0);
});
