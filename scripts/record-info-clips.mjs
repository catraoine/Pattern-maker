// Records the clips at the top of the tools' info pages (src/ui/InfoPage.tsx) from the running app, as the real
// screen: the window with its paper and controls, a ring where a finger taps, a dot where it draws (Cat, Nov 30: "no
// more tool on black background, should show real view for clarity"). No captions or title cards are burned in: the
// page lists the steps under the clip and lights each in turn, from the times this prints.
// Usage: npx vite --port 5173, then npm run record:info (or node scripts/record-info-clips.mjs public/info move for one)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'public/info';
const ONLY = process.argv[3];
const APP = process.env.APP ?? 'http://127.0.0.1:5173';
const W = 390;
const SCALE = 2;

const OVERLAY = `
#rec-tap,#rec-pen{position:fixed;z-index:2147483647;border-radius:50%;pointer-events:none;opacity:0}
#rec-tap{width:44px;height:44px;margin:-22px 0 0 -22px;border:2px solid #1d1a17;background:rgba(29,26,23,.18)}
#rec-pen{width:16px;height:16px;margin:-8px 0 0 -8px;background:rgba(29,26,23,.5);transition:opacity .3s}`;

async function record(name, clip) {
  // The frames are worked on outside the published folder, so a failed take leaves nothing there to ship.
  const work = `${tmpdir()}/info-clips/work-${name}`;
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
  const H = clip.height ?? 844;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true });
  // The tester check answers yes, so tester-only views (Pattern) show. The code typed is a made-up one.
  await ctx.route('**/.netlify/functions/tester', (r) => r.fulfill({ json: { ok: true, tester: true } }));
  const p = await ctx.newPage();
  const wait = (ms) => p.waitForTimeout(ms);
  await p.goto(`${APP}/?fresh`);
  const main = p.getByRole('main');
  await wait(2500);
  const code = p.getByRole('button', { name: /Use your code/i });
  // The waitlist page can take longer than the wait above to show its tester line (FR, Dec 9).
  if (await code.waitFor({ timeout: 10000 }).then(() => true).catch(() => false)) {
    await code.click();
    await p.fill('#wl-code', 'EXAMPLE-0000');
    await p.keyboard.press('Enter');
    await wait(1500);
  }
  await main.getByRole('button', { name: 'Begin' }).click();
  // Begin now plays the opening film over the page: its Skip goes straight on.
  const skipFilm = p.getByRole('button', { name: /^Skip/ });
  if (await skipFilm.first().waitFor({ timeout: 4000 }).then(() => true).catch(() => false)) await skipFilm.first().click().catch(() => {});
  await main.getByRole('button', { name: /^(Try it with an example body|Or look around first with an example body)$/ }).click();
  await wait(2500);
  await main.getByRole('button', { name: /Start styling/i }).click({ timeout: 2000 }).catch(() => {});
  await p.addStyleTag({ content: OVERLAY });
  await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div id="rec-tap"></div><div id="rec-pen"></div>'));

  const ring = (x, y) =>
    p.evaluate(([x, y]) => {
      const t = document.getElementById('rec-tap');
      t.style.transition = 'none';
      Object.assign(t.style, { left: `${x}px`, top: `${y}px`, opacity: 1, transform: 'scale(.4)' });
      requestAnimationFrame(() => {
        t.style.transition = 'opacity .5s .25s, transform .4s';
        t.style.transform = 'scale(1)';
        t.style.opacity = 0;
      });
    }, [x, y]);
  const pen = (x, y, o) => p.evaluate(([x, y, o]) => Object.assign(document.getElementById('rec-pen').style, { left: `${x}px`, top: `${y}px`, opacity: o }), [x, y, o]);
  const centre = async (loc) => {
    const bx = await loc.boundingBox();
    return [bx.x + bx.width / 2, bx.y + bx.height / 2];
  };
  const tap = async (loc, pause = 1000) => {
    const [x, y] = await centre(loc);
    await ring(x, y);
    await wait(350);
    await loc.click({ timeout: 3000 });
    await wait(pause);
  };
  /** Drags from one point to another, in page pixels, with the finger dot following. */
  const drag = async (from, to, pause = 1200, steps = 24) => {
    await pen(...from, 1);
    await p.mouse.move(...from);
    await p.mouse.down();
    for (let s = 1; s <= steps; s++) {
      const x = from[0] + ((to[0] - from[0]) * s) / steps;
      const y = from[1] + ((to[1] - from[1]) * s) / steps;
      await p.mouse.move(x, y);
      await pen(x, y, 1);
      await wait(28);
    }
    await p.mouse.up();
    await pen(...to, 0);
    await wait(pause);
  };
  /** Draws through points given as fractions of a box. */
  const draw = async (loc, pts, pause = 1600) => {
    const bx = await loc.boundingBox();
    const at = ([x, y]) => [bx.x + x * bx.width, bx.y + y * bx.height];
    const path = [];
    for (let i = 0; i + 1 < pts.length; i++) for (let s = 0; s < 12; s++) path.push(at(pts[i].map((v, k) => v + ((pts[i + 1][k] - v) * s) / 12)));
    path.push(at(pts[pts.length - 1]));
    await pen(...path[0], 1);
    await p.mouse.move(...path[0]);
    await p.mouse.down();
    for (const q of path.slice(1)) {
      await p.mouse.move(...q);
      await pen(...q, 1);
      await wait(30);
    }
    await p.mouse.up();
    await pen(...path[path.length - 1], 0);
    await wait(pause);
  };

  const t = { main, p, wait, tap, drag, draw, centre };
  try {
    await clip.before?.(t);
  } catch (e) {
    // Kept out of the published folder, so a failed take never ships.
    await p.screenshot({ path: `${work}/../fail-${name}.png` });
    throw e;
  }
  // The window can grow while a tool is open (Move points' editor is taller), so the crop is the space it takes up at
  // any moment: measured at the start, every few frames and at the end.
  const seen = [];
  const measure = async () => seen.push(await clip.frame(t));
  await measure();

  // Still pictures of the window taken one after another, at the phone's full sharpness. The browser's own screen
  // stream would come at half sharpness on a phone, which looks soft in the info page.
  const cdp = await ctx.newCDPSession(p);
  // The picture's area is given in page terms, not screen terms, so it follows the page's scroll.
  const area = async () => ({ ...(await p.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))), width: W, height: H, scale: SCALE });
  const frames = [];
  let recording = true;
  // While the cloth is worked out again (Feel), this computer takes far longer than a phone, so the clip shows the
  // first moment of the wait and then skips ahead to the result. `skipped` keeps the clip's clock without the gap.
  let paused = false;
  let skipped = 0;
  const clock = () => Date.now() / 1000 - skipped;
  const grab = async () => frames.push({ data: (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: await area() })).data, t: clock() });
  const grabbing = (async () => {
    for (let n = 0; recording; n++) {
      if (paused) {
        await wait(50);
        continue;
      }
      await grab();
      if (n % 8 === 0) await measure();
    }
  })();
  const started = clock();
  const marks = [];
  // Where the Help & feedback beat starts in the frames: from there the picture is cut lower, to take in the box.
  let endAt = Infinity;
  const step = (says) => marks.push({ says, from: Math.round((clock() - started) * 10) / 10 });
  const skipWhile = async (until) => {
    await wait(700);
    const from = Date.now();
    paused = true;
    await until();
    paused = false;
    skipped += (Date.now() - from) / 1000;
  };
  await wait(600);
  await clip.run({ ...t, step, skipWhile });
  await wait(900);
  // The last beat of every clip: Help & feedback opens over the window for a moment (Cat, Dec 9: "quickly shown at the
  // end of all the tool demo videos"). It is opened the way a held finger opens it, with the hold itself left out of
  // the clip, since holding is for testers only; the line under the clip is everyone's way in.
  {
    const r = await clip.frame(t);
    // Held in the window's top part, so the box opens below it (a phone's box takes the half away from the spot). A
    // hold on a control or a drawing is that control's own, so a few spots are tried.
    const box = p.locator('.pin-box');
    const from = Date.now();
    paused = true;
    for (const [fx, fy] of [[0.5, 0.3], [0.2, 0.3], [0.8, 0.3], [0.5, 0.15], [0.2, 0.05], [0.5, 0.03], [0.05, 0.5]]) {
      const [x, y] = [r.x + r.width * fx, r.y + r.height * fy];
      const send = (type) => p.evaluate(([type, x, y]) => document.elementFromPoint(x, y)?.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true })), [type, x, y]);
      await send('pointerdown');
      await wait(700);
      await send('pointerup');
      if (await box.waitFor({ timeout: 1500 }).then(() => true).catch(() => false)) break;
    }
    await box.waitFor({ timeout: 1000 });
    await p.evaluate(() => document.activeElement?.blur?.());
    await wait(400);
    skipped += (Date.now() - from) / 1000;
    endAt = frames.length;
    paused = false;
    step('Stuck? Help & feedback is just below.');
    await wait(1600);
  }
  await measure();
  recording = false;
  await grabbing;
  // A last frame, so the clip ends on what was done.
  await grab();
  await b.close();

  // Each frame held until the next one came, at 30 frames a second.
  const lists = [[], []];
  frames.forEach((f, i) => {
    const list = lists[i >= endAt ? 1 : 0];
    const file = `f${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(`${work}/${file}`, Buffer.from(f.data, 'base64'));
    const next = frames[i + 1]?.t ?? f.t + 0.5;
    list.push(`file '${file}'`, `duration ${Math.max(0.01, next - f.t).toFixed(3)}`);
  });
  lists[0].push(`file 'f${String(Math.min(endAt, frames.length) - 1).padStart(5, '0')}.jpg'`);
  lists[1].push(`file 'f${String(frames.length - 1).padStart(5, '0')}.jpg'`);
  lists.forEach((l, k) => writeFileSync(`${work}/list${k}.txt`, l.join('\n')));
  const top = Math.max(0, Math.min(...seen.map((r) => r.y)));
  const left = Math.max(0, Math.min(...seen.map((r) => r.x)));
  const right = Math.min(W, Math.max(...seen.map((r) => r.x + r.width)));
  const bottom = Math.min(H, Math.max(...seen.map((r) => r.y + r.height)));
  const crop = [right - left, bottom - top, left, top].map((v) => Math.round((v * SCALE) / 2) * 2);
  // The same size of picture for the Help & feedback beat, taken from the foot of the screen, where the box opens.
  const low = [crop[0], crop[1], crop[2], Math.round(H * SCALE - crop[1])];
  const inputs = ['-f', 'concat', '-safe', '0', '-i', `${work}/list0.txt`, '-f', 'concat', '-safe', '0', '-i', `${work}/list1.txt`];
  const join = `[0:v]crop=${crop.join(':')},fps=30,format=yuv420p,setsar=1[a];[1:v]crop=${low.join(':')},fps=30,format=yuv420p,setsar=1[b];[a][b]concat=n=2:v=1[v]`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', join, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', '-an', `${OUT}/${name}.mp4`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${OUT}/${name}.mp4`, '-vf', 'select=eq(n\\,0)', '-frames:v', '1', '-q:v', '4', `${OUT}/${name}.jpg`]);
  rmSync(work, { recursive: true, force: true });
  console.log(name, JSON.stringify(marks));
}

/** A view button under the window (Front, Flat, All round, Pattern): a phone shows them as boxes with a hint line. */
const view = (main, name) => main.page().locator('button:visible', { has: main.page().locator('.lookname', { hasText: new RegExp(`^${name}$`, 'i') }) }).or(main.page().locator('.seg[aria-label="Garment view"] button:visible', { hasText: new RegExp(`^${name}$`, 'i') })).first();
/** The window and the view buttons under it. */
// The Preview section lays out its children without a box of its own, so the crop is measured from the window and the
// view bar, across the whole screen width with the page's side margins.
const styleWindow = ({ p }) =>
  p.evaluate(() => {
    const boxes = ['.style-pin .preview', '.lookboxes', '.seg[aria-label="Garment view"]'].map((q) => document.querySelector(q)?.getBoundingClientRect()).filter((r) => r && r.height > 0);
    const top = Math.min(...boxes.map((r) => r.top)) - 8;
    const bottom = Math.max(...boxes.map((r) => r.bottom)) + 8;
    return { x: 0, y: Math.max(0, top), width: window.innerWidth, height: bottom - Math.max(0, top) };
  });

const CLIPS = {
  // Style's own page (FP walk, Dec 8: it was the one page with no clip). The example skirt on Front: the hem dot dragged,
  // then the views.
  style: {
    before: async ({ main, wait }) => {
      await view(main, 'Front').click();
      await wait(1500);
    },
    frame: styleWindow,
    run: async ({ main, tap, drag, centre, step }) => {
      step('Drag the dot to set the length.');
      const hem = await centre(main.getByRole('slider', { name: 'Skirt length' }).first());
      await drag(hem, [hem[0], hem[1] - 40], 1600);
      step('Flat shows it laid flat.');
      await tap(view(main, 'Flat'), 2200);
      step('Pattern shows the pieces you will cut.');
      await tap(view(main, 'Pattern'), 2600);
    },
  },
  move: {
    before: async ({ main, wait }) => {
      await view(main, 'Pattern').click();
      await wait(2500);
    },
    frame: styleWindow,
    run: async ({ main, p, wait, tap, drag, step }) => {
      step('Tap Move points.');
      await tap(main.getByRole('button', { name: /^Move points/ }).first(), 1500);
      step('Drag a point. Here, the front hem corner, out for more flare.');
      // The front piece's hem corner at the side: the point furthest down and out.
      const pt = await p.$$eval('circle.pe-point', (cs) => {
        const front = cs.filter((c) => /front/i.test(c.dataset.piece ?? ''));
        const best = front.map((c) => c.getBoundingClientRect()).sort((a, b) => b.x + b.y - (a.x + a.y))[0];
        return [best.x + best.width / 2, best.y + best.height / 2];
      });
      await drag(pt, [pt[0] + 34, pt[1] + 4], 1800);
      step('The side seam moves with it. The dashed line is the pattern as drafted.');
      await wait(3000);
      step('Done keeps it.');
      await tap(main.getByRole('button', { name: 'Done moving points' }), 1500);
    },
  },
  draw: {
    before: async ({ main, p, wait }) => {
      await main.locator('.preview-low').getByText('Draw', { exact: true }).first().click();
      const tool = main.getByRole('button', { name: 'Draw on your form', exact: true });
      if (await tool.isVisible().catch(() => false)) await tool.click();
      await wait(2500);
      // The window just under the app's bar (which stays at the top as the page scrolls), so Front and Back under it
      // are in view too and nothing scrolls while it records.
      await p.evaluate(() => {
        const r = document.querySelector('section[aria-label="Your dress form"] .preview').getBoundingClientRect();
        const bar = Math.max(0, ...[...document.querySelectorAll('header, nav')].filter((e) => getComputedStyle(e).position !== 'static').map((e) => e.getBoundingClientRect().bottom));
        window.scrollBy(0, r.top - bar - 10);
      });
      await wait(600);
    },
    // The window, its help line, what you are drawing, and Front and Back.
    frame: ({ p }) =>
      p.evaluate(() => {
        const a = document.querySelector('section[aria-label="Your dress form"] .preview').getBoundingClientRect();
        const b = document.querySelector('.form-sides').getBoundingClientRect();
        return { x: 0, y: a.top - 8, width: window.innerWidth, height: b.bottom + 8 - (a.top - 8) };
      }),
    run: async ({ main, wait, tap, draw, step }) => {
      const form = main.getByRole('img', { name: /Your dress form/ }).first();
      step('On a skirt, Hem is picked. Draw across where you want the hem.');
      await wait(800);
      await draw(form, [[0.18, 0.62], [0.5, 0.64], [0.82, 0.62]], 2200);
      step('The skirt follows your line.');
      await wait(1600);
      step('Tap Back, and draw it lower for a high-low hem.');
      await tap(main.getByRole('group', { name: 'Side of the form' }).getByRole('button', { name: 'back', exact: true }), 1200);
      await draw(form, [[0.18, 0.72], [0.5, 0.8], [0.82, 0.72]], 2400);
      step('Done keeps your lines.');
      await wait(1500);
    },
  },
  fit: {
    before: async ({ main, p }) => {
      await view(main, 'All round').click();
      await main.locator('.all-round-canvas[data-sewn="ready"]').waitFor({ timeout: 120_000 });
      await p.waitForTimeout(1200);
    },
    frame: styleWindow,
    run: async ({ main, wait, tap, drag, centre, step }) => {
      step('Tap Fit map.');
      await tap(main.locator('.all-round-tools button', { hasText: /^Fit map$/ }), 2500);
      step('Yellow at the waistband: snug. Green over the hip: easy. Blue where it flares: loose.');
      await wait(4200);
      step('Drag to turn it, and check the back.');
      const [x, y] = await centre(main.locator('.all-round-canvas'));
      await drag([x - 70, y], [x + 70, y], 2600, 40);
      step('Tap Fit map again to see the cloth.');
      await tap(main.locator('.all-round-tools button', { hasText: /^Fit map$/ }), 1800);
    },
  },
  feel: {
    before: async ({ main, p }) => {
      // A full circle skirt, where the cloth hangs free and Feel shows most.
      const nx = main.getByRole('button', { name: /Next: Silhouette/i });
      if (await nx.isVisible().catch(() => false)) await nx.click();
      else await main.getByText('Silhouette', { exact: true }).first().click().catch(() => {});
      await p.waitForTimeout(1200);
      await main.getByRole('button', { name: 'Full circle', exact: true }).click({ position: { x: 4, y: 4 } });
      await view(main, 'All round').click();
      await main.locator('.all-round-canvas[data-sewn="ready"]').waitFor({ timeout: 120_000 });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(1500);
    },
    frame: styleWindow,
    run: async ({ main, wait, tap, step, skipWhile }) => {
      const ready = () => main.locator('.all-round-canvas[data-sewn="ready"]').waitFor({ timeout: 60_000 });
      step('Tap Feel.');
      await tap(main.locator('.all-round-tools button', { hasText: /^Feel$/ }), 1200);
      step('Stiffer: the cloth stands away from you, like denim.');
      await tap(main.locator('.all-round-feel-step', { hasText: /^Stiffer/ }), 300);
      await tap(main.locator('.all-round-feel-step', { hasText: /^Stiffer/ }), 300);
      await skipWhile(ready);
      await wait(2600);
      step('Softer: it falls into folds, like viscose.');
      await tap(main.locator('.all-round-feel-reset'), 300);
      await tap(main.locator('.all-round-feel-step', { hasText: /^Softer/ }), 300);
      await tap(main.locator('.all-round-feel-step', { hasText: /^Softer/ }), 300);
      await skipWhile(ready);
      await wait(2600);
      step('Reset takes you back to your fabric.');
      await tap(main.locator('.all-round-feel-reset'), 400);
      await skipWhile(ready);
      await wait(1500);
    },
  },
};

mkdirSync(OUT, { recursive: true });
for (const [name, clip] of Object.entries(CLIPS)) if (!ONLY || ONLY === name) await record(name, clip);
