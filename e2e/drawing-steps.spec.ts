import { expect, goCut, openCollection, startWithExample, test } from './fixtures';

// Every close-up of a step can be reached without ticking (cold tester walks, Dec 23: they read the welt pocket step
// without ticking and only ever saw its first drawing). Tapping a line's words shows its drawing, the arrows step
// through them, and ticking a line still moves the picture on to the next line not yet done.
test('any drawing of a step shows from its line or the arrows', async ({ page }) => {
  test.setTimeout(120_000);
  await startWithExample(page);
  const main = page.getByRole('main');
  await openCollection(page);
  await main.locator('.set-piece, li').filter({ has: page.getByRole('heading', { name: 'Chocolate Barrel Trouser', exact: true }) }).last().getByRole('button', { name: /^Make (the|this)/ }).first().click();
  await goCut(page);
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode).toBeVisible();
  for (let i = 0; i < 25 && (await mode.locator('.sew-title-words').textContent())?.trim() !== 'Make the back welt pockets'; i++) await mode.getByRole('button', { name: /^Next step/ }).click();
  await expect(mode.locator('.sew-title-words')).toHaveText('Make the back welt pockets');
  const count = mode.locator('.sewframe-count');
  const caption = () => mode.locator('svg.stepdg').first().getAttribute('aria-label');
  await expect(count).toHaveText(/^Drawing 1 of (\d+)$/);
  const total = Number((await count.textContent())!.match(/of (\d+)/)![1]);
  expect(total).toBeGreaterThan(3);
  await expect(mode.getByRole('button', { name: 'Previous drawing' })).toBeDisabled();
  const first = await caption();
  // The arrows step through every drawing, and stop at the last.
  for (let k = 2; k <= total; k++) {
    await mode.getByRole('button', { name: 'Next drawing' }).click();
    await expect(count).toHaveText(`Drawing ${k} of ${total}`);
  }
  await expect(mode.getByRole('button', { name: 'Next drawing' })).toBeDisabled();
  expect(await caption()).not.toBe(first);
  // Tapping a line's words shows its own drawing and marks the line, without ticking it.
  const third = mode.locator('.sew-lines li').nth(3);
  await third.locator('.sew-line-words').click();
  await expect(third).toHaveClass(/drawn-now/);
  await expect(third.locator('input')).not.toBeChecked();
  await expect(count).not.toHaveText(`Drawing ${total} of ${total}`);
  // Ticking goes back to following the ticks: the first line done, the picture is the second line's.
  await mode.locator('.sew-lines li').first().locator('input').check();
  await expect(third).not.toHaveClass(/drawn-now/);
  await mode.locator('.sew-lines li').first().locator('input').uncheck();
  await expect(count).toHaveText(`Drawing 1 of ${total}`);
  expect(await caption()).toBe(first);
});
