import { expect, goPrint, startWithExample, test } from './fixtures';

// On a phone Download rides in a bar at the foot of the screen. On a 360 by 640 phone, Print only some pieces sat just
// above it and opened its list of pieces under the bar, every row hidden (walk before release ET). Opened, the list
// now scrolls up clear of the bar.
test.use({ viewport: { width: 360, height: 640 } });
test('Print only some pieces opens above the Download bar on a small phone', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await goPrint(page);
  await expect(main.getByRole('button', { name: /^Download pattern/ })).toBeEnabled();
  await main.getByText('Print only some pieces').click();
  const rows = main.locator('.print-some label');
  await expect(rows.first()).toBeVisible();
  const hidden = () =>
    rows.evaluateAll((els) =>
      els.filter((el) => {
        const r = el.getBoundingClientRect();
        return !el.contains(document.elementFromPoint(r.x + 10, r.y + r.height / 2));
      }).map((el) => el.textContent),
    );
  await expect.poll(hidden).toEqual([]);
});
