import { expect, measureMe, openFresh, test } from './fixtures';

// "A friend is measuring me" is a switch inside How to do it, and flipping it rewords the steps for whoever holds the
// tape (Cat, Nov 30: "Can't it be within how to do it?"; EU walk, Dec 1: it showed as a bare tick box).
test('How to do it has a friend switch that rewords the steps', async ({ page }) => {
  await openFresh(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Begin' }).click();
  await measureMe(page);
  await main.getByRole('button', { name: /^How to do it/ }).click();
  const friend = page.getByRole('switch', { name: 'A friend is measuring me' });
  await expect(friend).not.toBeChecked();
  await expect(page.getByText(/^How to measure your /)).toBeVisible();
  await friend.click();
  await expect(friend).toBeChecked();
  await expect(page.getByText(/^How to measure their /)).toBeVisible();
});
