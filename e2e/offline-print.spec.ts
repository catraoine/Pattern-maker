import { expect, startWithExample, test } from './fixtures';

// Offline in the first seconds after opening the app, before the Print screen's file had arrived in the background, a
// tap on Print reloaded the page for a "new release" and the browser showed its own offline page in place of the app
// (bug hunt journey 12, Dec 18). Now the app stays on screen and reloads once the connection is back.
test('offline, Print waits for the connection instead of losing the app', async ({ page, context, consoleErrors }, info) => {
  test.skip(info.project.name !== 'phone', 'one screen size is enough');
  consoleErrors.allow(/Failed to fetch dynamically imported module|ERR_INTERNET_DISCONNECTED|Failed to load resource/);
  // The Print screen's file can't be had, as on a phone that lost its signal before it arrived.
  const printFile = /\/src\/screens\/ExportScreen\.tsx/;
  await page.route(printFile, (r) => r.abort('internetdisconnected'));
  await startWithExample(page);
  const nav = page.getByRole('navigation');
  await context.setOffline(true);
  await nav.getByRole('button', { name: 'Print' }).click();
  await page.waitForTimeout(2000);
  expect(page.url()).not.toMatch(/^chrome-error:/);
  await expect(nav.getByRole('button', { name: 'Style' })).toBeVisible();
  // Back online: the page reloads by itself and Print opens.
  await page.unroute(printFile);
  await context.setOffline(false);
  await expect(page.getByRole('main').getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ })).toBeEnabled({ timeout: 60_000 });
});
