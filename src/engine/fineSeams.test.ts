import { describe, expect, it } from 'vitest';
import { fineSeam, withFineSeams } from './fineSeams';
import { withDenimSeams } from './denimSeams';

const step = (title: string, text: string) => ({ title, text });
const guide = {
  notions: [],
  steps: [
    step('Neaten the edges', 'Zigzag or overlock the shoulder and side edges.'),
    step('Sew the shoulders', 'Pin the front to the back at the shoulders, right sides together. Sew 1.5 cm from the edge and press the seams open.'),
    step('Sew the side seams', 'Pin the sides, right sides together. Sew 1.5 cm from the edge down to the ZIP ENDS notch and press the seams open.'),
  ],
};

describe('seams for fine cloth', () => {
  it('a light silk or satin takes French seams, lace a narrow one, and thick or crisp cloth neither', () => {
    expect(fineSeam({ fibre: 'silk' })).toBe('french');
    expect(fineSeam({ special: 'satin' })).toBe('french');
    expect(fineSeam({ special: 'lace' })).toBe('narrow');
    expect(fineSeam({ special: 'satin', weight: 'heavy' })).toBeUndefined();
    expect(fineSeam({ fibre: 'silk', name: 'Emerald silk taffeta' })).toBeUndefined();
    expect(fineSeam({ fibre: 'cotton' })).toBeUndefined();
    expect(fineSeam({ special: 'sheer' })).toBeUndefined();
  });

  it('a seam with a zip in it stays plain, and the neaten step says which edges to skip', () => {
    const g = withFineSeams(guide, '1.5 cm', 'french');
    expect(g.steps[1].text).toMatch(/Sew them as French seams/);
    expect(g.steps[2].text).toBe(guide.steps[2].text);
    expect(g.steps[0].text).toMatch(/Skip the edges of any seam a later step sews as a French seam/);
  });

  it('lace keeps its seam line and narrows the allowances together', () => {
    const g = withFineSeams(guide, '1.5 cm', 'narrow');
    expect(g.steps[1].text).toMatch(/Sew 1\.5 cm from the edge\. Trim both allowances to 0\.6 cm/);
  });

  it('the try-on comes while the seam is only pinned, before anything is trimmed', () => {
    const sides = { notions: [], steps: [step('Sew the side seams', 'Pin the front to the back at the sides, right sides together. Sew 1.5 cm from the edge and press the seams open. Try the skirt on now: this is the easiest moment to take it in or let it out at the sides.')] };
    for (const kind of ['french', 'narrow'] as const) {
      const t = withFineSeams(sides, '1.5 cm', kind).steps[0].text;
      expect(t.indexOf('Try the skirt on now, pinned')).toBeGreaterThan(0);
      expect(t.indexOf('Try the skirt on now, pinned')).toBeLessThan(t.search(/Trim/));
      expect(t.match(/Try the skirt/g)).toHaveLength(1);
    }
  });
});

describe('denim trousers', () => {
  it('fell the inside leg before the side seams close the leg', () => {
    const g = withDenimSeams(
      {
        notions: [],
        steps: [
          step('Neaten the edges', 'Zigzag or overlock the side seam, inside leg and crotch edges of every front and back.'),
          step('Sew the side seams', 'Pin each front to its back at the side. Sew 1.5 cm from the edge.'),
          step('Sew the inside legs', 'Pin each front to its back along the inside leg. Sew 1.5 cm from the edge and press open. You now have two legs.'),
          step('Sew the crotch seam', 'x'),
        ],
      },
      '1.5 cm',
    );
    expect(g.steps.map((s) => s.title)).toEqual(['Neaten the edges', 'Sew the inside legs', 'Sew the side seams', 'Sew the crotch seam']);
    expect(g.steps[1].text).toMatch(/flat-felled seam, as on jeans/);
    expect(g.steps[0].text).not.toMatch(/inside leg and crotch/);
    expect(g.steps[2].text).toMatch(/You now have two legs\.$/);
  });

  it('on a 1 cm allowance only the back is trimmed, so the front still folds over it', () => {
    const g = withDenimSeams({ notions: [], steps: [step('Sew the side seams', 'x'), step('Sew the inside legs', 'Pin. Sew 1 cm from the edge and press open. You now have two legs.')] }, '1 cm');
    expect(g.steps[0].text).toMatch(/Trim the back's allowance to 0\.4 cm and leave the front's as it is/);
  });
});
