import { describe, expect, it } from 'vitest';
import { skirtForm, torsoForm } from './DrawOnForm';
import { SQUEEZE, drawnPoint, drawnPointBack, neckLift, squeezeX, unsqueezeX, wornCloth, wornFolds } from './FormSketch';

// The form is drawn narrower than the pattern's flat girths, but a shoulder and a neck are straight widths across
// (Nov 17: a long-sleeve dress read as a coat with padded shoulders and its crew neck as a deep U).
const m = { full_bust: 82, waist: 62, full_hip: 90, waist_to_hip: 21.5, neck: 33 };
const body = torsoForm({ neckPoint: { x: 6.2, y: -2 }, shoulderTip: { x: 17.8, y: 2.7 }, apex: { x: 9, y: 22 }, waistY: 42.4 }, m);

describe('the form drawn at true width at the neck and shoulders', () => {
  it('draws the neck point at its true width, and the shoulder tip at about its own', () => {
    expect(squeezeX(body, 6.2, -2)).toBeCloseTo(6.2);
    expect(squeezeX(body, -17.8, 2.7)).toBeLessThan(-0.95 * 17.8);
    expect(squeezeX(body, 17.8, 2.7)).toBeLessThanOrEqual(17.8);
  });
  it('narrows evenly at the bust and below, and up the neck where the head sits', () => {
    for (const [x, y] of [[20, 27.4], [15, 42], [22, 60], [4, -8]]) expect(squeezeX(body, x, y)).toBeCloseTo(SQUEEZE * x);
  });
  it('moves the arm out with the shoulder, keeping its own width', () => {
    const y = 10;
    expect(squeezeX(body, 27, y) - squeezeX(body, 20, y)).toBeCloseTo(SQUEEZE * 7);
  });
  it('reads a line drawn on the form back to the same cm, both sides', () => {
    for (const y of [-3, 0, 4, 12, 20, 30]) for (const x of [-25, -12, -3, 0, 5, 17.8, 26]) expect(unsqueezeX(body, squeezeX(body, x, y), y)).toBeCloseTo(x);
  });
  it('leaves a form without shoulders (a skirt) narrowed evenly', () => {
    const skirt = skirtForm(m);
    expect(squeezeX(skirt, 20, -5)).toBeCloseTo(SQUEEZE * 20);
    expect(unsqueezeX(skirt, SQUEEZE * 20, -5)).toBeCloseTo(20);
  });
});

// The cloth under the neck is drawn a touch raised, seen from a little above (Nov 17: a crew read as a deep scoop).
describe('the cloth under the neck drawn a touch foreshortened', () => {
  const lift = neckLift(body);
  // A crew is the block's neck plus 1 cm, about 9 cm down: it should read at the neck base, not as a U as deep as
  // it is wide (the film's Draw view, Nov 17).
  it('draws a crew at the neck base, and leaves the neck point and the bust alone', () => {
    // This form's neck point is 2 cm above y = 0.
    const front = drawnPoint(body, lift, { x: 0, y: -2 + 9 }).y;
    expect(front).toBeGreaterThan(-2 + 3);
    expect(front).toBeLessThan(-2 + 4.5);
    expect(drawnPoint(body, lift, { x: 6.2, y: -2 }).y).toBeCloseTo(-2);
    expect(drawnPoint(body, lift, { x: 4, y: 22 }).y).toBeCloseTo(22);
    expect(drawnPoint(body, lift, { x: 15, y: 4 }).y).toBeCloseTo(4);
  });
  it('leaves a scoop, a square and a V where they are cut', () => {
    expect(drawnPoint(body, lift, { x: 0, y: -2 + 18 }).y).toBeCloseTo(-2 + 18);
    expect(drawnPoint(body, lift, { x: 0, y: -2 + 22 }).y).toBeCloseTo(-2 + 22);
  });
  it('draws deeper cuts deeper, with no jump anywhere down the centre front', () => {
    let was = -Infinity;
    for (let y = -2; y < 20; y += 0.05) {
      const at = drawnPoint(body, lift, { x: 0, y }).y;
      expect(at).toBeGreaterThan(was);
      if (was > -Infinity) expect(at - was).toBeLessThan(0.2);
      was = at;
    }
  });
  // The Blush Shift's crew, cut 1 cm lower for round 2 (Dec 28): it crossed the 9 cm mark, where the raise stopped dead,
  // and its centre drew as a small step below a round neck.
  it('keeps its slope through the 9 cm mark, so a crew cut a little lower still draws round', () => {
    const at = (d: number) => drawnPoint(body, lift, { x: 0, y: -2 + d }).y;
    const above = (at(9) - at(8.8)) / 0.2;
    const below = (at(9.2) - at(9)) / 0.2;
    expect(below / above).toBeLessThan(1.25);
    expect(at(9)).toBeCloseTo(-2 + 9 * 0.4);
  });
  it('rises smoothly across a wide, shallow neckline such as a boat neck, with no step at the sides of the neck', () => {
    let was = drawnPoint(body, lift, { x: 0, y: -2 + 10 }).y;
    for (let x = 0.1; x < 20; x += 0.1) {
      const at = drawnPoint(body, lift, { x, y: -2 + 10 }).y;
      expect(Math.abs(at - was)).toBeLessThan(0.2);
      was = at;
    }
  });
  it('reads a line drawn on it back to the same cm, so a neckline lands where it was drawn', () => {
    for (const y of [-2, 0, 2, 4, 6, 7, 8, 10, 12, 14, 16]) for (const x of [-12, -8, -3, 0, 2, 6, 9, 11]) {
      const back = drawnPointBack(body, lift, drawnPoint(body, lift, { x, y }));
      expect(back.x).toBeCloseTo(x, 3);
      expect(back.y).toBeCloseTo(y, 3);
    }
  });
  it('leaves a form without a neck (a skirt) as it is', () => {
    expect(neckLift(skirtForm(m))).toBeUndefined();
  });
});

// EM walk, Nov 28: on the Blush Shift the folds fell from the shoulders to the hem and read as panel seams.
describe('the folds a loose piece falls in', () => {
  // A piece `upper` wide each side at `top`, flaring to `hem` each side at `bottom`.
  const piece = (top: number, bottom: number, upper: number, hem: number) => [
    { x: -upper, y: top },
    { x: upper, y: top },
    { x: hem, y: bottom },
    { x: -hem, y: bottom },
  ];
  const at = { waist: 0, hip: 20 };
  // (Hemmed 40 cm below the hip, past a mini: a mini's folds are left off, Cat Jan 1, below.)
  it('start below the hip on a shift that hangs from the shoulders', () => {
    const folds = wornFolds([piece(-40, 60, 20, 34)], [piece(-40, 60, 20, 24)], at);
    expect(folds.length).toBeGreaterThan(0);
    for (const run of folds) expect(Math.min(...run.map((q) => q.y))).toBeGreaterThanOrEqual(20);
  });
  // Tools walk TW9: on the Blush Shift, a mini, the short strokes fanning to the hem read as stray marks (Cat, Jan 1:
  // "No fold lines on a mini").
  it('are left off a mini that hangs from the shoulders', () => {
    expect(wornFolds([piece(-40, 40, 20, 34)], [piece(-40, 40, 20, 24)], at)).toEqual([]);
  });
  // EN walk, Nov 28: a little fullness still drew one straight line a side from the hip, which read as a seam.
  it('are left off a shift that is only a little fuller than it shows', () => {
    expect(wornFolds([piece(-40, 40, 20, 31)], [piece(-40, 40, 20, 24)], at)).toEqual([]);
  });
  it('still fall from just under the waist on a skirt', () => {
    const folds = wornFolds([piece(0, 60, 20, 40)], [piece(0, 60, 20, 26)], at);
    expect(folds.length).toBeGreaterThan(0);
    for (const run of folds) expect(run[0].y).toBeLessThan(3);
  });
});

// EN walk, Nov 28: the Blush Shift's hem curves up 1.2 cm at the centre. Only its last 0.8 cm fell on the form, so the
// middle stayed where it was and the rest dropped about 3 cm: a step in the hem either side of the length dot.
describe('a shift whose hem curves up at the centre', () => {
  // Shoulder to hem, as the shift's front lay flat (example body, 38 cm from the waist): 81 at the centre, 82.2 lowest.
  const hem = Array.from({ length: 49 }, (_, i) => {
    const x = 24 - i;
    return { x, y: 81 + 1.2 * Math.sin((Math.PI * Math.min(19, Math.abs(x))) / 38) - (Math.abs(x) > 19 ? (Math.abs(x) - 19) * 0.24 : 0) };
  });
  const shift = [{ x: -6, y: -2 }, { x: 6, y: -2 }, { x: 18, y: 3 }, { x: 18, y: 18 }, { x: 24, y: 74 }, ...hem, { x: -24, y: 74 }, { x: -18, y: 18 }, { x: -18, y: 3 }];
  it('falls as one smooth hem, with no step', () => {
    const [worn] = wornCloth([shift], body, 18);
    const low = worn.filter((q) => q.y > 75 && Math.abs(q.x) < 20).sort((a, b) => a.x - b.x);
    expect(low.length).toBeGreaterThan(20);
    for (let i = 1; i < low.length; i++) expect(Math.abs(low[i].y - low[i - 1].y), `between x ${low[i - 1].x.toFixed(1)} and ${low[i].x.toFixed(1)}`).toBeLessThan(1);
  });
});
