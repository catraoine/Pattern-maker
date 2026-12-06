import { describe, expect, it } from 'vitest';
import { fallOf } from '../engine/drape/fall';
import { hangInFolds } from './allRoundFolds';

// A half skirt as rings of points round the body's middle, from the waist (c 0) to a hem at c 60: radius `r(c)` round a
// body of radius `body(c)`. One panel, its triangles not needed to hang it.
function skirt(r: (c: number) => number, body: (c: number) => number) {
  const pts: number[] = [];
  const bodyR: number[] = [];
  for (let c = 0.5; c <= 60; c += 1.5) for (let k = 0; k <= 36; k++) {
    const a = (k / 36) * Math.PI;
    pts.push(Math.sin(a) * r(c), c, Math.cos(a) * r(c));
    bodyR.push(body(c));
  }
  const pos = Float64Array.from(pts);
  const d = { panels: [{ role: 'front', base: 0, tris: [], uv: new Array((pts.length / 3) * 2).fill(0), collar: false }] };
  return { d, pos, bodyR: Float32Array.from(bodyR) };
}
const radius = (p: Float64Array, i: number) => Math.hypot(p[i * 3], p[i * 3 + 2]);

describe('a skirt hung in folds in All round', () => {
  it('leaves a skirt lying on the body as it is', () => {
    const { d, pos, bodyR } = skirt(() => 15.3, () => 15);
    expect(hangInFolds(d, bodyR, fallOf(0.012, false), pos)).toBeUndefined();
  });

  it('hangs a flared skirt in below the hip, into folds, and never in under the body', () => {
    const { d, pos, bodyR } = skirt((c) => 12 + c * 0.4, (c) => Math.min(17, 12 + c * 0.25));
    const out = hangInFolds(d, bodyR, fallOf(0.012, false), pos)!.pos;
    expect(out).toBeDefined();
    const n = pos.length / 3;
    const hem: number[] = [];
    for (let i = 0; i < n; i++) {
      expect(radius(out, i)).toBeGreaterThanOrEqual(Math.min(radius(pos, i), bodyR[i] + 0.59));
      expect(out[i * 3 + 1]).toBe(pos[i * 3 + 1]);
      if (pos[i * 3 + 1] > 58) hem.push(radius(out, i));
    }
    // In from the 36 cm the hem was cut at, and in folds: crests and troughs round it.
    expect(Math.max(...hem)).toBeLessThan(36);
    expect(Math.max(...hem) - Math.min(...hem)).toBeGreaterThan(1);
  });

  it('keeps a layer lying over another outside it once both are hung (a tier, a wrap)', () => {
    const under = skirt((c) => 12 + c * 0.4, (c) => Math.min(17, 12 + c * 0.25));
    const over = skirt((c) => 12.4 + c * 0.4, (c) => Math.min(17, 12 + c * 0.25));
    const n = under.pos.length / 3;
    const pos = new Float64Array(n * 6);
    pos.set(under.pos);
    pos.set(over.pos, n * 3);
    const bodyR = new Float32Array(n * 2);
    bodyR.set(under.bodyR);
    bodyR.set(over.bodyR, n);
    const uv = new Array(n * 2).fill(0);
    const d = { panels: [{ role: 'front', base: 0, tris: [], uv, collar: false }, { role: 'front', base: n, tris: [], uv, collar: false }] };
    const out = hangInFolds(d, bodyR, fallOf(0.012, false), pos)!.pos;
    for (let i = 0; i < n; i++) expect(radius(out, n + i)).toBeGreaterThan(radius(out, i));
  });

  it('leaves a tie hanging from the waist as it is', () => {
    const { d, pos, bodyR } = skirt((c) => 12 + c * 0.4, (c) => Math.min(17, 12 + c * 0.25));
    const tie = { ...d, panels: [{ ...d.panels[0], role: 'tie' }] };
    expect(hangInFolds(tie, bodyR, fallOf(0.012, false), pos)).toBeUndefined();
  });

  it('keeps more of a crisp or stiff cloth\'s flare than a silk\'s, in wider folds', () => {
    const silk = fallOf(0.012, false), cotton = fallOf(0.06, false), crisp = fallOf(0.05, true), denim = fallOf(0.35, false);
    expect(silk.keep).toBeLessThan(cotton.keep);
    expect(cotton.keep).toBeLessThan(crisp.keep);
    expect(silk.wave).toBeLessThan(denim.wave);
  });
});
