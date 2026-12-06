import { expect, openGroup, startWithExample, switchGarment, test } from './fixtures';

// Release walk FF (Dec 6): a jacket's Sleeve width sat on a step of its own after Lapels, far from its sleeves. It is
// asked on Neck & sleeves, with Sleeves.
test("a jacket's Sleeve width is asked with its sleeves", async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await startWithExample(page);
  await switchGarment(page, 'Jacket');
  // Sleeve width is asked of a straight or raglan sleeve.
  await (await openGroup(page, 'Sleeves')).getByRole('button', { name: 'Straight', exact: true }).first().click();
  const tabs = await page.locator('fieldset.group').evaluateAll((els) => els.map((e) => [(e as HTMLElement).dataset.tab, e.querySelector('legend')?.textContent ?? '']));
  const width = tabs.find(([, l]) => l.startsWith('Sleeve width'));
  expect(width).toBeDefined();
  expect(width![0]).toBe(tabs.find(([, l]) => l.startsWith('Sleeves'))![0]);
});
