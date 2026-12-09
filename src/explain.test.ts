import { describe, expect, it } from 'vitest';
import { BODICE_GROUPS, DRESS_CUTS, DRESS_FIT_GROUP, TEE_GROUPS, TROUSER_GROUPS, WAIST_SEAM_GROUP, outerGroups, type OuterChoices } from './garments';
import { DETAIL_GROUPS, FRONT_GROUP, GATHERS_GROUP, GROUPS, RISE_GROUP, TIERS_GROUP } from './skirtChoices';
import { DETAIL_OPTIONS } from './engine/skirtVolume';
import { SLIT_PLACES } from './engine/slit';
import { BELTS } from './engine/belt';
import { ExplainSet, explainGroups, explainLine, outerSay, shortLine, shortLines } from './explain';
import { detailGroups, detailPic } from './ui/detailPics';
import { hasPics } from './ui/ChoicePic';
import { COLLECTION } from './collection';

const sets: [ExplainSet, { id: string; options: readonly (readonly [unknown, string])[] }[]][] = [
  ['skirt', [...GROUPS, ...DETAIL_GROUPS, GATHERS_GROUP, TIERS_GROUP, RISE_GROUP, FRONT_GROUP, { id: 'volume', options: DETAIL_OPTIONS }, { id: 'noSeam', options: DRESS_CUTS }, { id: 'slit', options: SLIT_PLACES }, { id: 'belt', options: BELTS }]],
  ['bodice', [...BODICE_GROUPS, WAIST_SEAM_GROUP, DRESS_FIT_GROUP]],
  ['tee', TEE_GROUPS],
  ['trousers', TROUSER_GROUPS],
  ['outer', [...outerGroups('jacket'), ...outerGroups('coat')]],
];

describe('a line for every Style choice', () => {
  for (const [set, groups] of sets)
    it(`has one for each ${set} choice`, () => {
      for (const g of groups) for (const [id, label] of g.options) expect(explainLine(set, g.id, String(id)), `${set} ${g.id} ${label}`).toBeDefined();
    });

  it('names no choice the screens do not offer', () => {
    for (const [set, groups] of sets)
      for (const [group, lines] of Object.entries(explainGroups(set)))
        for (const id of Object.keys(lines)) expect(groups.some((g) => g.id === group && g.options.some(([o]) => String(o) === id)), `${set} ${group} ${id}`).toBe(true);
  });

  it('keeps each line short, in whole sentences', () => {
    for (const [set] of sets)
      for (const lines of Object.values(explainGroups(set)))
        for (const [text] of Object.values(lines)) {
          expect(text.length).toBeLessThanOrEqual(120);
          expect(text).toMatch(/\.$/);
        }
  });

  it('draws every choice: a picture tile, or a moving drawing beside its line', () => {
    for (const [set, groups] of sets) {
      const picSet = set === 'outer' ? 'jacket' : set;
      for (const g of groups) {
        if (hasPics(picSet, g.id)) {
          expect(detailGroups(set)[g.id], `${set} ${g.id} has tiles, so no second drawing`).toBeUndefined();
          continue;
        }
        for (const [id, label] of g.options) expect(detailPic(set, g.id, String(id)), `${set} ${g.id} ${label}`).toBeDefined();
      }
    }
  });
});

// The phone shows one short line under a pick (Cat's P1, 2026-10-31): every choice's phone line fits on one line, and
// every short line written belongs to a real choice.
describe('the phone line', () => {
  const kinds: ExplainSet[] = ['skirt', 'bodice', 'tee', 'trousers', 'outer'];
  it('is 40 characters or fewer for every choice', () => {
    for (const set of kinds)
      for (const [group, lines] of Object.entries(explainGroups(set)))
        for (const [id, [text]] of Object.entries(lines)) expect(shortLine(set, group, id, text).length, `${set} ${group} ${id}`).toBeLessThanOrEqual(40);
  });
  it('has no short line without a choice', () => {
    const real = new Set(kinds.flatMap((set) => Object.entries(explainGroups(set)).flatMap(([g, lines]) => Object.keys(lines).flatMap((id) => [`${g}.${id}`, `${set}.${g}.${id}`]))));
    expect(Object.keys(shortLines()).filter((k) => !real.has(k))).toEqual([]);
  });
  // FO walk (Dec 8): the vest's Cropped said "Cut off just under the bust.", a top's line it borrowed, over a vest that
  // ends below the waist. A short line shared by name says the same thing as the choice's own full line.
  it("never borrows another garment's line that disagrees with its own", () => {
    for (const set of kinds)
      for (const [group, lines] of Object.entries(explainGroups(set)))
        for (const [id, [text]] of Object.entries(lines)) {
          if (shortLines()[`${set}.${group}.${id}`] !== undefined || shortLines()[`${group}.${id}`] === undefined) continue;
          const shared = shortLines()[`${group}.${id}`];
          const owner = kinds.find((k) => explainLine(k, group, id)?.[0].startsWith(shared.replace(/\.$/, '')));
          if (owner && owner !== set && !text.startsWith(shared.replace(/\.$/, ''))) expect.fail(`${set} ${group} ${id} shows "${shared}" but says "${text}"`);
        }
  });
});

// FP walk (Dec 9): the Black Vest's hem help said "A plain hem, and plain cuffs if any." on a vest with no sleeves.
describe("a sleeveless jacket's hem", () => {
  const vest = COLLECTION.find((l) => l.id === 'black-vest')!.choices as OuterChoices;
  it('says nothing of cuffs, on a phone or a computer', () => {
    for (const [id] of outerGroups('jacket', vest).find((g) => g.id === 'trim')!.options) {
      const said = outerSay(vest, 'trim', id);
      expect(said, id).toBeDefined();
      expect(said!, id).not.toMatch(/cuff/i);
      expect(said!.split(/(?<=\.)\s/)[0].length, id).toBeLessThanOrEqual(40);
    }
  });
  it('leaves a sleeved jacket its own words', () => {
    expect(outerSay({ sleeve: 'tailored' }, 'trim', 'none')).toBeUndefined();
  });
});
