import { expect, openFold, startWithExample, test } from './fixtures';

const SHOTS = process.env.SHOTS_DIR;

test('body scan: only testers see it, and it opens the scanner from a pass our server gets', async ({ page }, info) => {
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: true } }));
  let sent: string | undefined;
  await page.route('**/.netlify/functions/body-scan', (route) => {
    sent = (route.request().postDataJSON() as { code?: string }).code;
    return route.fulfill({ json: { ok: true, url: 'https://platform.bodygram.com/en/org_example/scan?token=example&system=metric' } });
  });
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: /account/i }).click();
  const fold = await openFold(page, 'Tester');
  // Not a tester yet: no scan.
  await expect(fold.getByRole('button', { name: 'Start a body scan' })).toHaveCount(0);

  await fold.getByLabel('Tester code').fill('example-code');
  await fold.getByRole('button', { name: 'Use code' }).click();
  await fold.getByRole('button', { name: 'Start a body scan' }).click();
  const open = fold.getByRole('link', { name: /Open the scanner/ });
  await expect(open).toHaveAttribute('href', /platform\.bodygram\.com\/.*token=example/);
  await expect(open).toHaveAttribute('target', '_blank');
  expect(sent).toBe('EXAMPLE-CODE');
  await expect(fold).toContainText('email just the numbers');
  // The how-to sits above the link, so a tester knows to fill the outline before the scan will start.
  await expect(fold).toContainText('head and feet touch the top and bottom of the outline');
  await expect(fold.getByRole('link', { name: '2-minute guide' })).toHaveAttribute('href', /youtu\.be\//);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/body-scan-${info.project.name}.png` });
});

test('body scan: says plainly when today\'s scans are used up', async ({ page, consoleErrors }) => {
  // The stubbed answer is a 429, which the browser logs.
  consoleErrors.allow(/429/);
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: true } }));
  await page.route('**/.netlify/functions/body-scan', (route) => route.fulfill({ status: 429, json: { ok: false, error: 'limit_reached' } }));
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: /account/i }).click();
  const fold = await openFold(page, 'Tester');
  await fold.getByLabel('Tester code').fill('example-code');
  await fold.getByRole('button', { name: 'Use code' }).click();
  await fold.getByRole('button', { name: 'Start a body scan' }).click();
  await expect(fold).toContainText("That's all the scans for today");
});

test('body scan: a code the server no longer knows says so, not just "couldn\'t start"', async ({ page, consoleErrors }) => {
  // The stubbed answer is a 403, which the browser logs.
  consoleErrors.allow(/403/);
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: true } }));
  await page.route('**/.netlify/functions/body-scan', (route) => route.fulfill({ status: 403, json: { ok: false, error: 'not_tester' } }));
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: /account/i }).click();
  const fold = await openFold(page, 'Tester');
  await fold.getByLabel('Tester code').fill('example-code');
  await fold.getByRole('button', { name: 'Use code' }).click();
  await fold.getByRole('button', { name: 'Start a body scan' }).click();
  await expect(fold).toContainText("isn't recognised any more");
});

test('body scan: opened from the home screen, it copies the scanner link for Safari instead of opening it there', async ({ page }) => {
  // The home-screen app opens links in a small built-in browser where the camera may not start (Dec 4-6 testers).
  // The clipboard is stubbed, since Safari's test browser has no clipboard permission to grant.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => ((window as Window & { copied?: string }).copied = t, Promise.resolve()) } });
  });
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: true } }));
  await page.route('**/.netlify/functions/body-scan', (route) => route.fulfill({ json: { ok: true, url: 'https://platform.bodygram.com/en/org_example/scan?token=example&system=metric' } }));
  await startWithExample(page);
  await page.getByRole('banner').getByRole('button', { name: /account/i }).click();
  const fold = await openFold(page, 'Tester');
  await fold.getByLabel('Tester code').fill('example-code');
  await fold.getByRole('button', { name: 'Use code' }).click();
  await fold.getByRole('button', { name: 'Start a body scan' }).click();
  await expect(fold.getByRole('link', { name: /Open the scanner/ })).toHaveCount(0);
  await expect(fold).toContainText('open Safari or Chrome');
  await fold.getByRole('button', { name: 'Copy the scanner link' }).click();
  await expect(fold.getByRole('button', { name: 'Link copied' })).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { copied?: string }).copied)).toContain('platform.bodygram.com/en/org_example/scan?token=example');
});
