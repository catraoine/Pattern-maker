import { describe, expect, it } from 'vitest';
import { draftDress } from './dress';
import { taggedLength } from './geometry';
import { randomBody, rng } from './randomBodies';

// The Blush Shift on a very full cup (CLO, Dec 16): the front hem hung 4.4 cm above the back's until the front was made
// longer through a bigger bust dart.
const shift = (m: Parameters<typeof draftDress>[0], noSeam: 'shift' | 'bias' = 'shift') =>
  draftDress(m, { fit: 'regular', neckline: 'crew', sleeve: 'none', darts: 'bust', bustEase: 5 }, { silhouette: 'straight', length: 'mini', noSeam, flareCm: 4 });
const body = (seed: number, cup: number) => {
  const m = randomBody(rng(seed));
  const high = m.high_bust ?? m.full_bust - 5;
  return { ...m, high_bust: high, full_bust: high + cup };
};
const piece = (d: ReturnType<typeof shift>, name: string) => d.pieces.find((pc) => pc.name === name)!;

describe('a shift on a very full cup', () => {
  it('leaves the dart as it was up to a 12 cm cup', () => {
    for (let s = 1; s <= 8; s++) {
      for (const cup of [2, 6, 10, 12]) {
        const m = body(s, cup);
        const longer = shift({ ...m, front_hps_to_waist: m.front_hps_to_waist + 0.001 });
        // Nothing is added: the dart is the one the cup or the body's own front length asks for.
        expect(shift(m).bodice.bustDart).toBeCloseTo(longer.bodice.bustDart, 1);
      }
    }
  });

  it('grows the dart 1 cm for each cm of cup above 12, and the front with it', () => {
    for (let s = 1; s <= 8; s++) {
      for (const [cup, more] of [[14, 2], [16, 4]]) {
        const d = shift(body(s, cup));
        expect(d.bodice.bustDart).toBeGreaterThanOrEqual(cup / 2 + more - 0.1);
        expect(d.bodice.bustDart).toBeLessThan(cup / 2 + more + 0.6);
        // The side seams still sew together, so all the extra length is over the bust.
        expect(Math.abs(taggedLength(piece(d, 'Dress front').outline, 'side') - taggedLength(piece(d, 'Dress back').outline, 'side'))).toBeLessThan(0.1);
      }
    }
  });

  it('stops growing it past the 5 cm most (cups this full were not draped, so the dart is held, not pushed on)', () => {
    for (let s = 1; s <= 8; s++) {
      for (const cup of [20, 24]) {
        const d = shift(body(s, cup));
        expect(d.bodice.bustDart).toBeGreaterThan(13);
        expect(d.bodice.bustDart).toBeLessThanOrEqual(cup / 2 + 5 + 0.1);
        expect(Math.abs(taggedLength(piece(d, 'Dress front').outline, 'side') - taggedLength(piece(d, 'Dress back').outline, 'side'))).toBeLessThan(0.1);
      }
    }
  });

  it('adds nothing where no bust dart is cut to take it up', () => {
    for (let s = 1; s <= 4; s++) {
      const m = body(s, 16);
      const loose = (b: typeof m) => draftDress(b, { fit: 'oversized', neckline: 'crew', sleeve: 'none', darts: 'bust', bustEase: 5 }, { silhouette: 'straight', length: 'mini', noSeam: 'shift', flareCm: 4 });
      const fold = (d: ReturnType<typeof shift>) => taggedLength(piece(d, 'Dress front').outline, 'fold');
      // A front 2 cm longer on the body is 2 cm longer on the page, and no more.
      expect(fold(loose({ ...m, front_hps_to_waist: m.front_hps_to_waist + 2 })) - fold(loose(m))).toBeCloseTo(2, 0);
      expect(loose(m).bodice.bustDart).toBe(0);
    }
  });

  it('leaves a bias slip alone', () => {
    for (let s = 1; s <= 4; s++) {
      const d = shift(body(s, 16), 'bias');
      expect(d.bodice.bustDart).toBeLessThan(16 / 2 + 4 - 0.5);
    }
  });
});
