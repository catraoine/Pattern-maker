import { expect, goPrint, openAccount, startWithExample, stepTabs, switchGarment, test } from './fixtures';

// Messy buttons sweep (Cat, Dec 6): on the narrowest phone a sign-up's button keeps its words on one line, Print's
// download boxes are one even grid, and Style's Next keeps a long step name on one line.
test.use({ viewport: { width: 360, height: 780 } });

// The words' own lines, counted from where each piece of text sits, so a tall button with one line still counts as one.
const oneLine = (el: Element) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)));
  return tops.size === 1 && el.scrollWidth <= el.clientWidth + 1;
};

test('buttons keep to one line and download rows are even on a narrow phone', async ({ page }, info) => {
  test.skip(!info.project.use.isMobile, 'phone only');
  test.setTimeout(120_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await switchGarment(page, 'Dress');
  const slit = (await stepTabs(page)).getByRole('tab', { name: /Slit/ });
  await slit.click();
  const next = main.locator('.style-bar .primary', { hasText: /Next: Pleats and frills/i });
  await expect(next).toBeVisible();
  expect(await next.evaluate(oneLine), 'Next on one line').toBe(true);

  await goPrint(page);
  await main.getByText('More for this pattern').click();
  await main.locator('summary', { hasText: "Dressmaker's pack" }).click();
  await main.getByRole('heading', { name: 'More files' }).click();
  // The sign-ups open from their quiet links; open each to check the button inside.
  for (const name of ['Find me a maker', 'Tell me when it opens']) {
    const link = main.getByRole('button', { name: name + ' ›', exact: true }).first();
    if (await link.count()) await link.click();
    const b = main.getByRole('button', { name, exact: true }).first();
    await expect(b).toBeAttached();
    expect(await b.evaluate(oneLine), name + ' on one line').toBe(true);
  }
  const files = main.locator('.row.files').first().getByRole('button');
  const widths = await files.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(new Set(widths).size, `download boxes all one width (${widths.join(', ')})`).toBe(1);

  // Coming soon in the account: one email line and a tick for each offer, not six forms (Cat's apply, Dec 5).
  await openAccount(page);
  await main.locator('summary', { hasText: 'Coming soon' }).click();
  const soon = main.locator('details', { has: page.locator('summary', { hasText: 'Coming soon' }) });
  await expect(soon.getByRole('textbox')).toHaveCount(1);
  await expect(soon.getByRole('group', { name: 'Hear when these open' }).getByRole('checkbox')).toHaveCount(6);
});
