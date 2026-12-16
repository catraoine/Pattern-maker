import { expect, goCut, openCollection, startWithExample, test } from './fixtures';

// FQ walk (Dec 9): in Sewing mode on a phone, Back and Next stood 18 px lower on a long step (the Blush Shift's darts)
// than on a short one, so they moved from step to step. They now sit in the same place on every step, and a long step
// still scrolls its last line clear of them.
test('Back and Next stay in one place on every sewing step', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the pinned buttons on a phone');
  test.setTimeout(240_000);
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Blush Shift' }).first().getByRole('button', { name: /^Make (this look|the )/ }).first().click();
  await goCut(page);
  await main.getByRole('button', { name: /^Next: Sew it/ }).click();
  await main.getByRole('button', { name: /^Start sewing/ }).click();
  const mode = page.getByRole('dialog', { name: /^Sewing your / });
  await expect(mode).toBeVisible();
  const tops = new Set<number>();
  let long = 0;
  for (let i = 0; i < 8; i++) {
    const next = mode.getByRole('button', { name: /^Next step/ });
    await expect(next).toBeVisible();
    tops.add(Math.round((await next.boundingBox())!.y));
    if (await mode.evaluate((m) => m.scrollHeight > m.clientHeight + 4)) {
      long++;
      // Scrolled to the end, the last line sits above the buttons' row.
      await mode.evaluate((m) => m.scrollTo(0, m.scrollHeight));
      await page.waitForTimeout(300);
      const last = (await mode.locator('.sew-lines > li').last().boundingBox())!;
      const row = (await mode.locator('.sewmode-go').boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(row.y + 1);
      await mode.evaluate((m) => m.scrollTo(0, 0));
    }
    await next.click();
  }
  expect(long, 'some steps run long').toBeGreaterThan(0);
  expect([...tops]).toHaveLength(1);
});
