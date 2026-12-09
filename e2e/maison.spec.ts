import { expect, startWithExample, test } from './fixtures';

// The Maison (Cat's 1A 2A 4C, Dec 9): the house in the header's corner opens the whole house, the app's directory. Your
// door stands open, the ones behind you are lit and the rest dark, with no words on them; the doors take you to their chapters, Carry on goes back to where you were,
// and Your account and Help are rows there, since the house took the account square's place.

test('the house in the corner opens the Maison, with your door lit and the way back in', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
  // Style was the chapter you were in: its door stands open; Measure's is behind you, Print's ahead.
  const style = main.getByRole('button', { name: 'Style, you are here' });
  await expect(style).toHaveAttribute('aria-current', 'step');
  await expect(style.locator('.maison-open')).toHaveCount(1);
  await expect(main.getByRole('button', { name: 'Measure, been through' })).toHaveClass(/been/);
  await expect(main.getByRole('button', { name: 'Print', exact: true })).toHaveClass(/ahead/);
  // No words on the doors (Cat's 4C).
  await expect(main.locator('.maison-house')).not.toContainText(/./);
  // Carry on goes back to Style.
  await main.getByRole('button', { name: 'Carry on styling' }).click();
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Style' })).toHaveAttribute('aria-current', 'step');
});

test('a door in the Maison opens its chapter, and Your account and Help are rows there', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  const house = page.getByRole('banner').getByRole('button', { name: 'The house' });
  await house.click();
  await main.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Print' })).toHaveAttribute('aria-current', 'step');
  // Back in the house, Print is now where you are.
  await house.click();
  await expect(main.getByRole('button', { name: 'Print, you are here' })).toBeVisible();
  const rows = main.getByRole('navigation', { name: 'In the house' });
  await rows.getByRole('button', { name: /^Your account/ }).click();
  await expect(main.getByRole('heading', { name: 'Saved patterns' })).toBeVisible();
  // Back returns to the house, and Help opens from it.
  await page.goBack();
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await rows.getByRole('button', { name: 'Help and feedback' }).click();
  await expect(main.getByRole('heading', { level: 1 })).not.toHaveText('The Maison');
});

test('the Maison keeps the house films and what Maison Tracé means', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  const rows = main.getByRole('navigation', { name: 'In the house' });
  await rows.getByText('The house films').click();
  for (const name of ['Measure', 'Style', 'Print', 'Sew']) await expect(rows.getByRole('button', { name, exact: true })).toBeVisible();
  await rows.getByRole('button', { name: 'What Maison Tracé means' }).click();
  const note = page.getByRole('dialog');
  await expect(note).toBeVisible();
  await note.getByRole('button', { name: 'Close' }).click();
  await expect(note).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
});
