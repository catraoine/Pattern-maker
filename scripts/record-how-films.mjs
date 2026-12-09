// Records the four How it works walkthroughs (How measuring works, How styling works, How printing works, How sewing
// works) from the running app, as the real screens on a phone, with a ring where a finger taps (Cat's 1C 2A, Dec 9).
// Nothing is burned in: the player (src/ui/HowItWorks.tsx) shows the film in a phone drawn on the wall and writes the
// words under it in handwriting, from the times this prints. Copy each printed list into HOW_FILMS there.
// Usage: npx vite --port 5173, then npm run record:how (or node scripts/record-how-films.mjs public/how style for one)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'public/how';
const ONLY = process.argv[3];
const APP = process.env.APP ?? 'http://127.0.0.1:5173';
const W = 390;
const H = 844;
const SCALE = 2;

// Champagne, so the ring shows on the wall and on black alike.
const OVERLAY = `
#rec-tap{position:fixed;z-index:2147483647;border-radius:50%;pointer-events:none;opacity:0;width:46px;height:46px;margin:-23px 0 0 -23px;border:2.5px solid #cfb98e;background:rgba(207,185,142,.22)}
.tester-look,.style-links,.pattern-code-line{display:none!important}`;
// (The takes are made as a fit tester, to get past the waitlist: what only a tester sees is hidden, since the films
// play to everyone and should not say who is testing. Social clarity read, Dec 9.)

async function record(name, film) {
  // Worked on outside the published folder, so a failed take leaves nothing there to ship.
  const work = `${tmpdir()}/how-films/work-${name}`;
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true });
  // The tester check answers yes, so the app opens past the waitlist. The code typed is a made-up one.
  await ctx.route('**/.netlify/functions/tester', (r) => r.fulfill({ json: { ok: true, tester: true } }));
  const p = await ctx.newPage();
  const wait = (ms) => p.waitForTimeout(ms);
  await p.goto(`${APP}/?fresh`);
  // No chapter covers or closet doors in the takes: each film starts inside its chapter.
  await p.evaluate(() => {
    localStorage.setItem('maison-trace-no-covers', '1');
    sessionStorage.setItem('maison-trace-closet-seen', '1');
  });
  const main = p.getByRole('main');
  // A cold vite takes a moment more before the code check shows.
  await wait(4500);
  const code = p.getByRole('button', { name: /Use your code/i });
  if (await code.isVisible().catch(() => false)) {
    await code.click();
    await p.fill('#wl-code', 'EXAMPLE-0000');
    await p.keyboard.press('Enter');
    await wait(1500);
  }
  // (Begin is no longer inside main.)
  await p.getByRole('button', { name: /^Begin$/i }).click();
  await wait(3000);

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
  const centre = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const bx = await loc.boundingBox();
    return [bx.x + bx.width / 2, bx.y + bx.height / 2];
  };
  /** A finger's tap: the ring, then the tap. */
  const tap = async (loc, pause = 1200) => {
    const [x, y] = await centre(loc);
    await ring(x, y);
    await wait(350);
    await p.mouse.click(x, y);
    await wait(pause);
  };
  /** Points at something without tapping it (the ring alone), so the take doesn't leave the screen. */
  const point = async (loc, pause = 1200) => {
    const [x, y] = await centre(loc);
    await ring(x, y);
    await wait(pause);
  };
  /** A slow scroll, like a thumb. */
  const scroll = async (by, ms = 1400) => {
    const n = Math.max(1, Math.round(ms / 40));
    for (let i = 0; i < n; i++) {
      await p.mouse.wheel(0, by / n);
      await wait(40);
    }
    await wait(500);
  };
  const t = { main, p, wait, tap, point, scroll, centre };
  await film.before?.(t);
  await p.addStyleTag({ content: OVERLAY });
  await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div id="rec-tap"></div>'));

  // Still pictures of the screen one after another, at the phone's full sharpness (the browser's own stream comes at
  // half sharpness on a phone).
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  let recording = true;
  const clock = () => Date.now() / 1000;
  const grab = async () => frames.push({ data: (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).data, t: clock() });
  const grabbing = (async () => {
    while (recording) await grab();
  })();
  const started = clock();
  const marks = [];
  const step = (says) => marks.push({ says, from: Math.round((clock() - started) * 10) / 10 });
  await wait(600);
  await film.run({ ...t, step });
  await wait(1200);
  recording = false;
  await grabbing;
  await grab();
  await b.close();

  // Each frame held until the next one came, at 30 frames a second.
  const list = [];
  frames.forEach((f, i) => {
    const file = `f${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(`${work}/${file}`, Buffer.from(f.data, 'base64'));
    const next = frames[i + 1]?.t ?? f.t + 0.5;
    list.push(`file '${file}'`, `duration ${Math.max(0.01, next - f.t).toFixed(3)}`);
  });
  list.push(`file 'f${String(frames.length - 1).padStart(5, '0')}.jpg'`);
  writeFileSync(`${work}/list.txt`, list.join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${work}/list.txt`, '-vf', `scale=${W * SCALE}:-2,fps=30,format=yuv420p`, '-c:v', 'libx264', '-crf', '27', '-preset', 'slow', '-movflags', '+faststart', '-an', `${OUT}/${name}.mp4`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${OUT}/${name}.mp4`, '-vf', 'select=eq(n\\,0)', '-frames:v', '1', '-q:v', '5', `${OUT}/${name}.jpg`]);
  rmSync(work, { recursive: true, force: true });
  console.log(name, JSON.stringify(marks));
}

/** Past the first measurement with the example body, into Style's questions. */
const exampleBody = async ({ main, p, wait }) => {
  await main.getByRole('button', { name: /^(Try it with an example body|Or look around first with an example body)$/ }).click();
  await wait(2500);
  await main.getByRole('button', { name: /Start styling/i }).click({ timeout: 3000 }).catch(() => {});
  await wait(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
};
const tab = (p, name) => p.getByRole('banner').getByRole('button', { name: new RegExp(`^${name}$`, 'i') });

const FILMS = {
  measure: {
    run: async ({ main, p, wait, tap, step }) => {
      step('Each page asks for one measurement.');
      await wait(2200);
      step('How to do it shows you where to measure.');
      await tap(main.getByRole('button', { name: /How to do it/ }), 3200);
      await tap(p.getByRole('button', { name: /^Got it$/i }), 1000);
      step('Type your number, in cm or inches.');
      const box = main.locator('input:visible').first();
      await tap(box, 300);
      await p.keyboard.type('70', { delay: 220 });
      await wait(1200);
      step('Next takes you to the next one.');
      await tap(main.getByRole('button', { name: /^Next$/i }), 2600);
      step('You measure once. Every pattern is drafted from your numbers.');
      await wait(2800);
    },
  },
  style: {
    before: exampleBody,
    run: async ({ main, wait, tap, step }) => {
      step('Each step covers one detail of your piece.');
      await wait(2400);
      step('Tap a choice. The drawing changes to show it.');
      await tap(main.getByRole('button', { name: 'Relaxed', exact: true }), 2200);
      step('Front, Flat and All round show it other ways.');
      await tap(main.getByRole('button', { name: /^Flat/ }).first(), 2400);
      await tap(main.getByRole('button', { name: /^Front/ }).first(), 1400);
      step('Next keeps it and moves on.');
      await tap(main.getByRole('button', { name: /^Next:/ }), 2600);
    },
  },
  print: {
    before: async (t) => {
      await exampleBody(t);
      await tab(t.p, 'Print').click();
      await t.wait(2500);
    },
    run: async ({ main, point, scroll, wait, step }) => {
      step('Pick your paper size.');
      await point(main.getByText(/^(US Letter|A4)$/).first(), 2000);
      step('Download your pattern and print it at 100%, never fit to page.');
      await point(main.getByRole('button', { name: /Download pattern/i }), 2800);
      step('Before you cut, check the 10 cm square measures 10 cm.');
      await scroll(330);
      await wait(2200);
      step('No printer? A copy shop can print it, or send it to yourself.');
      await scroll(260);
      await wait(2600);
    },
  },
  sew: {
    before: async (t) => {
      await exampleBody(t);
      await tab(t.p, 'Sew').click();
      await t.wait(2500);
    },
    run: async ({ main, p, tap, scroll, wait, step }) => {
      step('Cut it shows how your pieces lie on the fabric.');
      await scroll(360);
      await wait(1800);
      step('Next: Sew it.');
      await tap(main.getByRole('button', { name: /Next: sew it/i }), 2200);
      step('Every step is drawn from your own pieces.');
      await scroll(380);
      await wait(1600);
      await scroll(-380, 800);
      step('Start sewing opens one step at a time, to keep by your machine.');
      await tap(main.getByRole('button', { name: /Start sewing/i }), 2400);
      step('Tick each line as you go.');
      await tap(p.locator('[role=dialog] input[type=checkbox]:visible, .sewing-mode input[type=checkbox]:visible').first(), 1600);
      await tap(p.getByRole('button', { name: /Next step/i }), 2200);
    },
  },
};

mkdirSync(OUT, { recursive: true });
for (const [name, film] of Object.entries(FILMS)) if (!ONLY || ONLY === name) await record(name, film);
