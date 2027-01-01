import { describe, expect, it } from 'vitest';
import { drapeDesign } from '../drapeSweep';
import { COLLECTION, lookPatch } from '../collection';
import { EXAMPLE_BODY, EXAMPLE_VALUES } from '../measurements';
import { GARMENT_DRAFTING } from '../garmentDrafts';
import { INITIAL, type Saved } from '../savedWork';
import { roundTrousers } from '../engine/allRound';
import { makeSpace } from '../engine/drape/space';
import { placeOnForm } from './allRoundShape';
import { legPoint } from './formLegs';
import { FORM_FLOOR } from './ContourForm';
import { sewnLegHem } from './allRoundLegs';
import { setKnob } from '../engine/drape/knob';

// Bug hunt, Dec 31: the Chocolate Barrel Trouser in All round showed two cream patches just above its hem, on the inside
// of each leg, on every body. The form's legs were drawn from the pattern's hem down, but the sewn legs hang lower than
// that and further out from the centre than the form's legs, so the form's inner leg stood out through the cloth.
describe('the form under sewn trousers in All round', () => {
  const m = { ...EXAMPLE_VALUES, ...EXAMPLE_BODY } as never;
  const look = COLLECTION.find((l) => l.id === 'chocolate-barrel')!;
  const saved = lookPatch(look, m);
  // Sewn as it was when the patches showed, the legs left hanging long (trouserPull.ts now draws them in to their cut
  // length, so the form starts at the pattern's hem again; the long hang is where this guard matters).
  setKnob('__noLegLength', 1);
  const d = drapeDesign({ garment: 'trousers', saved: saved as Partial<Saved>, fibre: 'cotton' }, m);
  setKnob('__noLegLength', undefined);
  const drafts = GARMENT_DRAFTING.trousers.draft(m, { saved: { ...INITIAL, ...saved } as Saved, form: 'womenswear', fabric: { fibre: 'cotton' } }, undefined);
  const round = roundTrousers(drafts.trousers!, m);
  // As All round places the sewn cloth on the form (AllRound.tsx toFormOf).
  const sp = makeSpace(placeOnForm(round, m), m, { widen: false });
  const toForm = (x: number, c: number, z: number): [number, number, number] => {
    const y = sp.yOf(c);
    const s = sp.scale(y);
    return [x / s, y, z / s];
  };
  const patternHem = placeOnForm(round, m)(round.legs!.lengthCm);
  // The right leg's sewn cloth (the sim sews the right half), as drawn on the form.
  const leg: [number, number, number][] = [];
  for (const p of d.panels) if (!p.hidden && /peplum/.test(p.role)) for (let i = 0; i < p.uv.length / 2; i++) {
    const k = (p.base + i) * 3;
    const q = toForm(d.pos[k], d.pos[k + 1], d.pos[k + 2]);
    if (q[0] > 0) leg.push(q);
  }
  /** How far the form's leg, drawn from `top` down, stands out through the sewn leg's cloth at its worst. */
  const standsOut = (top: number) => {
    let worst = 0;
    const low = Math.max(...leg.map((q) => q[1]));
    for (let y = top; y < Math.min(low, FORM_FLOOR); y += 0.02) {
      const ring = leg.filter((q) => Math.abs(q[1] - y) < 0.015);
      if (ring.length < 8) continue;
      const cx = ring.reduce((t, q) => t + q[0], 0) / ring.length;
      const cz = ring.reduce((t, q) => t + q[2], 0) / ring.length;
      const out = new Array(24).fill(0);
      const bin = (x: number, z: number) => Math.floor(((Math.atan2(x - cx, z - cz) + Math.PI) / (2 * Math.PI)) * 24) % 24;
      for (const q of ring) out[bin(q[0], q[2])] = Math.max(out[bin(q[0], q[2])], Math.hypot(q[0] - cx, q[2] - cz));
      for (let j = 0; j < 48; j++) {
        const f = legPoint(1, -Math.PI + (j / 48) * 2 * Math.PI, y, false);
        const b = bin(f[0], f[2]);
        if (out[b]) worst = Math.max(worst, Math.hypot(f[0] - cx, f[2] - cz) - out[b]);
      }
    }
    return worst;
  };

  it('started at the pattern hem, the form leg stood out through the cloth (the fault this guards)', () => {
    expect(standsOut(patternHem)).toBeGreaterThan(0.01);
  });

  it('starts at the sewn hem, below the cloth, so it never stands out through it', () => {
    const top = sewnLegHem(d, toForm, patternHem);
    expect(top).toBeGreaterThan(patternHem);
    expect(top).toBeCloseTo(Math.max(...d.lines.filter((l) => l.kind === 'hem').flatMap((l) => l.ids).map((i) => toForm(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2])[1])), 6);
    expect(standsOut(top)).toBe(0);
  });

  it('keeps the pattern hem when the cloth has no hem line', () => {
    expect(sewnLegHem({ lines: [], pos: d.pos }, toForm, patternHem)).toBe(patternHem);
  });
});
