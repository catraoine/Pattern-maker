import { describe, expect, it } from 'vitest';
import { drapeDesign } from '../../drapeSweep';
import { setKnob } from './knob';

// A halter's strap stood up behind the neck as a flap on every halter (open findings ED5): laid round the neck now, and
// the quality check catches it if it stands off again.
const halter = (fit: string, silhouette: string, length: string, fibre: string) => ({ garment: 'dress' as const, saved: { dress: { garment: 'dress', fit, bodice: { garment: 'bodice', fit, neckline: 'halter', length: 'waist', darts: 'bust_waist', sleeve: 'none', sleeveShape: 'straight' }, skirt: { fit, silhouette, length }, waistSeam: 'natural' } } as never, fibre: fibre as never });

describe('a halter strap', () => {
  it('lies round the neck, in silk and in cotton', () => {
    for (const d of [halter('fitted', 'trumpet', 'maxi', 'silk'), halter('regular', 'a_line', 'knee', 'cotton')]) expect(drapeDesign(d).quality?.problems ?? []).toEqual([]);
  });
  it('is caught by the quality check when it stands off the neck', () => {
    setKnob('__noHalterLay', 1);
    try {
      const problems = drapeDesign(halter('fitted', 'trumpet', 'maxi', 'silk')).quality?.problems ?? [];
      expect(problems.map((p) => p.check)).toContain('strap');
    } finally {
      setKnob('__noHalterLay', undefined);
    }
  });
});
