import { expect, startWithExample, test } from './fixtures';

// On a short phone, Move points' Undo, Redo and Start again stay clear of the NEXT bar: pinned under the header, the
// drawing's foot sat behind the bar, and a tap on Undo landed on NEXT (EU walk on a 390 by 664 iPhone, Dec 1).
test('Move points keeps Undo, Redo and Start again above the NEXT bar on a short phone', async ({ page }) => {
  test.skip(!test.info().project.use.hasTouch, 'a phone only');
  await page.setViewportSize({ width: 390, height: 664 });
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  await page.getByRole('button', { name: 'Move points' }).first().click();
  const dot = page.locator('.point-svg circle').nth(3);
  const b = (await dot.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + b.width / 2 + i * 3, b.y + b.height / 2 + i * 2);
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Undo the last change to the pieces' })).toBeEnabled();
  // Scrolled down as far as the page goes, the drawing's foot (Undo, Redo, Start again and the how-to line) clears the
  // bar, and each of the three is what a finger on it would touch.
  {
    const where = 'bottom';
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const foot = (await page.locator('.style-pin .preview').boundingBox())!;
    const bar = (await page.locator('.style-bar').boundingBox())!;
    expect(foot.y + foot.height, 'the drawing ends above the NEXT bar').toBeLessThanOrEqual(bar.y + 1);
    for (const name of ['Undo the last change to the pieces', 'Redo the change to the pieces you undid', 'Start again (puts every point back)']) {
      const r = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent ?? '', [r.x + r.width / 2, r.y + r.height / 2]);
      expect(hit, `${name}, scrolled to the ${where}`).toBe(await page.getByRole('button', { name, exact: true }).textContent());
    }
  }
});
