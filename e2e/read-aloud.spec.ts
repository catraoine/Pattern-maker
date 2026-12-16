import { expect, goCut, startWithExample, test } from './fixtures';

// Read this step aloud (Cat, Dec 5, "Devices voice"): Sewing mode reads the step's title and then each line in the
// device's own voice, the line being read kept bright, and moving on stops it. The voice is stood in for here, so the
// check sees exactly what would be said and holds each line until told to go on.
test('reads the step aloud, line by line, and stops on the next step', async ({ page }) => {
  await page.addInitScript(() => {
    const said: string[] = [];
    let pending: (() => void) | undefined;
    const w = window as unknown as Record<string, unknown>;
    w.__said = said;
    w.__next = () => {
      const p = pending;
      pending = undefined;
      p?.();
    };
    w.__cancels = 0;
    class Utterance {
      text: string;
      voice: unknown = null;
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    w.SpeechSynthesisUtterance = Utterance;
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ name: 'Serena (Premium)', lang: 'en-GB', default: false }],
        speak: (u: Utterance) => {
          said.push(u.text);
          pending = () => u.onend?.();
        },
        cancel: () => {
          w.__cancels = (w.__cancels as number) + 1;
          pending = undefined;
        },
        resume: () => undefined,
      },
    });
  });
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode).toBeVisible();
  const title = (await mode.locator('.sew-title-words').textContent())!.trim();
  const lines = mode.locator('.sew-lines > li');
  const first = (await lines.first().textContent())!.trim();

  const go = mode.getByRole('button', { name: 'Read this step' });
  await expect(go).toBeVisible();
  // No In testing tag beside it (Cat, Dec 8: testers read it as jargon on every step).
  await expect(mode.locator('.sewmode-top .testing-tag')).toHaveCount(0);
  await go.click();
  // The title first, with its number, then the first line in the step's own words.
  await expect.poll(() => page.evaluate(() => (window as unknown as { __said: string[] }).__said[0])).toMatch(new RegExp(`^Step \\d+\\. ${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
  await expect(mode.locator('.sewmode-title')).toHaveClass(/reading-now/);
  await expect(mode.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.evaluate(() => (window as unknown as { __next: () => void }).__next());
  await expect(lines.first()).toHaveClass(/reading-now/);
  await expect(mode.locator('.sewmode-title')).toHaveClass(/reading-not/);
  const said = await page.evaluate(() => (window as unknown as { __said: string[] }).__said[1]);
  // Capitals are said as words; nothing else changes.
  expect(said).toBe(first.replace(/\b[A-Z][A-Z']+\b/g, (w) => w.toLowerCase()).replace(/\s+/g, ' '));
  // Pause stops the voice and keeps the place; Carry on says that line again from its start.
  await mode.getByRole('button', { name: 'Pause' }).click();
  await expect(mode.getByRole('button', { name: 'Carry on' })).toBeVisible();
  await expect(lines.first()).toHaveClass(/reading-now/);
  await mode.getByRole('button', { name: 'Carry on' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __said: string[] }).__said.slice(-1)[0])).toBe(said);
  await expect(mode.getByRole('button', { name: 'Pause' })).toBeVisible();
  // The next step stops the voice and nothing stays lit.
  const before = await page.evaluate(() => (window as unknown as { __cancels: number }).__cancels);
  await mode.getByRole('button', { name: /^Next step/ }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cancels: number }).__cancels)).toBeGreaterThan(before);
  await expect(mode.locator('.sew-lines .reading-now')).toHaveCount(0);
  await expect(mode.getByRole('button', { name: 'Read this step' })).toBeVisible();
});
