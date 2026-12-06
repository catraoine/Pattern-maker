import type { Page } from '@playwright/test';
import { test, expect, openFresh, measureMe } from './fixtures';

// On an iPhone the keyboard covered the foot of the waist page, the who-it's-for line and the example body link, and
// Cat felt stuck (Dec 5). Next on an empty box also said "Enter your waist to carry on.", which pushed the page down
// and said nothing new ("Pointless copy"). Chromium has no phone keyboard, so one is played here: the visual viewport
// shrinks by a keyboard's height, as Safari's does.
const KEYBOARD = 336;
const main = (page: Page) => page.getByRole('main');

test('with the keyboard up, the waist page shows its foot and keeps the box in view', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a phone keyboard');
  await page.addInitScript((keyboard) => {
    const fake = new EventTarget() as EventTarget & { height: number; offsetTop: number; scale: number; up: boolean };
    fake.up = false;
    Object.defineProperty(fake, 'height', { get: () => window.innerHeight - (fake.up ? keyboard : 0) });
    Object.defineProperty(fake, 'offsetTop', { get: () => 0 });
    Object.defineProperty(fake, 'scale', { get: () => 1 });
    Object.defineProperty(window, 'visualViewport', { get: () => fake });
    (window as unknown as { keyboardUp: () => void }).keyboardUp = () => {
      fake.up = true;
      fake.dispatchEvent(new Event('resize'));
    };
  }, KEYBOARD);
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  const box = main(page).getByRole('textbox');
  // Next on an empty box: no message, the box takes the typing instead.
  await main(page).getByRole('button', { name: 'Next' }).click();
  await expect(main(page).getByText(/to carry on\.$/)).toHaveCount(0);
  await expect(box).toBeFocused();
  await page.evaluate(() => (window as unknown as { keyboardUp: () => void }).keyboardUp());
  const keyboardTop = await page.evaluate((k) => window.innerHeight - k, KEYBOARD);
  const look = main(page).getByRole('button', { name: 'Or look around first with an example body' });
  await expect.poll(async () => (await look.boundingBox())!.y + (await look.boundingBox())!.height).toBeLessThanOrEqual(keyboardTop);
  expect((await box.boundingBox())!.y).toBeGreaterThanOrEqual(0);
});
