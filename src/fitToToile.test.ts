import { describe, expect, it } from 'vitest';
import { emptyFit, type FitFeedback } from './fit';
import { measureFirst, toileMatches } from './fitToToile';
import { DEFAULT_BODICE, DEFAULT_TEE_CHOICES, type DressChoices } from './garments';
import type { Choices } from './savedWork';

const skirt: Choices = { fit: 'regular', silhouette: 'a_line', length: 'knee' };
const seamed: DressChoices = { garment: 'dress', fit: 'regular', bodice: DEFAULT_BODICE, skirt };
const shift: DressChoices = { ...seamed, skirt: { ...skirt, noSeam: 'shift' } as Choices };
const answers = (areas: FitFeedback['areas'], verdict: FitFeedback['verdict'] = 'tweaks'): FitFeedback => ({ ...emptyFit(), verdict, areas });
const ids = (fit: FitFeedback, c: Parameters<typeof toileMatches>[1], target: Parameters<typeof toileMatches>[2]) => toileMatches(fit, c, target, true).map((m) => m.id);

// What each answer after sewing ticks on the toile fix page, as the Fit department settled it (Dec 18).
describe('answers after sewing, on the toile fix page', () => {
  it('ticks the skirt waist and hip for a skirt, and nothing for length or hem width', () => {
    expect(ids(answers({ waist: -1, hip: 1, length: 1, flare: -1 }), skirt, 'skirt')).toEqual(['skirt-waist-tight', 'skirt-hip-loose']);
  });
  it('ticks both waists on a dress with a waist seam, the bodice alone on a shift', () => {
    expect(ids(answers({ waist: -1 }), seamed, 'dress').sort()).toEqual(['bodice-waist-tight', 'skirt-waist-tight']);
    expect(ids(answers({ waist: -1 }), shift, 'dress')).toEqual(['bodice-waist-tight']);
  });
  it('ticks the tight armhole, and leaves a loose one for the person to read and pick', () => {
    expect(ids(answers({ armholes: -1 }), DEFAULT_BODICE, 'bodice')).toEqual(['bodice-armhole-tight']);
    expect(ids(answers({ armholes: 1 }), DEFAULT_BODICE, 'bodice')).toEqual([]);
  });
  it("never ticks the skirt's hip for a T-shirt's hem", () => {
    expect(ids(answers({ hip: -1 }), DEFAULT_TEE_CHOICES, 'tee')).toEqual([]);
  });
  it('ticks a gaping neckline and a long back, and nothing for a high neckline, a short back or the shoulders', () => {
    expect(ids(answers({ neckline: 1, back: 1 }), DEFAULT_BODICE, 'bodice')).toEqual(['bodice-neck-gape', 'bodice-back-long']);
    expect(ids(answers({ neckline: -1, back: -1, shoulders: 1 }), DEFAULT_BODICE, 'bodice')).toEqual([]);
  });
  it('fills in no amounts and no side', () => {
    expect(toileMatches(answers({ bust: -1 }), DEFAULT_BODICE, 'bodice', true)).toEqual([{ id: 'bodice-bust-tight', side: null }]);
  });
});

describe('pointing to the measurements first', () => {
  it('for "Doesn\'t fit", or three places off the same way', () => {
    expect(measureFirst(answers({}, 'off'))).toBe(true);
    expect(measureFirst(answers({ waist: -1, hip: -1, bust: -1 }))).toBe(true);
    expect(measureFirst(answers({ waist: -1, hip: -1, bust: 1 }))).toBe(false);
  });
});
