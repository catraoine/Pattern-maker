import { expect, startWithExample, test, drawTool, goTab } from './fixtures';

// Done on the drawing tool comes back to the question you were on, even when the line changed the garment's name (a
// shorter hem made the "Knee A-line skirt" an "Above knee" one, and Style opened on Fit: release EQ's walk, Nov 29).
test('Done after drawing a line comes back to the question you were on', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await goTab(page, 'Length & hem');
  // The Hem question: its own screen on a phone, under Length & hem on a computer.
  const hem = page.locator('.style-panel :is(h2, legend)').filter({ hasText: /^Hem/ }).first();
  await expect(hem).toBeVisible();
  await (await drawTool(page)).click();
  await expect(main.getByRole('heading', { name: 'Draw your lines' })).toBeVisible();
  // A line straight across the skirt, above the knee: a new hem.
  const b = (await page.locator('svg.form-svg').boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.25, b.y + b.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.75, { steps: 10 });
  await page.mouse.up();
  await expect(main.getByRole('status')).toHaveText(/cm long/);
  await main.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(hem).toBeVisible();
});
