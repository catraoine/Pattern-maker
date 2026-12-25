import type { Page } from '@playwright/test';
import { expect, openCollection, skipLoading, skipToExample, expectStyle, test } from './fixtures';

// Cat's calls on the round 2 walk (Dec 23): 1B a fit tester's own look says up front that its style is set, with the
// choices faded; 2B the fit test pieces are tagged in the collection for testers; 3B the Fabric step's shop listings
// fold under one line.
const main = (page: Page) => page.getByRole('main');

async function tester(page: Page) {
  await page.route('**/.netlify/functions/tester', (r) => r.fulfill({ json: { ok: true, tester: true } }));
  await page.goto('/?fresh&tester=EXAMPLE-ONLY');
  await skipLoading(page);
  await skipToExample(page);
  await expectStyle(page, 'Skirt');
  await openCollection(page);
}

test('a tester sees the fit test pieces tagged, and her own look says its style is set', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await tester(page);
  // 2B: the four pieces in round 2, and not the Black Vest (a tester look, but not in this round).
  const tagged = main(page).locator('.set-piece').filter({ has: page.locator('.fit-test-tag') });
  await expect(tagged).toHaveCount(4);
  for (const name of ['Blush Shift', 'Ice Peplum Top', 'Black Pleated Skirt', 'Chocolate Barrel Trouser']) await expect(tagged.filter({ hasText: name })).toHaveCount(1);
  await expect(main(page).locator('.fit-test-tag').first()).toHaveText('In the fit test');
  // 1B: on the Ice Peplum Top's step pages, one line says the style is set, and a choice is faded.
  await main(page).getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first().getByRole('button', { name: /^Make (this look|the top)/ }).first().click();
  await expect(main(page).getByRole('heading', { name: /Ice Peplum Top/ })).toBeVisible({ timeout: 30_000 });
  await main(page).getByRole('button', { name: 'Change a detail' }).click();
  const note = main(page).locator('.look-set-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Your fit test look. Its style is set, so only the length is yours.');
  const faded = main(page).locator('.style-panel.look-set fieldset.group').filter({ visible: true }).first();
  await expect(faded).toHaveCSS('opacity', '0.5');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/look-set-${test.info().project.name}.png` });
});

test('someone who is not a tester sees no fit test tags', async ({ page }) => {
  await page.goto('/?fresh');
  await skipLoading(page);
  await skipToExample(page);
  await expectStyle(page, 'Skirt');
  await openCollection(page);
  await expect(main(page).locator('.house-look').first()).toBeVisible();
  await expect(main(page).locator('.fit-test-tag')).toHaveCount(0);
});
