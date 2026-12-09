import { test, expect, startWithExample, switchGarment } from './fixtures';
import type { Page } from '@playwright/test';

// Move points on the flat pattern: drag the underarm and the back walks with it, press and hold a point
// to set its measurement on the tape, and go back to the pattern as drafted.

/** Where a point sits on the pattern itself (the drawing's own units), which holds when the view makes room after a move. */
async function onPattern(page: Page, piece: string, at: string) {
  return page.locator(`circle[data-piece="${piece}"][data-at="${at}"]`).evaluate((c: SVGCircleElement) => ({ x: c.cx.baseVal.value, perPx: 1 / c.ownerSVGElement!.getScreenCTM()!.a }));
}

async function point(page: Page, piece: string, at: string) {
  const box = await page.locator(`circle[data-piece="${piece}"][data-at="${at}"]`).boundingBox();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

test('drags a point on the flat pattern, measures one on the tape, and goes back', async ({ page }) => {
  await startWithExample(page);
  await switchGarment(page, 'Bodice');
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  await main.getByRole('button', { name: 'Move points' }).click();
  await expect(page.locator('.point-svg')).toBeVisible();
  await expect(page.locator('.pe-ghost')).toHaveCount(0);

  // Drag the front underarm out: a ghost of the original shows (the seams are trued in the engine; see pointEdit.test.ts).
  const ua = await point(page, 'Bodice front', 'armhole|side#0');
  await page.mouse.move(ua.x, ua.y);
  await page.mouse.down();
  await page.mouse.move(ua.x + 12, ua.y + 4, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.pe-ghost').first()).toBeAttached();

  // A fingertip that lands beside a point still takes it (a 44 pt target, not just the small dot).
  const before0 = await point(page, 'Bodice front', 'armhole|side#0');
  const was = await onPattern(page, 'Bodice front', 'armhole|side#0');
  await page.mouse.move(before0.x + 14, before0.y + 8);
  await page.mouse.down();
  await page.mouse.move(before0.x + 34, before0.y + 8, { steps: 6 });
  await page.mouse.up();
  // Measured on the pattern, not the screen: pulled this far, the front would touch the back, so the view makes room
  // when the finger lifts and the point lands nearer on screen (Cat, Nov 30).
  await expect.poll(async () => (await onPattern(page, 'Bodice front', 'armhole|side#0')).x).toBeGreaterThan(was.x + 10 * was.perPx);

  // Press and hold the shoulder point: the tape shows the shoulder length, and 1 mm more sets it.
  const tip = await point(page, 'Bodice front', 'armhole|shoulder#0');
  await page.mouse.move(tip.x, tip.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(main.locator('.pe-label')).toHaveText(/Shoulder length/i);
  const before = parseFloat((await main.locator('.pe-value').textContent())!);
  await main.getByRole('button', { name: '+ 1 mm' }).click();
  await expect(main.locator('.pe-value')).toHaveText(`${(before + 0.1).toFixed(1)} cm`);

  await main.getByRole('button', { name: 'Start again' }).click();
  await expect(page.locator('.pe-ghost')).toHaveCount(0);
});
