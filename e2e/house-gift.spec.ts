import { expect, openFresh, skipLoading, startWithExample, test } from './fixtures';

// The hidden gift (Cat's picks, Dec 15): a brass key on a ring hangs in the house; a tap brings a gift box, the box opens
// "A gift for you". Owner view only until paid plans start, so nobody else sees a key.

// The Style cover's key is the same piece in another room; the e2e fixtures skip chapter covers, so the house is used here.
test('the owner finds the key, the box and the gift card in the house', async ({ page }) => {
  const OWNER = 'owner@example.com';
  await openFresh(page);
  await page.evaluate((email) => {
    localStorage.setItem('pattern-maker:cloud-fake', JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
    localStorage.setItem('pattern-maker:owner-fake', email);
    localStorage.setItem('maison-trace-gift-spot', 'house');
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
  // The key sways on its nail: tap it where it hangs.
  await main.getByRole('button', { name: 'A little brass key' }).click({ force: true });
  await main.getByRole('button', { name: 'A gift box' }).click({ force: true });
  await expect(page.getByRole('heading', { name: 'A gift for you' })).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('heading', { name: 'A gift for you' })).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'A gift box' })).toBeVisible();
});

test('nobody but the owner sees a key', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('maison-trace-gift-spot', 'house'));
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(page.getByRole('main').getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'A little brass key' })).toHaveCount(0);
});
