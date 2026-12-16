import { expect, openAccount, startWithExample, test } from './fixtures';

// The corner eye's quiet wooden klock (Cat's pick F, Dec 10): a tap fetches the recording and plays it once, and the
// eye still does its job. Playback is counted through Web Audio, which is what keeps it silent with an iPhone's ringer off.
test('tapping the eye plays the klock once and still darkens the wall', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { klocks: number };
    w.klocks = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: Parameters<typeof start>) {
      w.klocks += 1;
      return start.apply(this, a);
    };
  });
  await startWithExample(page);
  await openAccount(page);
  const eye = page.getByRole('button', { name: 'Easier reading' }).locator('visible=true').first();
  const clip = page.waitForResponse((r) => r.url().endsWith('/sounds/eye-klock.mp3'));
  await eye.click();
  expect((await clip).status()).toBe(200);
  await expect.poll(() => page.evaluate(() => (window as unknown as { klocks: number }).klocks)).toBe(1);
  await expect(eye).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-dim', 'on');
});
