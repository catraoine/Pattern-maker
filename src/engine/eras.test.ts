import { describe, expect, it } from 'vitest';
import { taggedLength } from './geometry';
import { ERAS, LOOKS } from './eras';
import { FIT_EASE, draftSkirt } from './skirt';
import { sewingGuide } from './instructions';
import { randomBody, rng } from './randomBodies';

const m = { waist: 70, full_hip: 96, waist_to_hip: 20.5, waist_to_knee: 58, waist_to_floor: 104 };

describe('era looks', () => {
  it('have unique ids and at least two looks per era', () => {
    expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length);
    for (const e of ERAS) expect(e.looks.length).toBeGreaterThanOrEqual(2);
  });

  it('draft every look for 500 random bodies', () => {
    const failures: string[] = [];
    for (let seed = 1; seed <= 500; seed++) {
      const body = randomBody(rng(seed));
      for (const look of LOOKS) {
        try {
          const d = draftSkirt(body, look);
          // Halves are cut twice (on the fold or as a pair); a bias look is cut whole, once. A trumpet is cut in
          // panels: its waist runs across all of them.
          const waist = (d.halves ? 1 : 2) * d.pieces.filter((pc) => /^Skirt/.test(pc.name)).reduce((t, pc) => t + taggedLength(pc.outline, 'waist'), 0);
          if (Math.abs(waist - (body.waist + FIT_EASE[look.fit].waist)) > 1) failures.push(`seed ${seed} ${look.id}: waist ${waist}`);
          if (!sewingGuide(d, look, 2).steps.length) failures.push(`seed ${seed} ${look.id}: no steps`);
        } catch (e) {
          failures.push(`seed ${seed} ${look.id}: ${(e as Error).message}`);
        }
      }
    }
    expect(failures.slice(0, 10), `${failures.length} failures`).toEqual([]);
  });
});

describe('circle skirts', () => {
  it('make the finished waist from a full and a half circle', () => {
    const full = draftSkirt(m, { silhouette: 'circle', length: 'knee' });
    const half = draftSkirt(m, { silhouette: 'half_circle', length: 'knee' });
    expect(full.circleShare).toBe(1);
    expect(half.circleShare).toBe(0.5);
    // Full circle hem: 2 pi (r + length), r = 72 / 2 pi.
    expect(full.hemCm).toBe(Math.round(72 + 2 * Math.PI * 58));
    expect(full.dartsPerSide).toEqual({ front: 0, back: 0 });
  });

  it('opens a half circle out when the hips need more room', () => {
    const curvy = { ...m, waist: 62, full_hip: 120, waist_to_hip: 18 };
    const d = draftSkirt(curvy, { silhouette: 'half_circle', length: 'knee' });
    expect(d.circleShare).toBeGreaterThan(0.5);
    // Room at the hip line, round the whole skirt, covers the hip plus ease.
    expect(2 * Math.PI * d.circleShare! * (64 / (2 * Math.PI * d.circleShare!) + 18)).toBeGreaterThanOrEqual(120 + 7);
  });

  it('gives a wide full circle front a centre seam instead of the fold', () => {
    const d = draftSkirt(m, { silhouette: 'circle', length: 'maxi' });
    expect(d.pieces[0].fold).toBeUndefined();
    expect(d.pieces[0].cut).toBe('Cut 2 (1 pair)');
    const steps = sewingGuide(d, { silhouette: 'circle', length: 'maxi' }, 4).steps.map((s) => s.title);
    expect(steps).toContain('Sew the centre front');
    expect(steps.some((t) => t.startsWith('Sew the') && t.endsWith('darts'))).toBe(false);
  });
});

describe('trumpet skirt', () => {
  it('flares below the knee and matches at the side seams', () => {
    // Cut in six panels: the side seams are on the side panels, and the whole quarter (the block) flares.
    const d = draftSkirt(m, { silhouette: 'trumpet', length: 'maxi' });
    const [front, back] = d.pieces.filter((pc) => /^Skirt side/.test(pc.name));
    expect(Math.abs(taggedLength(front.outline, 'side') - taggedLength(back.outline, 'side'))).toBeLessThan(0.05);
    // The cut panels themselves: across the hem, the centre and side front together reach as far as the whole quarter.
    const span = (name: string) => {
      const xs = d.pieces.find((pc) => pc.name === name)!.outline.points().map((q) => q.x);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(span('Skirt front') + span('Skirt side front')).toBeGreaterThan(96 / 4 + 1 + 10);
    // And the quarter drawn whole for the sketch.
    const xs = d.block![0].outline.points().map((q) => q.x);
    expect(Math.max(...xs)).toBeGreaterThan(96 / 4 + 1 + 10);
  });

  it('drafts a mini on a short body with the flare starting just below the hip', () => {
    const short = { ...m, waist_to_hip: 24, waist_to_knee: 52 };
    const [front, back] = draftSkirt(short, { silhouette: 'trumpet', length: 'mini' }).pieces;
    expect(Math.abs(taggedLength(front.outline, 'side') - taggedLength(back.outline, 'side'))).toBeLessThan(0.05);
    // The side seam runs straight down to the hip and only starts swinging out below hip + 2.
    const pts = front.outline.taggedPoints().pts;
    const hipX = Math.max(...pts.filter((q) => q.y <= short.waist_to_hip + 0.1).map((q) => q.x));
    const side = pts.filter((q) => q.x > hipX + 0.05);
    expect(side.length).toBeGreaterThan(0);
    expect(Math.min(...side.map((q) => q.y))).toBeGreaterThanOrEqual(short.waist_to_hip + 2 - 0.05);
  });
});
