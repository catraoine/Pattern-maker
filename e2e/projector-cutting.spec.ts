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

// ES walk (Nov 29): with Paper set to Projector the card leads with the projector line, not paper advice, and offers no
// paper-only ways; the projector demo sits in the projector box, clear of the instructions button.
test('projector: the Print card talks about the projector, not paper', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  await chooseDrop(page, 'Paper', 'Projector');
  await expect(main.getByRole('button', { name: /^Download pattern \(1 page\)$/ })).toBeEnabled({ timeout: 45_000 });
  await expect(main.locator('.print-rule')).toContainText('One page at true size, for a projector app');
  await expect(main.getByText('Print at 100%')).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Print it now' })).toHaveCount(0);
  await expect(main.getByRole('button', { name: /copy shop/i })).toHaveCount(0);
  const demo = (await main.locator('.projector-offer .demo-play').boundingBox())!;
  const offer = (await main.locator('.projector-offer').boundingBox())!;
  expect(demo.y).toBeGreaterThanOrEqual(offer.y);
  expect(demo.y + demo.height).toBeLessThanOrEqual(offer.y + offer.height + 1);
});

// ES walk (Nov 29): the Lines panel keeps Done in reach and the help line off it; Escape closes the panel first; and the
// drag help leaves the cloth once a piece has been moved.
test('projector: Lines panel, Escape and the drag help on a sideways phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a short phone screen');
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  await chooseDrop(page, 'Paper', 'Projector');
  await expect(main.getByRole('button', { name: /^Download pattern \(1 page\)$/ })).toBeEnabled({ timeout: 45_000 });
  await page.setViewportSize({ width: 844, height: 390 });
  await main.getByRole('button', { name: 'Open projector mode' }).click();
  const pj = page.getByRole('dialog', { name: 'Projector mode' });
  // The line-up panel fits without scrolling, so nothing sits under Next and Close.
  const lineUp = pj.locator('.pj-lineup');
  expect(await lineUp.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await pj.getByRole('button', { name: /^Next: check the grid$/ }).click();
  await pj.getByRole('button', { name: 'Yes: start projecting' }).click();
  const tools = pj.getByRole('toolbar', { name: 'Projector tools' });
  // The gold arrow takes the row to the tools off the edge, and back.
  await tools.getByRole('button', { name: 'More tools' }).click();
  await expect(tools.getByRole('button', { name: 'Back to the first tools' })).toBeVisible();
  const lineUpAgain = (await tools.getByRole('button', { name: 'Line up again' }).boundingBox())!;
  const end = (await tools.locator('.pj-end').boundingBox())!;
  expect(lineUpAgain.x + lineUpAgain.width).toBeLessThanOrEqual(end.x + 2);
  await tools.getByRole('button', { name: 'Back to the first tools' }).click();
  await expect(tools.getByRole('button', { name: 'More tools' })).toBeVisible();

  await tools.getByRole('button', { name: 'Lines' }).click();
  const lines = pj.getByRole('group', { name: 'Lines on the cloth' });
  await expect(pj.locator('.pj-hint')).toHaveCount(0);
  expect(await lines.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  const done = (await lines.getByRole('button', { name: 'Done' }).boundingBox())!;
  expect(done.y + done.height).toBeLessThanOrEqual(390);
  await page.keyboard.press('Escape');
  await expect(lines).toHaveCount(0);
  await expect(pj).toHaveCount(1);

  await expect(pj.locator('.pj-hint')).toContainText('Drag to move');
  await page.mouse.move(300, 200);
  await page.mouse.down();
  await page.mouse.move(340, 220, { steps: 4 });
  await page.mouse.up();
  await expect(pj.locator('.pj-hint')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('sideways-moved.png') });
  await page.keyboard.press('Escape');
  await expect(pj).toHaveCount(0);
});
