import { describe, expect, it } from 'vitest';
import { saidPlainly, toolsListed, wordsExplained } from './plainSteps';
import { isNote, stepLines } from './stepLines';

const step = (title: string, text: string) => ({ title, text });

describe('steps for a beginner reading them cold', () => {
  it('explains each sewing word once, in a note after the sentence that first uses it', () => {
    const out = wordsExplained([step('A', 'Baste the edge. Understitch the facing.'), step('B', 'Baste the hem and slip-stitch it.')]);
    const a = stepLines(out[0].text);
    expect(a).toHaveLength(4);
    expect(a[1]).toMatch(/^The word baste means/);
    expect(a[3]).toMatch(/^The word understitch means/);
    // A note has no tick box in Sewing mode: an explanation is not a job.
    expect(a.filter((ln) => isNote(ln))).toHaveLength(2);
    const b = stepLines(out[1].text);
    expect(b).toHaveLength(2);
    expect(b[1]).toMatch(/^The slip-stitch is/);
  });

  it('leaves a step with no sewing word in it exactly as it was', () => {
    const st = step('A', 'Sew 1.5 cm from the edge.');
    expect(wordsExplained([st])[0]).toBe(st);
  });

  it("gives a dart's pressing direction its own sentence", () => {
    const [d] = saidPlainly([step('Sew the bust and waist darts', 'Fold each bust dart with right sides together so the dart lines meet, stitch from the side seam to the point, and press it down. Next.')]);
    expect(d.text).toBe('Fold each bust dart with right sides together so the dart lines meet, and stitch from the side seam to the point. Press each bust dart down, toward the hem. Next.');
  });

  it('tries a pleated skirt on once its pleats are folded, not before', () => {
    const tryOn = ' Try the skirt on now: this is the easiest moment to take it in or let it out at the sides.';
    const out = saidPlainly([step('Sew the side seams', `Sew the sides.${tryOn}`), step('Fold and press the pleats', 'Fold the pleats.')]);
    expect(out[0].text).toBe('Sew the sides.');
    expect(out[1].text).toMatch(/try the skirt on now, before you press/);
    // A skirt with no pleats keeps its try-on at the side seams.
    const plain = [step('Sew the side seams', `Sew the sides.${tryOn}`)];
    expect(saidPlainly(plain)[0]).toBe(plain[0]);
  });

  it('explains a word first met in a title, and not the everyday ease', () => {
    const out = wordsExplained([step('Staystitch the waist', 'Machine a line just above the waist line. Ease the layers apart.'), step('B', 'Ease it in to fit.')]);
    expect(stepLines(out[0].text)[1]).toMatch(/^The word staystitch means/);
    expect(out[0].text).not.toMatch(/The word ease means/);
    expect(out[1].text).toMatch(/The word ease means/);
  });

  it("explains tack, but not inside a tailor's tack or a bar-tack", () => {
    const out = wordsExplained([step('A', "Make a tailor's tack at each dart point. Bar-tack the pocket ends. Tack the facing to the seam.")]);
    const lines = stepLines(out[0].text);
    expect(lines.indexOf('The word tack means a few small hand stitches on the spot, to hold one layer to another.')).toBe(lines.length - 1);
  });

  it('pins the shoulders for the try-on where they are closed in a later step', () => {
    const side = step('Sew the side seams', 'Sew the sides. Try the dress on now: this is the easiest moment to take it in or let it out at the sides.');
    expect(saidPlainly([side, step('Close the shoulders', 'Sew the outer shoulders.')])[0].text).toMatch(/Pin the shoulders together and try the dress on now:/);
    expect(saidPlainly([step('Sew the shoulders', 'x'), side])[1]).toBe(side);
  });

  it('says a lined top or dress may leave its edges as cut, and an unlined one says nothing', () => {
    const neaten = step('Neaten the edges', 'Zigzag or overlock the shoulder, side and centre back edges, so they will not fray inside.');
    expect(saidPlainly([neaten, step('Make the lining', 'x')])[0].text).toMatch(/The lining will cover these seams, so on a cloth that does not fray you can leave them as cut\.$/);
    expect(saidPlainly([neaten])[0]).toBe(neaten);
  });

  it('lists the invisible zip foot where a step asks for one, once', () => {
    const zip = [step('Put in the zip', 'Sew close beside the coils with an invisible zip foot.')];
    expect(toolsListed(['Thread'], zip)).toEqual(['Thread', 'An invisible zip foot for your sewing machine']);
    expect(toolsListed(toolsListed(['Thread'], zip), zip)).toHaveLength(2);
    expect(toolsListed(['Thread'], [step('Hem', 'Hem it.')])).toEqual(['Thread']);
  });

  // Words the FQ walk's cold read met with no explanation (Dec 9).
  it('explains a sleeve board, thread-tracing, the bust point and bagging a lining', () => {
    const out = wordsExplained([step('Bag the lining', 'Press over a sleeve board. Thread-trace the lines. Mark the bust point.')])[0].text;
    for (const note of ['The sleeve board is', 'The word thread-trace means', 'The bust point is', 'The phrase "bag the lining" means']) expect(out).toContain(note);
  });

  // "pull gently on the bias" in every booklet's first step, with the word never explained (FP walk, Dec 9).
  it('explains the bias, but not for bias binding bought by that name', () => {
    expect(wordsExplained([step('A', 'Bind the edge with bias binding.')])[0].text).not.toMatch(/The bias is/);
    expect(wordsExplained([step('A', 'Pull gently on the bias. Sew.')])[0].text).toBe('Pull gently on the bias. The bias is the diagonal of the cloth, halfway between its lengthwise and crosswise threads, where it stretches most. Sew.');
  });
});
