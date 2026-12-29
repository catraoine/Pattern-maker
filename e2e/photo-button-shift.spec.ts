import { readFileSync } from 'node:fs';
import { expect, openPhoto, startWithExample, test } from './fixtures';

// A button-front shift (seam test set, Dec 23; Cat: apply): the live reader read a denim shirt dress right, no waist seam,
// cut as a shift and buttoned down the front, and the app drew it with a waist seam because only a back zip could be cut
// in one. Now it is drafted as a shift that buttons to the hem. The reading is the live reader's for that photo, stubbed,
// so no photo is sent anywhere.

const PHOTO = readFileSync(process.env.SEAM_PHOTO ?? new URL('../evals/photo/photos/04-a-line.jpg', import.meta.url));

const reading = {"garment": "dress", "pieces": [{"garment": "dress", "x": 0.47, "y": 0.46}], "silhouette": {"value": "straight", "confidence": "medium"}, "length": {"value": "above_knee", "confidence": "medium"}, "fit": {"value": "relaxed", "confidence": "high"}, "shape": {"hemAt": 0.42, "hemFullness": 1.1, "flareAt": null, "confidence": "medium"}, "extras": {"volume": "none", "asymHem": "none", "pockets": false, "elasticWaist": false, "slit": "none"}, "top": {"fit": {"value": "relaxed", "confidence": "high"}, "neckline": "v", "sleeve": "elbow", "sleeveShape": "straight", "length": "waist", "seams": "none", "opening": "front_buttons", "collar": "shirt", "sleeveCut": "drop", "cuff": "none", "dressCut": "shift", "peplum": "none", "boned": false, "knit": false, "waistSeam": false, "waistSeamAt": "none", "belt": "none"}, "trousers": null, "outer": null, "fabric": {"type": "denim", "colour": "other", "print": "none", "sheer": false}, "worn": true, "measures": {"neckDepthCm": 12, "sleeveEndsAt": 0.45, "topHemAt": null, "trouserHemAt": null, "outerHemAt": null, "breakCm": null, "buttons": 8, "buttonGapCm": 9, "shoulderOutCm": 3, "bustRoom": 1.2, "outerHemFullness": null, "kneeRoom": null, "legHemRoom": null, "yokeAtCm": null, "buttonSizeCm": 1.1, "collarPointCm": null, "lapelWidthCm": null, "notchCm": null}, "unsure": null, "missing": [], "details": ""};

test('a button-front shift from a photo is drafted in one, buttoned to the hem', async ({ page }, info) => {
  await startWithExample(page);
  await page.route('**/.netlify/functions/analyze-photo', (route) => route.fulfill({ json: { ok: true, reading } }));
  const main = page.getByRole('main');
  const dir = process.env.STILLS;
  await openPhoto(page);
  await main.locator('input[type=file]').first().setInputFiles({ name: 'dress.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
  await expect(main.getByRole('heading', { name: /button-front shift dress/i })).toBeVisible();
  await expect(main.getByRole('heading', { name: /shirt collar/i })).toBeVisible();
  await expect(main.getByText(/We draft this one with a seam/)).toHaveCount(0);
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-1-photo.png`, fullPage: true });
  await main.getByRole('button', { name: /^Next: where it ends|^Draft my dress/ }).first().click();
  if (await main.getByRole('heading', { name: 'Where should it end on you?' }).isVisible().catch(() => false)) await main.getByRole('button', { name: /Draft my dress|Next/ }).first().click();
  await expect(main.getByRole('heading', { name: 'Style your dress' })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pattern-maker:skirt') ?? '{}'));
  expect(saved.dress?.skirt?.noSeam).toBe('shift');
  expect(saved.dress?.bodice?.closure).toBe('front_buttons');
  expect(saved.dress?.skirt?.shiftButtons).toBe(true);
  if (dir) await page.screenshot({ path: `${dir}/${info.project.name}-2-style.png`, fullPage: true });
});
