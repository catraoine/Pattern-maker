import { expect, expectStyle, startWithExample, test } from './fixtures';

// Bug hunt journey 16, Nov 29: tried with the example body, the Measure tab was headed "Your measurements" over the
// example's numbers, with no word that they weren't hers and no way from there to put in her own.
test('the measure list says when its numbers are the example body, with Measure me', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await page.getByRole('navigation').getByRole('button', { name: 'Measure' }).click();
  // Style's header (Cat, Nov 29): the page's heading is read out, and "Example body, Measure me" stands beside the name.
  await expect(main.getByRole('heading', { level: 1, name: 'Example measurements' })).toBeAttached();
  await main.getByRole('button', { name: 'Example body Measure me', exact: true }).click();
  // Measuring starts from the first page, the example's numbers gone.
  await expect(main.getByRole('heading', { level: 1, name: 'Example measurements' })).toHaveCount(0);
  await expect(main.getByRole('textbox').first()).toHaveValue('');
});

// Cat, Nov 29: after Measure me from the example body, Style sent her back to an empty measure list, and nothing on it
// led back to styling on the example. The list now offers the example body again, as the first measuring page does.
test('after Measure me, the measure list leads back to styling on the example body', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  // Measure me from Style's example tag, then Back: Style, with nothing measured, opens the list, every row to add.
  await main.getByRole('button', { name: /example body Measure me$/ }).first().click();
  await expect(main.getByRole('textbox').first()).toHaveValue('');
  await page.getByRole('button', { name: 'Back' }).first().click();
  await expect(main.getByRole('button', { name: 'Continue measuring' })).toBeVisible();
  await main.getByRole('button', { name: 'Try it with an example body' }).click();
  await expectStyle(page, 'Skirt');
});
