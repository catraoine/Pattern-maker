import { describe, expect, it } from 'vitest';
import { needs, saidInCutting } from './needList';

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
  it('keeps narrow tape, elastic and binding with the notions, though they have a width', () => {
    const narrow = ['1.2 m of 2 cm wide bias binding', '0.5 m of 1.5 cm wide elastic, for the cuffs', '0.8 m of 1 cm wide stay tape'];
    expect(needs(narrow)).toEqual({ cloth: [], notions: narrow, tools: [] });
  });
  it('knows a cutting note a cutting step repeats, and leaves the pre-wash note alone', () => {
    expect(saidInCutting('Cut: Cut it in a single layer.', [{ title: 'How to cut the sheer', text: 'Cut it in a single layer. Use fine pins.' }])).toBe(true);
    expect(saidInCutting('Cut: Cut it in a single layer.', [{ title: 'Sew the seams', text: 'Cut it in a single layer.' }])).toBe(false);
    expect(saidInCutting('Before cutting: Wash it warm.', [{ title: 'Prepare your fabric', text: 'Wash it warm.' }])).toBe(false);
  });
});
