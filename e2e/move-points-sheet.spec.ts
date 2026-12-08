import { test, expect, startWithExample } from './fixtures';
import type { Page } from '@playwright/test';

// Enlarged Move points on a 360 x 640 phone: a line drawn from a dart point asks What should this line do?, and that
// question's Cancel sat over the how-to line under the pieces, both hard to read (Creative's recording, Dec 6). Nothing
// on the open window may sit over anything else.

async function draw(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let k = 1; k <= 16; k++) await page.mouse.move(from.x + ((to.x - from.x) * k) / 16, from.y + ((to.y - from.y) * k) / 16);
  await page.mouse.up();
}

test('enlarged on a phone, a line\'s question never sits over the how-to line', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phones only');
  await page.setViewportSize({ width: 360, height: 640 });
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  await main.getByRole('button', { name: /^Enlarge/ }).first().click();
  await main.getByRole('button', { name: 'Move points' }).click();
  await expect(page.locator('.point-svg')).toBeVisible();
  await page.waitForTimeout(600);
  const piece = (await page.locator('path.pe-piece[data-piece="Skirt front"]').boundingBox())!;
  const tip = (await page.locator('circle.pe-point.dart[data-piece="Skirt front"]').first().boundingBox())!;
  await draw(page, { x: tip.x + tip.width / 2, y: tip.y + tip.height / 2 }, { x: tip.x + tip.width / 2, y: piece.y + piece.height - 1 });
  const ask = page.getByRole('group', { name: 'What should this line do?' });
  await expect(ask).toBeVisible();
  const cancel = (await ask.getByRole('button', { name: 'Cancel' }).boundingBox())!;
  const howto = page.locator('.pe-howto');
  const h = (await howto.isVisible()) ? await howto.boundingBox() : null;
  const over = !!h && h.y < cancel.y + cancel.height && cancel.y < h.y + h.height && h.x < cancel.x + cancel.width && cancel.x < h.x + h.width;
  expect(over, `Cancel (${Math.round(cancel.y)} to ${Math.round(cancel.y + cancel.height)}) sits over the how-to line (${Math.round(h?.y ?? 0)})`).toBe(false);
  // Cancel puts the question away and the how-to line comes back.
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(howto).toBeVisible();
});
