import { expect, expectStyle, fillStepPages, MEASUREMENTS, openFresh, pickToMake, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

// One page for every number (BH15, a round 1 tester, Dec 25: "one page for all measurements instead of going back and
// forth"). On the first of the five to start, and on the first of a garment's own pages, Type all at once puts those
// pages' numbers in a box each; on Measure's list, every number can be typed on the list itself.

const main = (page: Page) => page.getByRole('main');

/** Fills every box on the page from the test values, by its label ("Waist cm" is the Waist). */
async function fillBoxes(page: Page) {
  const boxes = main(page).getByRole('textbox');
  const n = await boxes.count();
  expect(n).toBeGreaterThan(1);
  for (let i = 0; i < n; i++) {
    const name = ((await boxes.nth(i).getAttribute('aria-label')) ?? (await labelText(boxes.nth(i)))).replace(/ for a closer fit/, '').replace(/ cm$/, '');
    const value = MEASUREMENTS[name];
    expect(value, `a test value for "${name}"`).toBeDefined();
    await boxes.nth(i).fill(value);
  }
}
const labelText = (box: Locator) => box.evaluate((el) => (el.closest('label')?.firstElementChild?.textContent ?? '').trim());

test('the five to start and a garment own pages, typed on one page each', async ({ page }) => {
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await main(page).getByRole('button', { name: 'Type all at once' }).click();
  await expect(main(page).getByRole('heading', { name: 'Type your numbers' })).toBeVisible();
  const box = (name: string) => main(page).getByRole('textbox', { name: `${name} cm` });
  // A word that isn't a number is turned away on its own row, once the box is left.
  await box('Waist').fill('abc');
  await box('Full bust').focus();
  await expect(main(page).getByText('Type a number, like 76.')).toBeVisible();
  await fillBoxes(page);
  await expect(main(page).getByText('Type a number, like 76.')).toHaveCount(0);
  // The height keeps its own page, and then the pages go on as they would: the check, then what to make.
  await main(page).getByRole('button', { name: 'Next' }).click();
  await fillStepPages(page);
  await expect(main(page).getByRole('heading', { name: 'Do these look right?' })).toBeVisible();
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
  await pickToMake(page, 'Dress');
  await main(page).getByRole('button', { name: 'Type all at once' }).click();
  await fillBoxes(page);
  await main(page).getByRole('button', { name: 'Next' }).click();
  await expectStyle(page, 'Dress');
});

test('every number on Measure list typed in place', async ({ page }) => {
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await main(page).getByRole('button', { name: 'Type all at once' }).click();
  await fillBoxes(page);
  await main(page).getByRole('button', { name: 'Next' }).click();
  await fillStepPages(page);
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
  await pickToMake(page, 'Skirt');
  await main(page).getByRole('button', { name: 'Type all at once' }).click();
  await fillBoxes(page);
  await main(page).getByRole('button', { name: 'Next' }).click();
  await expectStyle(page, 'Skirt');
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Measure' }).click();
  await main(page).getByRole('button', { name: 'Type them all on this page' }).click();
  await main(page).getByRole('textbox', { name: 'Waist cm' }).fill('80');
  // Straight from the box to Done, as a finger goes: the tap still lands.
  await main(page).getByRole('button', { name: 'Done typing' }).click();
  await expect(main(page).getByRole('button', { name: /^Waist 80 cm/ })).toBeVisible();
});
