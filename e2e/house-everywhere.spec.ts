import { expect, openFresh, startWithExample, test } from './fixtures';

// The house in the corner goes to the house from every page (Cat, Dec 11: "house icon doesn't work from every page").
// Two places it didn't: a chapter's page opened from the house itself (a top step tapped there) lay over the house, so
// the tap changed nothing; and the welcome walk-through's house looked like the real one but was only a picture.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.removeItem('maison-trace-no-covers');
    localStorage.removeItem('maison-trace-welcome-journey');
  });
});

test('the house closes a chapter page opened from the house, and every row still goes on', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('maison-trace-welcome-journey', '1'));
  await startWithExample(page);
  const main = page.getByRole('main');
  const house = page.getByRole('banner').getByRole('button', { name: 'The house' });
  const maison = main.getByRole('heading', { name: 'The Maison' });
  const cover = main.locator('.chapter-cover');
  const tab = (name: string) => page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name, exact: true });
  for (const chapter of ['Measure', 'Style', 'Print', 'Sew']) {
    await house.click();
    await expect(maison).toBeVisible();
    await tab(chapter).click();
    await expect(cover.getByRole('heading', { level: 1, name: chapter })).toBeVisible();
    await house.click();
    await expect(cover).toHaveCount(0);
    await expect(maison).toBeVisible();
  }
  // And a chapter's page from the house still goes where its rows say.
  await tab('Sew').click();
  await cover.getByRole('button', { name: /^Cut it/ }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();
  await house.click();
  await expect(maison).toBeVisible();
});

test('the house on the welcome walk-through opens the house', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('main').getByRole('button', { name: 'Begin' }).click();
  const journey = page.getByRole('dialog', { name: 'Welcome to the Maison' });
  await expect(journey).toBeVisible();
  await journey.getByRole('button', { name: 'The house' }).click();
  await expect(journey).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: 'The Maison' })).toBeVisible();
  // Seen: the next Begin goes straight on.
  await page.reload();
  await expect(journey).toHaveCount(0);
});
