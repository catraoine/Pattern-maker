import { describe, expect, it, vi } from 'vitest';
import { Path } from './geometry';
import type { Piece } from './piece';
import { START_LOOK, apply, convex, homography, invert, lensAt, loadLook, loadTicks, localMatrix, matToScreen, onScreenArea, paperSize, placePoint, pxPerCm, saveTicks, startCorners, tickNames } from './projector';

const mat = { w: 60, h: 45 };
// A projector leaning to one side: the mat lands as a lopsided shape on the screen.
const corners = [
  { x: 250, y: 150 },
  { x: 1035, y: 120 },
  { x: 1090, y: 690 },
  { x: 205, y: 650 },
];

describe('projector line-up', () => {
  it('maps the mat corners onto the dragged corners', () => {
    const h = matToScreen({ corners, mat })!;
    const back = [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 45 },
      { x: 0, y: 45 },
    ].map((q) => apply(h, q));
    back.forEach((q, i) => {
      expect(q.x).toBeCloseTo(corners[i].x, 6);
      expect(q.y).toBeCloseTo(corners[i].y, 6);
    });
  });

  it('turns a screen point back into mat cm', () => {
    const h = matToScreen({ corners, mat })!;
    const q = { x: 23.4, y: 17.9 };
    const r = apply(invert(h), apply(h, q));
    expect(r.x).toBeCloseTo(q.x, 6);
    expect(r.y).toBeCloseTo(q.y, 6);
  });

  it('is a plain scale near any point when the projector is square on', () => {
    const h = homography(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
        { x: 200, y: 200 },
        { x: 100, y: 200 },
      ],
    )!;
    const map = (q: { x: number; y: number }) => apply(h, q);
    expect(localMatrix(map, { x: 5, y: 5 })).toBe('matrix(10 0 0 10 150 150)');
    expect(pxPerCm(map, { x: 2, y: 7 })).toBeCloseTo(10, 6);
  });

  it('refuses corners that cross over', () => {
    expect(convex(corners)).toBe(true);
    expect(convex([corners[0], corners[2], corners[1], corners[3]])).toBe(false);
  });

  it('starts with a mat-shaped box in the middle of the screen', () => {
    const c = startCorners(1000, 800, mat);
    expect((c[1].x - c[0].x) / (c[3].y - c[0].y)).toBeCloseTo(60 / 45, 6);
    expect(c[0].x + c[1].x).toBeCloseTo(1000, 6);
  });

  it('starts inside a free band when the panel takes the bottom of the screen', () => {
    const c = startCorners(390, 844, mat, { left: 0, top: 0, right: 390, bottom: 420 });
    expect(Math.max(...c.map((q) => q.y))).toBeLessThan(420);
    expect(c[0].y + c[3].y).toBeCloseTo(420, 6);
  });
});

describe('placing a piece', () => {
  const mid = { x: 10, y: 20 };
  it('turns a quarter clockwise', () => {
    const q = placePoint({ x: 15, y: 20 }, mid, { at: { x: 30, y: 30 }, turn: 90, flip: false });
    expect(q.x).toBeCloseTo(30, 6);
    expect(q.y).toBeCloseTo(35, 6);
  });
  it('flips left to right', () => {
    const q = placePoint({ x: 15, y: 20 }, mid, { at: { x: 30, y: 30 }, turn: 0, flip: true });
    expect(q.x).toBeCloseTo(25, 6);
  });
});

describe('lining up on paper, and the check grid', () => {
  it('turns the paper sideways when the corners are wider than tall', () => {
    expect(paperSize('a4', corners)).toEqual({ w: 29.7, h: 21 });
    const upright = [
      { x: 0, y: 0 },
      { x: 210, y: 0 },
      { x: 210, y: 297 },
      { x: 0, y: 297 },
    ];
    expect(paperSize('letter', upright)).toEqual({ w: 21.59, h: 27.94 });
  });

  it('covers the whole screen around a small sheet of paper, but never further than the reach', () => {
    // A4 lined up small in the middle of a 1280 × 800 screen at 10 px per cm.
    const paper = { w: 21, h: 29.7 };
    const h = matToScreen({ mat: paper, corners: startCorners(1280, 800, paper, undefined, 0.371) })!;
    const a = onScreenArea(h, 1280, 800, paper);
    expect(a.x0).toBeLessThan(-40);
    expect(a.x1).toBeGreaterThan(60);
    expect(a.y0).toBeLessThan(0);
    const far = onScreenArea(h, 1e6, 1e6, paper, 150);
    expect(far.x1).toBe(21 + 150);
  });
});

describe('the loupe', () => {
  it('sits to the right of the spot, or to the left near the right edge, and above the tools', () => {
    expect(lensAt({ x: 300, y: 300 }, 120, 3, 1280, 800).x).toBeGreaterThan(300);
    expect(lensAt({ x: 1200, y: 300 }, 120, 3, 1280, 800).x).toBeLessThan(1200);
    expect(lensAt({ x: 300, y: 790 }, 120, 3, 1280, 800, 64).y).toBe(800 - 64 - 128);
  });
});

describe('how the lines look', () => {
  it('starts with every line shown at 3 mm in white, and ignores anything odd it finds saved', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    expect(loadLook()).toEqual(START_LOOK);
    kept.set('pattern-maker:projector-look', JSON.stringify({ mm: 99, ink: 'red', show: { labels: false }, dim: true }));
    expect(loadLook()).toEqual({ ...START_LOOK, show: { ...START_LOOK.show, labels: false }, dim: true });
    vi.unstubAllGlobals();
  });
});

describe('pieces ticked off as cut', () => {
  it('keeps the ticks for the same pieces for a day, then starts clean', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    const names = ['Skirt front', 'Skirt back', 'Waistband'];
    const at = 1_000_000;
    saveTicks(names, new Set([0, 2]), at);
    expect([...loadTicks(names, at + 60_000)]).toEqual([0, 2]);
    // Another pattern's pieces, or the next day, start with nothing ticked.
    expect(loadTicks(['Top front', 'Top back'], at + 60_000).size).toBe(0);
    expect(loadTicks(names, at + 25 * 60 * 60 * 1000).size).toBe(0);
    vi.unstubAllGlobals();
  });
  it('tells apart two patterns whose pieces share their names', () => {
    const rect = (name: string, w: number, h: number) =>
      ({ name, outline: new Path({ x: 0, y: 0 }).line({ x: w, y: 0 }).line({ x: w, y: h }).line({ x: 0, y: h }).line({ x: 0, y: 0 }), lines: [], notches: [], labels: [], cut: 'Cut 1', seamAllowance: 0, allowances: {} }) as unknown as Piece;
    const aLine = tickNames([rect('Front', 30, 60), rect('Back', 30, 60)]);
    const pencil = tickNames([rect('Front', 24, 60), rect('Back', 24, 60)]);
    expect(aLine).not.toEqual(pencil);
    expect(tickNames([rect('Front', 30, 60), rect('Back', 30, 60)])).toEqual(aLine);
  });
});
