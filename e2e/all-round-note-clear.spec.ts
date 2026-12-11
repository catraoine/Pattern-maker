import { expect, openGroup, startWithExample, switchGarment, test } from './fixtures';

// When All round can't show a design, its Front drawing stands in with a champagne note at the window's foot. On a phone
// that note was printed over the drawing's corner words ("6 cm below waist", "Maxi, 97 cm"), so neither could be read
// (bug hunt walk, Dec 10: the Ice Peplum on a larger body, the Ivory Bias Slip on a pear body). The note now sits above
// them.
test('the All round note leaves the corner words clear', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the note and the corner words share the window on a phone');
  test.setTimeout(3 * 60_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await switchGarment(page, 'Bodice');
  // A cape collar is a design All round can't show yet (its every-option sweep), so the Front drawing stands in.
  const cape = (await openGroup(page, 'Collar')).getByRole('button', { name: /^Cape/ });
  await cape.click({ position: { x: 4, y: 4 } });
  await expect(cape).toHaveAttribute('aria-pressed', 'true');
  await main.getByRole('button', { name: 'All round', exact: true }).or(main.getByRole('tab', { name: 'All round' })).first().click();
  const note = main.locator('.all-round-note-testing');
  await expect(note).toBeVisible({ timeout: 90_000 });
  const readout = main.locator('.preview > .corner-readout');
  await expect(readout).toBeVisible();
  const n = (await note.boundingBox())!;
  const r = (await readout.boundingBox())!;
  expect(n.y + n.height).toBeLessThanOrEqual(r.y + 1);
});
