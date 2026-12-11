import { addCloserFit, chooseChip, expect, fillStepPages, lower, measureMe, openAccount, openFresh, pickToMake, printA4, stepButton, switchGarment, test, type GarmentName } from './fixtures';

// Two chips to change on each garment's style screen: [group legend, chip].
const STYLE_CHANGES: Record<GarmentName, [string, string][]> = {
  // A pencil skirt keeps its zip, so this one stays A-line for the elastic waist.
  Skirt: [
    ['Silhouette', 'A-line'],
    ['Length', 'Midi'],
    ['Pockets', 'In-seam'],
    ['Waist', 'Elastic, pull-on'],
  ],
  Trousers: [
    ['Leg', 'Wide'],
    ['Fit', 'Fitted'],
  ],
  Bodice: [
    ['Neckline', 'V-neck'],
    ['Sleeves', 'Short'],
  ],
  Dress: [
    ['Neckline', 'Scoop'],
    ['Skirt shape', 'Full circle'],
  ],
  Tee: [
    ['Neckline', 'V-neck'],
    ['Sleeves', 'Long'],
  ],
  Jacket: [
    ['Front', 'Double-breasted'],
    ['Collar', 'Stand'],
  ],
  Coat: [
    ['Length', 'Midi'],
    ['Below the hip', 'A-line'],
  ],
};

test('fresh visitor: welcome, measure, style every garment, print the A4 PDF', async ({ page }, info) => {
  test.setTimeout(600_000);
  const t0 = Date.now();
  const mark = (w: string) => console.log(`PROBE ${((Date.now() - t0) / 1000).toFixed(1)}s ${w}`);
  await openFresh(page);
  const main = page.getByRole('main');

  // Welcome: one button, and the tour plays from the dress form.
  await expect(main.getByRole('button', { name: /Try an example/ })).toHaveCount(0);
  await main.getByRole('button', { name: /^Watch how it works/ }).click();
  const tour = page.getByRole('dialog', { name: 'How it works' });
  await expect(tour).toBeVisible();
  await tour.getByRole('button', { name: /Skip tour/ }).click();
  await expect(tour).toHaveCount(0);

  // Begin, then the base measurements one page at a time.
  await main.getByRole('button', { name: 'Begin' }).click();
  await expect(main.getByRole('heading', { name: /Your waist/i })).toBeVisible();

  // Who you're designing for, and the form, sit in one quiet line over the waist; Change opens them. Someone else
  // asks their name before any measurement; this visitor measures herself.
  await main.locator('.who-line').getByRole('button', { name: 'Change' }).click();
  const win = page.getByRole('dialog', { name: 'Who it is for' });
  await win.getByRole('radio', { name: 'Someone else' }).click();
  const who = win.getByRole('textbox', { name: 'Name' });
  await expect(who).toBeVisible();
  await expect(who).not.toHaveAttribute('placeholder');
  await expect(win.getByRole('button', { name: 'Done' })).toBeDisabled();
  await win.getByRole('radio', { name: 'For me' }).click();
  await expect(who).toHaveCount(0);
  await win.getByRole('button', { name: 'Done' }).click();
  await expect(win).toHaveCount(0);
  // Closed by a tap outside, nothing picked in it stays: the pages are still worded for her.
  await main.locator('.who-line').getByRole('button', { name: 'Change' }).click();
  await win.getByRole('radio', { name: 'Someone else' }).click();
  await win.getByRole('textbox', { name: 'Name' }).fill('Ana');
  await page.mouse.click(5, 5);
  await expect(win).toHaveCount(0);
  await expect(main.locator('.who-line')).toContainText('for me');
  await expect(main.getByRole('heading', { name: /Your waist/i })).toBeVisible();

  mark('before measure');
  await measureMe(page);
  await fillStepPages(page);
  mark('measured');

  await expect(main.getByRole('heading', { name: 'Do these look right?' })).toBeVisible();
  await expect(main.getByRole('list')).toContainText('92 cm');
  await main.getByRole('button', { name: 'Choose what to make' }).click();

  // The skirt first: its extra measurements, then straight on to styling it.
  await pickToMake(page, 'Skirt');
  await fillStepPages(page);

  // Then each garment in turn: style it, print it.
  const order: GarmentName[] = ['Skirt', 'Trousers', 'Bodice', 'Dress', 'Tee', 'Jacket', 'Coat'];
  for (const g of order) {
    await test.step(g, async () => {
      mark(`${g} start`);
      if (g !== 'Skirt') {
        await stepButton(page, 'Style').click();
        await switchGarment(page, g);
      }
      await expect(main.getByRole('heading', { name: `Style your ${lower(g)}` })).toBeVisible();
      // The bodice's sleeves wait for the arm measurements, which it doesn't ask for up front.
      if (g === 'Bodice') await addCloserFit(page, g);
      for (const [group, chip] of STYLE_CHANGES[g]) await chooseChip(page, group, chip);
      if (g === 'Skirt') await expect(main.getByText(/^Pulls on over your hips, so there is no zip/)).toBeVisible();
      mark(`${g} styled`);
      await printA4(page, info);
      mark(`${g} printed`);
    });
  }

  // Her name, given in Your account, shows beside Your account in the house (the header's corner is the house, Dec 9).
  await openAccount(page);
  await main.getByRole('button', { name: 'Add your name' }).click();
  const name = main.getByRole('textbox', { name: 'Name', exact: true });
  await expect(name).not.toHaveAttribute('placeholder');
  await name.fill('Ada');
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await expect(main.getByRole('navigation', { name: 'In the house' }).getByRole('button', { name: 'Your account Ada' })).toBeVisible();
});
