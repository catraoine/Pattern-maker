import type { Page } from '@playwright/test';
import { MEASUREMENTS, expect, fillStepPages, measureMe, openFresh, test } from './fixtures';

// A band that sits low is cut from the body where it rests, 6 cm below the waist. That round was guessed from the waist
// and the hip, and a round 1 tester fullest just below her waist could not wear her Chocolate Barrel Trouser (Dec 2026).
// So making a look that sits low asks for the low waist first (Cat, Dec 30: it must be answered).
const main = (page: Page) => page.getByRole('main');

test('making trousers that sit low asks for the low waist first', async ({ page }, info) => {
  test.setTimeout(4 * 60_000);
  await openFresh(page);
  await main(page).getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main(page).getByRole('button', { name: 'Choose what to make' }).click();
  await main(page).getByRole('button', { name: /^Browse the collection/ }).click();
  // The trousers are half of a set: its card has a button for each piece.
  const card = main(page).getByRole('listitem').filter({ hasText: 'Chocolate Barrel Trouser' }).first();
  const make = card.getByRole('button', { name: /^Make (this look|the )/ });
  await ((await make.count()) > 1 ? card.getByRole('button', { name: /^Make the trouser/i }) : make).first().click();
  // The trousers' own pages, the low waist among them, each answered.
  const input = main(page).getByRole('textbox');
  const asked: string[] = [];
  for (let i = 0; i < 12; i++) {
    if (!(await input.count())) break;
    const label = ((await main(page).locator('label:visible').first().innerText()) ?? '').trim();
    asked.push(label.toLowerCase());
    if (/^low waist$/i.test(label) && process.env.LOW_WAIST_STILLS) await page.screenshot({ path: `${process.env.LOW_WAIST_STILLS}/low-waist-page-${info.project.name}.png` });
    const key = Object.keys(MEASUREMENTS).find((k) => k.toLowerCase() === label.toLowerCase());
    expect(key, `a test value for "${label}"`).toBeDefined();
    await input.fill(MEASUREMENTS[key!]);
    await main(page).getByRole('button', { name: /^(Next|Done|Save)\b/ }).click();
    await expect(main(page).locator('label:visible').first()).not.toHaveText(label, { ignoreCase: true }).catch(() => undefined);
  }
  expect(asked).toContain('low waist');
  await expect(page.getByText('CHOCOLATE BARREL TROUSER', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
});
