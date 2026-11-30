import type { Locator } from '@playwright/test';
import { drawTool, expect, fillStepPages, goPrint, measureMe, openFresh, pickToMake, startWithExample, switchGarment, test } from './fixtures';

// Nothing jumps when a choice is made (Cat, Nov 29: "every possible view and journey needs to be smooth"). Each check
// taps or types and then asks that what sits under the finger is still where it was.

// Where it sits on the page (not the screen), so a tap that scrolls it into view doesn't count as a jump.
const top = (l: Locator) => l.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));

test('Draw your lines: the line kinds hold still as the side changes', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await (await drawTool(page)).click();
  await expect(main.getByRole('heading', { name: 'Draw your lines' })).toBeVisible();
  const kinds = main.getByRole('group', { name: 'What you are drawing' });
  const sides = main.getByRole('group', { name: 'Side of the form' });
  const at = await top(kinds);
  const sidesAt = await top(sides);
  for (const s of ['back', 'front', 'back']) {
    await sides.getByRole('button', { name: s, exact: true }).click();
    expect(await top(kinds), `after ${s}`).toBe(at);
  }
  for (const k of await kinds.getByRole('button').all()) {
    await k.click();
    expect(await top(sides), `after ${await k.innerText()}`).toBe(sidesAt);
    expect(await top(kinds)).toBe(at);
  }
});

test('Style on a phone: the T-shirt warning under the window leaves the choices where they were', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the pinned window is a phone layout');
  await startWithExample(page);
  await switchGarment(page, 'Tee');
  const main = page.getByRole('main');
  const head = main.locator('button.fold-head[aria-expanded="false"]:visible');
  if (await head.count()) await head.first().click();
  const panel = main.locator('.style-panel');
  const at = await top(panel);
  for (const pick of ['Fitted', 'Regular']) {
    await main.locator('.style-panel button[aria-pressed]:visible', { hasText: new RegExp(`^${pick}`, 'i') }).first().click({ position: { x: 4, y: 4 } });
    await page.waitForTimeout(400);
    expect(await top(panel), `after ${pick}`).toBe(at);
  }
});

test('Measuring: typing a number leaves the box where it was', async ({ page }) => {
  await openFresh(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  // The first page (Try it with an example body turns into Finish later).
  let box = main.getByRole('textbox');
  let at = await top(box);
  await box.pressSequentially('76');
  expect(await top(box)).toBe(at);
  await box.fill('');
  await fillStepPages(page);
  await main.getByRole('button', { name: 'Choose what to make' }).click();
  // A page with "Estimate it for me", which goes as a number is typed.
  await pickToMake(page, 'Dress');
  box = main.getByRole('textbox');
  await expect(main.getByRole('button', { name: /^Estimate it for me/ })).toBeVisible();
  at = await top(box);
  await box.pressSequentially('86');
  await expect(main.getByRole('button', { name: /^Estimate it for me/ })).toBeHidden();
  expect(await top(box)).toBe(at);
});

test('Print: the print rule stays put while the PDFs are made', async ({ page }) => {
  await startWithExample(page);
  await goPrint(page);
  const main = page.getByRole('main');
  const rule = main.locator('.print-rule');
  await expect(rule).toBeVisible();
  const at = await top(rule);
  await expect(main.getByRole('button', { name: /^Download instructions \(\d+ pages?\)$/ })).toBeVisible({ timeout: 60_000 });
  expect(await top(rule)).toBe(at);
});

test('Style on a computer: opening a question keeps its line under the pointer', async ({ page }, info) => {
  test.skip(!!info.project.use.isMobile, 'a phone shows one question at a time');
  await startWithExample(page);
  const main = page.getByRole('main');
  const heads = main.locator('button.fold-head:visible');
  await heads.nth(0).click();
  await expect(heads.nth(0)).toHaveAttribute('aria-expanded', 'true');
  // At the top of the page, where there is no room to scroll: the answer above stays open, so nothing above moves.
  const next = heads.nth(1);
  const at = await next.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await next.evaluate((el) => (el as HTMLElement).click());
  await expect(next).toHaveAttribute('aria-expanded', 'true');
  await expect(heads.nth(0)).toHaveAttribute('aria-expanded', 'true');
  await page.waitForTimeout(400);
  expect(await next.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(at);
});

test('All round: Fit map and Feel leave the view its size and the buttons where they were', async ({ page }) => {
  test.slow();
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: /all round/i }).click();
  await expect(main.locator('.all-round-canvas[data-sewn="ready"]')).toBeVisible({ timeout: 120_000 });
  const canvas = main.locator('.all-round-canvas');
  const tall = await canvas.evaluate((el) => Math.round(el.getBoundingClientRect().height));
  // Each tool on, then off again: while one is open the other steps aside (Cat's W3, Nov 29), so they take turns.
  for (const name of ['Fit map', 'Fit map', 'Feel', 'Feel']) {
    const b = main.locator('.all-round-tools button', { hasText: new RegExp(`^${name}$`) });
    const at = await top(b);
    await b.click();
    await page.waitForTimeout(300);
    expect(await top(b), `after ${name}`).toBe(at);
    expect(await canvas.evaluate((el) => Math.round(el.getBoundingClientRect().height)), `after ${name}`).toBe(tall);
    const other = main.locator('.all-round-tools button', { hasText: name === 'Feel' ? /^Fit map$/ : /^Feel$/ });
    if ((await b.getAttribute('aria-pressed')) === 'true') await expect(other, `while ${name} is open`).toHaveCount(0);
  }
});
