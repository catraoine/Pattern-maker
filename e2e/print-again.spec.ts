import { expect, goPrint, startWithExample, test } from './fixtures';

// Cat's recording, Nov 29: from Print to Style and back to Print with nothing changed, the pattern was made all over
// again, "Making your PDF..." each time. The same pattern now comes back ready at once.
test('back on Print with nothing changed, the pattern is ready at once', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await goPrint(page);
  const download = main.getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ });
  await expect(download).toBeEnabled({ timeout: 45_000 });
  await page.getByRole('navigation').getByRole('button', { name: 'Style' }).click();
  await expect(download).toHaveCount(0);
  // Watch for "Making your PDF" from before Print opens, however briefly it shows.
  await page.evaluate(() => {
    const w = window as unknown as { madeAgain?: boolean };
    w.madeAgain = false;
    new MutationObserver(() => {
      if (document.body.textContent?.includes('Making your PDF')) w.madeAgain = true;
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await page.getByRole('navigation').getByRole('button', { name: 'Print' }).click();
  await expect(download).toBeEnabled({ timeout: 45_000 });
  expect(await page.evaluate(() => (window as unknown as { madeAgain?: boolean }).madeAgain)).toBe(false);
});
