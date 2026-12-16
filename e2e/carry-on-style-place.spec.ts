import { expect, openCollection, skipLoading, startWithExample, test } from './fixtures';

// Carry on after leaving partway through changing a collection look's details opens on the step left, not on Your look
// four taps away (pretend-tester FQ walk, Dec 9). A look left on Your look still opens there.
test('carry on opens styling where it was left', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  const set = main.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'The Black Vest Set' }) });
  await set.getByRole('button', { name: 'Make the skirt' }).click();
  await expect(main.getByRole('button', { name: /^Change a detail/ })).toBeVisible();

  // Left on Your look: it opens there again.
  await page.goto('/');
  await skipLoading(page);
  await main.getByRole('button', { name: 'Carry on with your skirt' }).click();
  await expect(main.getByRole('button', { name: /^Change a detail/ })).toBeVisible();

  // Left two steps into changing it: it opens on that step.
  await main.getByRole('button', { name: /^Change a detail/ }).click();
  const start = main.getByRole('button', { name: /^Start styling/ });
  if (await start.isVisible().catch(() => false)) await start.click();
  const next = main.getByRole('button', { name: /^Next/ }).filter({ visible: true }).last();
  await next.click();
  await next.click();
  const step = await main.getByRole('tabpanel').first().getAttribute('aria-label');
  expect(step).toBeTruthy();
  await page.goto('/');
  await skipLoading(page);
  await main.getByRole('button', { name: 'Carry on with your skirt' }).click();
  await expect(main.getByRole('tabpanel', { name: step! })).toBeVisible();
  await expect(main.getByRole('button', { name: /^Change a detail/ })).toHaveCount(0);
});
