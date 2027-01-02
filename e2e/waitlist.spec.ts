import { expect, skipLoading, test } from './fixtures';

test.use({ waitlist: true });

test('a stranger gets the waitlist where Begin was, and joining counts against their bio link', async ({ page }) => {
  let sent: Record<string, unknown> | undefined;
  await page.route('**/.netlify/functions/signup', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true, ref: 'k7q2m9ab' } });
  });
  await page.goto('/?fresh&src=ig');
  await skipLoading(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Begin' })).toHaveCount(0);
  await expect(main.getByRole('button', { name: /how it works/i })).toBeVisible();
  // Nothing in the header leads into the app.
  await expect(page.getByRole('banner').getByRole('button', { name: /account|house/i })).toHaveCount(0);

  await main.getByLabel('Your email').fill('ada@example.com');
  await main.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(main.getByRole('heading', { level: 1, name: /You're on the list/ })).toBeVisible();
  await expect(main.getByRole('link', { name: 'hello@maisontrace.co' })).toHaveAttribute('href', 'mailto:hello@maisontrace.co');
  expect(sent).toMatchObject({ kind: 'news', email: 'ada@example.com', src: 'ig' });
  // Their own link to bring sewing friends (Cat's "apply", Nov 11 2026).
  await expect(main.getByText(/Bring three sewing friends and your first year of Premium is free/)).toBeVisible();
  await expect(main.getByLabel('Your link')).toHaveValue(/\/\?ref=k7q2m9ab$/);
  await expect(main.getByRole('button', { name: 'Share link' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('maison-trace-source'))).toBe('ig');

  // Back on this device later, they are still on the list with their link to share, not asked to join again, and the
  // join page with its tester code is one tap away (Dec 7 dress rehearsal, Nov 22).
  await page.reload();
  await skipLoading(page);
  await expect(main.getByRole('heading', { level: 1, name: /You're on the list/ })).toBeVisible();
  await expect(main.getByLabel('Your link')).toHaveValue(/\/\?ref=k7q2m9ab$/);
  await expect(main.getByRole('button', { name: 'Join the waitlist' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Open the join page' }).click();
  await expect(main.getByRole('button', { name: 'Join the waitlist' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Use your code' })).toBeVisible();
  await page.reload();
  await skipLoading(page);
  // The Privacy Policy opens, and back comes home to the waitlist, not the app.
  // The footer is the one word Privacy (Cat's A, Nov 6): "How it's made" lives in the app, not on the waitlist.
  await expect(main.getByRole('button', { name: "How it's made" })).toHaveCount(0);
  await main.getByRole('button', { name: 'Privacy', exact: true }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('button', { name: /account|house/i })).toHaveCount(0);
  await page.getByRole('banner').getByRole('button', { name: 'Back' }).click();
  await expect(main.getByRole('heading', { level: 1, name: /You're on the list/ })).toBeVisible();
});

// A link a tester copies or shares from the app carried their code, since it stayed in every address for the
// home-screen icon (journey review, Nov 10). Cat picked clean addresses (Dec 24): once the link lets this device in, the
// code comes out of the address and the rest of it stays; the device stays in.
test('a tester link lets this device into the full app for good, then the code comes out of the address', async ({ page }) => {
  await page.route('**/.netlify/functions/tester', async (route) => {
    const { code } = route.request().postDataJSON() as { code: string };
    await route.fulfill({ json: { ok: true, tester: code.toLowerCase() === 'toile-one' } });
  });
  await page.goto('/?fresh&tester=TOILE-ONE&src=ig');
  await skipLoading(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Begin' })).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get('tester')).toBeNull();
  expect(new URL(page.url()).searchParams.get('src')).toBe('ig');
  await page.goto('/');
  await skipLoading(page);
  await expect(main.getByRole('button', { name: 'Begin' })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('tester')).toBeNull();
});

test('a wrong tester link says so, and the code can be typed instead', async ({ page }) => {
  await page.route('**/.netlify/functions/tester', async (route) => {
    const { code } = route.request().postDataJSON() as { code: string };
    await route.fulfill({ json: { ok: true, tester: code.toLowerCase() === 'toile-two' } });
  });
  await page.goto('/?fresh&tester=nope');
  await skipLoading(page);
  const main = page.getByRole('main');
  await expect(main).toContainText("That tester link isn't working");
  await main.getByLabel('Tester code').fill('Toile-Two');
  await expect(main.getByLabel('Tester code')).toHaveValue('TOILE-TWO');
  await main.getByRole('button', { name: 'Use code' }).click();
  await expect(main.getByRole('button', { name: 'Begin' })).toBeVisible();
});

test('back from the confirm email, the waitlist says you are on the list', async ({ page }) => {
  await page.goto('/?fresh&joined');
  await skipLoading(page);
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: /You're on the list/ })).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
});

test('on a phone the waitlist slides up over the form drawn at full size, and the language is one flag in the corner', async ({ page }, info) => {
  await page.goto('/?fresh');
  await skipLoading(page);
  const main = page.getByRole('main');
  const hero = page.locator('.welcome-hero');
  // On a phone the form opens at the welcome's full size and the waitlist slides up over it once its lines are drawn
  // (Cat's D, Dec 9: "the forms shouldn't start so tiny"); on a computer it sits beside the form from the start.
  // All of Join, not a sliver of it: the pictures and the price band made the card taller (Cat's 2B 3B, Jan 1).
  await expect(main.getByRole('button', { name: 'Join the waitlist' })).toBeInViewport({ ratio: 1, timeout: info.project.use.isMobile ? 6000 : 1500 });
  // The band says the price (Cat's 3B, Jan 1), the same prices Your account promises a founding member.
  await expect(main).toContainText('The first 250 on the waitlist get Premium at $34 a year instead of $49, for as long as they stay.');
  if (info.project.name === 'phone') {
    // Curtain Up (Cat's O2, 2026-10-25): the form keeps Begin's full height, cropped from the bottom by the waitlist.
    const shown = (await hero.boundingBox())!.height;
    const canvas = (await hero.locator('canvas').boundingBox())!.height;
    expect(canvas).toBeGreaterThan(shown + 60);
  }
  // The language is one colour flag in the page's top right corner, the others opening from it (Cat, Dec 9), English to start.
  const pick = page.getByRole('button', { name: 'I sew in English' });
  await expect(pick).toHaveAttribute('aria-expanded', 'false');
  await pick.click();
  const flags = page.getByRole('radiogroup', { name: 'I sew in' });
  await expect(flags.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  await flags.getByRole('radio', { name: 'Deutsch' }).click();
  // Picking closes the flags, and the one in the corner is the new language.
  await expect(flags).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'I sew in Deutsch' })).toHaveAttribute('aria-expanded', 'false');
  await expect(main).toContainText('We\'ll tell you when Maison Tracé speaks it.');
});

test('maisontrace.co/privacy and /terms open those pages for a stranger, and lead nowhere past the waitlist', async ({ page }) => {
  const main = page.getByRole('main');
  await page.goto('/privacy');
  await skipLoading(page);
  await expect(main.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('button', { name: /account|house/i })).toHaveCount(0);
  await page.goto('/terms/');
  await skipLoading(page);
  await expect(main.getByRole('heading', { level: 1, name: /Terms/ })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('button', { name: /account|house/i })).toHaveCount(0);
});

test('a friend from a shared link is counted for whoever shared it', async ({ page }) => {
  let sent: Record<string, unknown> | undefined;
  await page.route('**/.netlify/functions/signup', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true, ref: 'zz11yy22' } });
  });
  await page.goto('/?fresh&ref=k7q2m9ab');
  await skipLoading(page);
  const main = page.getByRole('main');
  await main.getByLabel('Your email').fill('bea@example.com');
  await main.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(main.getByRole('heading', { level: 1, name: /You're on the list/ })).toBeVisible();
  expect(sent).toMatchObject({ kind: 'news', email: 'bea@example.com', ref: 'k7q2m9ab', src: 'friend' });
  // And they get their own link to pass on.
  await expect(main.getByLabel('Your link')).toHaveValue(/\/\?ref=zz11yy22$/);
});

// A tester sent her work from her phone to her computer, and the email warns a computer without her code shows the
// waitlist (pretend tester, Nov 18): the link carries the phone's code, so the computer is let in, brought or not.
test('a move link from a tester\'s phone lets this computer past the waitlist', async ({ page }) => {
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: true } }));
  const backup = { app: 'pattern-maker', version: 1, savedAt: new Date().toISOString(), skirt: { unit: 'cm' }, account: { onboarded: true, name: '', patterns: [], testerCode: 'EXAMPLE-MOVE' } };
  const body = Buffer.from(JSON.stringify(backup)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await page.goto(`/?fresh#move=p.${body}`);
  await skipLoading(page);
  const main = page.getByRole('main');
  await expect(main.getByText('Your tester code, which lets this device into the app')).toBeVisible();
  await main.getByRole('button', { name: 'Not now' }).click();
  await page.goto('/');
  await skipLoading(page);
  await expect(main.getByRole('button', { name: 'Join the waitlist' })).toHaveCount(0);
});

// The link is only packed text, so its code is checked first: one that isn't a tester code lets nothing in.
test('a move link with a code that isn\'t a tester code leaves the waitlist in place', async ({ page }) => {
  await page.route('**/.netlify/functions/tester', (route) => route.fulfill({ json: { ok: true, tester: false } }));
  const backup = { app: 'pattern-maker', version: 1, savedAt: new Date().toISOString(), skirt: { unit: 'cm' }, account: { onboarded: true, name: '', patterns: [], testerCode: 'EXAMPLE-NOPE' } };
  const body = Buffer.from(JSON.stringify(backup)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await page.goto(`/?fresh#move=p.${body}`);
  await skipLoading(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Not now' }).click();
  await page.goto('/');
  await skipLoading(page);
  await expect(main.getByRole('button', { name: 'Join the waitlist' })).toBeVisible();
});

test('the waitlist links to every Maison Tracé account, each in a new tab (Cat, Dec 11: for grant panels)', async ({ page }) => {
  await page.goto('/?fresh');
  await skipLoading(page);
  const main = page.getByRole('main');
  for (const [name, href] of [
    ['Instagram', /instagram\.com\/maisontrace\.co/],
    ['TikTok', /tiktok\.com\/@maisontrace\.co/],
    ['YouTube', /youtube\.com\/@maisontraceco/],
    ['Pinterest', /pinterest\.com\/maisontraceco/],
    ['Facebook', /facebook\.com\/maisontrace$/],
    ['Threads', /threads\.net\/@maisontrace\.co/],
  ] as const) {
    const link = main.getByRole('link', { name: `Maison Tracé on ${name}` });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank');
  }
});

// The waitlist says what the app is, and has no eye (Cat, Jan 1: "Take off the eye from here", "It needs to be spelling
// out more"). A visitor who closed the eye there before it went gets the wall back, not black with no way out.
test('the waitlist names the app in three steps, with no eye, and a closed eye opens again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('maison-trace-darker-wall', 'on'));
  await page.goto('/?fresh');
  await skipLoading(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Made-to-measure sewing patterns' })).toBeVisible();
  await expect(main.getByRole('listitem')).toHaveText(['1Take your measurements once.', '2Design a dress, top, skirt or trousers, or start from a photo.', '3Print your pattern at home and sew it step by step.']);
  // The three steps as the app draws them (Cat's 2B), each picture described for a screen reader.
  await expect(main.locator('.waitlist-pics img')).toHaveCount(3);
  for (const img of await main.locator('.waitlist-pics img').all()) expect(await img.getAttribute('alt')).toBeTruthy();
  await expect(page.getByRole('button', { name: 'Easier reading' })).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-dim', 'on');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('maison-trace-darker-wall'))).toBeNull();
});
