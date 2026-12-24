import type { Page } from '@playwright/test';
import { expect, fillStepPages, goCut, measureMe, openFresh, skipLoading, test } from './fixtures';

// The cold tester walks (Dec 23): 24 fresh walkers, each from a tester link to a finished piece. All 24 looked for
// their piece on "What would you like to make?" and found nothing naming it; the steps they sewed never said what
// muslin changes; long steps ran on under Back and Next; and nothing named the three photos. The tester form itself
// is never opened here.
const main = (page: Page) => page.getByRole('main');

async function testerChoosing(page: Page) {
  await openFresh(page);
  await page.evaluate(() => localStorage.setItem('pattern-maker:account', JSON.stringify({ onboarded: false, name: '', patterns: [], testerCode: 'EXAMPLE-CODE' })));
  await page.reload();
  await skipLoading(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
}

test('a tester finds their piece first on What would you like to make?, and it opens as the look', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await testerChoosing(page);
  await expect(main(page).getByText('Your fit test piece')).toBeInViewport();
  for (const name of ['The shift dress', 'The peplum top', 'The pleated skirt', 'The barrel trousers']) await expect(main(page).getByRole('button', { name })).toBeVisible();
  await main(page).getByRole('button', { name: 'The pleated skirt' }).click();
  if (await main(page).getByRole('textbox').first().isVisible({ timeout: 3000 }).catch(() => false)) await fillStepPages(page);
  await expect(main(page).getByRole('heading', { name: /Black Pleated Skirt/i }).first()).toBeVisible({ timeout: 30_000 });
});

test('someone who is not a tester sees no fit test pieces', async ({ page }) => {
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
  await expect(main(page).getByRole('group', { name: 'What would you like to make?' })).toBeVisible();
  await expect(main(page).getByText('Your fit test piece')).toHaveCount(0);
});

test('a tester sewing reads what muslin changes on the steps it changes, sees when a step runs on, and is told of the photos', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await testerChoosing(page);
  await main(page).getByRole('button', { name: 'The pleated skirt' }).click();
  if (await main(page).getByRole('textbox').first().isVisible({ timeout: 3000 }).catch(() => false)) await fillStepPages(page);
  await goCut(page);
  // The cutting layout enlarges on a tap, and closes again.
  await main(page).getByRole('button', { name: /^Enlarge the cutting layout/ }).first().click();
  const big = page.getByRole('dialog', { name: /cutting layout/ });
  await expect(big.locator('svg.layplan')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(big).toHaveCount(0);
  // The cutting steps' own words, with the marks to make, are on Cut it, where the cutting happens.
  const marks = main(page).getByRole('region', { name: 'Cut and mark' });
  await expect(marks).toBeVisible();
  await expect(marks).toContainText(/notch|chalk|mark/i);
  await main(page).getByRole('button', { name: /^Next: Sew it/ }).click();
  await expect(main(page).getByText(/^Starts at step \d+, /)).toBeVisible();
  await main(page).getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode.getByRole('button', { name: /^Next step/ })).toBeVisible();
  let zip = false;
  let leave = false;
  let more = false;
  for (let i = 0; i < 40 && (await mode.getByRole('button', { name: /^Next step/ }).isVisible()); i++) {
    const note = mode.locator('.sew-test-note');
    const words = (await note.count()) ? await note.innerText() : '';
    if (/leave out the zip/.test(words)) zip = true;
    if (/leave the seams as they are/.test(words)) leave = true;
    if (await mode.getByRole('button', { name: /^More of this step below/ }).isVisible()) {
      more = true;
      await mode.getByRole('button', { name: /^More of this step below/ }).click();
    }
    await mode.getByRole('button', { name: /^Next step/ }).click();
  }
  expect(zip, 'the zip step says a tester may leave it out').toBe(true);
  expect(leave, 'the try-on step says to leave the seams as they are').toBe(true);
  if (test.info().project.name === 'phone') expect(more, 'a long step on a phone says there is more below').toBe(true);
  await mode.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog', { name: 'Finished' }).getByText('Take your three photos first, front, side and back.')).toBeVisible();
});
