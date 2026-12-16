import { afterEach, describe, expect, it } from 'vitest';
import { drapeDesign } from '../../drapeSweep';
import { setKnob } from './knob';

// A double-breasted coat with a stand collar and structured pads swung its overlap back onto its own front, and was
// drawn open (weekly eye check, Dec 16, 2026).
describe('All round: a double-breasted front stays buttoned across', () => {
  afterEach(() => setKnob('__noLap', undefined));

  const coat = { garment: 'coat' as const, saved: { coat: { garment: 'coat', fit: 'fitted', length: 'thigh', shaping: 'princess', front: 'double', collar: 'stand', pockets: 'welt', sleeve: 'tailored', sleeveWidth: 'standard', flare: 'a_line', pads: 'structured', vent: 'none', trim: 'rib', lapel: 'wide', chest: 'none' } } as never, fibre: 'cotton' as const, crisp: true };
  /** How far past the centre line the front's overlap reaches, cm (the front's own side is x above 0). */
  const reach = () => {
    const out = drapeDesign(coat);
    const p = out.panels.find((q) => q.role === 'front')!;
    let min = Infinity;
    for (let i = 0; i < p.uv.length / 2; i++) min = Math.min(min, out.pos[(p.base + i) * 3]);
    return -min;
  };

  it('its overlap lies across the centre, not folded back on its own side', () => {
    expect(reach()).toBeGreaterThan(6);
    setKnob('__noLap', 1);
    expect(reach()).toBeLessThan(2);
  }, 240_000);
});
