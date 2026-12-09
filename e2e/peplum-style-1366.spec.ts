import { expect, openCollection, startWithExample, test } from './fixtures';

// Ice Peplum Top on Style at 1366 (pretend tester FP walk, Dec 9): the name under Print and Save began lower case
// ("ruffled crew neck princess top…"), and the form's head stood out above the top of the drawing window.
for (const [width, height] of [[1366, 768], [1280, 720], [1920, 1080]]) {
  test(`the Ice Peplum Top at ${width}: the name starts with a capital and the drawing stays in its window`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a computer screen');
    test.setTimeout(3 * 60_000);
    await page.setViewportSize({ width, height });
    const main = page.getByRole('main');
    await startWithExample(page);
    await openCollection(page);
    const card = main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first();
    await card.getByRole('button', { name: /^Make the top|^Make this look/i }).first().click();
    const change = main.getByRole('button', { name: 'Change a detail' });
    await expect(change).toBeVisible({ timeout: 30_000 });
    await change.click();
    const name = main.locator('.style-side > p.eyebrow').first();
    await expect(name).toBeVisible({ timeout: 30_000 });
    expect(await name.textContent()).toMatch(/^[A-Z]/);
    const svg = main.locator('.preview svg.form-still').first();
    await expect(svg).toBeVisible();
    const window = (await svg.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " preview ")][1]').boundingBox())!;
    const drawing = (await svg.boundingBox())!;
    expect(drawing.y).toBeGreaterThanOrEqual(window.y);
    expect(drawing.y + drawing.height).toBeLessThanOrEqual(window.y + window.height);
  });
}
