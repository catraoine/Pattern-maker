import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric, lookPatch } from './collection';
import { GARMENT_DRAFTING, DraftInputs, dressOf, skirtStyleOf, trousersChoicesOf } from './garmentDrafts';
import { DEFAULT_FINISH, INITIAL, Finish, Saved } from './savedWork';
import { SIMPLE_FINISH } from './mode';
import { clothFor } from './engine/fabrics';
import { printableFor } from './printable';
import { withEstimates } from './estimate';
import { EXAMPLE_VALUES } from './measurements';

function guide(id: string) {
  const look = COLLECTION.find((l) => l.id === id)!;
  const values = withEstimates(EXAMPLE_VALUES);
  const { garment, ...next } = lookPatch(look, values);
  const fabric = lookFabric(look.fabric);
  const finish = { ...DEFAULT_FINISH, ...SIMPLE_FINISH, ...look.finish, fabric, cloth: clothFor(fabric, DEFAULT_FINISH.cloth) } as Finish;
  const saved = { ...INITIAL, ...next, garment, finish } as Saved;
  const inputs: DraftInputs = { saved, form: 'womenswear', fabric };
  const result = GARMENT_DRAFTING[garment].draft(values, inputs, undefined);
  return printableFor({ result, values, finish, fabric, garment, ownFitting: undefined, carriedNotes: [], saved: { choices: saved.choices, bodice: saved.bodice }, dress: dressOf(saved), skirtStyle: skirtStyleOf(inputs, undefined), trousersChoices: trousersChoicesOf(saved) })!.guide;
}

// EM walk, Nov 28: the Ivory Bias Slip is sold as a satin you can just see through, and its steps overlocked the edges,
// pressed the seams open and bound the neck with bought binding turned to the inside, all of which would show.
describe('the Ivory Bias Slip is sewn as a cloth that shows its seams', () => {
  const g = guide('ivory-slip');
  const text = g.steps.map((st) => `${st.title}: ${st.text}`).join('\n');
  it('overlocks and zigzags nothing, and presses no seam open', () => {
    // "None is overlocked" says it isn't: only an order to overlock, zigzag or press open counts.
    expect(text).not.toMatch(/(zigzag|overlock)( or (zigzag|overlock))? the|with a (narrow )?zigzag|press (it|the seams?) open/i);
  });
  it('sews the shoulders and sides as French seams', () => {
    for (const title of ['Sew the shoulders', 'Sew the side seams']) expect(g.steps.find((st) => st.title === title)!.text).toMatch(/French seams/);
  });
  it('binds the neck and armholes in its own cloth, wrapped round the edge, with no bought binding', () => {
    expect(g.notions.join(' ')).not.toMatch(/bias binding/i);
    const neck = g.steps.find((st) => st.title === 'Bind the neckline')!.text;
    expect(neck).toMatch(/^Cut 2\.5 cm bias strips from the same cloth/);
    expect(neck).toMatch(/wrap the strip round the raw edges/);
    expect(g.steps.find((st) => st.title === 'Bind the armholes')!.text).toMatch(/same cloth/);
  });
  it('keeps the bias side seam\'s fitting and stitch', () => {
    const side = g.steps.find((st) => st.title === 'Sew the side seams')!.text;
    expect(side).toMatch(/Try the dress on now/);
    expect(side).toMatch(/gives with the bias/);
  });
});
