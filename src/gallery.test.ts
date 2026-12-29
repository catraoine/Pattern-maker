import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOME, PIECES, SHOWS, pickPiece, showAt, type PieceId } from './gallery';

// The house gallery (Cat's 1A 2A 3A, Dec 25): one show a month, a new piece from it each visit, a museum card for each.
describe('house gallery', () => {
  const ids = Object.keys(PIECES) as PieceId[];

  it('has both pictures for every piece', () => {
    for (const id of ids) {
      expect(existsSync(`public/rooms/gallery/${id}-wall.webp`), id).toBe(true);
      expect(existsSync(`public/rooms/gallery/${id}.webp`), id).toBe(true);
    }
  });

  it('hangs every piece somewhere, on the wall it was cut for', () => {
    const print = new Set(SHOWS.flatMap((s) => s.print));
    const sew = new Set(SHOWS.flatMap((s) => s.sew));
    for (const id of ids) expect(print.has(id) || sew.has(id), id).toBe(true);
    // Print's pictures are cut for the wide mat and Sew's for the tall opening, so none can swap walls.
    expect([...print].filter((id) => sew.has(id))).toEqual([]);
    expect(print.has(HOME.print)).toBe(true);
    expect(sew.has(HOME.sew)).toBe(true);
  });

  it('gives every card a credit and a line, with no middle dots', () => {
    for (const id of ids) {
      const p = PIECES[id];
      for (const t of [p.title, p.who, p.line]) {
        expect(t.trim().length, id).toBeGreaterThan(0);
        expect(t, id).not.toContain('·');
      }
      expect(p.who, id).toMatch(/Museum of Art\.$/);
    }
  });

  it('opens with The making in December 2026 and moves on a show each month', () => {
    expect(showAt(new Date(2026, 11, 25)).name).toBe('The making');
    expect(showAt(new Date(2027, 0, 1)).name).toBe('Silhouette');
    expect(showAt(new Date(2027, 2, 18)).name).toBe('Pattern');
    expect(showAt(new Date(2027, 3, 1)).name).toBe('The making');
    expect(showAt(new Date(2026, 10, 30)).name).toBe('Pattern');
  });

  it('never shows the same piece two visits running while the show has another', () => {
    const d = new Date(2027, 1, 10); // Drape: four Sew pieces
    for (const last of showAt(d).sew) for (const r of [0, 0.5, 0.999]) expect(pickPiece('sew', d, last, () => r)).not.toBe(last);
    // Every show now hangs at least two pieces on each wall (Silhouette Print and Pattern Sew had one until Dec 25), so
    // no month falls back to showing the same piece every visit.
    for (const [k, show] of SHOWS.entries()) {
      const when = new Date(2026, 11 + k, 10);
      expect(showAt(when).name).toBe(show.name);
      for (const wall of ['print', 'sew'] as const) {
        expect(show[wall].length, `${show.name} ${wall}`).toBeGreaterThanOrEqual(2);
        for (const last of show[wall]) for (const r of [0, 0.5, 0.999]) expect(pickPiece(wall, when, last, () => r)).not.toBe(last);
      }
    }
  });
});
