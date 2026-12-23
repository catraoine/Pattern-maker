import { expect, openCollection, startWithExample, test } from './fixtures';

// From the black look page, Print my pattern lands on Print's page on the wall. The page's words faded up on black, and
// the wall, eased through a value that waits while the browser draws Print (about half a second), stood at nothing and
// then snapped in whole (cold read, Dec 22; Cat, Dec 10: grey to black is always a gradual fade). The wall now comes up
// with the page, as an opacity fade, and is fully there once it has.
test('the wall fades up with Print’s page, not after it', async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.addInitScript(() => localStorage.removeItem('maison-trace-no-covers'));
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const print = main.getByRole('button', { name: 'Print my pattern' });
  await print.click({ timeout: 30_000 });
  await expect(main.locator('.chapter-cover').getByRole('heading', { level: 1, name: 'Print' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dataset.ground)).toBe('wall');
  // On the wall it doesn't hang on the eased value: held at nothing, as it was while Print drew, the wall still shows.
  const shown = await page.evaluate(() => {
    const root = document.documentElement;
    root.style.setProperty('transition', 'none');
    root.style.setProperty('--wall-o', '0');
    for (const a of document.getAnimations()) if ((a.effect as KeyframeEffect | null)?.pseudoElement === '::before') a.finish();
    const o = getComputedStyle(document.body, '::before').opacity;
    root.style.removeProperty('--wall-o');
    root.style.removeProperty('transition');
    return o;
  });
  expect(shown).toBe('1');
});
