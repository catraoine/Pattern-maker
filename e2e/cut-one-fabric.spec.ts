import { expect, goCut, startWithExample, test } from './fixtures';

// Cut it has one fabric section (Cat, Dec 11: "one fabric section, not two contradicting controls"): Your fabric said
// "Not chosen yet" while Cutting layout had its own "Fabric 140 cm wide" and pile tick. The width and the tick are the
// fabric's, so they sit in Your fabric; the layout below only shows how it lays out.
test('Cut it asks about the fabric in one place', async ({ page }) => {
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  const yours = main.getByRole('region', { name: 'Your fabric' });
  const layout = main.locator('section').filter({ has: page.getByText('Cutting layout', { exact: true }) });
  await expect(yours).toContainText('Not chosen yet');
  await expect(yours.getByRole('group', { name: 'Fabric width' })).toBeVisible();
  await expect(yours.getByRole('checkbox', { name: /Pile or one-way print/ })).toBeVisible();
  // Nothing about the fabric to set under the layout, and only one of each on the page.
  await expect(main.getByRole('group', { name: 'Fabric width' })).toHaveCount(1);
  await expect(main.getByRole('checkbox', { name: /Pile or one-way print/ })).toHaveCount(1);
  await expect(layout.getByRole('group', { name: 'Fabric width' })).toHaveCount(0);
  // The width still changes the layout.
  await yours.getByRole('group', { name: 'Fabric width' }).getByRole('button').first().click();
  await yours.getByRole('group', { name: 'Fabric width' }).getByRole('menuitemradio', { name: /^150 cm wide/ }).click();
  await expect(main.getByRole('img', { name: /^Cutting layout on 150 cm fabric/ })).toBeVisible();
});
