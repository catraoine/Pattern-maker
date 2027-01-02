import { describe, expect, it } from 'vitest';
import { COLLECTION, lookPatch } from '../collection';
import { EXAMPLE_BODY, EXAMPLE_VALUES } from '../measurements';
import { GARMENT_DRAFTING } from '../garmentDrafts';
import { INITIAL, type Saved } from '../savedWork';
import { layout, textCorners } from './export';
import { insidePolygon } from './marks';
import { DART_TAB_WORDS } from './dartTab';
import type { Piece } from './piece';

// Tools walk TW23, Dec 29: the Blush Shift's French dart tab, past the side seam, read as a fault on the Pattern view.
describe("the words beside a dart's tab", () => {
  const m = { ...EXAMPLE_VALUES, ...EXAMPLE_BODY } as never;
  const look = COLLECTION.find((l) => l.name === 'Blush Shift')!;
  const drafts = GARMENT_DRAFTING.dress.draft(m, { saved: { ...INITIAL, ...lookPatch(look, m) } as Saved, form: 'womenswear', fabric: { fibre: 'wool' } }, undefined);
  const pieces = (drafts.dress as { pieces: Piece[] }).pieces;
  const words = (sheet: ReturnType<typeof layout>) => sheet.prims.filter((pr) => pr.kind === 'text' && DART_TAB_WORDS.includes(pr.text));
  it('name the tab on the screen, inside the front', () => {
    const sheet = layout(pieces, '', [], undefined, { upright: true });
    const shown = words(sheet);
    expect(shown.map((pr) => pr.kind === 'text' && pr.text)).toEqual(DART_TAB_WORDS);
    const front = sheet.prims.find((pr) => pr.kind === 'poly' && pr.piece === shown[0].piece && pr.style === 'stitch' && pr.closed);
    expect(front?.kind).toBe('poly');
    for (const pr of shown) if (pr.kind === 'text' && front?.kind === 'poly') for (const c of textCorners(pr)) expect(insidePolygon(c, front.pts)).toBe(true);
  });
  it('leave the printed pattern as it is', () => {
    expect(words(layout(pieces, 'Blush Shift', []))).toEqual([]);
  });
  it('are only on a dart with a tab (the back waist dart has none)', () => {
    const sheet = layout(pieces, '', [], undefined, { upright: true });
    expect(new Set(words(sheet).map((pr) => pr.piece)).size).toBe(1);
  });
});
