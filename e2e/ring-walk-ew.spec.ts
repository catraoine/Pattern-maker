import { expect, startWithExample, test } from './fixtures';

// Two notes from the walk after the All round loading ring went out (Dec 1). The garment faded in after the ring went, so
// the window stood empty for a moment between them: now it comes in at once. And on a phone the Feel steps were 22 px
// tall, hard to hit with a finger: now each is at least 36 px.
test('all round: the garment shows as the ring goes, and the Feel steps are big enough for a finger on a phone', async ({ page }, info) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
  const cv = main.locator('canvas.all-round-canvas');
  await expect(cv).toHaveAttribute('data-sewn', 'ready', { timeout: 90_000 });
  await expect(cv).not.toHaveAttribute('data-waiting', /.*/);
  // No fade: the moment it stops waiting it is fully shown.
  expect(await cv.evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).transitionDuration])).toEqual(['1', '0s']);
  await expect(main.locator('.all-round-loading')).toHaveCount(0);

  if (info.project.name !== 'phone') return;
  await main.locator('button.all-round-feel-toggle').click();
  const steps = main.getByRole('group', { name: 'How the cloth feels' }).locator('.all-round-feel-step');
  await expect(steps).toHaveCount(4);
  const heights = await steps.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  for (const h of heights) expect(h).toBeGreaterThanOrEqual(36);
});
