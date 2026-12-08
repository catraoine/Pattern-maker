import { expect, startWithExample, test } from './fixtures';

// All round (Cat, Dec 1): "Can a loading sign just appear in the middle of this window until the 3d can fully render
// instead of showing it in its semi rendered states first". Until the garment is sewn and drawn, a ring turns in the
// middle of the window and the canvas is unseen; then the garment shows, never half drawn.
test('all round shows a loading ring in the middle until the garment is fully drawn', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  // Every change to the canvas's state, from the moment it is put on the page.
  await page.evaluate(() => {
    const w = window as Window & { __roundSeen?: string[]; __roundRing?: number[] };
    w.__roundSeen = [];
    const note = (c: Element) => {
      w.__roundSeen!.push(`${c.getAttribute('data-sewn') ?? 'none'}|${c.hasAttribute('data-waiting') ? 'waiting' : 'shown'}`);
      // While waiting: how far the ring sits from the canvas's middle, as shares of its width and height, and how
      // much of the canvas shows.
      const ring = c.parentElement?.querySelector('.all-round-loading');
      if (!ring || !c.hasAttribute('data-waiting') || w.__roundRing) return;
      const [a, b] = [ring.getBoundingClientRect(), c.getBoundingClientRect()];
      w.__roundRing = [(a.x + a.width / 2 - (b.x + b.width / 2)) / b.width, (a.y + a.height / 2 - (b.y + b.height / 2)) / b.height, Number(getComputedStyle(c).opacity)];
    };
    const watch = new MutationObserver((rs) => {
      for (const r of rs) {
        if (r.type === 'attributes') note(r.target as Element);
        else for (const n of r.addedNodes) if (n instanceof Element) n.querySelectorAll('canvas.all-round-canvas').forEach(note);
      }
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-sewn', 'data-waiting'] });
  });
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
  const cv = main.locator('canvas.all-round-canvas');
  const ring = main.locator('.all-round-loading');

  // While it is sewn: the ring, in the middle of the window, and the canvas unseen.
  await expect.poll(() => page.evaluate(() => !!(window as Window & { __roundRing?: number[] }).__roundRing)).toBe(true);
  const [dx, dy, opacity] = await page.evaluate(() => (window as Window & { __roundRing?: number[] }).__roundRing!);
  expect(Math.abs(dx)).toBeLessThan(0.1);
  expect(Math.abs(dy)).toBeLessThan(0.15);
  expect(opacity).toBe(0);

  // Then the garment, whole, and no ring.
  await expect(cv).toHaveAttribute('data-sewn', 'ready', { timeout: 90_000 });
  await expect(cv).not.toHaveAttribute('data-waiting');
  await expect(ring).toHaveCount(0);
  await expect(main.getByText('Drag to turn', { exact: true })).toBeVisible();

  // It was never shown before the garment was sewn.
  const seen = await page.evaluate(() => (window as Window & { __roundSeen?: string[] }).__roundSeen ?? []);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((s) => s.endsWith('|shown') && !s.startsWith('ready'))).toEqual([]);
});
