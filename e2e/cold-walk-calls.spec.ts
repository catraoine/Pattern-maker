import { expect, fillStepPages, measureMe, openFresh, startWithExample, switchGarment, test } from './fixtures';

// Cat's calls from the cold walk of a new visitor's journey (sheet, Dec 21).
test('measuring says how many to start, and Choose what to make comes before Does this look like you', async ({ page }) => {
  const main = page.getByRole('main');
  await openFresh(page);
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  // 3B: the first measuring page says how many there are to start, and that a garment may ask for more.
  await expect(main.getByText(/^\w+ to start\. Your garment may ask for a few more\.$/)).toBeVisible();
  await fillStepPages(page);
  // 5B: the way on above the question, so it isn't below a phone's screen.
  const go = main.getByRole('button', { name: 'Choose what to make' });
  const ask = main.getByText(/Does this look like you/).first();
  await expect(go).toBeVisible();
  if (await ask.count()) expect((await go.boundingBox())!.y).toBeLessThan((await ask.boundingBox())!.y);
  await go.click();
  // 9B: "block" is a sewing word with its meaning on a tap.
  const block = main.locator('.make-or').getByRole('button', { name: 'block' });
  await expect(block).toHaveAttribute('aria-expanded', 'false');
  await block.click();
  await expect(block).toHaveAttribute('aria-expanded', 'true');
  await expect(main.locator('.make-or .term-say')).toContainText('basic pattern shape');
  await block.click();
  await expect(main.locator('.make-or .term-say')).toHaveCount(0);
});

// 6B: the In testing note shows once a page, on its first tagged question; the others keep only the tag.
test('the In testing note shows once a page', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  for (const g of ['Dress', 'Bodice'] as const) {
    await switchGarment(page, g);
    for (const head of await main.locator('fieldset.group.fold > legend > button.fold-head').all()) if (await head.isVisible()) await head.click();
    expect(await main.locator('.testing-why:visible').count()).toBeLessThanOrEqual(1);
  }
});
