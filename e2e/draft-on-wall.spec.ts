import { test, expect, startWithExample } from './fixtures';

// Draft it on Cat's cement wall (Cat picked E, Dec 5): while the pattern drafts itself the window is the wall, the
// lines are white, the step drafting now is marked for its colour, and the step's words are handwritten. When it ends,
// the paper comes back, so the Pattern view still matches the printout.
test('Draft it draws on the wall, marks the step drafting now, and puts the paper back at the end', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  const sheet = main.locator('.paper-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).not.toHaveClass(/on-wall/);

  await main.getByRole('button', { name: /^Draft it/ }).click();
  await expect(sheet).toHaveClass(/on-wall/);
  await expect(main.locator('.draft-caption.on-wall')).toBeVisible();
  // The window behind the drawing is the wall picture, not the dotted paper.
  const ground = await main.locator('.preview:has(.paper-sheet.on-wall)').evaluate((e) => getComputedStyle(e).backgroundImage);
  expect(ground).toContain('/wall/cement-');
  // Lines of the step drafting now are marked, and keep their drawing-on length so they draw on, not dashed.
  const now = sheet.locator('.preview-svg .drawn.now').first();
  await expect(now).toBeAttached();
  await expect(now).toHaveAttribute('pathLength', '1');
  await expect(main.locator('.draft-caption.on-wall')).toHaveCSS('font-family', /Reenie Beanie/);

  // At the end the paper is back.
  await expect(sheet).not.toHaveClass(/on-wall/, { timeout: 30_000 });
  await expect(main.locator('.draft-caption')).toHaveCount(0);
});
