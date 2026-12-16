import { expect, goCut, openAccount, openFold, startWithExample, stepButton, test } from './fixtures';

// Inch files said the cloth was 55⅛ in wide, a width no inch shop sells (FQ walk, Dec 9). Cat picked 45, 54 and 60 in
// cloth for inch sewists, with the cutting layout laid on that exact width; centimetre sewists keep 115, 140 and 150 cm.
test('inch sewists lay out on 45, 54 or 60 in cloth', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openAccount(page);
  await openFold(page, 'Settings');
  await main.getByRole('group', { name: 'Units' }).getByRole('button', { name: 'Inches' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Back', exact: true }).click();
  await stepButton(page, 'Style').click().catch(() => {});
  await goCut(page);
  const width = main.getByRole('group', { name: 'Fabric width' });
  await expect(width.getByRole('button').first()).toContainText('54 in wide');
  await expect(main.getByRole('img', { name: /^Cutting layout on 54 in fabric/ })).toBeVisible();
  await width.getByRole('button').first().click();
  await expect(width.getByRole('menuitemradio')).toHaveText(['45 in wide', '54 in wide', '60 in wide']);
  await width.getByRole('menuitemradio', { name: '60 in wide' }).click();
  await expect(main.getByRole('img', { name: /^Cutting layout on 60 in fabric/ })).toBeVisible();
});
