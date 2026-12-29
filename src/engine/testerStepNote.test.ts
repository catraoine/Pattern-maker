import { describe, expect, it } from 'vitest';
import { testerStepNote } from './muslinNote';

// Cold tester walks (Dec 23): the muslin note was read once, on Cut it, and the steps it changes said nothing to a tester.
describe('a fit tester\'s line on a step that muslin changes', () => {
  it('says to leave the seams as drafted where a step says to take it in or let it out', () => {
    expect(testerStepNote({ title: 'Sew the side seams', text: 'Try it on now: this is the easiest moment to take it in or let it out at the sides.' })).toMatch(/leave the seams as they are/);
  });
  it('says the lining, the zip and the welt pockets may be left out, and how', () => {
    expect(testerStepNote({ title: 'Make the lining', text: 'Sew the lining darts.' })).toMatch(/^For your fit test, you can leave out the lining: stitch round the neck/);
    expect(testerStepNote({ title: 'Put in the zip', text: 'The 60 cm invisible zip goes into the centre back.' })).toMatch(/leave out the zip: pin or baste/);
    expect(testerStepNote({ title: 'Make the back welt pockets', text: 'Mark the welt.' })).toMatch(/leave out the welt pockets: chalk where they go/);
  });
  it('says what to do in place of French seams and horsehair braid', () => {
    expect(testerStepNote({ title: 'Sew the side seams', text: 'Sew French seams.' })).toMatch(/For your fit test, leave out the French seams: sew plain seams/);
    expect(testerStepNote({ title: 'Hem the peplum', text: 'Lay the horsehair braid along the hem.' })).toMatch(/leave out the horsehair braid/);
  });
  it('leaves a pocket lining alone: it is part of the pocket, sewn in muslin too', () => {
    expect(testerStepNote({ title: 'Sew the slant pockets', text: 'Pin a pocket lining to each front.' }) ?? '').not.toMatch(/skip the lining parts/);
  });
  it('says the lining parts can be skipped on a step that is partly lining', () => {
    expect(testerStepNote({ title: 'Sew the shoulders', text: 'Turn under the lining shoulders.' })).toMatch(/skip the lining parts/);
  });
  it('says the hem goes on the pattern line where a step sets it by eye', () => {
    expect(testerStepNote({ title: 'Hem the legs', text: 'Pin up the hem to your shoes.' })).toMatch(/pattern's hem line/);
  });
  it('says nothing on a step sewn the same in muslin', () => {
    expect(testerStepNote({ title: 'Sew the darts', text: 'Sew each dart from the wide end to the point.' })).toBeUndefined();
  });
});
