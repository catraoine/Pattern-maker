import { expect, openFresh, test } from './fixtures';

// One page for every number (BH15, a round 1 tester, Dec 25: "one page for all measurements instead of going back and
// forth"): from the first measuring page, Type all at once opens Measure's list with a box for each; what is typed is
// kept, and a word that isn't a number is turned away on its own row.
test('every measurement typed on one page', async ({ page }) => {
  await openFresh(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await main.getByRole('button', { name: 'Type all at once' }).click();
  const box = (name: string) => main.getByRole('textbox', { name: `${name} cm` });
  await box('Waist').fill('76');
  await box('Full hip').fill('102');
  await box('Waist to hip').fill('abc');
  await box('Waist to knee').focus();
  await expect(main.getByText('Type a number, like 76.')).toBeVisible();
  await box('Waist to hip').fill('20');
  await box('Waist to knee').fill('58');
  await box('Waist to floor').fill('104');
  // Straight from the last box to Done, as a finger goes: leaving the box keeps it, and the tap still lands.
  await main.getByRole('button', { name: 'Done typing' }).click();
  await expect(main.getByRole('button', { name: /^Waist 76 cm/ })).toBeVisible();
  await expect(main.getByRole('button', { name: /^Full hip 102 cm/ })).toBeVisible();
  await expect(main.getByText('Type a number, like 76.')).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Style your skirt' })).toBeEnabled();
});
