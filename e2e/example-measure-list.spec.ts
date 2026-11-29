import { expect, startWithExample, test } from './fixtures';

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
