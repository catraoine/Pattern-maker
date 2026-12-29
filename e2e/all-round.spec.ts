import { GarmentName, chooseChip, expect, goTab, startWithExample, switchGarment, test } from './fixtures';

// All round: the skirt turning on the form. Its checks run but say nothing when they pass (Cat, Nov 11: "can't the user
// just assume that these things are checked because it's a quality app?"); only "Drag to turn" sits under it, until the
// garment is first turned.
test('all round shows the skirt on the form, quietly checked, with only Drag to turn under it', async ({ page }) => {
  // Held still, as for someone who asks for less motion: in the test browser, with no graphics chip, each turning frame
  // took the page's time from the taps, and with two sewings and seven taps this ran past its 90 s on GitHub (Dec 23).
  // Everything it checks is the same turning or still.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
  await expect(main.getByRole('img', { name: /on your form, turning/ })).toBeVisible();
  // While it is sewn and drawn, a loading ring in the middle with no words (Cat, Dec 1); then Drag to turn.
  await expect(main.locator('.all-round-loading').or(main.getByText('Drag to turn', { exact: true }))).toBeVisible();
  await expect(main.getByText(/checked$/)).toHaveCount(0);
  await expect(main.getByText('A shape preview, not a cloth simulation.')).toHaveCount(0);
  // No hem chart under the form: its CF / Left / CB / Right labels were drawn on the canvas, so the figure fills it.

  // A high-low hem is still checked, and nothing is flagged.
  await chooseChip(page, 'Hem', 'High-low');
  await expect(main.getByRole('img', { name: /on your form, turning/ })).toBeVisible();
  await expect(main.getByText(/problem|fix/i)).toHaveCount(0);
});

// Not only skirts: every garment turns on the form, from the neck (or the waist) to the hem. One test for each garment:
// all six in one ran past its 2 minutes on GitHub's slower machines (Cat picked splitting it, Dec 1), and the same checks
// still run on every one.
const READS: GarmentName[] = ['Bodice', 'Dress', 'Tee', 'Jacket', 'Coat', 'Trousers'];
for (const g of READS)
  test(`all round works for the ${g.toLowerCase()}`, async ({ page }) => {
    await startWithExample(page);
    const main = page.getByRole('main');
    await switchGarment(page, g);
    await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
    await expect(main.getByRole('img', { name: /on your form, turning/ })).toBeVisible();
    await expect(main.getByText(/checked$/)).toHaveCount(0);
    await expect(main.getByText(/problem|fix/i)).toHaveCount(0);
  });

// In the maker's fabric (Cat, 2026-10-26): with a print picked, the garment turns in it, the jade python of the
// one-way swatch wrapped round it; with none, it turns in plain calico (Cat's Q2, 2026-10-31).
test('all round shows the garment in the fabric picked', async ({ page }) => {
  // Held still, as the skirt test above: it reached 84 s of its 90 on GitHub for the same reason (Dec 23).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startWithExample(page);
  const main = page.getByRole('main');
  const tealAt = async () =>
    main.locator('canvas.all-round-canvas').evaluate((cv: HTMLCanvasElement) => {
      const g = cv.getContext('2d')!;
      // Across the middle of the skirt: count cloth that is more green-blue than gold.
      const y = Math.round(cv.height * 0.45);
      const d = g.getImageData(0, y, cv.width, 1).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 60 && d[i + 2] > d[i] + 20) n++;
      return n;
    });
  const round = main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true });
  await round.click();
  await page.waitForTimeout(400);
  expect(await tealAt()).toBe(0);
  await goTab(page, 'Fabric');
  await main.locator('.fabric-more > summary').click();
  await main.getByRole('radiogroup', { name: "What's printed on your fabric" }).getByRole('radio', { name: 'One-way' }).click();
  await round.click();
  await expect.poll(tealAt).toBeGreaterThan(40);
});

// Closer look (Cat's C, 2026-11-05): a double tap zooms in on the turning garment so its cloth's weave shows, and
// Whole garment goes back. The bigger look is Enlarge in the window's top-right corner, as on every view (Cat, Nov 29).
test('a double tap looks closer, Whole garment goes back, and All round enlarges', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
  await expect(main.getByRole('button', { name: 'Look closer' })).toHaveCount(0);
  await main.locator('canvas.all-round-canvas').dblclick();
  await main.getByRole('button', { name: 'Whole garment' }).click();
  await expect(main.getByRole('button', { name: 'Whole garment' })).toHaveCount(0);
  const enlarge = page.locator('.preview-corner > .enlarge');
  await enlarge.click();
  await expect(enlarge).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('section.live-big canvas.all-round-canvas')).toBeVisible();
});

// The fit map (Cat's D, 2026-11-07): once the garment is sewn, its button colours it by the room it leaves the body,
// with a key, and Fabric puts the cloth back.
test('the fit map shows the room the garment leaves, and a second tap puts the cloth back', async ({ page }) => {
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
  await expect(main.locator('canvas.all-round-canvas')).toHaveAttribute('data-sewn', 'ready', { timeout: 90_000 });
  await main.getByRole('button', { name: 'Fit map', exact: true }).click();
  await expect(main.getByRole('note').filter({ hasText: 'The room your pattern leaves around you' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Fit map', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await main.getByRole('button', { name: 'Fit map', exact: true }).click();
  await expect(main.getByRole('button', { name: 'Fit map', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(main.locator('.all-round-key')).toHaveCount(0);
});

// A finger's double tap looks closer, with the fit map on too: the first tap re-rendered the window, which forgot it,
// so the second tap a fifth of a second later did nothing on a phone (ER walk, Nov 29).
test('a finger double tap on the turning garment looks closer', async ({ page }) => {
  test.skip(!test.info().project.use.hasTouch, 'a touch screen only');
  await startWithExample(page);
  const main = page.getByRole('main');
  await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
  await page.locator('canvas.all-round-canvas[data-sewn="ready"]').waitFor({ state: 'attached', timeout: 120_000 });
  await main.getByRole('button', { name: 'Fit map', exact: true }).click();
  await page.waitForTimeout(1500);
  const b = (await main.locator('canvas.all-round-canvas').boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height * 0.4;
  // Both taps are sent from inside the page, 80 ms apart, so the gap is the finger's and not the test runner's: two
  // separate taps from the runner could land over 350 ms apart on a slow CI machine, past what counts as a double tap.
  // They still go through the canvas's own pointer handlers, with the window re-rendering between them.
  await page.evaluate(
    ([cx, cy]) =>
      new Promise<void>((done) => {
        const cv = document.querySelector<HTMLCanvasElement>('canvas.all-round-canvas')!;
        // A pointer made in the page has no real finger behind it, so capturing it throws; the canvas takes it as it is.
        for (const name of ['setPointerCapture', 'releasePointerCapture'] as const) {
          const real = cv[name].bind(cv);
          cv[name] = (id: number) => {
            try {
              real(id);
            } catch {
              /* no real pointer to capture */
            }
          };
        }
        // A real finger's events carry the time the glass was touched. A made one carries the time it was sent, which on a
        // busy test machine drawing the fit map can be long after the 80 ms wait was due (release EU CI, Dec 1), so each
        // carries the finger's own time: the second tap 80 ms after the first, however late it is sent.
        const t0 = performance.now();
        const tap = (at: number) => {
          for (const [type, dt] of [['pointerdown', 0], ['pointerup', 40]] as const) {
            const ev = new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: cy, bubbles: true });
            Object.defineProperty(ev, 'timeStamp', { value: at + dt });
            cv.dispatchEvent(ev);
          }
        };
        tap(t0);
        setTimeout(() => {
          tap(t0 + 80);
          done();
        }, 80);
      }),
    [x, y],
  );
  await expect(main.getByRole('button', { name: 'Whole garment', exact: true })).toBeVisible();
});
