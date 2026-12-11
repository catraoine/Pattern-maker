import { MEASUREMENTS, expect, fillStepPages, measureMe, openFresh, test } from './fixtures';

// The Ivory Bias Slip on a pear-shaped body (hip 122 over a waist of 80) fell back to the front drawing in All round
// ("the dress creases where it should lie smooth") once the Blush Shift's even hip (evenHip.ts) reached it too: the
// slip is drafted as a shift, so its back was cut narrower at the hip than its approved cut. Bug hunt live walk, Dec 10;
// ready every night before.
test('the Ivory Bias Slip sews in All round on a pear-shaped body', async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const main = page.getByRole('main');
  const saved = { ...MEASUREMENTS };
  const changes = { Waist: '80', 'Full hip': '122', 'Full bust': '92', 'High bust': '86', 'Crotch length': '78', Weight: '78' };
  Object.assign(MEASUREMENTS, changes);
  try {
    await openFresh(page);
    await main.getByRole('button', { name: 'Begin' }).click();
    await measureMe(page);
    await fillStepPages(page);
    await main.getByRole('button', { name: 'Choose what to make' }).click();
    await main.getByRole('button', { name: /^Browse the collection/ }).click();
    await main.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Ivory Bias Slip', exact: true }) }).getByRole('button', { name: 'Make this look', exact: true }).click();
    const style = main.getByRole('heading', { name: /^Style / });
    const change = main.getByRole('button', { name: 'Change a detail' });
    await expect(style.or(main.getByRole('textbox')).or(change).first()).toBeVisible({ timeout: 30_000 });
    if (await main.getByRole('textbox').first().isVisible()) await fillStepPages(page);
    await expect(style.or(change).first()).toBeVisible({ timeout: 30_000 });
    if (await change.isVisible()) await change.click();
    await expect(style).toBeVisible({ timeout: 30_000 });
    await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
    const canvas = main.locator('canvas.all-round-canvas');
    await expect.poll(async () => (await canvas.getAttribute('data-sewn')) ?? 'stand-in', { timeout: 120_000 }).not.toBe('pending');
    await expect(canvas).toHaveAttribute('data-sewn', 'ready');
  } finally {
    Object.assign(MEASUREMENTS, saved);
    for (const k of Object.keys(changes)) if (!(k in saved)) delete MEASUREMENTS[k];
  }
});
