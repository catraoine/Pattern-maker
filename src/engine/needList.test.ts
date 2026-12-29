import { describe, expect, it } from 'vitest';
import { needs, saidInSteps } from './needList';

// Tools walk, Dec 29: the Notions list on Cut it began with the fabric amount and ended with a tool.
describe("what you'll need, sorted", () => {
  const list = ['1.1 m of wool, 140 cm wide', '55 cm invisible zip', '1.1 m of lining, 140 cm wide', 'Hook and eye', '2.5 m of 2.5 cm horsehair braid, for the peplum hem', 'Matching thread', 'A loop turner', 'An invisible zip foot for your sewing machine'];
  it('takes the lengths of cloth and lining out of the notions', () => {
    expect(needs(list).cloth).toEqual(['1.1 m of wool, 140 cm wide', '1.1 m of lining, 140 cm wide']);
  });
  it('keeps a trim sold by length with the notions', () => {
    expect(needs(list).notions).toEqual(['55 cm invisible zip', 'Hook and eye', '2.5 m of 2.5 cm horsehair braid, for the peplum hem', 'Matching thread']);
  });
  it('lists the tools apart', () => {
    expect(needs(list).tools).toEqual(['A loop turner', 'An invisible zip foot for your sewing machine']);
  });
  it('drops nothing and adds nothing', () => {
    const n = needs(list);
    expect([...n.cloth, ...n.notions, ...n.tools].sort()).toEqual([...list].sort());
  });
  it('knows a cutting note a step repeats', () => {
    expect(saidInSteps('Cut: Cut it in a single layer.', [{ text: 'Cut it in a single layer. Use fine pins.' }])).toBe(true);
    expect(saidInSteps('Press: Low heat.', [{ text: 'Low heat.' }])).toBe(false);
  });
});
