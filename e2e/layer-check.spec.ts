import { fileURLToPath } from 'node:url';
import { expect, goCut, startWithExample, test } from './fixtures';
import type { Page } from '@playwright/test';

// Depth and layering check (Cat's rule, Dec 15: nothing sits on top of something it isn't resting on, nothing floats).
// The things drawn over each room picture carry data-lc-* tags (src/ui/layerTags.ts); the shared check, layer-check.js
// (a copy of the one in the project's depth-layering playbook), flags one painted over something that stands in front
// of it. A page with nothing tagged fails too: the check would have seen nothing. The phone and desktop projects give both sizes.
const check = async (page: Page, root: string) => {
  await page.addScriptTag({ path: fileURLToPath(new URL('./layer-check.js', import.meta.url)) });
  const r = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const w = window as unknown as { LayerCheck: { scan: (r: Element | null) => string[] } };
    return { tagged: el ? el.querySelectorAll('[data-lc-name]').length : 0, warn: w.LayerCheck.scan(el) };
  }, root);
  expect(r.tagged, `${root}: nothing tagged`).toBeGreaterThan(0);
  expect(r.warn).toEqual([]);
};
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name, exact: true });

test('the chapter pages: nothing painted over what stands in front of it', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maison-trace-no-covers'));
  await startWithExample(page);
  for (const name of ['Measure', 'Style', 'Print', 'Sew']) {
    await tab(page, name).click();
    const cover = page.getByRole('main').locator('.chapter-cover');
    await expect(cover.getByRole('heading', { level: 1, name })).toBeVisible();
    // The note on the art shows only after a tap: put it up so it is checked too.
    if (name === 'Style') await cover.getByRole('button', { name: 'The art on the wall' }).click();
    await check(page, 'main .chapter-cover');
  }
});

test('Finished in the Sew room', async ({ page }) => {
  test.setTimeout(90_000);
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  for (let i = 0; i < 60 && !(await mode.getByRole('button', { name: 'Done' }).isVisible()); i++) await mode.getByRole('button', { name: /^Next step/ }).click();
  await mode.getByRole('button', { name: 'Done' }).click();
  const finished = page.getByRole('dialog', { name: 'Finished' });
  await expect(finished.locator('.sew-finished-piece svg').first()).toBeVisible();
  // The piece pins itself to the wall in 0.9 s: check it where it ends.
  await page.waitForTimeout(1300);
  await check(page, '.sew-finished');
});
