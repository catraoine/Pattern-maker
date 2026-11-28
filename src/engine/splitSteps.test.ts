import { describe, expect, it } from 'vitest';
import { splitLongSteps } from './splitSteps';

describe('a step that does two jobs is split where the second begins', () => {
  it('closes the shoulders in its own step, and keeps every sentence in order', () => {
    const text = 'Pin the lining to the dress, right sides together. Sew the neckline 1 cm from the edge. Sew the outer shoulders right sides together. Press so the lining rolls just inside.';
    const out = splitLongSteps([{ title: 'Line the neck and armholes', text }]);
    expect(out.map((s) => s.title)).toEqual(['Line the neck and armholes', 'Close the shoulders']);
    expect(out.map((s) => s.text).join(' ')).toBe(text);
  });

  it("hems the peplum in its own step, named, with the gathering rows left in the making", () => {
    const out = splitLongSteps([{ title: 'Make the peplum', text: 'Sew the side seams. Hem it narrowly: press up 0.5 cm. Hem the open edges the same way. Run two rows of long machine stitches along the waist edge.' }]);
    expect(out).toEqual([
      { title: 'Make the peplum', text: 'Sew the side seams. Run two rows of long machine stitches along the waist edge.' },
      { title: 'Hem the peplum', text: 'Hem the peplum narrowly: press up 0.5 cm. Hem the open edges the same way.' },
    ]);
  });

  it('leaves a step worded another way whole, and is safe to run twice', () => {
    const other = [{ title: 'Line the neck and armholes', text: 'Pin the lining on. Sew round the top edge.' }];
    expect(splitLongSteps(other)).toEqual(other);
    const once = splitLongSteps([{ title: 'Make the peplum', text: 'Sew the side seams. Hem it narrowly: press up 0.5 cm.' }]);
    expect(splitLongSteps(once)).toEqual(once);
  });
});
