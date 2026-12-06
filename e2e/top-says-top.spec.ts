import { expect, openCollection, startWithExample, test } from './fixtures';

// The Ice Peplum is a Top in the app, but Style still said "bodice": its pieces list ("Bodice side front"), Draft it's
// captions on the wall ("Drafting the bodice centre front"), the no-boning note and the flared peplum's fabric note
// (Creative's drafting film, Dec 6). Every word Style shows, opened and played, now says top.
test('the Ice Peplum says top, never bodice, through Style and Draft it', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { bodice: Set<string> }).bodice = seen;
    const scan = (n: Node) => {
      const t = n.nodeType === 3 ? (n.textContent ?? '') : n instanceof Element && n.tagName !== 'STYLE' ? [n.getAttribute('aria-label'), n.getAttribute('title'), n.getAttribute('alt')].join(' ') : '';
      if (/bodice/i.test(t)) seen.add(t.trim().slice(0, 120));
      if (!(n instanceof Element && n.tagName === 'STYLE')) n.childNodes.forEach(scan);
    };
    new MutationObserver((ms) =>
      ms.forEach((m) => {
        m.addedNodes.forEach(scan);
        if (m.type !== 'childList') scan(m.target);
      }),
    ).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title', 'alt'] });
  });
  const main = page.getByRole('main');
  await startWithExample(page);
  await openCollection(page);
  await main.getByRole('listitem').filter({ hasText: 'Ice Peplum Top' }).first().getByRole('button', { name: /^Make/ }).first().click();
  const change = main.getByRole('button', { name: 'Change a detail' });
  if (await change.count()) await change.click();
  // Every step, with its folds open.
  for (let i = 0; i < 12; i++) {
    for (const s of await main.locator('summary').all()) await s.click({ timeout: 1000 }).catch(() => {});
    const go = main.locator('.step-next .step-go').first();
    if (!/^Next/.test((await go.getAttribute('aria-label')) ?? '')) break;
    await go.click();
  }
  await main.getByRole('group', { name: 'Preview view' }).getByRole('button', { name: /^Pattern/ }).click();
  await expect(main.locator('ul.pieces')).toContainText('Top centre front');
  await main.getByRole('button', { name: /^Draft it/ }).click();
  await expect(main.locator('.draft-caption')).toContainText('Drafting the top', { timeout: 15_000 });
  const seen = await page.evaluate(() => [...(window as unknown as { bodice: Set<string> }).bodice]);
  expect(seen.filter((t) => !/app's styles/.test(t))).toEqual([]);
});
