import type { Page } from '@playwright/test';
import { expect, fillStepPages, goCut, measureMe, openFresh, skipLoading, test } from './fixtures';

// A fit tester who had sewn the piece couldn't find where the report goes: the tester form showed on Print after a
// download, and on Sew only once every step was marked sewn, not on Finished; and the toile fitting page, from Sew's
// "Fit your toile", read like the fit report (pretend-tester walk, Dec 22). Finished now shows the way to the form, and
// the fitting page says it corrects the pattern, with the form beside it. The form itself is never opened here.
const main = (page: Page) => page.getByRole('main');

async function testerAtCut(page: Page) {
  await openFresh(page);
  await page.evaluate(() => localStorage.setItem('pattern-maker:account', JSON.stringify({ onboarded: false, name: '', patterns: [], testerCode: 'EXAMPLE-CODE' })));
  await page.reload();
  await skipLoading(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
  await main(page).getByRole('group', { name: 'What would you like to make?' }).getByRole('button', { name: /^Skirt\b/ }).click();
  await expect(main(page).getByRole('heading', { name: /^Style your skirt/ }).or(main(page).getByRole('textbox')).first()).toBeVisible();
  if (await main(page).getByRole('textbox').count()) await fillStepPages(page);
  await goCut(page);
}

test('a tester’s Sew page has no Fit your toile', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.addInitScript(() => localStorage.removeItem('maison-trace-no-covers'));
  await testerAtCut(page);
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Sew', exact: true }).click();
  const cover = main(page).locator('.chapter-cover');
  await expect(cover.getByRole('navigation', { name: 'Sew' }).getByRole('button')).toHaveText(['Cut it›', 'Sew it›']);
});

test('a tester finds the tester form on Finished', async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await testerAtCut(page);
  await main(page).getByRole('button', { name: /^Next: Sew it/ }).click();
  await main(page).getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode).toBeVisible();
  for (let i = 0; i < 40 && (await mode.getByRole('button', { name: /^Next step/ }).isVisible()); i++) await mode.getByRole('button', { name: /^Next step/ }).click();
  await mode.getByRole('button', { name: 'Done' }).click();
  const finished = page.getByRole('dialog', { name: 'Finished' });
  const form = finished.getByRole('link', { name: /Open the tester form/ });
  await expect(form).toBeVisible();
  // Inside the screen, clear of the drawing's words, and a tap on it doesn't close Finished (any other tap does).
  const box = (await form.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(box.x).toBeGreaterThanOrEqual(0);
  await page.context().route('**/docs.google.com/**', (r) => r.abort());
  const popup = page.waitForEvent('popup');
  await form.click();
  await (await popup).close();
  await expect(finished).toBeVisible();
});
