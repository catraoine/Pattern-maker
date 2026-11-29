import { expect, openCollection, startWithExample, test } from './fixtures';

// The trousers' own lines (slant pockets, pleats, creases) were drawn flat over cloth drawn in to the body, so the slant
// pockets poked out past the hip (EO walk, Nov 29): they follow the cloth on the form.
test('the trouser pockets stay on the trousers in the front drawing', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Chocolate Barrel Trouser' }).first().getByRole('button', { name: /^Make the trouser/i }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  const svg = main.locator('svg.form-still').first();
  await expect(svg.locator('path.tape').first()).toBeAttached();
  // Points along the lines that lie off the cloth (a hair's tolerance for lines that run along its edge).
  const off = await svg.evaluate((s) => {
    const cloth = [...s.querySelectorAll('path.cloth-fill')] as SVGGeometryElement[];
    const on = (x: number, y: number) => cloth.some((c) => [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([dx, dy]) => c.isPointInFill(new DOMPoint(x + dx, y + dy))));
    const out: string[] = [];
    for (const l of s.querySelectorAll('path.tape') as NodeListOf<SVGGeometryElement>) {
      const n = l.getTotalLength();
      for (let d = 0; d <= n; d += 0.5) {
        const q = l.getPointAtLength(d);
        if (!on(q.x, q.y)) out.push(`${q.x.toFixed(1)},${q.y.toFixed(1)}`);
      }
    }
    return out;
  });
  expect(off).toEqual([]);
});
