import { describe, expect, it } from 'vitest';
import { sewDesign } from '../../drapeSweep';
import { EXAMPLE_BODY } from '../../measurements';
import { INITIAL } from '../../savedWork';

// A circle maxi's side seam met again after it is smoothed (smoothSideSeams in seamPasses.ts): on a body 5 mm longer from
// shoulder to waist than the example's, the boned gown's seam stood 2.1 cm open at the thigh and All round showed its
// drawing (How it works film 4, Dec 31).
describe('side seams meet after smoothing', () => {
  it('keeps the boned circle maxi turning on a longer front', () => {
    const dress = {
      garment: 'dress', fit: 'fitted', waistSeam: 'natural',
      bodice: { garment: 'bodice', fit: 'fitted', neckline: 'cami', length: 'waist', darts: 'bust_waist', sleeve: 'none', closure: 'back_zip', collar: 'none', structure: 'boned' },
      skirt: { ...INITIAL.choices, fit: 'fitted', silhouette: 'circle', length: 'maxi' },
    };
    const r = sewDesign({ garment: 'dress', saved: { dress } as never, fibre: 'silk' }, { ...EXAMPLE_BODY, front_hps_to_waist: 45 });
    expect(r.error).toBeUndefined();
    expect(r.quality?.problems?.filter((p) => p.check === 'seam') ?? []).toEqual([]);
  }, 120_000);
});
