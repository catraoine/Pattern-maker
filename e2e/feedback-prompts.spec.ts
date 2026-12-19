import { expect, fillStepPages, goCut, headerBack, measureMe, openFresh, startWithExample, test } from './fixtures';

// Two feedback loops in the app (Cat's "Build both", Dec 18): "How did it fit?" once every step is sewn, and "Does this
// look like you?" on measuring's check. Both In testing, both hidden from fit testers.

test('"How did it fit?" after the last step saves the answers and can open the toile fix page ticked', async ({ page }, info) => {
  test.setTimeout(120_000);
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('list').filter({ has: page.locator('.sew-index-pic') }).getByRole('button').last().click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await mode.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('dialog', { name: 'Finished' }).getByRole('button', { name: 'Close' }).click();
  await expect(main.getByText(/^All \d+ steps sewn\.$/)).toBeVisible();

  const ask = main.getByRole('region', { name: /How did it fit\?/ });
  await expect(ask).toBeVisible();
  await page.screenshot({ path: info.outputPath('sewn-fit-question.png'), fullPage: true });
  // Nothing is asked about places until an answer says it isn't right.
  await expect(ask.getByText('Where? Tap only what was off.')).toHaveCount(0);
  await ask.getByRole('button', { name: 'Needs small changes' }).click();
  const waist = ask.getByRole('group', { name: 'Waist' });
  await waist.getByRole('button', { name: 'Too tight' }).click();
  await expect(waist.getByRole('button', { name: 'Too tight' })).toHaveAttribute('aria-pressed', 'true');
  // Length is a style setting, said so with the way to Style.
  await ask.getByRole('group', { name: 'Length' }).getByRole('button', { name: 'Too long' }).click();
  await expect(ask.getByText(/Length is set on Style\./)).toBeVisible();
  // Three places off the same way point to the numbers first (the Fit department, Dec 18).
  await ask.getByRole('group', { name: 'Hip' }).getByRole('button', { name: 'Too tight' }).click();
  await ask.getByRole('group', { name: 'Hem width' }).getByRole('button', { name: 'Too narrow' }).click();
  await expect(ask.getByRole('button', { name: 'Check my measurements' })).toBeVisible();
  // Unticked by default: nothing is sent unless they ask.
  await expect(ask.getByRole('checkbox')).not.toBeChecked();
  await page.screenshot({ path: info.outputPath('sewn-fit-answered.png'), fullPage: true });
  await ask.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(main.getByText('Saved with your pattern. Thank you.')).toBeVisible();
  await expect(main.getByText(/^How it fitted: Needs small changes \(waist too tight/)).toBeVisible();

  // Changed, and on to the toile fix page with the waist and hip ticked for them to check.
  await main.getByRole('button', { name: 'Change' }).click();
  await main.getByRole('button', { name: 'Save and fix my pattern' }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'What do you see?' })).toBeVisible();
  await expect(main.getByText(/^Ticked from your answers after sewing\./)).toBeVisible();
  await expect(main.getByRole('checkbox', { name: /^Tight at the waist/ })).toBeChecked();
  await expect(main.getByRole('checkbox', { name: /^Pulls across the hips/ })).toBeChecked();
  await expect(main.getByRole('checkbox', { name: /^Loose at the waist/ })).not.toBeChecked();
  await page.screenshot({ path: info.outputPath('sewn-fit-fixing.png'), fullPage: true });
});

test('"Not tried on yet" puts the question away for this visit', async ({ page }) => {
  test.setTimeout(120_000);
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('list').filter({ has: page.locator('.sew-index-pic') }).getByRole('button').last().click();
  await page.getByRole('dialog', { name: /^Sewing your / }).getByRole('button', { name: 'Done' }).click();
  await page.getByRole('dialog', { name: 'Finished' }).getByRole('button', { name: 'Close' }).click();
  await main.getByRole('button', { name: 'Not tried on yet' }).click();
  await expect(main.getByRole('region', { name: /How did it fit\?/ })).toHaveCount(0);
  // Still there to answer when they want to.
  await main.getByRole('button', { name: 'How did it fit?' }).click();
  await expect(main.getByRole('region', { name: /How did it fit\?/ })).toBeVisible();
});

test('"Does this look like you?" on the check sends a number that feels off back to its page', async ({ page }, info) => {
  await openFresh(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await expect(main.getByRole('heading', { name: 'Do these look right?' })).toBeVisible();
  const ask = main.getByRole('region', { name: /Does this look like you\?/ });
  await expect(ask.getByRole('img', { name: 'The shape your numbers make' })).toBeVisible();
  await ask.getByRole('button', { name: 'Not quite' }).click();
  await expect(ask.getByText('Which number feels off? Tap one to measure it again.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('looks-like-you-not-quite.png'), fullPage: true });
  await ask.getByRole('button', { name: /^Waist \d/ }).click();
  await expect(main.getByRole('textbox').first()).toBeVisible();
  await headerBack(page).click();
  await expect(main.getByRole('heading', { name: 'Do these look right?' })).toBeVisible();
  // Yes holds while the numbers stay the same.
  await main.getByRole('region', { name: /Does this look like you\?/ }).getByRole('button', { name: 'Yes' }).click();
  await expect(main.getByRole('region', { name: /Does this look like you\?/ })).toHaveCount(0);
  await page.reload();
  await expect(main.getByRole('heading', { name: 'Do these look right?' })).toBeVisible();
  await expect(main.getByRole('region', { name: /Does this look like you\?/ })).toHaveCount(0);
});
