import { expect, goPrint, openAccount, openFold, skipLoading, test } from './fixtures';

// A tester measured on her phone, emailed herself a link to print on her laptop, and the link had run out (Dec 2).
// Cat picked "sign-in + wording" (Dec 3): on a phone, Print says to sign in on the computer with the same email, as the
// account already carries the work there; signed in, there's no link to send at all. Hidden while sign-in is.
const FAKE = 'pattern-maker:cloud-fake';
// With STILLS=<folder> in the environment, a still of each state is saved there for Cat.
const STILLS = process.env.STILLS;

test('a phone’s Print points to signing in on the computer', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Only a phone gets the way to the computer.');
  const main = page.getByRole('main');
  await page.goto('/?signin=preview');
  await page.evaluate((k) => localStorage.setItem(k, '{}'), FAKE);
  await skipLoading(page);
  await main.getByRole('button', { name: 'Begin' }).click();
  await main.getByRole('button', { name: 'Or look around first with an example body' }).click();

  // Signed out: the link still carries the work, with the sign-in way beside it.
  await goPrint(page);
  const line = main.locator('.to-computer');
  await expect(line).toContainText('Or sign in under Your data, then on your computer with the same email');
  await expect(line).toContainText('Next time you can measure there too, start to finish.');
  await expect(main.getByRole('button', { name: 'Print from my computer' })).toBeVisible();
  if (STILLS) await main.locator('.other-ways').screenshot({ path: `${STILLS}/signed-out.png` });

  // Signed in: nothing to send, only where to sign in.
  await openAccount(page);
  const data = await openFold(page, 'Your data');
  await data.getByLabel('Email').fill('sewist@example.com');
  await data.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await data.getByLabel('Code from the email').fill('123456');
  await data.getByRole('button', { name: 'Sign in' }).click();
  await expect(data).toContainText('Signed in as sewist@example.com');
  await page.getByRole('navigation').getByRole('button', { name: /^Print/ }).first().click();
  await expect(line).toContainText('Print from your computer: sign in there with sewist@example.com');
  await expect(main.getByRole('button', { name: 'Print from my computer' })).toHaveCount(0);
  if (STILLS) await main.locator('.other-ways').screenshot({ path: `${STILLS}/signed-in.png` });
});
