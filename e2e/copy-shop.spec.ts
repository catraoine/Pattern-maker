import { expect, goPrint, startWithExample, test } from './fixtures';

// Print at a copy shop (Cat, Nov 14): one tap switches to A0, says what to ask for and links to shops nearby.
test('Print at a copy shop switches to A0 and says what to ask for', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ })).toBeEnabled({ timeout: 45_000 });
  await main.getByRole('button', { name: 'Print at a copy shop' }).click();
  await expect(main.getByRole('group', { name: 'Paper' })).toContainText('A0 copy shop');
  await expect(main.getByRole('button', { name: /^Download pattern \(\d+ A0 sheets?\)$/ })).toBeEnabled({ timeout: 45_000 });
  const shop = main.getByRole('group', { name: 'Print at a copy shop' });
  // The pattern file is only the big sheets (Cat, Nov 15), so there is no page range to ask for.
  await expect(shop).toContainText(/A0 paper .*printed at 100% \(actual size\)\.Find a copy shop/, { timeout: 45_000 });
  await expect(shop).not.toContainText('of the PDF');
  await expect(shop.getByRole('link', { name: 'Find a copy shop near me' })).toHaveAttribute('href', /google\.com\/maps\/search/);
  // It says the download is now A0, and Print at home instead goes back to home paper (EM walk, Nov 28: one tap to read
  // it left the paper on A0).
  const sheets = Number(/\((\d+) A0/.exec((await main.getByRole('button', { name: /^Download pattern \(/ }).textContent())!)![1]);
  await expect(shop).toContainText(`Download pattern now gives you ${sheets === 1 ? 'one A0 sheet' : 'the A0 sheets'}.`);
  await shop.getByRole('button', { name: /^Print at home instead, on (US Letter|A4)$/ }).click();
  await expect(main.getByRole('button', { name: 'Print at a copy shop' })).toBeVisible();
  await expect(main.getByRole('group', { name: 'Paper' })).not.toContainText('A0 copy shop');
  // Back on home paper from the paper menu too, the row folds shut again.
  await main.getByRole('button', { name: 'Print at a copy shop' }).click();
  await main.getByRole('button', { name: 'A0 copy shop' }).click();
  await page.getByRole('menuitem', { name: 'US Letter' }).or(page.getByRole('menuitemradio', { name: 'US Letter' })).first().click();
  await expect(main.getByRole('button', { name: 'Print at a copy shop' })).toBeVisible();
});

// EN walk, Nov 28: with A4 picked, the copy shop's way home went to US Letter, and A0 stayed picked for the next pattern.
test('Print at home instead goes back to the paper picked, and A0 is not kept', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  const paperGroup = main.getByRole('group', { name: 'Paper' });
  await expect(main.getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ })).toBeEnabled({ timeout: 45_000 });
  await paperGroup.getByRole('button').first().click();
  await page.getByRole('menuitem', { name: 'A4' }).or(page.getByRole('menuitemradio', { name: 'A4' })).first().click();
  await expect(paperGroup).toContainText('A4');
  await main.getByRole('button', { name: 'Print at a copy shop' }).click();
  await expect(paperGroup).toContainText('A0 copy shop');
  await page.reload();
  await expect(main.getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ })).toBeEnabled({ timeout: 45_000 });
  await expect(paperGroup).toContainText('A4');
  await main.getByRole('button', { name: 'Print at a copy shop' }).click();
  await main.getByRole('group', { name: 'Print at a copy shop' }).getByRole('button', { name: 'Print at home instead, on A4' }).click();
  await expect(paperGroup).toContainText('A4');
  await expect(paperGroup).not.toContainText('A0 copy shop');
});
