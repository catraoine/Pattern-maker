// Records the measuring clips shown in each How to do it sheet (src/ui/HowClip.tsx) from measure3d.html, in the drawn
// look Cat locked on Dec 9 (the calico model with a face, lines only, seams, a low knot) on flat chalk (Dec 15: the
// sheet is a chalk card, and the clip sits in it seamlessly). The drawn look already draws each frame at twice the
// clip's size and brings it down (createMeasureScene), which keeps the tape and the ink crisp (Cat, Dec 10).
// One quick blink in each clip (Cat, Dec 15: "i want blink"; Dec 9: "blink very occasionally"): her lids down for
// four frames (about 0.13 s), about 60% through: after the tape has landed, while the view is in close, and before a
// girth clip turns her to check the tape, so the eye is not pulled two ways at once.
// Usage: npx vite --port 5199, then node scripts/record-measure-clips.mjs public/measure-clips [ids...]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'public/measure-clips';
const APP = process.env.APP ?? 'http://localhost:5199';
// No words in the clips (Cat, Dec 15): at the How to do it card's size they could not be read, and the steps just under
// the clip say the same. The page can still write them (its __frame text) if they are ever wanted back.
const ALL = ['string', 'waist', 'full_hip', 'waist_to_hip', 'front_waist_to_hip', 'back_waist_to_hip', 'waist_to_knee', 'waist_to_floor', 'crotch_depth', 'crotch_length', 'full_bust', 'high_bust', 'neck', 'shoulder_width', 'shoulder_length', 'across_back', 'across_front', 'nape_to_waist', 'front_hps_to_waist', 'bust_depth', 'apex_separation', 'front_shoulder_slope', 'back_shoulder_slope', 'armscye', 'upper_arm', 'wrist', 'arm_length'];
// Stills go to a scratch folder, never the published one.
const STILL_DIR = process.env.STILL_DIR ?? `${tmpdir()}/measure-stills`;
const IDS = process.argv.length > 3 ? process.argv.slice(3) : ALL;
const W = 720, H = 1280, FPS = 30, T = 13;
const LOOK = 'drawn=1&bg=chalk&face=%23cfb98e&ink=%232b2418&tw=2.5&line=1.7&hair=bun&seams=1';
const GIRTH = new Set(['waist', 'full_hip', 'full_bust', 'high_bust', 'neck']);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerp = (a, b, u) => a + (b - a) * u;
// The whole figure, head and feet, with the words clear of her feet (Dec 9: the old wide view cut her head off).
const BLINK = Math.round(7.65 * FPS);
const WIDE = { aim: [0, 1.45, 0], dist: 23.5, rise: 0.8 };

async function record(b, id) {
  const work = `${tmpdir()}/measure-clips/${id}`;
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  // Crotch depth is taken sitting on a hard chair (its steps say so), so its clip shows her seated on one.
  const whole = id === 'arm_length' ? 'poisedbent' : id === 'crotch_depth' ? 'seated' : 'poised';
  await p.goto(`${APP}/measure3d.html?id=${id}&w=${W}&h=${H}&whole=${whole}&${LOOK}`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 180000 });
  const v = await p.evaluate(() => window.__view);
  const isString = id === 'string';
  const girth = GIRTH.has(id);
  // Never in so close the form is lost: a third further back than the shot's own view.
  const close = { aim: v.aim, dist: v.dist * 1.35, rise: (v.rise ?? 0.3) * 1.2 };
  const n = Math.round(T * FPS);
  // STILLS=1,4,8 renders only those seconds, as pngs beside the clip, for a look before a full take.
  const stills = process.env.STILLS?.split(',').map(Number);
  for (const i of stills ? stills.map((t) => Math.round(t * FPS)) : Array.from({ length: n }, (_, k) => k)) {
    const s = i / FPS;
    const z = ease(seg(s, 1.4, 4.0)) * (1 - ease(seg(s, 11.2, 12.9)));
    const play = isString ? 0 : ease(seg(s, 4.0, 7.6));
    const check = girth ? ease(seg(s, 7.8, 9.0)) * (1 - ease(seg(s, 9.4, 10.6))) : 0;
    const spin = isString ? ease(seg(s, 4.2, 8.4)) * Math.PI * 2 : 0;
    const aim = [0, 1, 2].map((k) => lerp(WIDE.aim[k], close.aim[k], z));
    const f = {
      play, turn: v.turn - check * 1.45 + spin, lookY: aim[1], aim, dist: WIDE.dist * (close.dist / WIDE.dist) ** z * (1 + 0.6 * check), rise: lerp(WIDE.rise, close.rise, z),
      string: isString ? ease(seg(s, 4.2, 8.4)) : 1, knot: isString ? ease(seg(s, 8.4, 9.0)) : 1,
      blink: i >= BLINK && i < BLINK + 4,
    };
    await p.evaluate((f) => window.__frame(f), f);
    await p.screenshot({ path: `${work}/f${String(i).padStart(4, '0')}.png` });
  }
  await p.close();
  if (stills) {
    for (const t of stills) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${work}/f${String(Math.round(t * FPS)).padStart(4, '0')}.png`, `${STILL_DIR}/${id}-${t}s.png`]);
    return;
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', `${work}/f%04d.png`, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', `${OUT}/${id}.mp4`]);
  // Its first frame as the poster, shown while the clip loads.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${work}/f0000.png`, '-q:v', '4', `${OUT}/${id}.jpg`]);
  rmSync(work, { recursive: true, force: true });
  console.log('done', id);
}

mkdirSync(OUT, { recursive: true });
mkdirSync(STILL_DIR, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const id of IDS) await record(b, id);
await b.close();
