import { expect, test } from './fixtures';

// On the cream card the tester code someone typed was cream too, almost invisible, and Use code champagne on cream; after
// the code, the line under Begin was ghosted cream and Bring your work here a grey chip past the card's edge on a narrow
// window (pretend-tester walk and cold read, Dec 22). All of them now in dark ink. The tester check is answered here,
// never sent.
test.use({ waitlist: true });

const dark = (rgb: string) => {
  const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
};

test('the tester code, Use code and the words under Begin read dark on the cream card', async ({ page }) => {
  await page.route('**/.netlify/functions/tester', (r) => r.fulfill({ json: { ok: true, tester: true } }));
  await page.goto('/?fresh&count=off');
  await page.getByRole('button', { name: 'Use your code' }).click();
  const box = page.locator('#wl-code');
  await box.fill('ABCD-1234');
  expect(dark(await box.evaluate((e) => getComputedStyle(e).webkitTextFillColor))).toBe(true);
  const use = page.getByRole('button', { name: 'Use code' });
  expect(dark(await use.evaluate((e) => getComputedStyle(e).color))).toBe(true);
  await use.click();
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
  const line = page.locator('.welcome-card > .stack > .resume-more').filter({ visible: true }).first();
  if (await line.count()) {
    expect(dark(await line.evaluate((e) => getComputedStyle(e).webkitTextFillColor))).toBe(true);
    expect(await line.evaluate((e) => getComputedStyle(e).textShadow)).toBe('none');
  }
  // Inside the card at a narrow window too.
  await page.setViewportSize({ width: 390, height: 844 });
  const bring = page.getByRole('button', { name: /Bring your work here/ });
  if (await bring.count()) {
    const [b, card] = await bring.evaluate((e) => [e.getBoundingClientRect().right, e.closest('.welcome-card')!.getBoundingClientRect().right]);
    expect(b).toBeLessThanOrEqual(card);
  }
});
