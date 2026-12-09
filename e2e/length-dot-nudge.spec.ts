import { expect, openCollection, openLengthStep, startWithExample, test } from './fixtures';
import type { Page } from '@playwright/test';

/** From the collection to the look's length step on a computer, where the dot is dragged with the mouse. */
async function lengthDot(page: Page, look: string, make: RegExp) {
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: look }).first().getByRole('button', { name: make }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  await openLengthStep(page);
  await expect(main.getByText('Drag the dot, or tap the length to type it.')).toBeVisible({ timeout: 30_000 });
  return main.getByRole('slider', { name: /length/i }).first();
}

// A typed 49.3 cm jumped to the knee's 53 cm at a 6 px nudge, so a length could only be set finely by typing it
// (pretend tester DJ walk, Nov 19): a length the drag begins near doesn't catch it until the dot has moved off it.
test('a small nudge on a typed skirt length stays a number, near the knee', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const dot = await lengthDot(page, 'Black Pleated Skirt', /^Make the skirt/i);
  await page.getByRole('main').getByRole('button', { name: 'Type the skirt length' }).click();
  await page.getByRole('form').getByRole('textbox').fill('49.3');
  await page.getByRole('form').getByRole('button', { name: 'Set' }).click();
  await expect(dot).toHaveAttribute('aria-valuetext', /^49(\.\d)? cm$/);
  const b = (await dot.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 3, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 6, { steps: 3 });
  await page.mouse.up();
  await expect(dot).toHaveAttribute('aria-valuetext', /^\d+(\.\d)? cm$/);
});

// At full length, dragging the trouser dot further down did nothing, with nothing to say why (pretend tester DJ walk,
// Nov 19): held past its end, the dot says it is the longest. And it stays at the longest the range allows, a little past
// Full length: it jumped back up to Full length as the drag went on (release walk, Dec 3).
test('the trouser dot says it is the longest when dragged past full length', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const dot = await lengthDot(page, 'Chocolate Barrel Trouser', /^Make the trouser/i);
  await expect(dot).toHaveAttribute('aria-valuetext', /^Full length/);
  const full = Number((await dot.getAttribute('aria-valuetext'))!.match(/([\d.]+) cm/)![1]);
  const b = (await dot.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 40, { steps: 5 });
  await expect(dot).toHaveAttribute('aria-valuetext', /^[\d.]+ cm, Longest$/);
  await expect(page.getByRole('main').locator('.corner-readout')).toContainText('Longest');
  await page.mouse.up();
  // Let go there, it still says it is the longest (release walk, Dec 4).
  await expect(dot).toHaveAttribute('aria-valuetext', /^[\d.]+ cm, Longest$/);
  await expect(page.getByRole('main').locator('.corner-readout')).toContainText('Longest');
  expect(Number((await dot.getAttribute('aria-valuetext'))!.match(/([\d.]+) cm/)![1])).toBeGreaterThan(full);
});

// A pair typed to 103 cm after the dot had passed Shorts printed as "shorts" in its title, labels and booklet (pretend
// tester DK walk, Nov 19): a typed length takes the nearest named length's name.
test('a trouser length typed after passing Shorts is named as trousers', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const dot = await lengthDot(page, 'Chocolate Barrel Trouser', /^Make the trouser/i);
  await dot.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp');
  await expect(dot).toHaveAttribute('aria-valuetext', /^Shorts/);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Type the trouser length$/i }).click();
  const box = page.getByRole('form');
  const max = (await box.locator('#length-box-note').textContent())?.match(/to ([\d.]+) cm/)?.[1];
  await box.getByRole('textbox').fill(max ?? '100');
  await box.getByRole('button', { name: 'Set' }).click();
  await expect(box).toBeHidden();
  await expect(main.getByText(/barrel-leg trousers/i).first()).toBeVisible();
  await expect(main.getByText(/barrel shorts/i)).toHaveCount(0);
});

// The box opens on the length rounded for typing (53 for a knee at 52.8), and Set alone moved the length (pretend tester DK
// walk, Nov 19): Set with the number as it opened leaves it alone.
test('Set on an unchanged length box leaves the length as it was', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const dot = await lengthDot(page, 'Chocolate Barrel Trouser', /^Make the trouser/i);
  const main = page.getByRole('main');
  // On a named length (the arrow keys step to one), whose cm the box rounds to the half.
  await dot.focus();
  await page.keyboard.press('ArrowUp');
  await expect(dot).toHaveAttribute('aria-valuetext', /^[A-Z][a-z ]+, [\d.]+ cm$/);
  const was = await dot.getAttribute('aria-valuetext');
  await main.getByRole('button', { name: /^Type the trouser length$/i }).click();
  await page.getByRole('form').getByRole('button', { name: 'Set' }).click();
  await expect(page.getByRole('form')).toBeHidden();
  await expect(dot).toHaveAttribute('aria-valuetext', was!);
});

// The skirt's dot stopped at its longest and shortest without a word, where the dress's and trousers' say so (release
// walk, Dec 4).
test('the skirt dot says Longest and Shortest at the ends of its range', async ({ page }) => {
  const dot = await lengthDot(page, 'Black Pleated Skirt', /^Make the skirt/i);
  await dot.focus();
  for (let i = 0; i < 45; i++) await page.keyboard.press('ArrowDown');
  await expect(dot).toHaveAttribute('aria-valuetext', /^[\d.]+ cm, Longest$/);
  await expect(page.getByRole('main').locator('.corner-readout')).toContainText('Longest');
  for (let i = 0; i < 45; i++) await page.keyboard.press('ArrowUp');
  await expect(dot).toHaveAttribute('aria-valuetext', /, Shortest$/);
});

// On a phone at the longest length the frame stopped just past the hem and cut the shift's dot in half (release walk,
// Dec 4): the whole dot, ring and arrows, stays in the drawing.
test('the shift dot stays whole in the drawing at its longest', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make/i }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  await openLengthStep(page);
  const dot = main.getByRole('slider', { name: /length/i }).first();
  await dot.focus();
  for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowDown');
  await expect(dot).toHaveAttribute('aria-valuetext', /^Maxi/);
  const frame = (await main.locator('svg.form-still').first().boundingBox())!;
  // The ring and its arrows, as drawn; the larger invisible touch circle around them may run past the edge.
  for (const part of ['.handle > circle:first-child', '.handle > path']) {
    const b = (await main.locator(`svg.form-still .hem-marks ${part}`).first().boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(frame.y + frame.height);
  }
});

// At its longest on a 360 phone, the skirt's length words in the corner ("Length 103.5 cm, Longest") sat over the hem
// dot, which then couldn't be dragged back up (release walk, Dec 5): the dot stays clear of the words.
// Let go at Longest, the dot's ring still sat on the top of "Longest" at 360, and its touch area covered the end of the
// words (release walk, Dec 5): the whole touch area now stays above them, at 360 and on an iPhone.
// And on the first Style page too, dragged there by finger, where the drawing is cropped to the skirt: its touch area
// still reached 18 px into the words (FE walk, Dec 6).
for (const first of [false, true])
for (const size of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
  test(`the skirt dot at its longest is clear of the corner words at ${size.width}${first ? ', on the first Style page' : ''}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone');
    await page.setViewportSize(size);
    const main = page.getByRole('main');
    await startWithExample(page);
    await openCollection(page);
    await main.getByRole('button', { name: /^Make the skirt/i }).first().click();
    const change = main.getByRole('button', { name: 'Change a detail' });
    if (await change.count()) await change.click();
    if (!first) await openLengthStep(page);
    const dot = main.getByRole('slider', { name: /length/i }).first();
    if (first) {
      const b = (await dot.boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 20; i++) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + i * 25);
      await page.mouse.up();
    } else {
      await dot.focus();
      for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowDown');
      await dot.blur();
    }
    await expect(dot).toHaveAttribute('aria-valuetext', /Longest$/);
    const d = (await dot.boundingBox())!;
    const words = (await main.locator('.corner-readout').boundingBox())!;
    expect(d.y + d.height).toBeLessThanOrEqual(words.y);
  });
}
