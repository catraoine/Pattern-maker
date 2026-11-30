import { chooseDrop, expect, goPrint, startWithExample, test } from './fixtures';

// Three cutting helps in projector mode (Cat, Nov 29, from the Notch review): open out a piece cut on the fold, tick a
// piece off as cut so it dims, and hide the pattern in one tap to see the cloth.
test('projector: open out a fold, tick off a cut piece, and hide the pattern in one tap', async ({ page }, info) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  await chooseDrop(page, 'Paper', 'Projector');
  await expect(main.getByRole('button', { name: /^Download pattern \(1 page\)$/ })).toBeEnabled({ timeout: 45_000 });
  await main.getByRole('button', { name: 'Open projector mode' }).click();
  const pj = page.getByRole('dialog', { name: 'Projector mode' });
  await pj.getByRole('button', { name: /^Next: check the grid$/ }).click();
  await pj.getByRole('button', { name: 'Yes: start projecting' }).click();
  const tools = pj.getByRole('toolbar', { name: 'Projector tools' });
  await expect(tools).toContainText('Skirt front');

  // Find a piece cut on the fold: only those offer Open out.
  const open = tools.getByRole('button', { name: 'Open out' });
  const count = Number((await tools.locator('.pj-name .muted').textContent())!.split(' of ')[1]);
  for (let i = 0; i < count && !(await open.isVisible()); i++) await tools.getByRole('button', { name: 'Next piece' }).click();
  await expect(open).toBeVisible();
  const cut = pj.locator('#pj-piece > polygon').first();
  const before = (await cut.boundingBox())!;
  await page.screenshot({ path: info.outputPath('1-on-the-fold.png') });
  await open.click();
  await expect(open).toHaveAttribute('aria-pressed', 'true');
  await expect(pj).toContainText('Opened out');
  // One cutting line round the whole piece, about twice as wide, with the first half left where it lay.
  await expect(pj.locator('#pj-piece > polygon.pj-ink:not(.pj-stitch)')).toHaveCount(1);
  const after = (await cut.boundingBox())!;
  expect(Math.max(after.width / before.width, after.height / before.height)).toBeGreaterThan(1.6);
  await page.screenshot({ path: info.outputPath('2-opened-out.png') });

  // Ticked off as cut: the piece dims and the count shows it; ticking again undoes it.
  await tools.getByRole('button', { name: 'Mark cut' }).click();
  await expect(tools.getByRole('button', { name: 'Mark cut' })).toHaveAttribute('aria-pressed', 'true');
  await expect(pj.locator('#pj-piece')).toHaveClass(/pj-done/);
  await expect(tools).toContainText('1 cut');
  await page.screenshot({ path: info.outputPath('3-ticked-off.png') });
  await tools.getByRole('button', { name: 'Next piece' }).click();
  await expect(pj.locator('#pj-piece')).not.toHaveClass(/pj-done/);
  await tools.getByRole('button', { name: 'Previous piece' }).click();
  await expect(pj.locator('#pj-piece')).toHaveClass(/pj-done/);

  // One tap hides everything but a small Show pattern button; a tap anywhere brings it back.
  await tools.getByRole('button', { name: 'Hide pattern' }).click();
  await expect(pj.locator('#pj-piece')).toHaveCount(0);
  await expect(tools).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('4-hidden.png') });
  await page.mouse.click(200, 200);
  await expect(pj.locator('#pj-piece')).toHaveCount(1);
  await tools.getByRole('button', { name: 'Hide pattern' }).click();
  await pj.getByRole('button', { name: 'Show pattern' }).click();
  await expect(pj.locator('#pj-piece')).toHaveCount(1);

  // Closing projector mode mid-cut keeps the ticks too.
  await tools.getByRole('button', { name: 'Close' }).click();
  await main.getByRole('button', { name: 'Open projector mode' }).click();
  await expect(tools).toContainText('1 cut');

  // Lining up again mid-cut keeps the ticks.
  await tools.getByRole('button', { name: 'Line up again' }).click();
  await pj.getByRole('button', { name: /^Next: check the grid$/ }).click();
  await pj.getByRole('button', { name: 'Yes: start projecting' }).click();
  await expect(tools).toContainText('1 cut');
});

// A phone turned sideways, mirrored to the projector: the row scrolls, but every cutting tool up to Loupe shows, and Hide
// pattern and Close always stay on the screen.
test('projector: on a phone turned sideways, the cutting tools and Close are all on screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a short phone screen');
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  await chooseDrop(page, 'Paper', 'Projector');
  await expect(main.getByRole('button', { name: /^Download pattern \(1 page\)$/ })).toBeEnabled({ timeout: 45_000 });
  await page.setViewportSize({ width: 844, height: 390 });
  await main.getByRole('button', { name: 'Open projector mode' }).click();
  const pj = page.getByRole('dialog', { name: 'Projector mode' });
  // The way on stays in view at the foot of the line-up panel, however much text sits above it (ER walk, Nov 29).
  const next = (await pj.getByRole('button', { name: /^Next: check the grid$/ }).boundingBox())!;
  const panel = (await pj.locator('.pj-lineup').boundingBox())!;
  expect(next.y + next.height).toBeLessThanOrEqual(panel.y + panel.height);
  await page.screenshot({ path: info.outputPath('sideways-line-up.png') });
  await pj.getByRole('button', { name: /^Next: check the grid$/ }).click();
  await pj.getByRole('button', { name: 'Yes: start projecting' }).click();
  const tools = pj.getByRole('toolbar', { name: 'Projector tools' });
  const end = (await tools.locator('.pj-end').boundingBox())!;
  expect(end.x + end.width).toBeLessThanOrEqual(844);
  for (const name of ['Turn 90°', 'Flip', 'Open out', 'Mark cut', 'Lines', 'Loupe']) {
    const b = (await tools.getByRole('button', { name, exact: true }).boundingBox())!;
    expect(b.x + b.width, name).toBeLessThanOrEqual(end.x + 2);
  }
  await page.screenshot({ path: info.outputPath('sideways.png') });
});
