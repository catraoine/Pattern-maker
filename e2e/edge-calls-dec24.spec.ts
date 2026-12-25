import { expect, goCut, openAccount, startWithExample, test } from './fixtures';

// Less cartoonish, more edge (Cat's picks on the sheet, Dec 24): Finished is the front of the piece alone on the bare
// wall, the easier reading eye a thin champagne line on black, Your account plain rows on black.
test('Finished shows the front of the piece on the bare wall, with no room drawn', async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await startWithExample(page);
  await goCut(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode).toBeVisible();
  for (let i = 0; i < 40 && (await mode.getByRole('button', { name: /^Next step/ }).isVisible()); i++) await mode.getByRole('button', { name: /^Next step/ }).click();
  await mode.getByRole('button', { name: 'Done' }).click();
  const finished = page.getByRole('dialog', { name: 'Finished' });
  await expect(finished).toBeVisible();
  await expect(finished.locator('img')).toHaveCount(0);
  await expect(finished.locator('.room-secrets, .note-tag')).toHaveCount(0);
  // One view: the front, without the back beside it.
  await expect(finished.getByRole('img', { name: /, front$/ })).toBeVisible();
  // The heading in the house's heading type, not the handwriting.
  expect(await finished.locator('.sew-finished-big').evaluate((e) => getComputedStyle(e).fontFamily)).not.toContain('Reenie');
  // The piece stays on the screen, under the words.
  const piece = (await finished.locator('.sew-finished-piece').boundingBox())!;
  const words = (await finished.locator('.sew-finished-words').boundingBox())!;
  expect(piece.y).toBeGreaterThanOrEqual(words.y + words.height);
  expect(piece.y + piece.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test('the eye is a thin champagne line on black, and Your account is plain rows', async ({ page }) => {
  await startWithExample(page);
  await openAccount(page);
  const eye = page.getByRole('button', { name: 'Easier reading' }).first();
  await expect(eye).toBeVisible();
  const look = await eye.evaluate((b) => {
    const st = (sel: string, p: 'fill' | 'stroke') => getComputedStyle(b.querySelector(sel)!)[p];
    return { sq: st('.eye-sq', 'fill'), iris: st('.eye-iris', 'fill'), line: st('.eye-iris', 'stroke'), lashes: b.querySelectorAll('path.eye-ink').length };
  });
  expect(look).toEqual({ sq: 'rgb(5, 5, 5)', iris: 'none', line: 'rgb(207, 185, 142)', lashes: 0 });
  const row = page.locator('.account .folds > .fold').first();
  await expect(row).toBeVisible();
  expect(await row.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  expect(await row.locator('h2').evaluate((e) => getComputedStyle(e).textTransform)).toBe('none');
});
