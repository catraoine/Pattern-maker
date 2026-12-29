import { expect, openGroup, startWithExample, switchGarment, test } from './fixtures';

// Details from history (Cat's era picks 2A and 3A, Dec 25): a gigot sleeve onto a modern top from the From history row,
// taken from True to era to Runway on its Amount dial, then a Peter Pan collar onto a dress and off again.
test('a detail from history goes onto a top and a dress, its amount changes, and it comes off', async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startWithExample(page);
  const main = page.getByRole('main');
  await switchGarment(page, 'Bodice');
  const row = await openGroup(page, 'From history');
  const gigot = row.getByRole('button', { name: /^Gigot sleeve/ });
  await gigot.click();
  await expect(gigot).toHaveAttribute('aria-pressed', 'true');
  const dial = row.getByRole('group', { name: 'How much gigot sleeve' });
  await expect(dial.getByRole('button', { name: 'True to era' })).toHaveAttribute('aria-pressed', 'true');
  await expect(main.getByText(/gigot sleeves/i).first()).toBeAttached();
  // Stills for Cat (SHOTS=<folder>): the window on a computer, the screen on a phone, where the window stays at the top.
  const shots = process.env.SHOTS;
  const wide = info.project.name === 'desktop';
  const still = async (name: string) => (wide ? main.locator('.card.grow').first().screenshot({ path: `${shots}/${name}-desktop.png` }) : page.screenshot({ path: `${shots}/${name}-phone.png` }));
  for (const amount of ['Subtle', 'True to era', 'Bold', 'Runway']) {
    await dial.getByRole('button', { name: amount }).click();
    await expect(dial.getByRole('button', { name: amount })).toHaveAttribute('aria-pressed', 'true');
    if (shots) await still(`top-gigot-${amount.toLowerCase().replace(/ /g, '-')}-front`);
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pattern-maker:skirt') ?? '{}'));
  expect(saved.bodice).toMatchObject({ sleeve: 'long', sleeveShape: 'gigot', sleeveVolume: 2.8 });
  await expect(dial.getByRole('button', { name: 'Runway' })).toHaveAttribute('aria-pressed', 'true');
  if (shots && wide) {
    // A tall window for the row still, so the sticky garment window can't cover part of the row as it scrolls.
    await page.setViewportSize({ width: 1280, height: 2400 });
    await row.screenshot({ path: `${shots}/from-history-row.png` });
    await page.setViewportSize({ width: 1280, height: 800 });
    // All round at True to era: on a dress, Bold and Runway's gathered heads still crease in the turning view, which
    // shows the drawing in their place for now (open findings ED1, Dec 25).
    await dial.getByRole('button', { name: 'True to era' }).click();
    await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
    await expect(main.getByText('Drag to turn', { exact: true })).toBeVisible({ timeout: 60_000 });
    await still('top-gigot-true-to-era-all-round');
    await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'Front', exact: true }).click();
  }
  // The Sleeve fullness chip still counts after the dial: picking Full lets go of the dial's head size.
  await (await openGroup(page, 'Sleeve fullness')).getByRole('button', { name: /^Full/ }).click();
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('pattern-maker:skirt') ?? '{}').bodice)).toMatchObject({ sleeveShape: 'gigot', sleeveFullness: 'full' });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pattern-maker:skirt') ?? '{}').bodice.sleeveVolume)).toBeUndefined();
  // Off again: a plain sleeve.
  await (await openGroup(page, 'From history')).getByRole('button', { name: /^Gigot sleeve/ }).click();
  await expect(gigot).toHaveAttribute('aria-pressed', 'false');

  await switchGarment(page, 'Dress');
  const dressRow = await openGroup(page, 'From history');
  // A peplum hangs from a top's waist: the dress has its own waist seam, so the peplum isn't offered.
  await expect(dressRow.getByRole('button', { name: /^Peplum/ })).toHaveCount(0);
  const pan = dressRow.getByRole('button', { name: /^Peter Pan collar/ });
  await pan.click();
  await expect(pan).toHaveAttribute('aria-pressed', 'true');
  if (shots) await still('dress-peter-pan-front');
  await pan.click();
  await expect(pan).toHaveAttribute('aria-pressed', 'false');
});
