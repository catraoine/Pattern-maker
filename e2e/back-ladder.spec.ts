import type { Page } from '@playwright/test';
import { expect, expectStyle, fillStepPages, goPrint, headerBack, measureMe, openCollection, openFresh, pickToMake, seeChoices, skipLoading, startWithExample, stepButton, stepTabs, test } from './fixtures';

// Back climbs a fixed ladder (Cat's B Fixed Ladder, 2026-10-24): Print, Style, Measurements, Welcome, however
// the sewist got there, so it never walks back through measuring or ping-pongs between two screens.

const main = (page: Page) => page.getByRole('main');
const h1 = (page: Page, name: string | RegExp) => main(page).getByRole('heading', { level: 1, name });
// On the example body the list says so (bug hunt journey 16, Nov 29).
const measurements = (page: Page, example = false) => expect(h1(page, example ? 'Example measurements' : 'Your measurements')).toBeVisible();
const welcome = (page: Page) => expect(main(page).getByText('Welcome back')).toBeVisible();

test('after measuring, back from Style goes to the measurements list, not through every page', async ({ page }) => {
  test.setTimeout(150_000);
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
  await pickToMake(page, 'Dress');
  await fillStepPages(page);
  await expectStyle(page, 'Dress');

  // On to a later step, then Print: back comes to Style on the step that was open.
  await seeChoices(page);
  await main(page).getByRole('button', { name: /^Next: / }).click();
  // On a phone Review sits at the last question (Cat's K, Nov 8): go there, so Print leaves from it.
  if (await main(page).locator('.q-head').isVisible()) await (await stepTabs(page)).getByRole('tab').last().click();
  const step = await main(page).locator('.chapter-name').textContent();
  await goPrint(page);
  await expect(main(page).getByRole('group', { name: 'Paper' })).toBeVisible();
  await page.goBack();
  await expectStyle(page, 'Dress');
  await expect(main(page).locator('.chapter-name')).toHaveText(step!);

  await page.goBack();
  await measurements(page);
  await page.goBack();
  await welcome(page);
});

test('hopping between screens never makes back ping-pong', async ({ page }) => {
  test.setTimeout(150_000);
  await startWithExample(page);
  // Back from the collection by the header's arrow (its own "Back to styling" went in the declutter, Cat's E, Nov 21),
  // then back: up to the measurements, not into the collection again.
  await openCollection(page);
  await expect(h1(page, /collection/i)).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'Back', exact: true }).click();
  await expectStyle(page, 'Skirt');

  // Measure, Print, Measure, Print from the header: back still climbs one rung at a time.
  await stepButton(page, 'Measure').click();
  await measurements(page, true);
  await stepButton(page, 'Print').click();
  await stepButton(page, 'Measure').click();
  await stepButton(page, 'Print').click();
  await expect(main(page).getByRole('group', { name: 'Paper' })).toBeVisible();

  await page.goBack();
  await expectStyle(page, 'Skirt');
  // The chapters have no header back (Cat, 2026-11-02): the phone's own back climbs the ladder.
  await expect(headerBack(page)).toBeHidden();
  await page.goBack();
  await measurements(page, true);
  await page.goBack();
  await welcome(page);
});

test('back on the enlarged drawing makes it smaller and stays on Style', async ({ page }) => {
  await startWithExample(page);
  const preview = main(page).getByRole('region', { name: 'Preview' });
  await main(page).getByRole('button', { name: /^Enlarge the drawing/ }).click();
  await expect(preview).toHaveClass(/live-big/);
  await page.goBack();
  await expect(preview).not.toHaveClass(/live-big/);
  await expectStyle(page, 'Skirt');
  // Smaller takes the enlarged step off too: back then leaves Style for the measurements.
  await main(page).getByRole('button', { name: /^Enlarge the drawing/ }).click();
  await expect(preview).toHaveClass(/live-big/);
  await main(page).getByRole('button', { name: /^Close the enlarged drawing$/ }).click();
  await expect(preview).not.toHaveClass(/live-big/);
  await page.goBack();
  await measurements(page, true);
});

test('after a reload mid-measuring, back climbs to the welcome and then leaves', async ({ page, consoleErrors }) => {
  // Leaving for a blank page, the test's own storage setup can't run there.
  consoleErrors.allow(/localStorage/);
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await main(page).getByRole('textbox').fill('76');
  await main(page).getByRole('button', { name: 'Next' }).click();
  await page.reload();
  await skipLoading(page);
  // The reload opens on the page still to take (tester journey, Nov 11), not the welcome.
  await expect(h1(page, 'Your bust')).toBeVisible();
  await page.goBack();
  await expect(h1(page, /made-to-measure sewing patterns/i)).toBeVisible();
  await page.goBack();
  await expect.poll(() => page.url()).not.toContain('localhost');
});
