import { GarmentName, expect, goCut, startWithExample, switchGarment, test } from './fixtures';

// Sewing mode (Cat's C, Nov 21): Start sewing on the Sew tab opens the steps one at a time, each with a picture drawn
// from the garment's own pieces, and keeps the steps' words exactly as the written list has them. Since Nov 28 Print ends
// in Next: Cut and sew, and the Sew tab opens on Cut it, then Next: Sew it.
for (const g of ['Skirt', 'Trousers', 'Bodice', 'Dress', 'Tee', 'Jacket'] as GarmentName[]) {
  test(`sewing mode walks every ${g.toLowerCase()} step with a picture`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await startWithExample(page);
    if (g !== 'Skirt') await switchGarment(page, g);
    await goCut(page);
    const main = page.getByRole('main');
    await main.getByRole('button', { name: /^Next: Sew it/ }).click();
    // The list, read before, so the words can be checked against it.
    const list = main.locator('details.sew');
    await list.locator('> summary').click();
    const titles = await list.locator('.sewsteps strong').allTextContents();
    expect(titles.length).toBeGreaterThan(3);
    // Start sewing begins after printing and cutting, which Cut it has just covered (EM walk, Nov 28).
    await main.getByRole('button', { name: /^Start sewing/ }).click();
    const mode = page.getByRole('dialog', { name: /^Sewing your / });
    await expect(mode).toBeVisible();
    await expect(mode.locator('.sewmode-title .sew-title-words')).not.toHaveText(/^(Prepare|Print|Cut)\b/);
    await mode.getByRole('button', { name: /^Close/ }).click();
    // Every step, from the first, opened from its picture in the list.
    await main.getByRole('list').filter({ has: page.locator('.sew-index-pic') }).getByRole('button').first().click();
    await expect(mode).toBeVisible();
    for (let i = 0; i < titles.length; i++) {
      await expect(mode.locator('.eyebrow').first()).toHaveText(`Step ${i + 1} of ${titles.length}`);
      await expect(mode.locator('.sewmode-title .sew-title-words')).toHaveText(titles[i]);
      await expect(mode.locator('.sewmode-title .sew-num')).toHaveText(String(i + 1));
      // Every step has its picture, and it isn't empty.
      const pic = mode.locator('.sewmode-pic > *').first();
      await expect(pic).toBeVisible();
      expect((await pic.boundingBox())!.height).toBeGreaterThan(80);
      await page.waitForTimeout(2100);
      await mode.screenshot({ path: info.outputPath(`${g.toLowerCase()}-${String(i + 1).padStart(2, '0')}.png`) });
      if (i < titles.length - 1) await mode.getByRole('button', { name: /^Next step/ }).click();
    }
    await mode.getByRole('button', { name: 'Done' }).click();
    // Finished in the Sew room (Cat's 6A, Dec 9): the piece on the room's wall, until a tap closes it.
    const finished = page.getByRole('dialog', { name: 'Finished' });
    await expect(finished.locator('.sew-finished-words')).toContainText('Finished');
    await expect(finished.locator('.sew-finished-piece svg').first()).toBeVisible();
    await page.waitForTimeout(1300);
    await page.screenshot({ path: info.outputPath(`${g.toLowerCase()}-finished.png`) });
    await finished.getByRole('button', { name: 'Close' }).click();
    await expect(mode).toHaveCount(0);
    // Sewn to the end: a finished state, not "You stopped at the last step".
    await expect(main.getByText(/^All \d+ steps sewn\.$/)).toBeVisible();
  });
}

// The Sew tab: Print sends you there, it remembers the step you stopped at, and any step opens from its picture.
test('the sew tab keeps your place', async ({ page }) => {
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('list').filter({ has: page.locator('.sew-index-pic') }).getByRole('button').first().click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Sew' })).toHaveAttribute('aria-current', 'step');
  // Each line of a step ticks off, and stays ticked when you come back to it.
  const lines = mode.getByRole('list', { name: 'Tick each one as you do it' }).getByRole('checkbox');
  expect(await lines.count()).toBeGreaterThan(1);
  await lines.first().check();
  await expect(lines.first()).toBeChecked();
  await mode.getByRole('button', { name: /^Next step/ }).click();
  await mode.getByRole('button', { name: /^Next step/ }).click();
  await expect(mode.locator('.eyebrow').first()).toHaveText(/^Step 3 of /);
  await page.keyboard.press('Escape');
  await expect(mode).toHaveCount(0);
  await expect(main.getByText(/^You stopped at step 3 of /)).toBeVisible();
  await main.getByRole('button', { name: /^Carry on sewing/ }).click();
  await expect(mode.locator('.eyebrow').first()).toHaveText(/^Step 3 of /);
  await mode.getByRole('button', { name: /^Back/ }).click();
  await expect(mode.locator('.eyebrow').first()).toHaveText(/^Step 2 of /);
  await mode.getByRole('button', { name: /^Back/ }).click();
  await expect(lines.first()).toBeChecked();
  await expect(main.getByRole('heading', { level: 1, name: 'Sew it' })).toBeAttached();
  // On step 1, Back is never a dead button: it closes Sewing mode (Cat, Nov 28).
  await mode.getByRole('button', { name: /^Back/ }).click();
  await expect(mode).toHaveCount(0);
  // A step picked from its picture opens there.
  await main.getByRole('list').filter({ has: page.locator('.sew-index-pic') }).getByRole('button').nth(4).click();
  await expect(mode.locator('.eyebrow').first()).toHaveText(/^Step 5 of /);
  await mode.getByRole('button', { name: /^Close/ }).click();
  // The written steps are under the pictures, and back goes back a page (the header's arrow does as the phone's back
  // here, where tests open no chapter pages).
  await expect(main.locator('details.sew .sewsteps')).toBeAttached();
  await page.getByRole('banner').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();
  // The phone's own Back does the same, and then goes on to Print.
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Sew it' })).toBeVisible();
  await page.goBack();
  await expect(main.getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();
  await page.goBack();
  await expect(main.getByRole('button', { name: /^Next: Cut and sew/ })).toBeVisible();
  // Cut it goes back to Print the same way.
  await main.getByRole('button', { name: /^Next: Cut and sew/ }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Cut it' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  await page.getByRole('banner').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(main.getByRole('button', { name: /^Next: Cut and sew/ })).toBeVisible();
});
