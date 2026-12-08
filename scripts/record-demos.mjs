// Records the tools' Watch demo clips from the running app (npx vite --port 5173 first) into public/demos/<name>.mp4
// and .webm, in the Draw clip's look (A, Just the form): only the thing in use, big, under one caption at the top.
// Prints where each part starts: copy those into DEMOS in src/ui/DemoButton.tsx. STILLS=1 also saves a still of
// each part's last moment (into <out>/stills) for Cat's OK first. Usage: node scripts/record-demos.mjs public/demos [name]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'public/demos';
const ONLY = process.argv[3];
const APP = process.env.APP ?? 'http://127.0.0.1:5173';

// Where the subject sits under the caption: from just under a three-line caption to just above the player's progress
// bar, so the garment fills about 85% of that height (Cat applied C2 of the clarity review, Nov 22: the demo was a small
// box in a black screen). The black band over the app (#top) ends 24px into it, as before.
const STAGE = { top: 150, h: 575 };
const PAGE = `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500&family=Chakra+Petch&display=swap"><style>
html,body{margin:0;background:#000000;overflow:hidden}
#app{position:fixed;left:0;top:0;width:432px;height:672px;border:0;border-bottom:1px solid rgba(239,228,204,.3)}
#cap{position:fixed;left:0;right:0;bottom:0;height:96px;box-sizing:border-box;padding:16px 20px;background:#000000;color:#efe4cc;font:500 16px/1.35 'Instrument Sans',sans-serif;transition:opacity .35s;opacity:0}
#cap small{display:none}
#tap,#pen{position:fixed;z-index:9;border-radius:50%;pointer-events:none;opacity:0}
#tap{width:44px;height:44px;margin:-22px 0 0 -22px;border:2px solid #efe4cc;background:rgba(239,228,204,.25)}
#pen{width:18px;height:18px;margin:-9px 0 0 -9px;background:rgba(239,228,204,.55);transition:opacity .3s}
#card{position:fixed;inset:0;z-index:10;background:#000000;color:#efe4cc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;transition:opacity .6s;font-family:'Instrument Sans',sans-serif}
#card .k{font:400 11px/1 'Chakra Petch',monospace;letter-spacing:.3em;text-transform:uppercase;opacity:.75}
body.focus #app{height:768px;border:0;transform-origin:0 0;transition:opacity .35s}
body.focus #cap{top:56px;bottom:auto;height:auto;background:none;text-align:center;padding:0 28px;z-index:8}
body.focus #cap span{font-size:22px;line-height:1.3}
#top{display:none;position:fixed;left:0;right:0;top:0;height:174px;z-index:7;background:#000000}
body.focus #top{display:block}
#card h2{font-weight:400;font-size:28px;margin:0 32px}#card .r{width:120px;height:1px;background:#efe4cc;opacity:.6}
</style></head><body><iframe id="app" src="${APP}/?fresh"></iframe><div id="top"></div><div id="cap"><small></small><span></span></div><div id="tap"></div><div id="pen"></div><div id="card" style="display:none"></div></body></html>`;

async function record(name, script, before) {
  const work = `${OUT}/work-${name}`;
  rmSync(work, { recursive: true, force: true });
  mkdirSync(`${work}/frames`, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
  const ctx = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true });
  // The waitlist front page only lets testers in; the recording browser is one.
  // A tester, who has seen How styling works, so Style opens on its questions.
  await ctx.addInitScript(() => { try { localStorage.setItem('maison-trace-access', 'tester'); localStorage.setItem('maison-trace-style-intro', '1'); } catch {} });
  const p = await ctx.newPage();
  const wait = (ms) => p.waitForTimeout(ms);
  const frames = [];
  const marks = [];
  /** Stretches of black under a veil taken out of the clip, as [from, to] in seconds. */
  const cuts = [];
  if (before) await before(ctx);
  // From the app's own address, so the iframe shares its storage (and the tester pass above).
  await p.goto(`${APP}/manifest.webmanifest`).catch(() => {});
  await p.setContent(PAGE);
  const f = p.frameLocator('#app');
  const main = f.getByRole('main');
  // The example skirt, before recording starts.
  await wait(1200);
  await main.getByRole('button', { name: 'Begin' }).click();
  // "Measure later" is now "Try it with an example body" (the same example measurements).
  await main.getByRole('button', { name: 'Try it with an example body' }).click();
  await main.getByRole('heading', { level: 1, name: 'Style your skirt' }).waitFor();
  await wait(1500);
  // Set up before the clip starts (for a wait the clip shouldn't hold a card through).
  await PREP[name]?.({ f, main, wait });
  const cdp = await ctx.newCDPSession(p);
  cdp.on('Page.screencastFrame', (e) => {
    frames.push({ data: e.data, t: e.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920 });
  const started = Date.now();

  const card = async (k, t, ms, stay) => {
    await p.evaluate(([k, t]) => {
      const c = document.getElementById('card');
      // Just the title: no house name over it (Cat, Nov 13: "We don't need Maison Tracé everywhere").
      c.innerHTML = (k ? `<div class="k">${k}</div><div class="r"></div>` : '') + `<h2>${t}</h2>`;
      c.style.display = 'flex';
      c.style.opacity = 1;
    }, [k, t]);
    // A still card sends no screencast frames, so take one.
    await wait(700);
    frames.push({ data: (await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64'), t: Date.now() / 1000 });
    await wait(ms - 700);
    if (stay) return;
    await p.evaluate(() => {
      const c = document.getElementById('card');
      c.style.opacity = 0;
      setTimeout(() => (c.style.display = 'none'), 600);
    });
    await wait(600);
  };
  // STILLS=1: a still of each part's last moment, for Cat's OK before the clips are cut.
  let shot = 0;
  const still = async () => {
    if (!process.env.STILLS) return;
    mkdirSync(`${OUT}/stills`, { recursive: true });
    await p.screenshot({ path: `${OUT}/stills/${name}-${String(++shot).padStart(2, '0')}.png` });
  };
  // One reading pace (Cat, 2026-11-05: After your toile went too fast): each caption stays up at least 5 s, and
  // longer ones longer, before the next one replaces it.
  let shown = null;
  const cap = async (ch, t) => {
    if (shown) {
      const need = Math.max(5000, 2400 + shown.words * 300);
      // Time cut from under a veil (see veil) doesn't count as reading time.
      const cut = cuts.reduce((s, [a, b]) => s + Math.max(0, b - Math.max(a, shown.at / 1000)), 0) * 1000;
      const left = need - (Date.now() - shown.at - cut);
      if (left > 0) await wait(left);
    }
    shown = t ? { at: Date.now(), words: t.split(/\s+/).length } : null;
    if (await p.evaluate(() => document.querySelector('#cap span').textContent)) await still();
    if (ch && !marks.some((m) => m.ch === ch)) marks.push({ ch, at: (Date.now() - started) / 1000 });
    await p.evaluate(([c, t]) => {
      const el = document.getElementById('cap');
      el.style.opacity = 0;
      setTimeout(() => {
        el.querySelector('small').textContent = c;
        // Two sentences come in one at a time (Cat, 2026-11-05): the second fades in once the first is read.
        const [one, ...rest] = t.split(/(?<=[.?!])\s+(?=[A-Z])/);
        const span = el.querySelector('span');
        span.textContent = one ?? '';
        if (rest.length) {
          const two = document.createElement('span');
          // On its own line (Cat, 2026-11-05).
          two.textContent = rest.join(' ');
          two.style.cssText = 'display:block;opacity:0;transition:opacity .5s';
          span.appendChild(two);
          setTimeout(() => (two.style.opacity = 1), 1400 + 260 * one.split(/\s+/).length);
        }
        el.style.opacity = t ? 1 : 0;
      }, 300);
    }, [ch, t]);
    await wait(400);
  };
  /** The tap ring over a control, without pressing it (for downloads and new tabs). */
  const point = async (loc, pause = 900) => {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
    await p.evaluate(() => window.scrollTo(0, 0));
    await wait(250);
    const bx = await loc.boundingBox();
    await ring(bx.x + bx.width / 2, bx.y + bx.height / 2);
    await wait(pause);
  };
  const ring = (x, y) =>
    p.evaluate(([x, y]) => {
      const t = document.getElementById('tap');
      t.style.transition = 'none';
      t.style.left = x + 'px';
      t.style.top = y + 'px';
      t.style.opacity = 1;
      t.style.transform = 'scale(.4)';
      requestAnimationFrame(() => {
        t.style.transition = 'opacity .5s .25s, transform .4s';
        t.style.transform = 'scale(1)';
        t.style.opacity = 0;
      });
    }, [x, y]);
  /** Taps a point given as fractions of a box, as a finger would (pointer down and up there). */
  const tapAt = async (loc, [fx, fy], pause = 900) => {
    const bx = await loc.boundingBox();
    const x = bx.x + fx * bx.width;
    const y = bx.y + fy * bx.height;
    await ring(x, y);
    await wait(300);
    await p.mouse.click(x, y);
    await wait(pause);
  };
  /** Scrolls the app so an element sits in the middle of the screen. */
  const show = async (loc, pause = 1200) => {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    await p.evaluate(() => window.scrollTo(0, 0));
    await wait(pause);
  };
  const tap = async (loc, pause = 900) => {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
    await p.evaluate(() => window.scrollTo(0, 0));
    await wait(250);
    const bx = await loc.boundingBox();
    await ring(bx.x + bx.width / 2, bx.y + bx.height / 2);
    await wait(350);
    await loc.click({ timeout: 2000 }).catch(() => loc.dispatchEvent('click'));
    await wait(pause);
  };
  /** Draws a line through points given as fractions of the box, with a finger dot following it. */
  const draw = async (loc, pts, pause = 1600, steps = 14) => {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await p.evaluate(() => window.scrollTo(0, 0));
    await wait(300);
    const bx = await loc.boundingBox();
    const at = ([x, y]) => [bx.x + x * bx.width, bx.y + y * bx.height];
    const path = [];
    for (let i = 0; i + 1 < pts.length; i++)
      for (let s = 0; s < steps; s++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        path.push(at([x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps]));
      }
    path.push(at(pts[pts.length - 1]));
    const pen = (x, y, o) => p.evaluate(([x, y, o]) => Object.assign(document.getElementById('pen').style, { left: x + 'px', top: y + 'px', opacity: o }), [x, y, o]);
    await pen(path[0][0], path[0][1], 1);
    await p.mouse.move(path[0][0], path[0][1]);
    await p.mouse.down();
    for (const [x, y] of path.slice(1)) {
      await p.mouse.move(x, y);
      await pen(x, y, 1);
      await wait(28);
    }
    await p.mouse.up();
    await pen(path[path.length - 1][0], path[path.length - 1][1], 0);
    await wait(pause);
  };

  // Look A, Just the form (Cat, 2026-11-04): only the thing in use shows, big, under one caption at the top. The
  // rest of the app is hidden (so its controls are pressed with dispatchEvent, found with includeHidden) and the
  // app frame is scaled onto the subject's box.
  const fit = async (sels, { top = STAGE.top, h = STAGE.h, w = 392, s: fixed, align } = {}) => {
    const list = [].concat(sels);
    const r = await f.locator('body').evaluate((b, list) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const sel of list)
        for (const el of b.ownerDocument.querySelectorAll(sel)) {
          const q = el.getBoundingClientRect();
          if (!q.width || !q.height) continue;
          x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom);
        }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }, list);
    const s = fixed ?? Math.min(h / r.h, w / r.w);
    await p.evaluate(([s, tx, ty]) => {
      document.getElementById('app').style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    }, [s, 216 - s * (r.x + r.w / 2), top + (align === 'top' ? 0 : (h - s * r.h) / 2) - s * r.y]);
  };
  /** Shows only these parts of the app, scrolled to the middle of its screen and scaled to fill the frame. */
  const focus = async (sels, opts = {}) => {
    const list = [].concat(sels);
    await f.locator('body').evaluate((b, [list, hide, ground]) => {
      const d = b.ownerDocument;
      let st = d.getElementById('demo-focus');
      if (!st) {
        st = d.createElement('style');
        st.id = 'demo-focus';
        b.appendChild(st);
      }
      st.textContent =
        'body *{visibility:hidden!important} .testing-tag{display:none!important} ' +
        // Fills and textures drawn from elsewhere in the app (the fabric on the drawing) stay drawn.
        [...list, 'defs', 'pattern', 'mask', 'clipPath'].map((x) => `${x},${x} *`).join(',') + '{visibility:visible!important} ' +
        // The window the subject sits in keeps its own chalk ground (not its other contents), so the clip looks like
        // the screen the sewist is on and the dark ink lines read (Cat, Nov 13: faint lines on black).
        (ground ? `${ground}{visibility:visible!important} ` : '') +
        // With an id's weight, so a part hidden inside the subject stays hidden.
        [hide, '.demo-play'].filter(Boolean).flatMap((x) => x.split(',')).map((x) => `${x}:not(#_),${x}:not(#_) *`).join(',') + '{visibility:hidden!important}';
    }, [list, opts.hide ?? '', opts.ground ?? '']);
    await p.evaluate(() => document.body.classList.add('focus'));
    await f.locator(list[0]).first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await wait(400);
    // Framed on part of the subject when asked (one pattern piece, big), the rest still drawn round it.
    await fit(opts.frame ?? list, opts);
  };
  /** Fades the app out, does what's given (pressing hidden controls, a new focus), and fades it back in. */
  const veil = async (fn) => {
    await p.evaluate(() => (document.getElementById('app').style.opacity = 0));
    await wait(400);
    const t0 = Date.now() / 1000;
    await fn();
    await wait(300);
    // A long wait under the veil (All round sewing the garment again) is cut down to a short beat of black.
    const t1 = Date.now() / 1000;
    // Kept to a short beat, so no blank second sits before the next caption (the EC tester walk, Nov 22).
    if (t1 - t0 > 1.0) cuts.push([t0 + 0.3, t1]);
    await p.evaluate(() => (document.getElementById('app').style.opacity = 1));
    await wait(500);
  };
  /** Lifts the title card left standing. */
  const uncard = async () => {
    await p.evaluate(() => {
      const c = document.getElementById('card');
      c.style.opacity = 0;
      setTimeout(() => (c.style.display = 'none'), 600);
    });
    await wait(900);
  };
  // The whole app, not just main: projector mode is a dialog on the body.
  const M = f.locator('body');
  /** A control in the app, found even while hidden. */
  const R = (role, name, o = {}) => M.getByRole(role, { name, exact: typeof name === 'string', includeHidden: true, ...o }).first();
  /** Presses a hidden control (no tap ring: only the subject is on screen). */
  const press = async (loc, pause = 900) => {
    await loc.dispatchEvent('click');
    await wait(pause);
  };
  /** The small line over the caption keeps the chapter's name in every clip (Cat, 2026-11-09: names of what was
   *  just picked popping up above the narration were confusing); the picture shows the pick. Kept as a no-op so
   *  each clip's script still reads as before. */
  const label = async () => {};
  /** Drags from one element's middle to another's (or to a point given as [dx, dy] from it), with the finger dot. */
  const drag = async (from, to, pause = 1400, steps) => {
    const a = await from.boundingBox();
    const b2 = Array.isArray(to) ? null : await to.boundingBox();
    const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2;
    const x1 = b2 ? b2.x + b2.width / 2 : x0 + to[0], y1 = b2 ? b2.y + b2.height / 2 : y0 + to[1];
    const box = { x: Math.min(x0, x1) - 1, y: Math.min(y0, y1) - 1, width: Math.abs(x1 - x0) + 2, height: Math.abs(y1 - y0) + 2 };
    const fr = (x, y) => [(x - box.x) / box.width, (y - box.y) / box.height];
    await draw({ boundingBox: async () => box, evaluate: async () => {} }, [fr(x0, y0), fr((x0 + x1) / 2, (y0 + y1) / 2), fr(x1, y1)], pause, steps);
  };

  await script({ main, wait, card, cap, tap, draw, point, tapAt, show, ctx, f, p, fit, focus, veil, uncard, R, press, label, drag, M, ring });
  await cdp.send('Page.stopScreencast');
  frames.sort((a, c) => a.t - c.t);
  // Every time on the clip's own clock, with the cut stretches taken out.
  const less = (t) => t - cuts.reduce((s, [a, b]) => s + Math.max(0, Math.min(t, b) - a), 0);
  const kept = frames.filter((fr) => !cuts.some(([a, b]) => fr.t > a && fr.t < b)).map((fr) => ({ ...fr, t: less(fr.t) }));
  frames.length = 0;
  frames.push(...kept);
  const endT = less(Date.now() / 1000);
  let list = 'ffconcat version 1.0\n';
  frames.forEach((fr, i) => {
    const n = `frames/${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(`${work}/${n}`, Buffer.from(fr.data, 'base64'));
    list += `file '${n}'\nduration ${Math.max((i + 1 < frames.length ? frames[i + 1].t : endT) - fr.t, 0.001).toFixed(4)}\n`;
  });
  writeFileSync(`${work}/list.txt`, list);
  await b.close();
  const vf = 'fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,format=yuv420p';
  const input = ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-vf', vf];
  execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-crf', '24', '-preset', 'medium', '-movflags', '+faststart', `../${name}.mp4`], { cwd: work, stdio: 'inherit' });
  execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-row-mt', '1', `../${name}.webm`], { cwd: work, stdio: 'inherit' });
  rmSync(work, { recursive: true, force: true });
  console.log(`${name}: length ${(endT - frames[0].t).toFixed(1)}s`);
  for (const m of marks) console.log(`  ${m.ch} from ${(less(started / 1000 + m.at) - frames[0].t).toFixed(1)}`);
}

// The sketch on Style, larger than its box allows: the length marks and drag handles (cut off at that size) hidden.
const LENGTH = '.preview-svg .handle:has([aria-label="Skirt length"])';
// The style screen's picture window: chalk, with dark ink lines (34-chalk-windows.css).
const WINDOW = 'section[aria-label="Preview"] > .preview';
const SKETCH = { h: 560, top: 160, w: 1e9, hide: '.preview-svg .handle,.preview-svg .hem-marks', ground: WINDOW };

const DEMOS = {
  // Every clip is in the Draw clip's look (A, Just the form; Cat said yes for all seven on 2026-11-05): the drawing,
  // the pattern or the tool's own picture, big, under one caption; what is picked shows in the line over it.
  style: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, drag, f } = h;
    const pick = async (c, ms = 1700) => {
      // The line over the caption keeps the chapter's name (Cat, 2026-11-09: skirt names popping up above the
      // narration were confusing); the drawing shows what was picked.
      await press(R('button', c), 0);
      await wait(ms);
    };
    await card('', 'Styling', 1200, true);
    await focus('svg.preview-svg', SKETCH);
    await uncard();
    await cap('Shape', 'Shown on an example skirt. Pick a shape, and your pattern redraws to fit you.');
    await wait(1200);
    await pick('Pencil');
    await pick('A-line');
    await cap('Length', 'Drag the hem up or down to set the length.');
    await f.locator('body').evaluate((b, L) => (b.ownerDocument.getElementById('demo-focus').textContent += ` ${L}:not(#_),${L}:not(#_) *{visibility:visible!important}`), LENGTH);
    await wait(700);
    // Straight down to Midi, found before the clip started (PREP), so no time goes on finding it.
    const svgH = (await f.locator('svg.preview-svg').boundingBox()).height;
    await drag(f.locator('svg.preview-svg circle.hit[aria-label="Skirt length"]'), [0, midiDrop * svgH], 1800);
    // No Undo part: the style screen's questions have no Undo now, only the draw and drag tools (Cat, Nov 14).
    await cap('Pattern', 'Tap Pattern to see the pieces you will cut.');
    await veil(async () => {
      await press(R('button', /^Pattern/), 900);
      // The pieces as the Pattern window shows them to work on (Cat's screen, Nov 13), big and on chalk; the whole
      // cutting sheet was too small to read.
      if (!(await f.locator('svg.point-svg').count())) await press(R('button', 'Move points'), 1200);
      await focus('svg.point-svg', { h: 540, top: 170, w: 380, ground: WINDOW });
    });
    await wait(2800);
    await cap('', '');
    await card('', 'Style it your way.', 2200, true);
  },
  // Just the form (Cat's A, 2026-11-04): only the calico garment on the form, big, with one caption at the top.
  // The screen is opened under the title card; the rest of the app is hidden and the form fills the frame.
  draw: async ({ main, wait, card, cap, draw, f, p }) => {
    // By class: with the rest hidden, the app is out of the accessibility tree.
    const form = f.locator('.form-draw svg.form-svg');
    await card('', 'Draw on your form', 1200, true);
    // Under the card, so pressed without the pointer.
    await main.locator('.drawmenu > summary').dispatchEvent('click');
    await main.getByRole('button', { name: 'Draw on your form' }).dispatchEvent('click');
    await main.getByRole('group', { name: 'What you are drawing' }).getByRole('button', { name: 'Hem', exact: true }).dispatchEvent('click');
    await f.locator('body').evaluate((b) => {
      const st = b.ownerDocument.createElement('style');
      st.textContent =
        'body *{visibility:hidden!important} .form-draw svg.form-svg,.form-draw svg.form-svg *{visibility:visible!important}' +
        ' .form-draw svg .hem-ghost text,.form-draw svg text.hint{visibility:hidden!important}';
      b.appendChild(st);
    });
    // The full-height frame first, so the scroll the drawing does later doesn't move the form.
    await p.evaluate(() => document.body.classList.add('focus'));
    await form.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await wait(600);
    // The form's box, inside the app, scaled so it fills the frame under the caption.
    const r = await form.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const { top } = STAGE;
    const s = STAGE.h / r.h;
    await p.evaluate(([s, tx, ty]) => {
      document.getElementById('app').style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    }, [s, 216 - s * (r.x + r.w / 2), top - s * r.y]);
    await wait(1000);
    await p.evaluate(() => {
      const c = document.getElementById('card');
      c.style.opacity = 0;
      setTimeout(() => (c.style.display = 'none'), 600);
    });
    await wait(900);
    const side = (n) => f.locator('.form-sides .seg button').filter({ hasText: new RegExp(`^${n}$`, 'i') }).dispatchEvent('click');
    await cap('Draw', 'Draw a line across the skirt where you want the hem.');
    await wait(1600);
    await draw(form, [[0.36, 0.55], [0.5, 0.552], [0.64, 0.55]], 1200);
    await cap('Draw', 'The skirt follows your line.');
    await wait(2200);
    await cap('Back', 'Tap Back to turn the form. Draw lower for a high-low hem.');
    await side('back');
    await wait(1600);
    await draw(form, [[0.33, 0.67], [0.41, 0.705], [0.5, 0.715], [0.59, 0.705], [0.67, 0.67]], 1200);
    await cap('Back', 'Now it is longer at the back.');
    // Stays on the back while that is said (it turned to the front under the words before).
    await wait(3600);
    await cap('', '');
    await card('', 'Draw it your way.', 2200, true);
  },
};


// The photo clip reads a photo from the eval set (a dressed mannequin, no face) with its real reading, stubbed so
// nothing is sent anywhere.
const PHOTO = 'evals/photo/photos/09-maxi.jpg';
const READING = {
  garment: 'skirt',
  worn: true,
  pieces: [{ garment: 'skirt', x: 0.5, y: 0.65 }],
  silhouette: { value: 'a_line', confidence: 'medium' },
  length: { value: 'maxi', confidence: 'high' },
  fit: { value: 'regular', confidence: 'medium' },
  shape: { hemAt: 0.95, hemFullness: 1.8, flareAt: null, confidence: 'medium' },
  extras: { volume: 'none', asymHem: 'none', pockets: false, elasticWaist: false },
  details: 'This 1970s-style floral maxi looks like a gored A-line with soft folds at the hem.',
};
// How far down the skirt's hem handle is dragged to reach Midi, found before the Style clip starts.
let midiDrop = 0;
const PREP = {
  // The Front tab's Style clip is short (Cat, Nov 21: a demo for each tab): the hem slider is stepped down to Midi to
  // learn where it sits, and back, before recording, instead of on camera.
  style: async ({ f, main, wait }) => {
    const handle = main.locator('svg.preview-svg circle.hit[aria-label="Skirt length"]');
    const hb = await handle.boundingBox();
    await handle.focus();
    let steps = 0;
    // It reads "Midi · 81.6 cm": the name, then the length.
    const midi = async () => (await handle.getAttribute('aria-valuetext'))?.startsWith('Midi');
    while (!(await midi()) && steps < 40) { await handle.press('ArrowDown'); steps++; await wait(150); }
    if (!(await midi())) throw new Error('Style clip: no Midi length on the hem slider');
    const mb = await handle.boundingBox();
    // As a share of the drawing's height: the clip shows the drawing bigger.
    midiDrop = (mb.y + mb.height / 2 - (hb.y + hb.height / 2)) / (await main.locator('svg.preview-svg').boundingBox()).height;
    for (let i = 0; i < steps; i++) { await handle.press('ArrowUp'); await wait(40); }
    await wait(1500);
  },
  // All round sews the garment from its pattern a few seconds after it opens: done before the clip starts.
  allround: async ({ f, main, wait }) => {
    // A half circle, so the cloth's feel shows in how the skirt falls.
    await main.getByRole('button', { name: 'Half circle', includeHidden: true }).first().dispatchEvent('click');
    await wait(1500);
    await main.getByRole('group', { name: 'Garment view' }).getByRole('button', { name: 'All round', exact: true }).click();
    await f.locator('canvas.all-round-canvas[data-sewn="ready"]').waitFor({ state: 'attached', timeout: 120000 });
    await wait(1500);
  },
};
const BEFORE = {
  photo: (ctx) =>
    ctx.route('**/.netlify/functions/analyze-photo', async (route) => {
      await new Promise((r) => setTimeout(r, 2600));
      await route.fulfill({ json: { ok: true, reading: READING } });
    }),
};

/** Picks from a drop-down (the paper, the fabric width) while it is hidden. */
async function pickFrom({ R, press }, group, item, ms = 1800) {
  await press(R('group', group).getByRole('button', { includeHidden: true }).first(), 400);
  await press(R('menuitemradio', item), ms);
}

/** From the style screen to Print, under the title card. */
async function toPrint({ R, press }, allTools, quick) {
  // On a phone the bar says "See the choices" until the step's questions have been scrolled into view (Nov 6);
  // only then does Review appear, as a link under the step or as the bar's own button.
  const see = R('button', /^See the choices/);
  if (await see.count()) {
    // It scrolls the questions up in a few tries (with nothing to scroll in the clip's frame, up to ~3 s).
    await press(see, 300);
    await R('button', /^Review/).waitFor({ state: 'attached', timeout: 8000 });
  }
  // One question at a time (release W on): Next through the questions until Review shows.
  for (let i = 0; i < 24 && !(await R('button', /^Review/).count()); i++) await press(R('button', /^Next/), 150);
  await press(R('button', /^Review/), quick ? 200 : 600);
  await press(R('button', 'Print my pattern'), quick ? 400 : 900);
  if (allTools) await press(R('button', 'Show all tools'), 800);
}

Object.assign(DEMOS, {
  photo: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, M, press, label, f } = h;
    await card('', 'From a photo', 1200, true);
    // Start from a photo sits in the garment drop-down itself now; the photo goes in under the card.
    await press(R('group', 'Garment').locator('.drop-button'), 500);
    await press(M.getByRole('menuitemradio', { name: /Start from a photo/, includeHidden: true }).or(M.getByRole('menuitem', { name: /Start from a photo/, includeHidden: true })).first(), 900);
    await f.locator('main input[type=file]').setInputFiles(PHOTO);
    await f.locator('.photohead h1').waitFor({ timeout: 15000 });
    await focus('img.photothumb', { h: 450, top: 200 });
    await uncard();
    await cap('Photo', 'Seen something you love? Take a photo or choose one.');
    await wait(2400);
    await cap('Read', 'The app reads its shape, length and fit.');
    // The reading, in the line over the caption.
    const reading = () => f.locator('.photosum').evaluate((el) => el.firstChild?.textContent?.trim() ?? el.textContent.replace(/Change|Done/g, '').trim());
    await label(await reading());
    await wait(2600);
    await cap('Check', 'Anything read wrong? Tap Change. Here, midi instead of maxi.');
    await wait(1200);
    await press(f.locator('.photosum button'), 400);
    await press(f.locator('.photorow').filter({ hasText: 'Length' }).getByRole('button', { name: 'Midi', exact: true, includeHidden: true }), 300);
    await label(await reading());
    await wait(2200);
    await cap('Draft', 'Your pattern is drafted to your measurements. Then style it your way.');
    await veil(async () => {
      await press(R('button', /^Draft my/), 400);
      await f.locator('svg.preview-svg').first().waitFor({ state: 'attached', timeout: 10000 });
      await wait(900);
      await focus('svg.preview-svg', SKETCH);
    });
    await wait(3000);
    await cap('', '');
    await card('', 'Snap it. Make it yours.', 2200, true);
  },
  fabric: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, label, f } = h;
    await card('', 'Fabric and the cutting layout', 1200, true);
    await press(R('tab', 'Fabric'), 700);
    // A first fabric under the card, so its palette card stands beside the drawing from the start.
    await press(R('radio', 'Cotton'), 1200);
    await focus(['svg.preview-svg', '.palette-col'], { ...SKETCH, w: 400, h: 440, top: 200 });
    await uncard();
    await cap('Fabric', 'Pick the fabric you will sew with. The drawing shows it.');
    await label('Cotton');
    await wait(1600);
    await press(R('radio', 'Linen'), 0);
    await label('Linen');
    await wait(1800);
    const colour = f.locator('[role=radiogroup][aria-label*="olour"] [role=radio]');
    if ((await colour.count()) > 2) {
      await press(colour.nth(2), 0);
      await wait(1800);
    }
    await cap('Print', 'Checks or stripes? Pick one, and the pieces are placed so they match.');
    await wait(900);
    await press(f.locator('.printtile').filter({ hasText: 'Checks' }).first(), 0);
    await label('Checks, stripes');
    await wait(2000);
    await cap('Cutting layout', 'On Print, the cutting layout shows where each piece goes on your fabric.');
    await veil(async () => {
      // Quick, as the screen is dark meanwhile.
      await toPrint(h, false, true);
      await focus('.lay-box');
    });
    // The width and the metres to buy, from the plan's own description.
    const metres = async () =>
      label(await f.locator('svg.layplan').evaluate((el) => (el.getAttribute('aria-label') ?? '').replace(/^Cutting layout on /, '').replace(/ fabric, /, ' · ').replace(/ metres?.*$/, ' m')));
    await metres();
    await wait(2600);
    await cap('Width', 'Set your fabric’s width. The layout moves the pieces to fit.');
    await wait(900);
    for (const w of ['150 cm wide', '115 cm wide']) {
      await pickFrom(h, 'Fabric width', w, 300);
      await focus('.lay-box');
      await metres();
      await wait(1900);
    }
    await cap('', '');
    await card('', 'Buy just what you need.', 2200, true);
  },
  print: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, label, f, p } = h;
    // The pages at the frame's width, from the top; the rest is shown by panning down.
    const TILES = { w: 400, h: 1e9, top: 236, align: 'top' };
    const pan = async (ms) => {
      const r = await f.locator('.preview.tiles').evaluate((el) => el.getBoundingClientRect().height);
      await p.evaluate(([ms, r]) => {
        const app = document.getElementById('app');
        const m = app.style.transform.match(/translate\(([-\d.]+)px, ?([-\d.]+)px\) scale\(([\d.]+)\)/);
        const [tx, ty, s] = m.slice(1).map(Number);
        app.style.transition = `transform ${ms}ms ease-in-out, opacity .35s`;
        app.style.transform = `translate(${tx}px,${ty - Math.max(0, s * r - (740 - 236))}px) scale(${s})`;
      }, [ms, r]);
      await wait(ms + 300);
    };
    await card('', 'Printing your pattern', 1200, true);
    await toPrint(h, false);
    // On a phone the pages fold behind one line. Since the declutter (Nov 21) a paper's pages open with a fold about
    // them instead; See the pages stays for projector and A0.
    const seePages = R('button', /^See the (\d+ )?pages?/);
    if (await seePages.count()) await press(seePages, 800);
    else {
      const fold = f.locator('details.pages-fold');
      if ((await fold.count()) && !(await fold.evaluate((el) => el.open))) await fold.locator('summary').evaluate((el) => el.click());
      await wait(800);
    }
    await focus('.preview.tiles', TILES);
    await uncard();
    await cap('Paper', 'Pick your paper size. The pattern splits into pages to fit.');
    await wait(1400);
    for (const paper of ['A4', 'US Letter']) {
      await veil(async () => {
        await pickFrom(h, 'Paper', paper, 500);
        await focus('.preview.tiles', TILES);
      });
      await label(paper);
      await wait(1700);
    }
    await cap('Pages', 'Each page is numbered, so you know where it goes.');
    await pan(5200);
    await cap('Tape', 'Trim each page. Line up the half diamonds and tape the pages together.');
    await wait(3000);
    await cap('Download', 'Download the PDF. Print it at 100%, not “fit to page”.');
    await wait(3000);
    await cap('', '');
    await card('', 'Print it. Tape it. Cut it.', 2200, true);
  },
  // Projector mode (Cat, 2026-10-29: its own demo). Its In testing tag is left out, as in the How it works film.
  projector: async (h) => {
    // Only the projected picture: the tools and hints around it hidden.
    const PJ = { h: 560, top: 168, hide: '.projector-tools,.pj-top,.pj-hint,.projector-panel' };
    const { wait, card, cap, focus, veil, uncard, R, press, label, draw, drag, f } = h;
    await card('', 'Projecting your pattern', 1200, true);
    await toPrint(h, false);
    await pickFrom(h, 'Paper', 'Projector', 800);
    // Full screen would leave the clip's frame; projector mode stays inside the app.
    await f.locator('body').evaluate((b) => (b.ownerDocument.defaultView.Element.prototype.requestFullscreen = () => Promise.resolve()));
    await press(R('button', 'Open projector mode'), 1200);
    await focus('.projector-stage', PJ);
    await uncard();
    await cap('Line up', 'Point your projector at your cutting mat. Drag each corner onto a corner of the mat’s grid.');
    await wait(1200);
    for (const [i, d] of [[0, [-22, -18]], [2, [22, 18]]]) await drag(f.locator('.pj-corner .pj-hit').nth(i), d, 900);
    await cap('Check', 'Lay a ruler across the square. Each side should be 10 cm.');
    await press(R('button', /^Next: check/), 0);
    await wait(2800);
    await cap('Project', 'Each piece shows at its real size. Drag it into place on your fabric.');
    await veil(async () => {
      await press(R('button', 'Yes: start projecting'), 900);
      await focus('.projector-stage', PJ);
    });
    const stage = f.locator('div.projector-stage');
    await draw(stage, [[0.5, 0.45], [0.47, 0.42], [0.44, 0.4]], 1200);
    await cap('Turn', 'Turn or flip it to fit your fabric.');
    await wait(700);
    await press(R('button', /^Turn 90/), 0);
    await label('Turn');
    await wait(1600);
    await press(R('button', 'Flip'), 0);
    await label('Flip');
    await wait(1600);
    await cap('Pieces', 'Cut it out, then tap Next piece.');
    await wait(900);
    await press(R('button', 'Next piece'), 2200);
    await cap('', '');
    await card('', 'Cut straight from the cloth.', 2200, true);
  },
  scale: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, label, tapAt, f } = h;
    await card('', 'Checking the true size', 1200, true);
    await toPrint(h, true);
    await press(R('button', 'See a piece at true size'), 1200);
    // Room for the card shape to grow.
    await focus('.calcard', { s: 1.0, top: 230, h: 300 });
    await uncard();
    await cap('Card', 'Hold a bank card on the screen. Make the box match the card.');
    await wait(1200);
    for (let i = 0; i < 6; i++) await press(R('button', 'Larger'), 300);
    await wait(1400);
    await cap('Measure', 'Now the piece shows at its real size. Tap two points to measure.');
    await veil(async () => {
      await press(R('button', 'It matches the card'), 1200);
      await focus('.truescale-pan');
    });
    const pan = f.locator('.truescale-pan');
    // What the app reads out, in the line over the caption.
    const reading = async () => label(await f.locator('.truescale .reading').first().textContent().catch(() => ''));
    await wait(600);
    await tapAt(pan, [0.2, 0.25], 700);
    await tapAt(pan, [0.75, 0.7], 300);
    await reading();
    await wait(2000);
    await cap('Seam', 'Or tap along a seam to see how long it is.');
    await press(R('button', 'Walk a seam'), 900);
    await tapAt(pan, [0.02, 0.5], 300);
    await reading();
    await wait(2400);
    await cap('', '');
    await card('', 'Check it before you cut.', 2200, true);
  },
  // The tick and the How much control first, then the corrected pattern (Cat, 2026-11-05: the tick was never shown).
  fitting: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, label, tapAt, f } = h;
    await card('', 'After your toile', 1200, true);
    await toPrint(h, true);
    // Either name: the button is going back to toile (Cat, Nov 21: "I like toile").
    await press(R('button', /^I’ve tried on (a|my) (toile|test version)$/), 1200);
    // Pulls across the hips: the first issue of the first group (by place, as React rewrites its class on a tick).
    const ISSUE = 'main fieldset.group:first-of-type > .issue:first-of-type';
    // Top-aligned at a fixed size, so the How much control can open below without the row moving.
    await focus(ISSUE, { s: 1.05, align: 'top', top: 300 });
    await uncard();
    await cap('Tick', 'Tried on your toile? Tick what you see, like pulling across the hips.');
    await wait(1600);
    // The box is drawn by the label; a tap on its left end ticks it.
    await tapAt(f.locator(`${ISSUE} label.check`), [0.05, 0.2], 1600);
    await cap('Amount', 'Then set how much to fix it.');
    await wait(900);
    const more = f.locator(`${ISSUE} button[aria-label="More"]`);
    await tapAt(more, [0.5, 0.5], 900);
    await tapAt(more, [0.5, 0.5], 1600);
    await cap('Correction', 'Your pattern is corrected the way a pattern cutter would. Dashed line: before. Solid line: after.');
    await veil(async () => {
      await focus('svg.fitprev', { w: 330, h: 480, top: 230 });
    });
    await wait(1200);
    await cap('Save', 'Save it as version 2, then print the new pattern.');
    await wait(1200);
    await cap('', '');
    await card('', 'Fitted to you.', 2200, true);
  },
  // Draw a line on the pattern (Design: Pattern tools, Cat's P2; Cat, 2026-11-07: a demo for it): the skirt's pieces
  // alone, big, a line drawn down the front to spread it open, the handle dragged to open it more, then a line across
  // the back's hip cut off as a yoke.
  patterns: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, label, drag, draw, f } = h;
    // Narrower than the frame, so the front still fits once it is spread open.
    const PIECES = { h: 540, top: 170, w: 380, ground: WINDOW };
    const piece = (n) => f.locator(`path.pe-piece[data-piece="${n}"]`);
    await card('', 'Draw a line on your pattern', 1200, true);
    await press(R('group', 'Preview view').getByRole('button', { name: /^Pattern/, includeHidden: true }), 900);
    await press(R('button', 'Move points'), 1200);
    await focus('svg.point-svg', PIECES);
    await uncard();
    await cap('Pattern', 'Shown on an example skirt. These are your pattern pieces. Draw a line across one to change it.');
    await wait(1400);
    await draw(piece('Skirt front'), [[0.62, 0.3], [0.61, 0.6], [0.6, 0.9]], 900);
    await cap('Spread', 'Choose what the line does. Here, spread it open.');
    await label('Spread it open');
    await press(R('button', /Spread it open/), 1600);
    await focus('svg.point-svg', PIECES);
    await cap('Spread', 'Drag the round handle to open it more. The hem gets fuller.');
    await wait(1200);
    await drag(f.locator('circle.pe-open'), [60, 0], 1800);
    await press(f.locator('.pe-done').first(), 600);
    await cap('New piece', 'Or draw across the hip and cut it off as a new piece. Here, a yoke.');
    await wait(1200);
    await draw(piece('Skirt back'), [[0.12, 0.33], [0.45, 0.35], [0.75, 0.36]], 800);
    await label('Make a new piece');
    await press(R('button', 'Make a new piece'), 1800);
    await veil(async () => {
      await press(f.locator('.pe-done').first(), 400);
      await focus('svg.point-svg', PIECES);
    });
    await cap('Edited', 'Notches are added so the pieces match. To start again, tap Start again.');
    await wait(1800);
    await cap('', '');
    await card('', 'Cut it your way.', 2200, true);
  },
  // Shop the fabric (Cat, 2026-11-07: a demo for the partner shops' catalogues): a fabric type tapped, the shops'
  // own swatches, a search, a pick on the drawing with how much to buy, and Buy.
  shop: async (h) => {
    const { wait, card, cap, focus, fit, veil, uncard, R, press, label, f } = h;
    const LIST = { w: 392, h: 470, top: 240 };
    await card('', 'Shop the fabric', 1200, true);
    await press(R('tab', 'Fabric'), 700);
    await press(R('radio', 'Silk'), 2600);
    await f.locator('.shopfab-tile.photo').first().waitFor({ state: 'attached', timeout: 20000 });
    await wait(1500);
    // The list is taller than the screen: shown from its top (its heading and search), at the app's own size.
    const fromTop = async () => {
      await focus('.shopwrap', LIST);
      await f.locator('.shopwrap').evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await wait(300);
      await fit('.shopwrap', { s: 1.05, top: 236, align: 'top' });
    };
    await fromTop();
    await uncard();
    await cap('Shops', 'Pick a kind of fabric. Thousands from our partner shops show, with their own swatches.');
    await label('Silk');
    await wait(2400);
    await cap('Search', 'Looking for something? Search. Here, emerald.');
    await wait(1200);
    const search = f.locator('input.shopsearch');
    await search.pressSequentially('emerald', { delay: 140 });
    await wait(1600);
    await fromTop();
    await wait(1800);
    await cap('Pick', 'Pick one. The drawing shows it in that fabric.');
    await wait(900);
    const pick = f.locator('.shopfabs [role=radio]').first();
    await label((await pick.getAttribute('aria-label')) ?? '');
    await veil(async () => {
      await press(pick, 1200);
      await focus('svg.preview-svg', SKETCH);
    });
    await wait(2400);
    await cap('Buy', 'How much to buy, about what it costs, and Buy opens it at the shop.');
    await veil(async () => {
      await focus('.buystrip', { w: 392, h: 300, top: 300 });
    });
    await wait(2600);
    await cap('', '');
    await card('', 'Find the cloth. Buy just what you need.', 2200, true);
  },
  // The All round tab's own demo (Cat, Nov 21: each tab's Demo shows that tab's tools): turning the garment, the fit
  // map, the cloth's feel and a double tap to look closer, each as the tab has them (no Look closer button since Cat's
  // Nov 29 pick: Enlarge sits top right like every view).
  allround: async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, drag, f } = h;
    const ROUND = { w: 432, h: 560, top: 160 };
    const canvas = f.locator('canvas.all-round-canvas');
    // By the window's own buttons: the style steps have a Fabric too.
    const tool = (n) => f.locator('.all-round-tools button').filter({ hasText: new RegExp(`^${n}$`) }).first();
    // A change sews the garment again, which is slow in the recording browser: done under the veil, so the clip
    // shows no black gap while it settles.
    const settled = async () => {
      await f.locator('canvas.all-round-canvas[data-sewn="ready"]').waitFor({ state: 'attached', timeout: 120000 });
      await wait(1200);
    };
    await card('', 'All round', 1200, true);
    // Under a veil, so the slow first frame of the turning garment is cut from the time the card stands.
    await veil(() => focus(['canvas.all-round-canvas'], ROUND));
    await uncard();
    await cap('Turn', 'Drag to turn it, and see every side.');
    await wait(900);
    // Few steps: each turn redraws the sewn garment, slow in the recording browser.
    await drag(canvas, [320, 0], 2600, 4);
    await cap('Fit map', 'Tap Fit map, under the view at the right, to see the room your pattern leaves around you.');
    await veil(async () => {
      await press(tool('Fit map'), 1200);
      await settled();
      await focus(['canvas.all-round-canvas', '.all-round-key'], ROUND);
      await wait(1500);
    });
    await wait(3000);
    // The garment alone, big: the Feel buttons are too small to read in the frame, so the caption names them.
    await cap('Feel', 'Tap Feel, beside it, to make the cloth softer or stiffer, lighter or heavier. Here, softer, then stiffer.');
    // Two looks, each settled under the veil: softer, then stiffer (two taps, from softer).
    await veil(async () => {
      if (!(await f.locator('.all-round-feel.open').count())) await press(tool('Feel'), 600);
      await press(R('button', 'Softer'), 600);
      await settled();
      await focus(['canvas.all-round-canvas'], ROUND);
      await wait(1500);
    });
    await wait(3600);
    await veil(async () => {
      await press(R('button', 'Stiffer'), 400);
      await press(R('button', 'Stiffer'), 600);
      await settled();
      await focus(['canvas.all-round-canvas'], ROUND);
      await wait(1500);
    });
    await wait(3600);
    await cap('Closer', 'Double-tap to look closer.');
    await wait(1200);
    // A real double tap on the garment, with the tap ring, as a finger does it (two quick presses in one place).
    {
      const bx = await canvas.boundingBox();
      const x = bx.x + bx.width / 2;
      const y = bx.y + bx.height * 0.42;
      await h.ring(x, y);
      await wait(300);
      await h.p.mouse.dblclick(x, y, { delay: 40 });
    }
    await wait(4200);
    await cap('', '');
    await card('', 'See it all round before you cut.', 2200, true);
  },

});

// The testers' own garments (Cat, Nov 13: "move forward with all fixes"): the Style and Draw a line on your pattern
// clips again, each on the collection look its testers sew, so the clip shows the garment on their screen. The app
// plays the one for the garment open (DemoButton's kinds). Recorded as style-<kind> and patterns-<kind>.
const KINDS = {
  dress: {
    // The spread down the back, clear of its waist dart; the yoke across the front, above the bust dart.
    look: 'Blush Shift', fit: 'Relaxed', length: 'Dress length', drop: 60, front: 'Dress back', back: 'Dress front',
    spread: [[0.72, 0.6], [0.71, 0.78], [0.7, 0.96]], fuller: 'The hem gets fuller.',
    cut: [[0.02, 0.2], [0.5, 0.2], [0.98, 0.2]], cutSays: 'Or draw across a piece and cut it off as a new piece. Here, a front yoke.',
  },
  bodice: {
    // Starts from Regular, so picking Relaxed widens it only a little and the drawing keeps its frame (from the
    // look's Fitted the drawing jumped bigger). The hem goes up: dragged down past the hip, the peplum top became a
    // plain hip-length top on screen. Down a little now (Nov 21): the look starts at its shortest peplum, so up no longer moves it. Fewer steps on the drag: the peplum redraws slowly at each one, so the full
    // drag took near twenty seconds.
    look: 'Ice Peplum Top', fit: 'Relaxed', from: 'Regular', length: 'Bodice length below the waist',
    // The dot on the peplum top moves the seam the peplum hangs from, not the hem (the EC tester walk, Nov 22).
    lengthSays: 'Drag the dot to move the peplum seam up or down.', drop: 36, steps: 4, front: 'Peplum front', back: 'Bodice centre back',
    spread: [[0.5, 0.1], [0.5, 0.5], [0.5, 0.92]], fuller: 'The peplum gets fuller.',
    // Framed smaller: the peplum front opens wide and high once spread.
    zoom: { w: 190, h: 290, top: 300 },
    cut: [[0.04, 0.3], [0.5, 0.31], [0.96, 0.32]], cutSays: 'Or draw across a piece and cut it off as a new piece. Here, a back yoke.',
  },
  trousers: {
    // Now sold in The Lilac Lace Set, so its own button is Make the trouser.
    look: 'Chocolate Barrel Trouser', make: 'Make the trouser', fit: 'Regular', length: 'Trouser length', drop: -60, front: 'Trousers front', back: 'Trousers back',
    spread: [[0.5, 0.6], [0.5, 0.78], [0.5, 0.97]], fuller: 'The leg gets wider at the hem.',
    cut: [[0.1, 0.12], [0.5, 0.13], [0.9, 0.14]], cutSays: 'Or draw across the hip and cut it off as a new piece. Here, a yoke.',
  },
};
for (const [kind, k] of Object.entries(KINDS)) {
  // Opened from the collection before the clip starts, as a tester's own look is.
  const open = async ({ f, main, wait }) => {
    // From the link under the garment's name: the drop-down no longer lists the collection (the declutter, Nov 21).
    await main.locator('.collection-go').first().click();
    await wait(1500);
    await main.getByRole('listitem').filter({ has: f.getByRole('heading', { name: k.look, exact: true }) }).getByRole('button', { name: k.make ?? 'Make this look' }).click();
    // A look opens on itself, ready to print (Nov 14); Change a detail goes on to the style screen the clips show.
    await main.getByRole('button', { name: 'Change a detail' }).click();
    await main.getByRole('heading', { level: 1, name: new RegExp(k.look, 'i') }).waitFor({ timeout: 20000 });
    await wait(2500);
  };
  PREP[`patterns-${kind}`] = open;
  PREP[`style-${kind}`] = async (h) => {
    await open(h);
    if (!k.from) return;
    await h.main.getByRole('button', { name: new RegExp(`^${k.from}`) }).first().dispatchEvent('click');
    await h.wait(2500);
  };
  DEMOS[`style-${kind}`] = async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, drag, f } = h;
    const handle = `.preview-svg .handle:has([aria-label="${k.length}"])`;
    await card('', 'Styling', 1200, true);
    await focus('svg.preview-svg', SKETCH);
    await uncard();
    await cap('Fit', `Pick how close it fits. Here, ${k.fit.toLowerCase()}. The pattern redraws to fit you.`);
    await wait(1000);
    await press(R('button', new RegExp(`^${k.fit}`)), 0);
    await wait(2600);
    await cap('Length', k.lengthSays ?? 'Drag the hem up or down to set the length.');
    await f.locator('body').evaluate((b, L) => (b.ownerDocument.getElementById('demo-focus').textContent += ` ${L}:not(#_),${L}:not(#_) *{visibility:visible!important}`), handle);
    await wait(900);
    await drag(f.locator(`svg.preview-svg circle.hit[aria-label="${k.length}"]`), [0, k.drop], 2200, k.steps);
    // No Undo part: the style screen's questions have no Undo now, only the draw and drag tools (Cat, Nov 14).
    await cap('Pattern', 'Tap Pattern to see the pieces you will cut.');
    await veil(async () => {
      await press(R('button', /^Pattern/), 900);
      if (!(await f.locator('svg.point-svg').count())) await press(R('button', 'Move points'), 1200);
      await focus('svg.point-svg', { h: 540, top: 170, w: 380, ground: WINDOW });
    });
    await wait(2800);
    await cap('', '');
    await card('', 'Style it your way.', 2200, true);
  };
  DEMOS[`patterns-${kind}`] = async (h) => {
    const { wait, card, cap, focus, veil, uncard, R, press, drag, draw, f } = h;
    const PIECES = { h: 540, top: 170, w: 380, ground: WINDOW };
    const piece = (n) => f.locator(`path.pe-piece[data-piece="${n}"]`);
    // All the pieces first, then only the one being changed, big (Cat, Nov 14: with every piece on screen the top and
    // the dress got busy). Narrower than the frame, so the piece still fits once it is spread open. The pieces cut
    // from it show with it at the end. The marks of lines drawn earlier (on other pieces too) are hidden; the one in
    // use stays.
    const only = (...names) => {
      const not = names.map((n) => `:not([data-piece="${n}"])`).join('');
      return {
        h: k.zoom?.h ?? 360, top: k.zoom?.top ?? 270, w: k.zoom?.w ?? 200, ground: WINDOW,
        frame: names.map((n) => `path.pe-piece[data-piece="${n}"]`).join(','),
        hide: [`g:has(> path.pe-piece${not})`, `circle.pe-point${not}`, `path.pe-ghost${not}`, 'rect.pe-cut:not(.on)'].join(','),
      };
    };
    const names = () => f.locator('path.pe-piece').evaluateAll((es) => es.map((e) => e.dataset.piece));
    await card('', 'Draw a line on your pattern', 1200, true);
    await press(R('group', 'Preview view').getByRole('button', { name: /^Pattern/, includeHidden: true }), 900);
    if (!(await f.locator('svg.point-svg').count())) await press(R('button', 'Move points'), 1200);
    await focus('svg.point-svg', PIECES);
    await uncard();
    await cap('Pattern', 'These are your pattern pieces. Draw a line across one to change it.');
    await wait(2200);
    await veil(() => focus('svg.point-svg', only(k.front)));
    await draw(piece(k.front), k.spread, 900);
    await cap('Spread', 'Choose what the line does. Here, spread it open.');
    await press(R('button', /Spread it open/), 1600);
    await cap('Spread', `Drag the round handle to open it more. ${k.fuller}`);
    await wait(1200);
    await drag(f.locator('circle.pe-open'), [40, 0], 1800);
    await press(f.locator('.pe-done').first(), 600);
    await veil(() => focus('svg.point-svg', only(k.back)));
    await cap('New piece', k.cutSays);
    await wait(1200);
    const had = await names();
    await draw(piece(k.back), k.cut, 800);
    await press(R('button', 'Make a new piece'), 1800);
    await veil(async () => {
      await press(f.locator('.pe-done').first(), 400);
      // The piece and the new one cut from it.
      await focus('svg.point-svg', only(k.back, ...(await names()).filter((n) => !had.includes(n))));
    });
    await cap('Edited', 'Notches are added so the pieces match. To start again, tap Start again.');
    await wait(2200);
    await cap('', '');
    await card('', 'Cut it your way.', 2200, true);
  };
}

mkdirSync(OUT, { recursive: true });
for (const [name, script] of Object.entries(DEMOS)) if (!ONLY || ONLY === name) await record(name, script, BEFORE[name]);
