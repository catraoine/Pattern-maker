import { expect, startWithExample, stepTabs, switchGarment, test } from './fixtures';

// On a phone, Style has the computer's five pages (Cat's 1B, Dec 21; cold walk, Dec 20: a question a screen made
// seventeen screens of one detail each): the step's name as the heading, its questions folded under it, a pick opening
// the next one, Next in the bar pinned at the bottom, a bare ‹ to go back, and the list of steps from the heading.
// Before, from Cat's K (Nov 8), each question was a screen of its own.
test('five pages, each with its questions; Next goes a step on, and the list jumps to any', async ({ page }, info) => {
  // On iPhone Safari too: a pretend tester's tap on the heading timed out there (DY walk, Nov 22), and only Chromium
  // had opened the list in a test.
  test.skip(!['phone', 'iphone-safari'].includes(info.project.name), 'The heading opens the list only on a phone.');
  await startWithExample(page);
  await switchGarment(page, 'Bodice');
  const main = page.getByRole('main');
  const bar = page.locator('.style-bar');
  const head = main.locator('button.q-head');
  const next = bar.getByRole('button', { name: /^Next/ });

  await expect(head).toHaveText('Shape');
  await expect(next).toHaveAccessibleName('Next: Neck & sleeves');
  await expect(bar.locator('.step-back-arrow')).toHaveCount(0);
  await expect(main.getByText(/Step \d of \d/)).toHaveCount(0);
  // The step's questions all show, folded, Fit and Darts among them.
  const folds = main.locator('.style-panel fieldset.group.fold:visible');
  expect(await folds.count()).toBeGreaterThan(1);
  await expect(main.getByRole('group', { name: 'Darts', exact: true })).toBeVisible();

  // The bar stays at the very bottom of the screen.
  const box = await bar.boundingBox();
  const h = page.viewportSize()!.height;
  expect(Math.abs(box!.y + box!.height - h)).toBeLessThan(2);

  await next.click();
  await expect(head).toHaveText('Neck & sleeves');
  const back = bar.getByRole('button', { name: 'Back to Shape' });
  await expect(back).toHaveText('‹');
  await back.click();
  await expect(head).toHaveText('Shape');

  // Tap the step's name: every step with its picks; a tap goes straight there.
  const list = await stepTabs(page);
  await expect(list.getByRole('tab', { name: 'Details' })).toBeVisible();
  await list.getByRole('tab', { name: 'Details' }).click();
  await expect(head).toHaveText('Details');
  await expect(list).toBeHidden();

  // The last step's bar goes on to Review.
  await (await stepTabs(page)).getByRole('tab').last().click();
  await expect(bar.getByRole('button', { name: /^Review/ })).toBeVisible();
});
