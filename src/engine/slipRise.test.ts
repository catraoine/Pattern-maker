import { describe, expect, it } from 'vitest';
import { COLLECTION, lookChoices } from '../collection';
import type { DressChoices } from '../garments';
import { EXAMPLE_BODY } from '../measurements';
import { draftDress } from './dress';
import { randomBody, rng } from './randomBodies';
import { SLIP_RISE, slipRise } from './slipRise';

const slip = COLLECTION.find((l) => l.id === 'ivory-slip')!;
const look = slip.choices as DressChoices;
const top = (pc: { outline: { start: { y: number }; segs: { to: { y: number } }[] } }) => Math.min(pc.outline.start.y, ...pc.outline.segs.map((g) => g.to.y));
/** The front neck and the underarm, each in cm below the strap's top. */
function drawn(m: Parameters<typeof draftDress>[0], bodice = look.bodice) {
  const d = draftDress(m, bodice, look.skirt);
  const front = d.pieces.find((pc) => pc.name === 'Dress front')!;
  const under = front.outline.segs.filter((_, i) => front.outline.tags[i] === 'armhole').map((g) => g.to.y);
  return { neck: front.outline.start.y - top(front), underarm: Math.max(...under) - top(front) };
}

describe('a slip rises with the bust', () => {
  it('starts from the example body, and leaves it and smaller busts as the look draws them', () => {
    expect(SLIP_RISE.from).toBe(EXAMPLE_BODY.full_bust);
    expect(slipRise(EXAMPLE_BODY.full_bust)).toBe(0);
    expect(slipRise(78)).toBe(0);
    expect(slipRise(undefined)).toBe(0);
  });

  it('rises 1 cm per 6 cm of bust over the example, at most 6 cm', () => {
    expect(slipRise(100)).toBe(3);
    expect(slipRise(130)).toBe(6);
    expect(slipRise(150)).toBe(6);
  });

  it('is never saved with the look: the choices are the same on every bust, so a corrected bust is followed and the look keeps its name', () => {
    for (const bust of [82, 100, 130]) expect(lookChoices(slip, { ...EXAMPLE_BODY, full_bust: bust })).toEqual(lookChoices(slip, EXAMPLE_BODY));
    expect(look.bodice.riseWithBust).toBe(true);
  });

  it('raises the Ivory Slip armhole and its scoop by the rise, on 20 random bodies and a full bust with a low bust point', () => {
    const full = { ...randomBody(rng(4)), full_bust: 118, high_bust: 104, bust_depth: 35 };
    for (const m of [full, ...Array.from({ length: 20 }, (_, s) => randomBody(rng(s + 1)))]) {
      const rise = slipRise(m.full_bust);
      const { riseWithBust: _r, ...flat } = look.bodice;
      const [was, now] = [drawn(m, flat), drawn(m)];
      expect(was.underarm - now.underarm).toBeCloseTo(rise, 0);
      // The scoop comes up by the whole rise, whether its own depth or the bust point set it (unless it is at the neck already).
      if (now.neck > 3) expect(was.neck - now.neck).toBeCloseTo(rise, 0);
    }
  });

  it('leaves a neck the maker drew herself where she drew it', () => {
    const m = { ...randomBody(rng(4)), full_bust: 118 };
    const { rises: _n, ...neck } = look.bodice.neck!;
    const own = { ...look.bodice, neck: { ...neck, frontDepth: 8 } };
    const { riseWithBust: _r, ...flat } = own;
    expect(drawn(m, own).neck).toBeCloseTo(drawn(m, flat).neck, 1);
  });
});
