import { expect, headerBack, openAccount, openFold, openFresh, startWithExample, test } from './fixtures';

const h1 = (page: import('@playwright/test').Page, name: string | RegExp) => page.getByRole('main').getByRole('heading', { level: 1, name });

test('legal pages open from the welcome fine print; header back and browser back return', async ({ page }) => {
  await openFresh(page);
  const main = page.getByRole('main');

  await main.getByRole('button', { name: 'Privacy Policy' }).click();
  await expect(h1(page, 'Privacy Policy')).toBeVisible();
  // The legal pages have no Back of their own: the steady header's back arrow and the browser's back do it.
  await expect(main.getByRole('button', { name: 'Back' })).toHaveCount(0);
  await main.getByRole('button', { name: /Read the Terms of Use/ }).click();
  await expect(h1(page, 'Terms of Use')).toBeVisible();
  await headerBack(page).click();
  await expect(h1(page, 'Privacy Policy')).toBeVisible();
  await page.goBack();
  await expect(h1(page, /design your piece/i)).toBeVisible();

  await main.getByRole('button', { name: 'Terms', exact: true }).click();
  await expect(h1(page, 'Terms of Use')).toBeVisible();
  await headerBack(page).click();
  await expect(h1(page, /design your piece/i)).toBeVisible();
});

test('legal pages open from Your account mid-pattern, and back returns there', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await openAccount(page);

  await main.getByRole('button', { name: 'Terms of Use' }).click();
  await expect(h1(page, 'Terms of Use')).toBeVisible();
  await page.goBack();
  await expect(main.getByRole('heading', { name: 'Saved patterns' })).toBeVisible();

  await main.getByRole('button', { name: 'Privacy Policy' }).click();
  await expect(h1(page, 'Privacy Policy')).toBeVisible();
  await main.getByRole('button', { name: /Read the Terms of Use/ }).click();
  await expect(h1(page, 'Terms of Use')).toBeVisible();
  await headerBack(page).click();
  await expect(h1(page, 'Privacy Policy')).toBeVisible();
  await headerBack(page).click();
  await expect(main.getByRole('heading', { name: 'Saved patterns' })).toBeVisible();
  // Your account opens from the house (Dec 9): back steps to the house, then to the pattern. The house has no header
  // Back (Cat's pick, Dec 28), so the last step is the phone's own back.
  await headerBack(page).click();
  await expect(main.getByRole('heading', { name: 'The Maison' })).toBeVisible();
  await expect(headerBack(page)).toHaveCount(0);
  await page.goBack();
  await expect(h1(page, 'Style your skirt')).toBeVisible();
});

test('"Be a fit tester" in Your account opens the sign-up form', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await openAccount(page);

  await main.getByRole('button', { name: 'Be a fit tester', exact: true }).click();
  await expect(h1(page, 'Be a fit tester')).toBeVisible();
  for (const box of ['Name', 'Email', 'What would you sew?']) {
    const input = main.getByRole('textbox', { name: box, exact: true });
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('');
    await expect(input).not.toHaveAttribute('placeholder');
  }
  await expect(main.getByRole('checkbox', { name: /fine to email me about fit testing/ })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Sign me up' })).toBeEnabled();

  await headerBack(page).click();
  await expect(main.getByRole('heading', { name: 'Saved patterns' })).toBeVisible();
});

test('Atelier Nights and For brands open from Your account; a city opens its own sign-up', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await openAccount(page);

  await main.getByRole('button', { name: 'Atelier Nights' }).click();
  await expect(h1(page, 'Cut it tonight')).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Your email' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Count me in' }).nth(1).click();
  await expect(main.getByRole('textbox', { name: 'Your email' })).toHaveCount(1);
  await expect(main.getByText('Nothing is charged today.')).toBeVisible();
  await headerBack(page).click();
  await expect(main.getByRole('heading', { name: 'Saved patterns' })).toBeVisible();

  await main.getByRole('button', { name: 'For brands' }).click();
  await expect(h1(page, 'Every order cut to the person')).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Try it in your shop first' })).toBeVisible();
  await page.goBack();
  await expect(main.getByRole('heading', { name: 'Saved patterns' })).toBeVisible();
});

test('"Be a fit tester" is not offered once a tester code is on (pretend-tester walk, Nov 24)', async ({ page }) => {
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: true } }));
  await startWithExample(page);
  const main = page.getByRole('main');
  await openAccount(page);
  await expect(main.getByRole('button', { name: 'Be a fit tester', exact: true })).toBeVisible();
  // The call-out at the top is the owner's own until Cat lets it show to everyone.
  await expect(main.getByRole('button', { name: 'Apply to be a fit tester' })).toHaveCount(0);
  const fold = await openFold(page, 'Tester');
  await fold.getByLabel('Tester code').fill('example-code');
  await fold.getByRole('button', { name: 'Use code' }).click();
  await expect(fold).toContainText('Tester code on');
  await expect(main.getByRole('button', { name: 'Be a fit tester', exact: true })).toHaveCount(0);
});
