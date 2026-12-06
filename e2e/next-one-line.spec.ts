import { expect, openCollection, startWithExample, test } from './fixtures';

// At 1440 the Ice Peplum's "Next: Sleeve fullness ›" wrapped to two lines (FE walk, Dec 6): it stays on one line, inside
// the panel, on a laptop and a big screen.
for (const width of [1280, 1440, 1920])
  test(`the Ice Peplum's Next: Sleeve fullness is one line, inside the panel, at ${width}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    await startWithExample(page);
    await openCollection(page);
    await main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first().getByRole('button', { name: /^Make/ }).first().click();
    const change = main.getByRole('button', { name: 'Change a detail' });
    if (await change.count()) await change.click();
    const go = main.getByRole('button', { name: 'Next: Sleeve fullness' });
    for (let i = 0; i < 12 && !(await go.isVisible()); i++) await main.locator('.step-next .step-go').first().click();
    await expect(go).toBeVisible();
    const b = (await go.boundingBox())!;
    const panel = (await main.locator('.step-next').first().boundingBox())!;
    // The words' own height, against one line of them.
    const [words, line] = await go.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return [r.getBoundingClientRect().height, parseFloat(getComputedStyle(el).fontSize)];
    });
    expect(words).toBeLessThan(1.8 * line);
    expect(b.x + b.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
  });
