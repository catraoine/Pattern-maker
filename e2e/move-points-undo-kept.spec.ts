import { expect, startWithExample, test } from './fixtures';

// Move points keeps its Undo when another view is picked and Pattern opened again: the pane was drawn anew, its history
// lost, and Start again showed with no Undo beside it (Cat, Nov 30: "did the undo redo disappear?").
test('Move points keeps Undo after another view and back', async ({ page }) => {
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
  const undo = page.getByRole('button', { name: 'Undo the last change to the pieces' });
  await expect(undo).toBeEnabled();
  await page.getByRole('button', { name: 'Done moving points' }).first().click();
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'Front', exact: true }).click();
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  await page.getByRole('button', { name: 'Move points' }).first().click();
  await expect(undo).toBeEnabled();
  await expect(undo).toBeVisible();
});
