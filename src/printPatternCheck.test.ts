// Every person's own pattern is walked at Print as the nightly check walks every design (Cat, Dec 11): its lines and
// notches, and its waistband against the waist seam, beside the seam check that was there.
import { describe, expect, it } from 'vitest';
import { printedPattern } from './patternSweep';
import { checkPattern } from './engine/qc';
import { geometryChecks } from './engine/patternGeometry';
import { isWaistRow } from './engine/spec';
import { pathOf } from './engine/manipulate';
import { p } from './engine/geometry';
import type { Piece } from './engine/piece';
import type { Garment } from './measurements';
import type { Saved } from './savedWork';
import { optionsLine, patternCheckReport } from './report/patternCheck';
import { checkBeacon } from './server/reports';

/** Print's checks for a design on the example body, as the print screen makes them. */
function printChecks(garment: Garment, saved: Partial<Saved> = {}) {
  const { made } = printedPattern({ garment, saved });
  const waist = (made.spec.find((r) => /^Waist seam, /.test(r.label)) ?? made.spec.find((r) => isWaistRow(r.label)))?.finished;
  const bands = made.pieces.filter((pc) => pc.kind === 'waistband');
  return { made, bands, waist: typeof waist === 'number' ? waist : undefined };
}

const square = (name: string, pts = [p(0, 0), p(10, 0), p(10, 10), p(0, 10)]): Piece => ({
  name,
  outline: pathOf({ pts, tags: pts.map(() => 'side') }),
  lines: [],
  grain: [p(2, 2), p(2, 8)],
  notches: [],
  labels: [],
  cut: 'Cut 2',
  seamAllowance: 1,
  allowances: {},
  meta: {},
});

describe('the pattern check at Print', () => {
  it('names a line that crosses itself by its piece, without the drafting grid numbers', () => {
    const bow = square('Skirt front', [p(0, 0), p(10, 10), p(10, 0), p(0, 10)]);
    const rows = geometryChecks([bow]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).toMatchObject({ group: 'Lines', label: 'Skirt front', ok: false });
    expect(rows[0].detail).toMatch(/^the stitching line crosses itself$/);
  });

  it('says nothing about the lines of a sound piece', () => {
    expect(geometryChecks([square('Skirt front')])).toEqual([]);
  });

  it("finds a notch cut away from the piece's edge", () => {
    const pc = { ...square('Skirt front'), notches: [[p(5, 5), p(1, 0)]] as Piece['notches'] };
    expect(geometryChecks([pc]).map((r) => r.detail)).toContain('a notch is 5 cm off the edge of the piece');
  });

  it('checks the trousers waistband against the waist seam, its underlap set aside', () => {
    const { made, bands, waist } = printChecks('trousers');
    const c = checkPattern(made.pieces.filter((pc) => !pc.kind || pc.kind === 'collar' || pc.kind === 'pocket'), { finishedWaist: waist, bands });
    const band = c.find((x) => x.label === 'Waistband to waist seam');
    expect(band?.ok).toBe(true);
    expect(band?.detail).toMatch(/past the opening/);
  });

  it('flags a waistband cut 3 cm short of the waist seam', () => {
    const { made, bands, waist } = printChecks('skirt');
    const short = bands.map((b) => ({ ...b, meta: { ...b.meta, lengthCm: (b.meta.lengthCm as number) - 3 } }));
    const c = checkPattern(made.pieces.filter((pc) => !pc.kind || pc.kind === 'collar' || pc.kind === 'pocket'), { finishedWaist: waist, bands: short });
    expect(c.find((x) => x.label === 'Waistband to waist seam')?.ok).toBe(false);
  });
});

describe('what a failed check sends us', () => {
  const failed = [
    { group: 'Seams' as const, label: 'Side seams', detail: 'front 61.2 cm, back 60.4 cm, 0.8 cm apart', ok: false },
    { group: 'Seams' as const, label: 'Shoulder seams', detail: 'front 12.0 cm, back 13.0 cm', ok: true },
  ];

  it('names the failed checks with their numbers blanked, and the options in words', () => {
    const r = patternCheckReport(failed, optionsLine('skirt', { silhouette: 'pencil', length: 'midi', lengthCm: 71.5, pockets: false }));
    expect(r?.message).toBe('# of # failed: Side seams: front # cm, back # cm, # cm apart');
    expect(r?.stack).toBe('skirt: length=midi, pockets=false, silhouette=pencil');
    expect(`${r?.message} ${r?.stack}`).not.toMatch(/\d/);
  });

  it('sends nothing when every check passed', () => {
    expect(patternCheckReport([failed[1]], 'skirt: length=midi')).toBeUndefined();
  });

  it("names a dress's bodice choices by their place, and never a number in them", () => {
    expect(optionsLine('dress', { skirt: 'a-line', bodice: { neckline: 'v', darts: 2, sleeves: 'short' } })).toBe('dress: bodice.neckline=v, bodice.sleeves=short, skirt=a-line');
  });

  it('is a report the server takes', () => {
    const r = patternCheckReport(failed, 'skirt: length=midi')!;
    const crash = { message: r.message, stack: r.stack, where: 'pattern', view: 'print', version: '0.1.0+abc1234', browser: 'Safari 17 iOS', at: '2026-12-15T17:00:00.000Z' };
    expect(checkBeacon(JSON.stringify({ crashes: [crash] }))).not.toBeNull();
  });
});
