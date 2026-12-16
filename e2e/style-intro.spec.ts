import { expect, expectStyle, openFresh, openLengthStep, skipToExample, test } from './fixtures';

// How styling works (Cat's A, Nov 14): the first time Style's questions open, then never again; a cream card over the
// styling window (Cat, Dec 10), not a page of its own.
test('the first Style shows how styling works once, then the questions', async ({ page }) => {
  // This visitor hasn't seen it (the other tests have).
  await page.addInitScript(() => localStorage.removeItem('maison-trace-style-intro'));
  await openFresh(page);
  await skipToExample(page);
  const main = page.getByRole('main');
  const card = main.getByRole('dialog', { name: /How styling works/ });
  await expect(card.getByRole('heading', { name: /How styling works/ })).toBeVisible();
  await expect(card.getByRole('listitem')).toHaveCount(4);
  await expect(card.getByText('Tap a choice', { exact: true })).toBeVisible();
  // Only details a skirt has, in words that are on the screens (clarity review A3, Nov 22).
  await expect(card.getByText(/covers one detail of your skirt, such as the fit, the length and the waist/)).toBeVisible();
  await expect(card.getByText(/neckline|option card|styling window/)).toHaveCount(0);
  await expect(card.getByText('The next screens take you through styling your skirt, one choice at a time.')).toBeVisible();
  const start = card.getByRole('button', { name: 'Start styling' });
  await expect(start).toBeInViewport();
  await start.click();
  // It fades away into the styling window behind it.
  await expect(card).toHaveCount(0);
  await expectStyle(page, 'Skirt');
  expect(await page.evaluate(() => localStorage.getItem('maison-trace-style-intro'))).toBe('1');
});

// DQ walk, Nov 20: "Drag the dot, or tap the length to type it" showed on no piece. The hint watched the page for the
// length label only from Style's first opening, which for anyone new was this screen, with no drawing to watch.
test('after how styling works, the length hint shows', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maison-trace-style-intro'));
  await openFresh(page);
  await skipToExample(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Start styling' }).click();
  await expectStyle(page, 'Skirt');
  for (let i = 0; i < 8 && !(await main.getByRole('button', { name: 'Type the skirt length' }).count()); i++) await main.getByRole('button', { name: /^Next/ }).first().click();
  await expect(main.getByRole('button', { name: 'Type the skirt length' })).toBeAttached();
  // Shown where the length is asked, not over every question (declutter, Cat's E, Nov 21).
  await openLengthStep(page);
  await expect(main.getByText('Drag the dot, or tap the length to type it.')).toBeVisible();
});
