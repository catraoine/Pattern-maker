import { expect, fillStepPages, goCut, measureMe, openAccount, openFresh, startWithExample, test } from './fixtures';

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

// The four ways in on What would you like to make? keep their colour, drawn finer (Cat's 2B, second round, Dec 24): no
// orange speech bubble, no warm dot, no round corners on the camera, hairline edges on the garments.
test('the pictures on What to make are drawn finer, in muted colour', async ({ page }) => {
  const main = page.getByRole('main');
  await openFresh(page);
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await fillStepPages(page);
  await main.getByRole('button', { name: 'Choose what to make' }).click();
  const pics = main.locator('.make-start-pic');
  await expect(pics).toHaveCount(4);
  const look = await pics.evaluateAll((els) =>
    els.map((el) => {
      const fills = [...el.querySelectorAll('svg *')].map((n) => getComputedStyle(n).fill);
      const edges = [...el.querySelectorAll('.pic-edge')].map((n) => parseFloat(getComputedStyle(n).strokeWidth));
      return { orange: fills.includes('rgb(181, 104, 63)'), rounded: el.querySelector('rect[rx]') !== null, edge: Math.max(0, ...edges) };
    }),
  );
  for (const p of look) expect(p).toEqual({ orange: false, rounded: false, edge: expect.any(Number) });
  for (const p of look) expect(p.edge).toBeLessThanOrEqual(0.8);
});
