import type { Locator } from '@playwright/test';
import { expect, goPrint, goTab, startWithExample, test } from './fixtures';

// Nothing on screen under 11px (clarity B7, Cat applied Nov 22). The walk before release ET found two that slipped
// under it on a phone: the shop cards' shop and price at 6.5px (their own size beat the rule), and FRONT and BACK
// under the Print page's flat drawing at 6.8px (drawn to the drawing's scale).
const pxOf = (words: Locator) =>
  words.evaluateAll((els) =>
    els.map((el) => {
      let px = parseFloat(getComputedStyle(el).fontSize);
      const svg = el.closest('svg');
      if (svg) {
        const vb = svg.viewBox.baseVal;
        const r = svg.getBoundingClientRect();
        px *= Math.min(r.width / vb.width, r.height / vb.height);
      }
      return `${el.textContent?.trim()} ${px.toFixed(1)}`;
    }),
  );
const small = (said: string[]) => said.filter((s) => parseFloat(s.split(' ').pop()!) < 10.9);

test('the shop cards and the flat drawing keep their words at 11px or more', async ({ page }) => {
  const main = page.getByRole('main');
  await startWithExample(page);
  await goTab(page, 'Fabric');
  await main.getByRole('radiogroup', { name: 'Fabric for the sketch' }).getByRole('radio', { name: 'Cotton' }).click();
  // The shop listings fold under "Shop cotton +" (Cat's 3B, Dec 23).
  await main.getByRole('button', { name: /^Shop cotton/ }).click();
  const cards = main.getByRole('radiogroup', { name: 'Cotton you can buy' }).locator('.shopfab-text :is(b, span)');
  await expect(cards.first()).toBeVisible();
  expect(small(await pxOf(cards))).toEqual([]);
  await goPrint(page);
  const labels = main.locator('svg.techflat .flat-label');
  await expect(labels.first()).toBeVisible();
  // (The drawing is measured once it is on screen, so give it a moment.)
  await expect.poll(async () => small(await pxOf(labels))).toEqual([]);
});
