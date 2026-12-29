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

  // Tools walk, Dec 29: notes on the wrong step, the peplum's loops step with none, and no width for a plain seam.
  const shift = [
    { title: 'Neaten the edges', text: 'Zigzag the shoulder, side and centre back edges. The lining will cover these seams, so on a cloth that does not fray you can leave them as cut.' },
    { title: 'Put in the zip', text: 'Sew the zip in.' },
    { title: 'Make the lining', text: 'Sew the lining darts.' },
    { title: 'Line the neck and armholes', text: 'Pin the lining to the dress.' },
    { title: 'Finish the lining at the zip', text: 'Turn the lining centre back edges under and slip-stitch them to the zip tape.' },
  ];
  it('explains what may be left out on its first step, and only says to skip the later ones', () => {
    expect(testerStepNote(shift[2], shift)).toMatch(/^For your fit test, you can leave out the lining: stitch round the neck/);
    expect(testerStepNote(shift[3], shift)).toBe('If you left out the lining for your fit test, skip this step.');
  });
  it('treats a lining step at the zip as the lining\'s, not as the step that puts the zip in', () => {
    expect(testerStepNote(shift[4], shift)).toBe('If you left out the lining or the zip for your fit test, skip this step.');
  });
  it('does not call a step a lining step for a note that only mentions the lining', () => {
    expect(testerStepNote(shift[0], shift)).not.toMatch(/skip the lining parts/);
    expect(testerStepNote(shift[0], shift)).toMatch(/nothing covers these seams/);
    expect(testerStepNote({ title: 'Finish the waistband', text: 'Understitch the facing. The word understitch means to sew the lining or facing to the seam allowances.' })).toBeUndefined();
    expect(testerStepNote({ title: 'Make the slant pockets', text: 'Turn the lining to the inside and press.' })).toBeUndefined();
  });
  const peplum = [
    { title: 'Sew French seams', text: 'With the pieces wrong sides together, sew 0.9 cm from the cut edges. Sew 0.6 cm from the fold, shutting the raw edges in.' },
    { title: 'Make the rouleau loops', text: 'Cut it into 19 loops.' },
    { title: 'Close the back with buttons and loops', text: 'Fold each loop in half and lay it at a mark.' },
    { title: 'Sew the shoulders', text: 'Sew the shoulders as French seams.' },
  ];
  it('carries the loops shortcut on to the step that sews them on', () => {
    expect(testerStepNote(peplum[1], peplum)).toMatch(/you can leave out the rouleau loops and buttons: pin the back closed/);
    expect(testerStepNote(peplum[2], peplum)).toBe('If you left out the rouleau loops and buttons for your fit test, skip this step.');
  });
  it('gives the width of the plain seam sewn in place of a French seam: its two rows added up', () => {
    expect(testerStepNote(peplum[3], peplum)).toMatch(/sew plain seams 1\.5 cm from the cut edge and zigzag/);
  });
  it('says "For your fit test" once on a step with two lines', () => {
    const note = testerStepNote({ title: 'Sew the side seams', text: 'Sew French seams. Try it on: take it in or let it out.' }) ?? '';
    expect(note.match(/For your fit test/g)).toHaveLength(1);
  });
});
