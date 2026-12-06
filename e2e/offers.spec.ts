import { expect, goCut, goPrint, openFold, openReview, startWithExample, test, showAllTools, openExtras } from './fixtures';

// Paid extras that aren't open yet show as email sign-ups. The signup function isn't served by Vite,
// so it's stubbed here and the test checks what the app sends.
test('offers: sign up for printing by post and a founding place', async ({ page }, info) => {
  const sent: Record<string, unknown>[] = [];
  await page.route('**/.netlify/functions/signup', async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true } });
  });
  await startWithExample(page);
  const main = page.getByRole('main');

  await goPrint(page);
  await openExtras(page);
  const printed = main.getByRole('region', { name: 'Have it printed and posted' });
  await expect(printed).toContainText('$12');
  await printed.screenshot({ path: info.outputPath('printed.png') });
  // The extras share one email box with a tick for each (declutter, Cat's E, Nov 21): nothing ticked, nothing sent.
  const hear = main.getByRole('region', { name: 'Hear when these open' });
  await expect(hear.getByRole('button', { name: 'Tell me' })).toBeDisabled();
  await hear.getByRole('checkbox', { name: 'Have it printed and posted' }).check();
  await hear.getByRole('textbox', { name: 'Your email' }).fill('ada@example.com');
  await hear.getByRole('button', { name: 'Tell me' }).click();
  await expect(hear).toContainText("We'll email you when printing by post opens");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ kind: 'interest', offer: 'printed', email: 'ada@example.com', website: '' });

  // Back climbs from Cut it to Print, then to Style; on a phone, Keep is on its Review page.
  await page.goBack();
  await expect(main.getByRole('button', { name: /^Next: Cut and sew/ })).toBeVisible();
  await page.goBack();
  await openReview(page);
  await main.getByRole('button', { name: 'Save this pattern' }).click();
  await main.getByRole('button', { name: 'Saved patterns' }).click();
  const founding = await openFold(page, 'Membership');
  await expect(founding).toContainText('Be one of the first 250');
  await founding.screenshot({ path: info.outputPath('founding.png') });
  await founding.getByRole('textbox', { name: 'Your email' }).fill('ada@example.com');
  await founding.getByRole('button', { name: 'Save my place' }).click();
  await expect(founding).toContainText('Your place is saved');
  expect(sent[1]).toMatchObject({ kind: 'interest', offer: 'founding' });

  await openFold(page, 'Coming soon');
  await expect(main.getByRole('heading', { name: 'Sew a garment with us' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('account.png'), fullPage: true });
});

test('offers: hold a deadstock length, cut too, and ask for cutting', async ({ page }, info) => {
  const sent: Record<string, unknown>[] = [];
  await page.route('**/.netlify/functions/signup', async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true } });
  });
  await startWithExample(page);
  const main = page.getByRole('main');
  await goPrint(page);
  await openExtras(page);

  // D3: a cloth that suits the style, and the length from the cutting layout.
  const deadstock = main.getByRole('region', { name: 'Deadstock cloth for this pattern' });
  await expect(deadstock).toContainText('Suits this style');
  await expect(deadstock).toContainText(/\d\.\d m at \d+ cm wide/);
  await deadstock.screenshot({ path: info.outputPath('deadstock.png') });
  await deadstock.getByRole('checkbox', { name: /Cut it for me too/ }).check();
  // Sent from the one email box under the extras (declutter, Cat's E, Nov 21), with the card's own tick.
  const hear = main.getByRole('region', { name: 'Hear when these open' });
  await hear.getByRole('checkbox', { name: 'Deadstock cloth for this pattern' }).check();
  await hear.getByRole('textbox', { name: 'Your email' }).fill('ada@example.com');
  await hear.getByRole('button', { name: 'Tell me' }).click();
  await expect(hear).toContainText('first deadstock drop');
  expect(sent[0]).toMatchObject({ kind: 'interest', offer: 'deadstock', cut: true });

  // C1: on the dressmaker card (all tools, on Print, one step back from Cut it), for people who already have their fabric.
  await page.goBack();
  const all = await showAllTools(page);
  if (await all.count()) await all.click();
  const cut = main.locator('.offer.inset', { has: page.getByRole('heading', { name: 'Cut for me' }) });
  await expect(cut).toContainText('Post your fabric to the studio');
  await expect(cut).toContainText('posting address go only to the cutting studio');
  await cut.screenshot({ path: info.outputPath('cutforme.png') });
  // A quiet link until tapped, so Send to a dressmaker stays the card's one box (messy buttons sweep, Dec 5).
  await expect(cut.getByRole('textbox', { name: 'Your email' })).toHaveCount(0);
  await cut.getByRole('button', { name: 'Tell me when it opens ›' }).click();
  await cut.getByRole('textbox', { name: 'Your email' }).fill('ada@example.com');
  await cut.getByRole('button', { name: 'Tell me when it opens', exact: true }).click();
  await expect(cut).toContainText('when cutting opens');
  expect(sent[1]).toMatchObject({ kind: 'interest', offer: 'cutforme' });

  // Once the fabric is chosen (on the Fabric tab, the one place for it), the deadstock card steps aside.
  await main.getByRole('button', { name: /^Next: Cut and sew/ }).click();
  await main.getByRole('button', { name: 'Choose fabric' }).click();
  await main.getByRole('radiogroup', { name: 'Fabric for the sketch' }).getByRole('radio', { name: 'Wool' }).click();
  await goCut(page);
  await openExtras(page);
  await expect(deadstock).toHaveCount(0);
});
