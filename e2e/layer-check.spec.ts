import { fileURLToPath } from 'node:url';
import { expect, goCut, openFresh, skipLoading, startWithExample, test } from './fixtures';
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

test('the Maison: doors, lamps and plaque on the house', async ({ page }) => {
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(page.getByRole('main').getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await check(page, 'main .maison-house');
});

// The owner's house also has the attic projector and, in a season the gift hangs on the house, its key and then its box.
test('the Maison in the owner view: projector, the gift key and its box', async ({ page }) => {
  const OWNER = 'owner@example.com';
  await openFresh(page);
  await page.evaluate((email) => {
    localStorage.setItem('pattern-maker:cloud-fake', JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
    localStorage.setItem('pattern-maker:owner-fake', email);
    localStorage.setItem('maison-trace-gift-spot', 'house');
  }, OWNER);
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/?signin=preview');
  await expect.poll(() => loads).toBe(2);
  await skipLoading(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await main.getByRole('button', { name: /^Womenswear/ }).click();
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  const key = main.getByRole('button', { name: 'A little brass key' });
  await expect(key).toBeVisible();
  await check(page, 'main .maison-house');
  // The key sways: tap it where it hangs.
  await key.click({ force: true });
  await expect(main.getByRole('button', { name: 'A gift box' })).toBeVisible();
  await check(page, 'main .maison-house');
});
