import { expect, openCollection, startWithExample, test } from './fixtures';

// FO walk (Dec 8): under a mouse, the collection's Make buttons went blank, their words cream on the cream fill.
test('a Make button keeps its words readable under the mouse', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await startWithExample(page);
  await openCollection(page);
  const button = page.getByRole('main').getByRole('button', { name: 'Make this look' }).first();
  await button.scrollIntoViewIfNeeded();
  await button.hover();
  const [color, fill] = await button.evaluate((b) => [getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
  const rgb = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
  const [a, b] = [rgb(color), rgb(fill)];
  // Far apart: the words a different shade from the fill, not cream on cream.
  expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `${color} on ${fill}`).toBeGreaterThan(150);
});
