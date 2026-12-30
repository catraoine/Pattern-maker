import { readFile } from 'node:fs/promises';
import { test as base, expect, type Download, type Locator, type Page, type TestInfo } from '@playwright/test';

// Shared steps for the click-throughs. Selectors go by roles and the words on screen, so a restyled
// screen keeps passing; when wording changes, the strings to update are gathered at the top here.

/**
 * Every test fails on a console error or an uncaught exception in the page, listed at the end.
 * A test can let a known message through with `consoleErrors.allow(/pattern/)`.
 */
export const test = base.extend<{ consoleErrors: { allow: (re: RegExp) => void }; waitlist: boolean; access: void; shops: void }>({
  // The partner shops' whole catalogues (public/shops/, refreshed from the shops) change from week to week, so the
  // click-throughs see none of them: only the hand-picked shop fabrics. A test that needs a catalogue routes its own.
  shops: [
    async ({ page }, use) => {
      await page.route('**/shops/*.json', (r) => r.fulfill({ json: [] }));
      await use();
    },
    { auto: true },
  ],
  // Until launch a stranger gets the waitlist (Cat's W1, 2026-10-21); the click-throughs run as a tester let in
  // before, unless a test sets `test.use({ waitlist: true })`.
  waitlist: [false, { option: true }],
  access: [
    async ({ page, waitlist }, use) => {
      if (!waitlist) await page.addInitScript(() => localStorage.setItem('maison-trace-access', 'tester'));
      // A pick on Style holds its question open, rather than moving on to the next, so a test can pick and check.
      await page.addInitScript(() => localStorage.setItem('maison-trace-steady', '1'));
      // How styling works has been seen, so Style opens on its questions; e2e/style-intro.spec.ts checks the screen itself.
      await page.addInitScript(() => localStorage.setItem('maison-trace-style-intro', '1'));
      // The closet has opened this visit, so the collection opens straight on its looks; e2e/collection.spec.ts checks the closet itself.
      // In a try: on a blank page (a test leaving the app) storage can't be reached, and that must not count as a fault.
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem('maison-trace-closet-seen', '1');
        } catch {
          /* not the app's page */
        }
      });
      // The Style tab goes straight to Style, past its cover; e2e/chapter-cover.spec.ts checks the cover itself.
      await page.addInitScript(() => localStorage.setItem('maison-trace-no-covers', '1'));
      // The welcome journey after the first Begin counts as seen, so specs that switch covers back on still start at
      // measuring; e2e/welcome-journey.spec.ts walks the journey itself.
      await page.addInitScript(() => localStorage.setItem('maison-trace-welcome-journey', '1'));
      await use();
    },
    { auto: true },
  ],
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed: RegExp[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console.error: ${m.text()}${m.location().url ? ` (${m.location().url})` : ''}`);
      });
      page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
      await use({ allow: (re) => allowed.push(re) });
      expect(errors.filter((e) => !allowed.some((re) => re.test(e))), 'console errors on this path').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Measurements typed in, by the label on screen (sample body A, in cm). Unknown required labels fail loudly. */
export const MEASUREMENTS: Record<string, string> = {
  Height: '165',
  // Its own optional page after the five basics.
  Weight: '62',
  Waist: '76',
  'Full hip': '102',
  'Low waist': '88',
  'Waist to hip': '20.5',
  'Waist to knee': '58',
  'Waist to floor': '104',
  'Crotch depth': '27',
  'Crotch length': '70',
  'Full bust': '92',
  Underbust: '76',
  'Torso loop': '152',
  // The menswear form's bust.
  Chest: '100',
  'High bust': '86',
  Neck: '35',
  'Shoulder width': '38',
  'Shoulder length': '12',
  'Across back': '35',
  'Across front': '32',
  'Back length': '41',
  'Front length': '44',
  'Bust depth': '26',
  'Bust point to bust point': '18',
  Armhole: '40',
  'Arm length': '59',
  'Upper arm': '29',
  Wrist: '16',
  // "For a closer fit", asked with the arms when adding them: a level body, slopes in line with the lengths.
  'Front shoulder slope': '43',
  'Back shoulder slope': '45',
  'Front waist to hip': '20.5',
  'Back waist to hip': '20.5',
};

/** Garments by a short name. */
export type GarmentName = 'Skirt' | 'Trousers' | 'Bodice' | 'Dress' | 'Tee' | 'Jacket' | 'Coat';
/** What the rest of the app calls each one: "Style your T-shirt", "T-shirt" on the list of what to make. */
const NOUN: Record<GarmentName, string> = { Skirt: 'skirt', Trousers: 'trousers', Bodice: 'top', Dress: 'dress', Tee: 'T-shirt', Jacket: 'jacket', Coat: 'coat' };
export const lower = (g: GarmentName) => NOUN[g];
/** The garment's name on "What would you like to make?". */
export const pickName = (g: GarmentName) => NOUN[g][0].toUpperCase() + NOUN[g].slice(1);

const main = (page: Page) => page.getByRole('main');
const heading = (page: Page, name: string | RegExp) => main(page).getByRole('heading', { level: 1, name });

/** The label text of an input, without the "(optional)" note. */
async function labelOf(input: Locator) {
  const text = await input.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent ?? el.getAttribute('aria-label') ?? '');
  return text.replace(/\(optional\)/i, '').trim();
}

/** Skip the opening animation (any key does), and wait until the app underneath takes taps. */
export async function skipLoading(page: Page) {
  const loading = page.getByRole('status', { name: /^Loading/ });
  if (await loading.isVisible().catch(() => false)) await page.keyboard.press('Escape');
  await expect(loading).toHaveCount(0);
}

/** A first visit: `?fresh` clears anything this browser saved. */
export async function openFresh(page: Page) {
  await page.goto('/?fresh');
  await skipLoading(page);
  await expect(heading(page, /design your piece/i)).toBeVisible();
}

/** Turns the person open on this device (after startWithExample, the example body) into a man on the menswear form, with
 *  `values` (EXAMPLE_MAN), and opens the menswear form on this device as the ?menswear=on link does. The app is opened
 *  again after, on whatever it was showing. */
export async function asMan(page: Page, values: Record<string, number>) {
  await page.evaluate((values) => {
    localStorage.setItem('maison-trace-menswear', 'on');
    const a = JSON.parse(localStorage.getItem('pattern-maker:account') ?? '{}');
    const people = (a.people ?? []) as { id: string; form?: string; values?: unknown }[];
    for (const p of people) if (p.id === (a.active ?? people[0]?.id)) Object.assign(p, { form: 'menswear', values });
    localStorage.setItem('pattern-maker:account', JSON.stringify(a));
  }, values);
  await page.reload();
  await skipLoading(page);
  const carry = main(page).getByRole('button', { name: /^Carry on with your/ });
  if (await carry.isVisible().catch(() => false)) await carry.click({ timeout: 5_000 }).catch(() => {});
}

/** Begin, then the quiet Skip link under the first measuring page's buttons. */
export async function skipToExample(page: Page) {
  await main(page).getByRole('button', { name: 'Begin' }).click();
  // With menswear open on this device, Begin asks what you are sewing first (Cat's E Big type, Dec 5); the example body
  // is a woman's, so Womenswear. Without this the nightly menswear screen check waited at the question until it timed out.
  const example = main(page).getByRole('button', { name: 'Or look around first with an example body' });
  const womens = main(page).getByRole('region', { name: 'What are you sewing?' }).getByRole('button', { name: /^Womenswear/ });
  await expect(example.or(womens)).toBeVisible();
  if (await womens.isVisible()) await womens.click();
  await example.click();
}

/** "Me" on the first measuring page, with the form to draft on beside it (Cat's F1 Form Joins In): womenswear unless given. */
export async function measureMe(page: Page, form: 'Womenswear' | 'Menswear' = 'Womenswear') {
  // Begin goes straight to the waist (Cat, Nov 15); the quiet line over it says who and which form, and Change
  // opens the window that switches them.
  const line = main(page).locator('.who-line');
  await expect(line).toContainText('Measuring you for');
  // "womenswear" holds "menswear", so the form is matched as a whole word.
  const said = new RegExp(`\\b${form.toLowerCase()}`);
  if (!said.test((await line.textContent()) ?? '')) {
    await line.getByRole('button', { name: 'Change' }).click();
    const win = page.getByRole('dialog', { name: 'Who it is for' });
    const pick = win.getByRole('radiogroup', { name: 'Which form to draft on?' }).getByRole('radio', { name: new RegExp(`^${form}`) });
    await pick.click();
    await expect(pick).toHaveAttribute('aria-checked', 'true');
    await win.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(win).toHaveCount(0);
  }
  await expect(line).toContainText(said);
}

/** The one-measurement-per-page flow: fill each page until the button that ends it. */
/** `onPage`, if given, looks at each measuring page before its box is filled (the fold check, FH walk). */
export async function fillStepPages(page: Page, onPage?: (label: string) => Promise<void>): Promise<number> {
  let last = '';
  let filled = 0;
  for (let n = 0; n < 40; n++) {
    const input = main(page).getByRole('textbox');
    const checked = heading(page, 'Do these look right?');
    await expect.poll(async () => ((await input.count()) === 1 ? labelOf(input) : (await checked.count()) ? '' : last), { message: 'the next measurement page opens' }).not.toBe(last);
    // The optional weight page's Next lands on the check page, which has no box.
    if (last && (await checked.count())) return filled;
    const label = await labelOf(input);
    if (onPage) await onPage(label);
    const value = MEASUREMENTS[label];
    expect(value, `a test value for "${label}" (add it to MEASUREMENTS in e2e/fixtures.ts)`).toBeDefined();
    // No placeholder text in the boxes (the owner's rule): the label says what goes in.
    await expect(input).not.toHaveAttribute('placeholder');
    await input.fill(value);
    filled++;
    const next = main(page).getByRole('button', { name: /^(Next|Done|Save)\b/ });
    const name = (await next.textContent())?.trim() ?? '';
    await next.click();
    if (!/^Next$/.test(name)) return filled;
    last = label;
  }
  throw new Error('Too many measurement pages');
}

/** "What would you like to make?": tap a garment, which carries on to the first measurement it still needs, or to styling it. */
export async function pickToMake(page: Page, g: GarmentName) {
  await expect(heading(page, 'What would you like to make?')).toBeVisible();
  await main(page).getByRole('group', { name: 'What would you like to make?' }).getByRole('button', { name: new RegExp(`^${pickName(g)}\\b`) }).click();
  // The tap is the choice: no button underneath.
  await expect(heading(page, 'What would you like to make?')).toHaveCount(0);
}

/** Wait for the style screen of a garment. */
export async function expectStyle(page: Page, g: GarmentName) {
  await expect(heading(page, `Style your ${lower(g)}`)).toBeVisible();
}

/** Wait for the style screen of a collection look, made and not yet changed: its title is the look's name. */
export async function expectLook(page: Page, name: string) {
  await changeLook(page);
  await expect(heading(page, `Style ${name}`)).toBeVisible();
}

/** A look just made opens on itself, ready to print (Cat, Nov 14); Change a detail goes on to its questions. */
export async function changeLook(page: Page) {
  await main(page).getByRole('button', { name: 'Change a detail' }).click();
}

/** The garment drop-down on the Style title: pick another, measuring for it first when it needs more. */
export async function switchGarment(page: Page, g: GarmentName) {
  // The title's drop-down starts a new garment from the list with pictures (Cat's four lines, Nov 12).
  await chooseDrop(page, 'Garment', 'A new garment');
  await pickToMake(page, g);
  const style = heading(page, `Style your ${lower(g)}`);
  const measuring = main(page).getByRole('textbox');
  await expect(style.or(measuring).first()).toBeVisible();
  if (!(await style.isVisible())) await fillStepPages(page);
  await expectStyle(page, g);
}

/** Open a drop-down by its name (Garment, Paper, Fabric width) and pick from its list. */
export async function chooseDrop(page: Page, name: string, item: string | RegExp) {
  const drop = main(page).getByRole('group', { name, exact: true });
  await drop.getByRole('button', { expanded: false }).click();
  await drop.getByRole('menuitemradio', { name: item }).click();
  await expect(drop.getByRole('menu')).toHaveCount(0);
}

/** On a style screen, "Add them" (e.g. the arms, for sleeves): the Measure list, then each measurement for a
 * closer fit on its own page, back to the list, and on to styling again. */
/**
 * The list of steps on a style screen. On a phone and a tablet the step bars are gone (Cat's P1, 2026-10-31) and the
 * list opens from "Step 1 of 5", closing again once a step is picked: this opens it when it is shut.
 */
export async function stepTabs(page: Page) {
  const tabs = main(page).getByRole('tablist', { name: 'Style choices' });
  const opener = main(page).locator('button.chapter-step');
  // Style may still be opening (Carry on now goes straight there, with no opening to wait through): give the list or
  // its opener a moment before deciding which is shown. Some screens (Review) show neither, so not finding one is fine.
  await tabs.or(opener).first().waitFor({ timeout: 5000 }).catch(() => {});
  if (!(await tabs.isVisible()) && (await opener.isVisible())) await opener.click();
  return tabs;
}

/** Open a step (or the Pro tab) by its name, through the list of steps. */
export async function goTab(page: Page, name: string) {
  const tabs = await stepTabs(page);
  const own = tabs.getByRole('tab', { name, exact: true });
  // On a phone the list holds the questions, not the steps (Cat's K, Nov 8): a step opens at its first question.
  if (await own.count()) await own.click();
  else await tabs.locator(`[role="tab"][data-step="${name}"]`).first().click();
}

/** The step where the length is asked (Length & hem), where the length hint shows since the declutter (Cat's E,
 *  Nov 21); a garment with no such step asks it on its first, which is already open. */
export async function openLengthStep(page: Page) {
  const tab = main(page).getByRole('tablist', { name: 'Style choices', includeHidden: true }).locator('[role="tab"][data-step="Length & hem"], [role="tab"][aria-label="Length & hem"]');
  if (await tab.count()) await goTab(page, 'Length & hem');
}

export async function addCloserFit(page: Page, g: GarmentName) {
  const add = main(page).getByRole('button', { name: 'Add them' }).first();
  await expect(await stepTabs(page)).toBeVisible();
  // The link sits under the choice that needs them (Sleeves, Length): look through the tabs for it.
  const count = await main(page).getByRole('tablist', { name: 'Style choices', includeHidden: true }).getByRole('tab', { includeHidden: true }).count();
  find: for (let i = 0; i < count; i++) {
    if (await add.isVisible()) break;
    await (await stepTabs(page)).getByRole('tab').nth(i).click();
    for (const head of await main(page).locator('fieldset.fold:not([hidden]) > legend > button.fold-head').all()) {
      if (await add.isVisible()) break find;
      // On a phone each tab is one question already (Cat's K, Nov 8), and the fold heads are hidden.
      if (await head.isVisible()) await head.click();
    }
  }
  await add.click();
  await expect(heading(page, /measurements$/)).toBeVisible();
  await expect(main(page).locator('.measure-head .garment-drop')).toContainText(new RegExp(g === 'Tee' ? 't-shirt' : lower(g), 'i'));
  await main(page).getByRole('button', { name: /^Add .* for a closer fit$/ }).click();
  await fillStepPages(page);
  await main(page).getByRole('button', { name: /^Style your / }).click();
  await expectStyle(page, g);
}

/**
 * On a style screen, open the tab a group of choices is on: its own tab, or the tab it shares (Shape, Neck &
 * sleeves, Length & hem, Details, Looks, Fabric, Pro). Elsewhere, and when the group already shows, it just
 * returns the group.
 */
export async function openGroup(page: Page, name: string) {
  const group = main(page).getByRole('group', { name, exact: true });
  // includeHidden: on a phone the list of steps is shut until stepTabs opens it.
  const tabs = main(page).getByRole('tablist', { name: 'Style choices', includeHidden: true });
  if (!(await group.isVisible()) && (await tabs.count())) {
    const own = tabs.getByRole('tab', { name, exact: true, includeHidden: true });
    if (await own.count()) await goTab(page, name);
    else
      for (let i = 0, n = await tabs.getByRole('tab', { includeHidden: true }).count(); i < n; i++) {
        await (await stepTabs(page)).getByRole('tab').nth(i).click();
        if (await group.isVisible()) break;
      }
  }
  await expect(group).toBeVisible();
  await unfold(group);
  return group;
}

/** On a step with several questions only one is open (Cat's D, 2026-10-24): open this one by its folded line. */
export async function unfold(group: Locator) {
  const head = group.locator(':scope > legend > button.fold-head');
  if ((await head.count()) && (await head.isVisible()) && (await head.getAttribute('aria-expanded')) === 'false') await head.click();
}

/** From a style screen, the garment name's drop-down to one of its four lines (Cat's pick, Nov 12). */
async function fromGarmentDrop(page: Page, item: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await main(page).getByRole('group', { name: 'Garment' }).locator('.drop-button').click();
  await main(page).getByRole('menuitemradio', { name: item }).click();
}

/** From a style screen, "The collection ›" in the garment's drop-down (its own link under the name went, Cat, Nov 29). */
export const openCollection = (page: Page) => fromGarmentDrop(page, 'The collection');

/** From a style screen, "Start from a photo" in the garment's drop-down: straight to the photo page. */
export const openPhoto = (page: Page) => fromGarmentDrop(page, 'From a photo');

/** On a phone the bar says "See the choices" until the step's questions have been in view (Cat's N3, 2026-11-06):
 *  tap it, so the bar turns into Next or Review. */
export async function seeChoices(page: Page) {
  const see = main(page).getByRole('button', { name: /^See the choices/ });
  if (!(await see.isVisible())) return;
  // It may already have turned into Next, if the page scrolled the questions into view on its own.
  await see.click({ timeout: 3000 }).catch(() => {});
  await expect(see).toBeHidden();
}

/** "Show all tools": on a style screen it sits under the last tab only, so open that tab first. On Print the tools are
 *  More for this pattern, one fold with a row per tool (Cat picked A, Nov 28): open it and every row, and hand back the
 *  (absent) link so callers have nothing more to click. */
export async function showAllTools(page: Page) {
  const all = main(page).getByRole('button', { name: 'Show all tools' });
  const fold = main(page).locator('details.more-tools');
  if (await fold.isVisible()) {
    if (!(await fold.evaluate((d) => (d as HTMLDetailsElement).open))) await fold.locator('summary').first().click();
    const rows = fold.locator('details.tool-row');
    await expect(rows.first()).toBeVisible();
    for (const row of await rows.all()) if (!(await row.evaluate((d) => (d as HTMLDetailsElement).open))) await row.locator(':scope > summary').click();
    return all;
  }
  const tabs = main(page).getByRole('tablist', { name: 'Style choices', includeHidden: true });
  if (!(await all.isVisible()) && (await tabs.count())) await (await stepTabs(page)).getByRole('tab').last().click();
  // On a phone the link is on the Review page, after the last step (Cat, 2026-10-31). Cut it has no Review page:
  // the toile fitting there shows with either set of tools.
  if (!(await all.isVisible()) && (await main(page).getByRole('button', { name: /^Review\b/ }).count())) {
    await seeChoices(page);
    await main(page).getByRole('button', { name: /^Review\b/ }).last().click();
  }
  return all;
}

/** "Draw on your form" (or another way to draw): on the skirt and bodice it sits in the Draw list. */
export async function drawTool(page: Page, name = 'Draw on your form') {
  const tool = main(page).getByRole('button', { name, exact: true });
  if (!(await tool.isVisible())) await main(page).locator('.drawmenu > summary').click();
  return tool;
}

/** On Cut it, open "Extras for this pattern", where the offers and the label card are folded. From Print, it goes on to
 *  Cut it first. */
export async function openExtras(page: Page) {
  const next = main(page).getByRole('button', { name: /^Next: Cut and sew/ });
  if (await next.isVisible()) await next.click();
  const extras = main(page).locator('details.extras');
  if (!(await extras.evaluate((d) => (d as HTMLDetailsElement).open))) await extras.locator('summary').click();
  return extras;
}

/**
 * On a style screen, the Review page with the summary, Print, Save and Edit measurements. On a computer
 * (Cat's D1 Drafting Table) the summary is already beside the choices, so there's no page to open.
 */
export async function openReview(page: Page): Promise<boolean> {
  // On a phone, Review is a link at the end of each step and the bar's button on the last (Cat's P1, 2026-10-31).
  await seeChoices(page);
  const review = main(page).getByRole('button', { name: /^Review( all choices)?$/ }).first();
  const print = main(page).getByRole('button', { name: 'Print my pattern' });
  // Style may still be opening (Carry on goes straight there now): wait for it before looking for Review.
  await expect(review.or(print).or(main(page).locator('.q-head')).first()).toBeVisible();
  // On a phone Review is the bar's button at the last question (Cat's K, Nov 8): jump there through the list.
  if (!(await review.or(print).first().isVisible()) && (await main(page).locator('.q-head').isVisible())) {
    await (await stepTabs(page)).getByRole('tab').last().click();
  }
  await expect(review.or(print).first()).toBeVisible();
  if (!(await review.isVisible())) {
    await openNumbers(page);
    return false;
  }
  await review.click();
  await expect(heading(page, /^Review /)).toBeVisible();
  await openNumbers(page);
  return true;
}

/** The summary's pieces, fabric and Save this pattern fold under one line on Review and in the computer's
 *  side panel (look and feel review R1, 2026-10-24): open that fold so the tests can read them. */
async function openNumbers(page: Page) {
  const fold = main(page).locator('details.review-fold').first();
  if (!(await fold.count())) return;
  if (!(await fold.evaluate((d) => (d as HTMLDetailsElement).open))) await fold.locator('> summary').click();
}

/** From a style screen (or its Review page) to Print. */
export async function goPrint(page: Page) {
  const print = main(page).getByRole('button', { name: 'Print my pattern' });
  if (!(await print.isVisible())) await openReview(page);
  await print.click();
}

/** With the chapter pages on (a test that removed maison-trace-no-covers), a Next lands on the next chapter's page
 *  (Cat's 2A, Dec 10): tap its row on. Tests with the pages off pass straight through. */
export async function pastChapterPage(page: Page, row: RegExp) {
  if (await page.evaluate(() => localStorage.getItem('maison-trace-no-covers') === '1')) return;
  const cover = main(page).locator('.chapter-cover');
  await expect(cover).toBeVisible();
  await cover.getByRole('button', { name: row }).click();
  await expect(cover).toHaveCount(0);
}

/** From a style screen to Cut it, the Sew tab's first page (Cat, Nov 28): Print, then Next: Cut and sew. Style opened
 *  from Cut it's Choose fabric goes straight back there (Cat, Nov 21). */
export async function goCut(page: Page) {
  const back = main(page).getByRole('button', { name: /^Back to Sew/ }).first();
  if (await back.isVisible()) await back.click();
  else {
    await goPrint(page);
    await pastChapterPage(page, /^Print at home/);
    // Print settled first: on Mac Safari a tap on Next while Print was still drawing its page was lost, and Cut it never
    // came (Dec 9, now that Carry on goes straight to the piece with no opening before it).
    await expect(main(page).getByRole('group', { name: 'Paper' })).toBeVisible({ timeout: 30_000 });
    await main(page).getByRole('button', { name: /^Next: Cut and sew/ }).click();
    await pastChapterPage(page, /^Cut it/);
  }
  // Mac Safari now and then never showed Cut it after a reload (PRs 691, 703, 713, Dec 6), and passed on its re-run;
  // the cloud can't open the run's trace, so a miss says where the page was instead.
  await expect(main(page).getByRole('heading', { level: 1, name: 'Cut it' }))
    .toBeVisible()
    .catch(async (e: Error) => {
      const where = await page.evaluate(() => ({ url: location.href, state: JSON.stringify(history.state), headings: [...document.querySelectorAll('main h1, main h2')].map((h) => h.textContent?.trim()).slice(0, 6) })).catch(() => undefined);
      throw new Error(`${e.message}\nThe page instead: ${JSON.stringify(where)}`);
    });
}

/** Tap a style chip in a named group (Fit, Length, ...), and check it took. */
/** The hem dot on the drawing, which sets the length of a skirt, dress, T-shirt or trousers. */
export const lengthDot = (page: Page) => main(page).getByRole('slider', { name: /^(Skirt|Dress|T-shirt|Trouser) length$/ });

/** Pick a named length with the hem dot's arrow keys, then check the dot reads it. On the dress, T-shirt and trousers
 *  they step between the named lengths; on the skirt they move the hem 2 cm at a time, catching on each named one. */
export async function chooseLength(page: Page, name: string) {
  await stepDotTo(page, name);
  // A named length on a dress, T-shirt or trousers says its length after it ("Mini, 52 cm").
  await expect(lengthDot(page)).toHaveAttribute('aria-valuetext', new RegExp(`^${name}(, [\\d.,¼½¾⅛⅜⅝⅞ ]+ (cm|in))?$`));
}

/** Steps the hem dot up to its shortest, then down until it reads a name. */
async function stepDotTo(page: Page, name: string) {
  const dot = lengthDot(page);
  const raw = () => dot.getAttribute('aria-valuetext');
  // Its name alone: a named length says its length after it.
  const read = async () => (await raw())?.split(', ')[0] ?? null;
  // One press; false once the dot has stopped moving (at the end of its run).
  const step = async (key: string) => {
    const before = await raw();
    await dot.press(key);
    return expect(dot).not.toHaveAttribute('aria-valuetext', before ?? '', { timeout: 1500 }).then(() => true, () => false);
  };
  if ((await read()) === name) return;
  for (let i = 0; i < 60 && (await step('ArrowUp')); i++) if ((await read()) === name) return;
  for (let i = 0; i < 60 && (await read()) !== name && (await step('ArrowDown')); i++);
}

export async function chooseChip(page: Page, group: string, chip: string) {
  // The length is set on the drawing, not with buttons, where the garment has a hem dot (Cat, 2026-10-24).
  if (group === 'Length' && (await lengthDot(page).count())) return chooseLength(page, chip);
  const button = (await openGroup(page, group)).getByRole('button', { name: chip, exact: true });
  // By its corner: tapping the drawing on a tile that is already picked opens it full size instead.
  await button.click({ position: { x: 4, y: 4 } });
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

/** The steady header's back arrow, which steps back through history like the browser's back. */
export const headerBack = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Back', exact: true });

/** The header's "Your account" button, then wait for the account screen. */
export async function openAccount(page: Page) {
  // Through the house in the header's corner: Your account is a row in the Maison (Cat's 2A, Dec 9).
  await page.getByRole('banner').getByRole('button', { name: 'The house' }).click();
  await main(page).getByRole('navigation', { name: 'In the house' }).getByRole('button', { name: /^Your account/ }).click();
  await expect(main(page).getByRole('heading', { name: 'Saved patterns' })).toBeVisible();
}

/** Opens a folded row on the account screen (Saved patterns starts open), by its heading. */
export async function openFold(page: Page, title: string | RegExp) {
  const fold = main(page).getByRole('region', { name: title });
  const details = fold.locator('details').first();
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await fold.locator('summary').first().click();
  return fold;
}

/** A step in the top bar: Measure, Style or Print. */
export const stepButton = (page: Page, name: 'Measure' | 'Style' | 'Print') =>
  page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: new RegExp(`${name}$`) });

/** Download, save it with the test's output, and return its path and bytes. */
export async function download(page: Page, button: Locator, info: TestInfo): Promise<{ download: Download; path: string; bytes: Buffer }> {
  const waiting = page.waitForEvent('download');
  await button.click();
  // On the example body the first print asks first; these tests print it anyway.
  const anyway = page.getByRole('main').getByRole('button', { name: 'Print the example anyway' });
  await anyway.waitFor({ timeout: 1000 }).then(() => anyway.click(), () => undefined);
  const d = await waiting;
  const path = info.outputPath(d.suggestedFilename());
  await d.saveAs(path);
  return { download: d, path, bytes: await readFile(path) };
}

/** From a style screen to Print, then download the A4 PDF and check it's a real one. */
export async function printA4(page: Page, info: TestInfo) {
  await goPrint(page);
  await expect(main(page).getByRole('group', { name: 'Paper' })).toBeVisible();
  await chooseDrop(page, 'Paper', 'A4');
  const button = main(page).getByRole('button', { name: /^Download pattern \(\d+ pages?\)$/ });
  await expect(button).toBeEnabled({ timeout: 45_000 });
  const { download: d, bytes } = await download(page, button, info);
  expect(d.suggestedFilename()).toMatch(/-a4\.pdf$/);
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(20_000);
  return d.suggestedFilename();
}

/** Begin, then Skip at the end of the tape: straight to styling a skirt with the example measurements. */
export async function startWithExample(page: Page) {
  await openFresh(page);
  await skipToExample(page);
  await expectStyle(page, 'Skirt');
}

/** "Every step as a list", folded on Sew it (and under a pattern read from a file): open it to read the steps. */
export async function openSew(page: Page) {
  const fold = main(page).locator('details.sew');
  await expect(fold).toBeVisible();
  if (!(await fold.evaluate((el) => (el as HTMLDetailsElement).open))) await fold.locator('> summary').click();
  await expect(fold).toHaveAttribute('open', '');
}

/** Reloads the page the way a person does. In Firefox the test browser's own reload is reported to the page as a new
 *  visit, not a reload (seen in the nightly Firefox walk, Nov 25), so the app rightly starts at the welcome; the
 *  page's own reload is a true reload there, as the reload button is for a person. Other browsers report their own reload
 *  correctly. */
export async function reloadAsPerson(page: Page) {
  if (page.context().browser()?.browserType().name() !== 'firefox') {
    await page.reload();
    return;
  }
  // The page goes away mid-call, which can end the call with an error; the load after it is what counts.
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => location.reload()).catch(() => {})]);
}
