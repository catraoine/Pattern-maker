import { expect, fillStepPages, measureMe, openFresh, test } from './fixtures';

// What would you like to make? (Cat, Dec 5): Upload a photo, Describe your vision, the collection and an era piece as
// long buttons, one under the other (side by side on a laptop, Cat's 23B, Dec 8), then "Or, design from a block:" over
// the garments. Eras opens the collection on its Eras shelf.
test('What to make has photo, words, the collection and the eras as long buttons over the blocks', async ({ page }) => {
  const main = page.getByRole('main');
  await openFresh(page);
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main.getByRole('button', { name: 'Choose what to make' }).click();
  const house = main.getByRole('button', { name: /^Browse the collection/ });
  const eras = main.getByRole('button', { name: /^Browse era pieces/ });
  const line = main.getByText('Or, design from a block:');
  const [a, b, c, grid] = await Promise.all([house.boundingBox(), eras.boundingBox(), line.boundingBox(), main.locator('.make-grid').boundingBox()]);
  if (page.viewportSize()!.width < 1100) {
    // Stacked, the same width as the garments below, and the line between them and the garments.
    expect(b!.y, 'Eras under the collection').toBeGreaterThan(a!.y + a!.height - 1);
    expect(Math.round(a!.width)).toBe(Math.round(b!.width));
    expect(Math.abs(a!.width - grid!.width), 'as wide as the garments').toBeLessThan(2);
  } else {
    // On a laptop they spread across the screen (Cat picked 23B, Dec 8): side by side, together as wide as the garments.
    expect(Math.abs(b!.y - a!.y), 'Eras beside the collection').toBeLessThan(2);
    expect(b!.x, 'Eras to the right').toBeGreaterThan(a!.x + a!.width - 1);
    expect(Math.round(a!.width)).toBe(Math.round(b!.width));
    expect(Math.abs(b!.x + b!.width - (grid!.x + grid!.width)), 'together as wide as the garments').toBeLessThan(2);
  }
  expect(c!.y).toBeGreaterThan(b!.y + b!.height);
  expect(grid!.y).toBeGreaterThan(c!.y + c!.height - 1);
  // Each name stays on one line.
  for (const name of ['Upload a photo', 'Describe your vision', 'Browse the collection', 'Browse era pieces']) {
    const h = await main.locator('.make-start-name', { hasText: name }).evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize));
    expect(h, name + ' on one line').toBeLessThan(2);
  }
  // And at 360 px, the narrowest phone in the clarity sizes.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 740 });
  for (const name of ['Upload a photo', 'Describe your vision', 'Browse the collection', 'Browse era pieces']) {
    const h = await main.locator('.make-start-name', { hasText: name }).evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize));
    expect(h, name + ' on one line at 360').toBeLessThan(2);
  }
  await page.setViewportSize(size);
  // In that order, photo first.
  const names = await main.locator('.make-start-name').allTextContents();
  expect(names).toEqual(['Upload a photo', 'Describe your vision', 'Browse the collection', 'Browse era pieces']);
  await eras.click();
  await expect(main.getByRole('heading', { name: 'The collection' })).toBeVisible();
  await expect(main.getByRole('group', { name: 'Collection' }).getByRole('button', { name: 'Eras' })).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(main.getByRole('heading', { name: 'What would you like to make?' })).toBeVisible();
  await house.click();
  await expect(main.getByRole('group', { name: 'Collection' }).getByRole('button', { name: 'House' })).toHaveAttribute('aria-pressed', 'true');
});
