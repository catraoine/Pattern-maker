import type { Page } from '@playwright/test';
import { chooseDrop, expect, openAccount, openFold, skipLoading, startWithExample, stepButton, test } from './fixtures';

// The owner view (Cat, Dec 5 2026): every hidden collection shows on the owner's own signed-in devices, and nobody
// else sees anything new. Against the development stand-in for the account service (src/cloud/api.ts), where
// 'pattern-maker:owner-fake' plays the server's OWNER_EMAILS.
const FAKE = 'pattern-maker:cloud-fake';
const OWNER_FAKE = 'pattern-maker:owner-fake';
const VIEW = 'pattern-maker:owner-view';
const OWNER = 'owner@example.com';

const main = (page: Page) => page.getByRole('main');
const makeList = (page: Page) => main(page).getByRole('group', { name: 'What would you like to make?' });

/** Signs `email` in on this device through the stand-in, with `owners` as the owner list. */
async function signedInAs(page: Page, email: string, owners: string) {
  await page.evaluate(
    ([fake, ownerFake, email, owners]) => {
      localStorage.setItem(fake, JSON.stringify({ users: { [email]: { id: `id-${email}`, backup: null } }, session: email }));
      localStorage.setItem(ownerFake, owners);
    },
    [FAKE, OWNER_FAKE, email, owners],
  );
}

/** Counts the page's loads, so a test can wait for the app's own reload rather than race it. */
function loadCounter(page: Page) {
  let n = 0;
  page.on('load', () => n++);
  return { waitFor: (k: number) => expect.poll(() => n).toBe(k) };
}

/** Back on the Style screen after a load: past the welcome, or from the screen the reload kept. */
async function intoApp(page: Page) {
  await skipLoading(page);
  const carryOn = main(page).getByRole('button', { name: /^Carry on with your/ });
  const style = stepButton(page, 'Style');
  await expect(carryOn.or(style)).toBeVisible();
  await (await carryOn.isVisible() ? carryOn : style).click();
}

async function expectHiddenShown(page: Page, shown: boolean) {
  await chooseDrop(page, 'Garment', 'A new garment');
  await expect(makeList(page).getByRole('button', { name: /^T-shirt\b/ })).toBeVisible();
  await expect(makeList(page).getByRole('button', { name: /^Lingerie\b/ })).toHaveCount(shown ? 1 : 0);
  await page.keyboard.press('Escape');
  await openAccount(page);
  await expect(main(page).getByRole('region', { name: 'Owner view' })).toHaveCount(shown ? 1 : 0);
}

test('the owner signed in sees every hidden collection, and signing out hides them again', async ({ page }, info) => {
  await startWithExample(page);
  await signedInAs(page, OWNER, `someone@example.com, ${OWNER}`);
  // The server's yes is remembered, and the app opens again once so every list includes the hidden garments.
  const loads = loadCounter(page);
  await page.goto('/?signin=preview');
  await loads.waitFor(2);
  expect(await page.evaluate((k) => localStorage.getItem(k), VIEW)).toBe('1');
  // Sign-in stays shown on the owner's device, so the view survives a visit without the preview link.
  expect(await page.evaluate(() => localStorage.getItem('pattern-maker:signin-preview'))).toBe('1');
  await intoApp(page);
  await expectHiddenShown(page, true);
  const fold = await openFold(page, 'Owner view');
  for (const name of ['Swim and lingerie', 'Menswear', 'Kids', 'Home']) await expect(fold.getByTestId('owner-view')).toContainText(name);
  await expect(fold).toContainText('Home: Curtains and sheers');
  await fold.screenshot({ path: info.outputPath('owner-view.png') });

  // The read-out downloads from here with the owner's sign-in in a header, never a key in the address (Dec 23).
  let asked: { url: string; auth?: string } | undefined;
  await page.route('**/.netlify/functions/report?**', (route) => {
    asked = { url: route.request().url(), auth: route.request().headers().authorization };
    return route.fulfill({ json: { ok: true, days: [] } });
  });
  const download = page.waitForEvent('download');
  await fold.getByRole('button', { name: 'Download the read-out' }).click();
  expect((await download).suggestedFilename()).toMatch(/^maison-trace-read-out-\d{4}-\d{2}-\d{2}\.json$/);
  expect(asked?.auth).toBe('Bearer fake-token');
  expect(asked?.url).not.toContain('key=');

  // Signed out, the device forgets it.
  const data = await openFold(page, 'Your data');
  await data.getByRole('button', { name: 'Sign out' }).click();
  await loads.waitFor(3);
  expect(await page.evaluate((k) => localStorage.getItem(k), VIEW)).toBeNull();
  await intoApp(page);
  await expectHiddenShown(page, false);
});

test('someone else signed in sees nothing new, and a hand-set switch is undone', async ({ page }) => {
  await startWithExample(page);
  await signedInAs(page, 'sewist@example.com', OWNER);
  // Even with the device's switch set by hand, the server's no wins on the first visit.
  await page.evaluate((k) => localStorage.setItem(k, '1'), VIEW);
  const loads = loadCounter(page);
  await page.goto('/?signin=preview');
  await loads.waitFor(2);
  expect(await page.evaluate((k) => localStorage.getItem(k), VIEW)).toBeNull();
  await intoApp(page);
  await expectHiddenShown(page, false);
});

test('a guest with the switch set by hand and no sign-in sees nothing new', async ({ page }) => {
  await startWithExample(page);
  await page.evaluate((k) => localStorage.setItem(k, '1'), VIEW);
  const loads = loadCounter(page);
  await page.goto('/');
  await loads.waitFor(2);
  expect(await page.evaluate((k) => localStorage.getItem(k), VIEW)).toBeNull();
  await intoApp(page);
  await expectHiddenShown(page, false);
});

// On the waitlist (no tester code), a device that asked for sign-in gets a quiet "Have an account? Sign in", the owner's
// way in before launch (Cat, Dec 5: the waitlist page had no sign-in).
test.describe('past the waitlist', () => {
  test.use({ waitlist: true });

  async function signInOnWaitlist(page: Page, email: string) {
    const m = main(page);
    await m.getByRole('button', { name: 'Sign in', exact: true }).click();
    await m.getByLabel('Email', { exact: true }).fill(email);
    await m.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await m.getByLabel('Code from the email').fill('123456');
    await m.getByRole('button', { name: 'Sign in', exact: true }).click();
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/?fresh');
    await page.evaluate(([fake, ownerFake, owner]) => {
      localStorage.setItem(fake, '{}');
      localStorage.setItem(ownerFake, owner);
    }, [FAKE, OWNER_FAKE, OWNER]);
  });

  test('a stranger without ?signin=preview sees no sign-in', async ({ page }) => {
    await page.goto('/');
    await skipLoading(page);
    await expect(main(page).getByRole('button', { name: 'Join the waitlist' })).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
  });

  test('the owner signs in on the waitlist and comes straight into the app', async ({ page }, info) => {
    await page.goto('/?signin=preview');
    await skipLoading(page);
    await expect(main(page).getByText('Have an account?')).toBeVisible();
    await main(page).screenshot({ path: info.outputPath('waitlist-sign-in.png') });
    const loads = loadCounter(page);
    await signInOnWaitlist(page, OWNER);
    await loads.waitFor(1);
    await skipLoading(page);
    await expect(main(page).getByRole('button', { name: 'Join the waitlist' })).toHaveCount(0);
    await expect(main(page).getByRole('button', { name: 'Begin' })).toBeVisible();
    // Let in for the visit only: nothing keeps the device past the waitlist once the owner view is forgotten.
    expect(await page.evaluate(() => localStorage.getItem('maison-trace-access'))).toBeNull();
  });

  test('someone else signing in on the waitlist stays on it', async ({ page }) => {
    await page.goto('/?signin=preview');
    await skipLoading(page);
    await signInOnWaitlist(page, 'sewist@example.com');
    await expect(main(page)).toContainText("This account can't come in before launch.");
    await page.reload();
    await skipLoading(page);
    await expect(main(page).getByRole('button', { name: 'Begin' })).toHaveCount(0);
    await expect(main(page).getByRole('button', { name: 'Sign out and go back to the waitlist' })).toBeVisible();
  });
});
