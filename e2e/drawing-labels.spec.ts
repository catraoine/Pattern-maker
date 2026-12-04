import { DIAGRAMS, type Diagram } from '../src/engine/diagrams';
import { FRAME_SETS } from '../src/engine/stepFrames';
import { expect, test } from './fixtures';

// The release walk (Dec 2) found two of the pleated skirt's close-up drawings with their words out of place: FOLDS MEET
// ran off the drawing's left edge and a fold line ran through OVER A HAM. Words can only be measured in a browser, in
// the drawings' own font, so this draws every step drawing on the app's page and checks each label stays inside its
// drawing and clear of its lines.
const ALL: { name: string; dg: Diagram }[] = [
  ...Object.entries(DIAGRAMS).map(([name, dg]) => ({ name, dg })),
  ...FRAME_SETS.flatMap((s) => s.frames.map((f, i) => ({ name: `${s.title.source.replace(/[\^$]/g, '')}, drawing ${i + 1}`, dg: f.dg }))),
];

test('every step drawing keeps its words inside it and clear of its lines', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the drawings are the same on every screen');
  await page.goto('/');
  await page.evaluate(async () => {
    await document.fonts.load('16px "Chakra Petch"');
    await document.fonts.ready;
  });
  const faults = await page.evaluate((all) => {
    const NS = 'http://www.w3.org/2000/svg';
    const out: string[] = [];
    for (const { name, dg } of all) {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `-1 -1 ${dg.w + 2} ${dg.h + 2}`);
      svg.setAttribute('class', 'stepdg');
      svg.setAttribute('width', '800');
      document.body.appendChild(svg);
      // A drawing framed by a panel the width of the drawing, drawn first, keeps its words between the panel's sides;
      // words may sit just above or below it, as the names under a pleat do.
      const first = dg.parts[0];
      const xs = first?.closed && first.pts.length === 4 ? first.pts.map((q) => q.x) : [];
      const panel = xs.length > 0 && Math.min(...xs) <= 2.5 && Math.max(...xs) >= dg.w - 2.5;
      const frame = panel ? { x0: Math.min(...xs), x1: Math.max(...xs) } : { x0: -1, x1: dg.w + 1 };
      for (const n of dg.notes ?? []) {
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', String(n.at.x));
        t.setAttribute('y', String(n.at.y));
        t.setAttribute('text-anchor', n.end ? 'end' : n.mid ? 'middle' : 'start');
        t.setAttribute('class', 'dg-note');
        t.textContent = n.text;
        svg.appendChild(t);
        const bb = t.getBBox();
        const size = parseFloat(getComputedStyle(t).fontSize);
        const spacing = parseFloat(getComputedStyle(t).letterSpacing) || 0;
        // The ink of the capitals: from the baseline up the cap height, without the spacing after the last letter.
        const ink = { x0: bb.x, x1: bb.x + bb.width - spacing, y0: n.at.y - 0.72 * size, y1: n.at.y };
        if (ink.x0 < frame.x0 || ink.x1 > frame.x1 || ink.y0 < -1 || ink.y1 > dg.h + 1) out.push(`${name}: "${n.text}" runs off the drawing`);
        dg.parts.forEach((pt, k) => {
          if (k === 0 && panel) return;
          const pts = pt.closed ? [...pt.pts, pt.pts[0]] : pt.pts;
          for (let i = 1; i < pts.length; i++)
            for (let s = 0; s <= 60; s++) {
              const x = pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * s) / 60;
              const y = pts[i - 1].y + ((pts[i].y - pts[i - 1].y) * s) / 60;
              if (x > ink.x0 && x < ink.x1 && y > ink.y0 && y < ink.y1) {
                out.push(`${name}: a ${pt.kind} line runs through "${n.text}"`);
                return;
              }
            }
        });
      }
    }
    return out;
  }, ALL);
  expect(faults).toEqual([]);
});
