import { expect, openCollection, startWithExample, test } from './fixtures';

// At 1440 the Ice Peplum's "Next: Sleeve fullness ›" wrapped to two lines (FE walk, Dec 6): a long Next stays on one line,
// inside the panel, on a laptop and a big screen. Sleeve fullness sits on Neck & sleeves now (Dec 22), so the long name
// is Length & hem's.
for (const width of [1280, 1440, 1920])
  test(`the Ice Peplum's Next: Length & hem is one line, inside the panel, at ${width}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    await startWithExample(page);
    await openCollection(page);
    await main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first().getByRole('button', { name: /^Make/ }).first().click();
    const change = main.getByRole('button', { name: 'Change a detail' });
    if (await change.count()) await change.click();
    const go = main.getByRole('button', { name: 'Next: Length & hem' });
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
    // The step back beside it, as tall as Next on the same row: when Next grew to its words' width the row wrapped and
    // the step back was squashed to 17 px on a line of its own (FG walk, Dec 6).
    const back = (await main.locator('.step-next .step-back-arrow').first().boundingBox())!;
    expect(Math.abs(back.y - b.y)).toBeLessThan(1);
    expect(back.height).toBeGreaterThanOrEqual(b.height - 1);
  });
