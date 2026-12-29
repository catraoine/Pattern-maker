import { expect, openFresh, skipLoading, startWithExample, test } from './fixtures';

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
  // Only the example body's numbers are in, so Measure was never been through: it stays dark (Cat's pick, Dec 28).
  await expect(main.getByRole('button', { name: 'Measure', exact: true })).toHaveClass(/ahead/);
  await expect(main.getByRole('button', { name: 'Print', exact: true })).toHaveClass(/ahead/);
  // The other wings are the owner's only.
  await expect(main.getByRole('navigation', { name: 'The other wings' })).toHaveCount(0);
  await expect(main.getByRole('button', { name: /wing$/ })).toHaveCount(0);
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

test('the Maison’s plaque says what Maison Tracé means, and the list is only the ways round the house', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  const rows = main.getByRole('navigation', { name: 'In the house' });
  // Not How it works, the house films or what the name means (Cat, Dec 10); and the wings are the owner's only.
  await expect(rows.getByRole('button')).toHaveText([/^Your account/, /^Help and feedback/]);
  await expect(rows.getByText(/The house films|Menswear|Womenswear/)).toHaveCount(0);
  // A little brass plaque by the front door.
  await main.locator('.maison-house').getByRole('button', { name: 'What Maison Tracé means' }).click();
  const note = page.getByRole('dialog');
  await expect(note).toBeVisible();
  await note.getByRole('button', { name: 'Close' }).click();
  await expect(note).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
});

// The other wings (Cat, Dec 9; the list under the house from Dec 10), in the owner view only: each plays its film from the Maison, then Go in (or Skip)
// opens that part of the app; Kids has nothing built, so it comes back to the Maison. Signed in through the
// development stand-in, as e2e/owner-view.spec.ts does.
test('the owner walks to the other wings from the Maison', async ({ page }) => {
  const OWNER = 'owner@example.com';
  await openFresh(page);
  await page.evaluate((email) => {
    localStorage.setItem('pattern-maker:cloud-fake', JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
    localStorage.setItem('pattern-maker:owner-fake', email);
  }, OWNER);
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/?signin=preview');
  await expect.poll(() => loads).toBe(2);
  await skipLoading(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await main.getByRole('button', { name: /^Womenswear/ }).click();
  const house = page.getByRole('banner').getByRole('button', { name: 'The house' });
  await house.click();
  // The house is the way to every collection (Cat's 5B 6B, Dec 10): Menswear is one row (its rooms are its chapters),
  // Womenswear opens on Swim and Lingerie.
  const rows = main.getByRole('navigation', { name: 'In the house' });
  // Your notebook is the owner's while Learning in the house waits for the fit gate (Cat's 5A, Dec 25).
  await expect(rows.locator('summary, > button')).toHaveText([/^Menswear/, /^Kids/, /^Home/, 'Womenswear', /^Your account/, /^Help and feedback/, /^Your notebook/]);
  await rows.getByText('Womenswear', { exact: true }).click();
  for (const name of ['Swim', 'Lingerie']) await expect(rows.getByRole('button', { name, exact: true })).toBeVisible();
  await rows.getByRole('button', { name: /^Kids/ }).click();
  const film = page.getByRole('dialog', { name: 'Wing film' });
  await expect(film.locator('video')).toHaveAttribute('src', /\/wings\/kids(-wide)?\.mp4$/);
  // Skip while it plays; Done (Kids) or Go in once it has ended, as it does at once where the browser can't play it.
  const leave = film.getByRole('button', { name: /^(Skip|Done|Go in)/ });
  await leave.click();
  await expect(film).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await rows.getByRole('button', { name: /^Home/ }).click();
  await leave.click();
  await expect(page.getByRole('heading', { name: 'What shape is the window?' })).toBeVisible();
});

// Before any measurements (Cat, Dec 9, picked "Room, then Style on example body"): a shut door in the Maison, and the
// garment's picture on Measure, open Style on the example body, with Measure me on it, rather than bouncing to Measure.
test('a shut door, or the garment picture, opens Style on the example body', async ({ page }) => {
  await openFresh(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  const house = page.getByRole('banner').getByRole('button', { name: 'The house' });
  await house.click();
  await main.locator('.maison-house').getByRole('button', { name: 'Style', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Style' })).toHaveAttribute('aria-current', 'step');
  await expect(main.getByRole('button', { name: /Measure me/ }).first()).toBeVisible();
  // Measure me drops the example: then the garment picture on Measure is the way back into Style.
  await main.getByRole('button', { name: /Measure me/ }).first().click();
  await house.click();
  await main.getByRole('button', { name: /^Carry on measuring/ }).click();
  await main.getByRole('button', { name: 'Style this piece' }).click();
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: 'Style' })).toHaveAttribute('aria-current', 'step');
});
