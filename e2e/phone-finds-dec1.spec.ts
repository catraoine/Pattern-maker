import { drawTool, expect, startWithExample, test } from './fixtures';

// Cat's phone finds, Dec 1: the drag dots on the drawing were small to find and hold ("dot size"), and in Draw your
// lines a short hint left an empty gap between its words and the line buttons under it.
test('the drag dots are big enough to hold, and the Draw hint sits on its buttons', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  const ring = main.locator('svg .handle > circle').first();
  await expect(ring).toBeVisible();
  expect((await ring.boundingBox())!.width).toBeGreaterThanOrEqual(26);

  await (await drawTool(page)).click();
  await expect(main.getByRole('heading', { name: 'Draw your lines' })).toBeVisible();
  const kinds = main.getByRole('group', { name: 'What you are drawing' });
  const hint = main.locator('.form-said:not(.form-said-room)');
  for (const kind of ['Hem', 'Waist', 'Pocket']) {
    await kinds.getByRole('button', { name: kind, exact: true }).click();
    const [h, k] = [await hint.boundingBox(), await kinds.boundingBox()];
    expect(k!.y - (h!.y + h!.height), kind).toBeLessThan(24);
  }
});
