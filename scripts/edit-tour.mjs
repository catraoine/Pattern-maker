// Cuts the How it works film from the shots scripts/record-tour-shots.mjs records, with its words set in the app's
// own type and the lofi track (scripts/tour-music.m4a) under it. Needs the app running (npx vite --port 5173) for
// the fonts, and ffmpeg. Usage: node scripts/edit-tour.mjs <shots dir> [out.mp4] [--wide]
// --wide cuts the computer's film from the shots record-tour-shots.mjs --wide records (Cat, 2026-10-22).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

// FILM_DRESS=flutter: the takes recorded with TOUR_DRESS=flutter (Cat's pick of Dec 9): its words and its plain butter cloth.
const FLUTTER = process.env.FILM_DRESS === 'flutter';
// FILM_DRESS=ivory: the takes recorded with TOUR_DRESS=ivory (Cat, Dec 10: the drop waist in ivory, so the form fades into it).
const IVORY = process.env.FILM_DRESS === 'ivory';
// FILM_DRESS=gown: the takes recorded with TOUR_DRESS=gown (Cat, Dec 29: "re-record it all as the gown"), the boned
// cami corset and full circle maxi in her shibori silk, ending on "Drafted to you." (round 2 picks 1B and 2A).
const GOWN = process.env.FILM_DRESS === 'gown';
const WIDE = process.argv.includes('--wide');
const [shotsArg, outArg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const SHOTS = resolve(shotsArg ?? (WIDE ? 'tour-shots-wide' : 'tour-shots'));
const OUT = resolve(outArg ?? (WIDE ? 'public/tour/walkthrough-wide.mp4' : 'public/tour/walkthrough.mp4'));
const APP = 'http://127.0.0.1:5173';
const MUSIC = resolve('scripts/tour-music.m4a');
const [W, H] = WIDE ? [1920, 1080] : [1080, 1920];
const FPS = 30;
// The words are laid out at the size the app's screens were recorded at, then drawn at the film's size.
const [VW, VH] = WIDE ? [1440, 810] : [432, 768];
// The gown's ending, as on Cat's round 2 sheet (Dec 29): on a phone the gown 0.92 of the height, centred a little low,
// the words across its waist; on a computer the gown 0.94 high left of centre, the words on two lines to its right.
// gh = gown height, cx/cy = its centre, wl = the words' left edge (null = centred), ty = the words' height on the gown.
const GOWN_END = WIDE ? { gh: 0.94, cx: 0.40, cy: 0.5, wl: 0.55, ty: 0.30, size: 120 } : { gh: 0.92, cx: 0.5, cy: 0.52, wl: null, ty: 0.335, size: 66 };
const GOWN_CROP_WIDE = process.env.GOWN_CROP_WIDE ?? '718,126,484,918';
const INK_EDGE = '1px 0 0 rgba(0,0,0,.75),-1px 0 0 rgba(0,0,0,.75),0 1px 0 rgba(0,0,0,.75),0 -1px 0 rgba(0,0,0,.75),0 0 4px rgba(0,0,0,.65)' + (WIDE ? ',0 0 10px rgba(0,0,0,.4)' : '');
const work = mkdtempSync(join(tmpdir(), 'edit-'));

// Words: each a transparent picture the film's size, drawn by the browser in the app's fonts.
const LOCAL_CHROMIUM = '/opt/pw-browsers/chromium';
const b = await chromium.launch(existsSync(LOCAL_CHROMIUM) ? { executablePath: LOCAL_CHROMIUM } : {});
const page = await (await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: W / VW })).newPage();
await page.goto(APP);
await page.waitForTimeout(1500);
const CSS = `
  html,body{margin:0;background:transparent!important;width:${VW}px;height:${VH}px;overflow:hidden}
  /* The app now lays its wall on a fixed layer of its own (body::before), which would paint behind every line of words. */
  html::before,html::after,body::before,body::after{display:none!important}
  .f{position:fixed;inset:0;color:#efe4cc;font-family:'Instrument Sans',sans-serif}
  .k{font:400 10px/1 'Chakra Petch',monospace;letter-spacing:.34em;text-transform:uppercase;color:#d9c49b}
  .r{width:96px;height:1px;background:#d9c49b;margin:18px 0}
  /* The film's words are champagne, its own voice apart from the app's cream (Cat, 2026-10-31: the gold looked bad). */
  .t{color:#d9c49b;font-family:'Archivo Variable',sans-serif;font-stretch:87%;font-weight:600;text-transform:uppercase;line-height:.9;letter-spacing:.005em;margin:0}
  /* The captions over the app (Cat's V5, 2026-11-06): sentence case, one line, big enough to be read at once, so the
     viewer knows where to look. Blush and bolder in the app's own font (Cat, Nov 18: more prominent; the film still
     asked for Space Grotesk, which the app no longer loads, so the words had fallen back to a plain font). */
  .n{color:#f2c2b8;font-family:'Instrument Sans',sans-serif;font-weight:600;text-transform:none;font-stretch:100%;line-height:1.1;letter-spacing:-0.005em;white-space:nowrap;margin:0}
  .l{color:#d9c49b;font-weight:300;font-size:17px;line-height:1.45;margin:0}
  .mid{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
  .mid .r{margin:20px auto}`;
// Cat's cement wall (Dec 7: the film starts "smoothly from the new welcome screen" and the concrete carries through to
// the end): what was the film's black is the app's own wall, the picture the app lays behind its wall screens, framed
// the way the app frames it on the page the takes were recorded at, so a take's own wall and the film's meet unseen.
const WALL_URL = WIDE ? '/wall/cement-wide.jpg' : '/wall/cement-tall.jpg';
const WALL_CSS = `html,body{background:#5f5f5f url(${WALL_URL}) center/cover no-repeat!important}`;
let n = 0;
async function words(html, { solid = false } = {}) {
  const file = join(work, `w${n++}.png`);
  await page.evaluate(([css, h, s, WALL_CSS]) => {
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    const st = document.createElement('style'); st.dataset.edit = '1'; st.textContent = css + (s ? WALL_CSS : ''); document.head.appendChild(st);
    document.body.innerHTML = h;
  }, [CSS, html, solid, WALL_CSS]);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: !solid });
  return file;
}
// The film ends on the house's wordmark (the app icon's stacked MAISON TRACÉ) and the site, for wherever it plays
// without the player's corner, such as the YouTube trailer (Cat, 2026-10-24).
const LOGO = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8').replace(/<rect[^>]*\/>/, '').replace('viewBox="0 0 512 512"', 'viewBox="70 170 372 180"');
// The dress turning all round, faded into the wall behind the last line (Cat, Dec 10: "just show the three d faded
// spinning behind drafted to you at the end"; "start facing forward and slightly to my right, her left"): from the
// point in the turn where she faces front, angled to her left, coming round to face front; black drops out (screen).
// The turn a beat longer, the words coming in later and fading in softly as they write (Cat, Dec 11).
const END_TURN = Number(process.env.END_TURN ?? 6.6);
// The dress starts fainter and comes up more solid as it turns (Cat, Dec 11: "Have 3d start more faded and end more
// opaque"); was 0.4 all through. TURN_O0, TURN_O1 = its strength at the start and the end.
const TURN_O0 = Number(process.env.TURN_O0 ?? 0.1), TURN_O1 = Number(process.env.TURN_O1 ?? 0.7);
// TURN_LOOK (Dec 25, Cat: the 3D turn at the end looked lacklustre): 'faint' = the dress screen-blended faintly on the
// wall (Dec 11 to 25); 'solid' = the dress itself, fully there, standing on the wall with a soft shadow behind it;
// 'spot' = the dress under a soft spotlight on black. The take is the dress on black, so black becomes see-through;
// the edge is pulled in 2 px and softened so no dark rim shows against the wall. The shadow fades in with the dress, so no
// dark shape shows on the wall before it.
const TURN_LOOK = process.env.TURN_LOOK ?? 'solid'; // Cat's A, Dec 25
function solidTurn(dur, { tw, top, x }) {
  const keyed = `scale=${tw}:-2:flags=lanczos,unsharp=5:5:0.8,format=rgba,colorkey=0x000000:0.03:0.10,split[k1][k2];[k2]alphaextract,erosion,erosion,gblur=sigma=1.2[ka];[k1][ka]alphamerge,pad=${W}:${H}:${x}-iw/2:${top}:color=black@0,split[ds][dm]`;
  const shadow = `[dm]fade=t=in:st=0:d=1.2:alpha=1,alphaextract,boxblur=${Math.round(W / 40)}:2,lutyuv=y=val*0.55,format=gray[sa];color=c=0x14120f:s=${W}x${H}:d=${dur}:r=${FPS},format=rgba[sc];[sc][sa]alphamerge[sh]`;
  const ground = TURN_LOOK === 'spot'
    ? `color=c=black:s=${W}x${H}:d=${dur}:r=${FPS},geq=lum='255*0.20*exp(-pow((X-W/2)/(W*(0.16+0.22*Y/H)),2))*min(1,Y/(H*0.15))':cb=128:cr=128,format=rgba[g]`
    : `[0:v]scale=${W}:${H},format=rgba[g]`;
  return `${keyed};${shadow};${ground};[g][sh]overlay=${Math.round(W / 45)}:${Math.round(W / 70)}[gs];[ds]fade=t=in:st=0:d=1.2:alpha=1[df];[gs][df]overlay=0:0,format=yuv420p,trim=duration=${dur}[v]`;
}
async function fadedTurn(dur) {
  const out = join(work, `faded-turn-${k++}.mp4`);
  const wall = await wallPic();
  // Closer in, shoulders to hem, front-on, with crisper lines though still faint (Cat, Dec 11: the whole dress was too
  // far, the very close one "scary"). The crop starts just under the form's neck so no neck shows (Cat: "why did you add
  // neck?"): the form's grey neck is keyed out to black, which the screen blend leaves as bare wall; the take's frame is 1080x1920 on a phone, 1920x1080 on a computer. TURN_CROP=x,y,w,h in take pixels.
  // The gown's takes are filmed closer (ROUND_Z 0.9 phone, 0.85 computer) and cropped to the whole gown on its form.
  const [cx, cy, cw, ch] = (process.env.TURN_CROP ?? (GOWN ? (WIDE ? GOWN_CROP_WIDE : '116,15,848,1640') : WIDE ? '560,140,800,920' : '140,350,800,1400')).split(',').map(Number);
  // The wall is read at the film's 30 frames a second (a still loops at 25 by default, and the solid dress laid on it
  // then showed every sixth frame twice), and the slowed turn is blended up to 30 rather than padded with repeats (Dec 25).
  // One clean boat neckline drawn over the take's wavy 3D neck edge and the key's flecks (Cat, Dec 15: "Dress collar
  // needs fixing"): scripts/tour/neck-cut.py paints black above a smooth curve, in the crop's pixels. TURN_NECK=cx,half,top,dip.
  const neck = join(work, 'neck-cut.png');
  execFileSync('python3', ['scripts/tour/neck-cut.py', neck, String(cw), String(ch), ...(process.env.TURN_NECK ?? (GOWN ? '0,1,-40,-40' /* the gown stands on its form as on Cat's sheet: nothing cut */ : TURN_LOOK !== 'faint' ? (WIDE ? '404,72,4,36' : '400,104,28,72') /* just the form's neck, so the solid dress keeps its own round shoulders (Cat, Dec 25: the shoulders looked ill drawn) */ : WIDE ? '410,150,22,50' : '405,150,52,80')).split(',')]);
  const [tw, top] = WIDE ? [Math.round(H * 0.9 * cw / ch), Math.round(H * 0.07)] : [Math.round(W * 0.9), Math.round(H * 0.1)];
  // The solid dress stands clear of the closing line: lower and smaller on a phone (the line above it), to the right on a computer (the line beside it).
  // The gown stands as Cat's round 2 sheet has it (GOWN_END); its width from its height and the crop's shape.
  const solidAt = TURN_LOOK === 'faint' ? null : GOWN ? { tw: Math.round((H * GOWN_END.gh * cw) / ch), top: Math.round(H * GOWN_END.cy - (H * GOWN_END.gh) / 2), x: Math.round(W * GOWN_END.cx) } : WIDE ? { tw: Math.round(H * 0.86 * cw / ch), top: Math.round(H * 0.08), x: Math.round(W * 0.75) } : { tw: Math.round(W * 0.62), top: Math.round(H * 0.3), x: Math.round(W / 2) };
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-loop', '1', '-t', String(dur), '-i', wall, '-ss', process.env.TURN_FROM ?? '6.0' /* turning slowly round to face front behind the words (Cat, Dec 15) */, '-i', join(SHOTS, 'round.mp4'), '-i', neck,
    '-filter_complex', `[1:v]setpts=PTS/${process.env.TURN_SPEED ?? '0.72' /* a tad faster (Cat, Dec 15) */},framerate=fps=${FPS},crop=${cw}:${ch}:${cx}:${cy},split[dk][dc];[dk]drawbox=c=black:t=fill[db];[dc]${GOWN ? 'null' /* the gown stands on its form, and the form-grey key took out its navy stripes */ : 'colorkey=0x625c52:0.16:0.06'}[dn];[db][dn]overlay[dd];[dd][2:v]overlay,${!solidAt ? `scale=${tw}:-2:flags=lanczos,unsharp=7:7:1.4,eq=contrast=1.25,pad=${W}:${H}:(ow-iw)/2:${top}:black,format=gbrp,split[d0][d1];[0:v]scale=${W}:${H},format=gbrp,split[w0][w1];[w0][d0]blend=all_mode=screen:all_opacity=${TURN_O0}[lo];[w1][d1]blend=all_mode=screen:all_opacity=${TURN_O1},format=rgba,fade=t=in:st=0:d=${dur}:alpha=1[hi];[lo][hi]overlay=0:0,format=yuv420p,trim=duration=${dur}[v]` : solidTurn(dur, solidAt)}`,
    '-map', '[v]', '-r', String(FPS), '-c:v', 'libx264', '-crf', '16', out]);
  return out;
}
// The house comes up over the dress as the dress fades away, and "Drafted to your body." stays on through it, going
// only once the house is solid (Cat, Dec 15). The line is the same finished words on both sides of the crossfade, so it
// holds still while the pictures change under it. END_XF = the crossfade's length.
const END_XF = Number(process.env.END_XF ?? 1.6);
async function houseOverDress() {
  const line = GOWN ? await note(WIDE ? 'Drafted<br>to you.' : 'Drafted to you.', 'gown') : await note('Drafted to your body.', 'big');
  const turn = await piece({ onWall: true, src: await fadedTurn(END_TURN), dur: END_TURN, fadeOut: 0, notes: [[line /* writes on at full strength, no fade (Cat, Dec 11) */, 1.6, END_TURN - END_XF + Number(process.env.END_LINE_OFF ?? 0.3)]] }); // goes early in the crossfade, gone before the house and name are half up, so it never prints over them (2f review, Dec 15)
  const house = await piece({ onWall: true, still: await endCard(), dur: 4 + END_XF, fadeIn: 0, fadeOut: 0.8, notes: [] });
  return dissolve(turn, house, END_XF);
}
const HOUSE = `data:image/webp;base64,${readFileSync(resolve('public/rooms/house-lines.webp')).toString('base64')}`;
const LOGO_BLACK = LOGO.replaceAll('#CFB98E', '#141414');
// The close (Cat, Dec 10): the Maison's black house drawn on the grey wall, its little light by the front door on, and
// the name in black under it. TOUR_END=gold keeps the old card.
const endCard = () => {
  if (process.env.TOUR_END === 'gold') return endCardGold();
  const [hw, lw, u, gap] = WIDE ? [330, 400, 22, 90] : [270, 230, 16, 26];
  const hh = (hw * 16) / 9;
  // The front door sits at the foot of the house's left wall (house-lines.webp, 1080x1920, door top at 84%): its lamp on
  // the outside of that wall, at the door's top. On a computer the name sits beside the house.
  const house = `<div style="position:relative;flex:none;width:${hw}px;height:${hh}px;background:url(${HOUSE}) center/contain no-repeat">
    <span style="position:absolute;left:${hw * 0.07}px;top:${hh * 0.832}px;width:${hw * 0.022}px;height:${hw * 0.034}px;background:#141414;border-radius:2px 2px 1px 1px"></span>
    <span style="position:absolute;left:${hw * 0.081 - hw * 0.11}px;top:${hh * 0.832 + hw * 0.022 - hw * 0.11}px;width:${hw * 0.22}px;height:${hw * 0.22}px;border-radius:50%;background:radial-gradient(circle,rgba(255,228,172,.95) 0,rgba(255,214,150,.55) 10%,rgba(255,206,140,.18) 36%,rgba(255,206,140,0) 70%)"></span></div>`;
  const name = `<div style="text-align:center"><div style="width:${lw}px">${LOGO_BLACK}</div><div class="k" style="margin-top:10px;font-size:${u}px;text-transform:lowercase;color:#141414;letter-spacing:.22em;text-shadow:none">maisontrace.co</div></div>`;
  return words(`<div class="f mid" style="display:flex;flex-direction:${WIDE ? 'row' : 'column'};align-items:center;justify-content:center;gap:${gap}px">${house}${name}</div>`, { solid: true });
};
const endCardGold = () => {
  const [w, u] = WIDE ? [360, 22] : [230, 17]; // the site readable at a glance (Fable's review, Dec 9: too small)
  return words(`<div class="f mid"><div style="width:${w}px">${LOGO}</div><div class="r" style="margin:26px auto 18px;opacity:.7"></div><div class="k" style="font-size:${u}px;text-transform:lowercase;color:#efe4cc;letter-spacing:.22em">maisontrace.co</div></div>`, { solid: true });
};
// The house name isn't on the cards: the player's corner already says it (Cat, 2026-10-22). No kicker, no rule.
// One size for every title card, How it works included, small enough that HOW IT WORKS sits on one line on a phone
// (Cat, 2026-11-06: "on one line and smaller", and the same size as Measure, Choose, Style and Print).
const HEAD = WIDE ? 62 : 52;
// Each chapter card held briefly, so the film doesn't stop and start on black (Cat, Nov 29: about 10 s of black cards
// made it choppy; was 2.4 s each).
const CARD_DUR = 1.4;
const CARD_FADE = 0.35;
// A chapter's number and line are blush, the narration's colour, its title champagne (Cat, Nov 18).
const card = (kicker, title, line = '', size = HEAD) => words(`<div class="f mid">${kicker ? `<div class="k" style="color:#f2c2b8">${kicker}</div><div class="r" style="background:#f2c2b8"></div>` : ''}<h1 class="t" style="font-size:${size}px">${title}</h1>${line ? `<p class="l" style="margin-top:18px">${line}</p>` : ''}</div>`, { solid: true });

// A film file's length, in seconds.
const length = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
// Two pieces as one, the first dissolving into the second over d seconds, for a move with no dip to black.
async function dissolve(a, b2, d) {
  const out = join(work, `p${String(k++).padStart(3, '0')}.mp4`);
  const len = length(a);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-i', b2, '-filter_complex', `[0:v][1:v]xfade=transition=fade:duration=${d}:offset=${(len - d).toFixed(3)},format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-r', String(FPS), out]);
  return out;
}
// A black frame round a drawing, so a zoomed-in moment shows the drawing alone, not cut-off words around it.
// top and bottom (and left and right, if given): where the picture shows, as fractions of the frame; it fades in
// over the 3% outside them, or over soft at the top (a crisp top reads as the paper's own edge, not a blur) and
// softEnd at the bottom (a long fade both ways makes a cut-off slice of the form read as a close-up of it).
const masks = {};
// On a take of a wall screen the frame round it is the wall itself, not black (onWall).
async function mask([top, bottom, left = -1, right = 2, soft = 0.03, softEnd = 0.03], onWall = false) {
  const key = `${top}-${bottom}-${left}-${right}-${soft}-${softEnd}-${onWall}`;
  const band = (dir, a, b, sa = 0.03, sb = 0.03) => `linear-gradient(${dir},#000000 0,#000000 ${(a - sa) * 100}%,rgba(0,0,0,0) ${a * 100}%,rgba(0,0,0,0) ${b * 100}%,#000000 ${(b + sb) * 100}%,#000000 100%)`;
  const bands = `${band('to bottom', top, bottom, soft, softEnd)},${band('to right', left, right)}`;
  masks[key] ??= await words(onWall
    ? `<div class="f" style="background:#5f5f5f url(${WALL_URL}) center/cover no-repeat;-webkit-mask-image:${bands};mask-image:${bands};-webkit-mask-composite:source-over;mask-composite:add"></div>`
    : `<div class="f" style="background:${bands}"></div>`);
  return masks[key];
}
// The bare wall, the film's size: under every piece, so a fade comes up from the wall and goes back to it, never black.
let wallStill;
const wallPic = async () => (wallStill ??= await words('<div></div>', { solid: true }));
// Cat's C2 Screen on the wall (Dec 6): a take of one of the app's black screens (Style, Pattern, Print, Sew, All round)
// is shown as the screen it is, smaller, on the wall, the handwritten line on the wall above it: [scale, top] of the frame.
const SCREEN = WIDE ? { w: 0.8, top: 0.21 } : { w: 0.9, top: 0.24 }; // under the words, two lines of them on a phone
// One layout rule for every scene (Cat, Dec 8: "what's below it needs to be placed in the screen properly with equal
// padding around it... really nicely centered"): the words take the top of the frame down to BAND.top (two lines on a
// phone), and whatever the scene shows sits in the middle of the rest, the same gap above it as below.
const BAND = WIDE ? { top: 0.245, pad: 0.035 } : { top: 0.22, pad: 0.03 };
// A little more room below than above (Cat, Dec 8: the measurements form sat "too close to the bottom"; a player's
// own controls cover the bottom of the frame too): 42% of the spare room above, 58% below.
const BIAS = 0.42;
const bandY = (h) => Math.round(BAND.top * H + ((1 - BAND.top) * H - h) * BIAS);
// What each black screen's take is cut to on the wall: [x, y, w, h] as fractions of its frame, the app's tabs and
// the empty black round its content left out (Dec 8).
const SHOT_CROP = WIDE
  ? { choose: [0, 0.07, 1, 0.93], collection: [0, 0.07, 1, 0.93], style: [0, 0.07, 1, 0.93], pattern: [0.28, 0.1, 0.44, 0.9], round: [0.28, 0.04, 0.44, 0.92], sew: [0, 0.03, 1, 0.97], shop: [0, 0.07, 1, 0.93], review: [0, 0.07, 1, 0.93] }
  : { choose: [0, 0.08, 1, 0.9], collection: [0, 0.08, 1, 0.9], style: [0, 0.08, 1, 0.9], pattern: [0, 0.16, 1, 0.82], round: [0.08, 0.1, 0.84, 0.8], sew: [0, 0.02, 1, 0.94], shop: [0, 0.03, 1, 0.94], review: [0, 0.07, 1, 0.92] };

// A piece of the film: part of a shot (or a still picture), eased in by a zoom, faded or cut, words laid over it.
// zoom: [from, to] scale; at: [x, y] the point zoomed into, as fractions of the frame.
let k = 0;
// Where the music moves: the pieces the sound follows, found by their place in the cut (the critic's review, Nov 17:
// the track sat level from start to end, through the turn and the last line).
const beats = {};
// overs: more words, each [picture, when it fades in], laid over one after another.
// reverse: play the moment backwards (a push-in becomes a pull-back).
// cam: a camera that moves, as [time in the piece, zoom, x, y] stops, eased from one to the next, in place of zoom and at.
const eased = (stops, i) => {
  const t = `(on/${FPS})`;
  let e = String(stops[stops.length - 1][i]);
  for (let j = stops.length - 2; j >= 0; j--) {
    const [t0, t1, a, b] = [stops[j][0], stops[j + 1][0], stops[j][i], stops[j + 1][i]];
    const u = `min(1,max(0,(${t}-${t0})/${Math.max(t1 - t0, 0.001)}))`;
    e = `if(lt(${t},${t1}),${a}+(${b - a})*${u}*${u}*(3-2*${u}),${e})`;
  }
  return e;
};
// notes: captions, each [picture, when it fades in, when it fades out], so a first-time viewer knows what each tap does.
// onWall: the take is of one of the app's wall screens (the measuring pages, What to make), shown whole on the film's
// wall; otherwise the take is a black screen, set on the wall as a screen (SCREEN).
async function piece({ shot, src, slide = 0, still, from = 0, dur, speed = 1, zoom = [1, 1], at = [0.5, 0.5], cam, frame, tint, fadeIn = 0, fadeOut = 0, over, overIn = 0.4, overAt = 0, overs = [], notes = [], cards = [], strip, reverse = false, lift, drop, pan, darken, bold, soft, glow, onWall = false, sink = 0, crop = SHOT_CROP[shot], hold = 0 }) {
  // A screen on the wall is cut to what it shows (crop), so no band of black is laid over it (Cat, Dec 8: "a big dumb"
  // black band, left over from where the narration used to sit).
  const edge = frame && onWall ? await mask(frame, onWall) : undefined;
  const wall = await wallPic();
  const out = join(work, `p${String(k++).padStart(3, '0')}.mp4`);
  const frames = Math.round(dur * FPS);
  const args = ['-v', 'error', '-y'];
  if (still) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', still);
  else args.push('-ss', String(from), '-t', String(dur * speed + 0.5), '-i', src ?? join(SHOTS, `${shot}.mp4`));
  if (edge) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', edge);
  if (over) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', over);
  for (const [o] of overs) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', o);
  // A handwritten line is its writing-on, frame by frame (note): the last frame held to the end.
  for (const [o, on] of notes) {
    if (typeof o === 'string') args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', o);
    else if (on < 0) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', o.last);
    else args.push('-framerate', String(FPS), '-i', o.frames);
  }
  for (const [o] of cards) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', o);
  if (strip) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', strip.file);
  const wi = 1 + (edge ? 1 : 0) + (over ? 1 : 0) + overs.length + notes.length + cards.length + (strip ? 1 : 0);
  args.push('-loop', '1', '-framerate', String(FPS), '-t', String(dur), '-i', wall);
  const oi = edge ? 2 : 1;
  const firstOver = oi + (over ? 1 : 0);
  const [z0, z1] = zoom;
  const z = cam ? eased(cam, 1) : `(${z0}+(${z1 - z0})*on/${frames})`;
  const [ax, ay] = cam ? [eased(cam, 2), eased(cam, 3)] : at;
  // hold: the take's last frame held still that long at the end of the piece (a choice the app moves on from too quickly to read).
  let v = `[0:v]${hold ? `trim=duration=${((dur - hold) * speed).toFixed(3)},` : ''}setpts=(PTS-STARTPTS)/${speed},${hold ? `tpad=stop_mode=clone:stop_duration=${(hold + 0.2).toFixed(2)},` : ''}fps=${FPS},scale=${2 * W}:${2 * H},zoompan=z='${z}':x='max(0,min(iw-iw/zoom,(${ax})*iw-iw/zoom/2))':y='max(0,min(ih-ih/zoom,(${ay})*ih-ih/zoom/2))':d=1:s=${W}x${H}:fps=${FPS},trim=end_frame=${frames},setsar=1${reverse ? ',reverse' : ''}`;
  // bold: thin dark lines on light paper thickened, so a pattern sheet's lines read at film size (dark-on-light only:
  // on black it would thin light lines).
  if (bold) v = v.replace(`scale=${2 * W}:${2 * H},`, `scale=${2 * W}:${2 * H},erosion,`);
  // glow: the same for light lines on black (the projector's piece), so they read at film size.
  if (glow) v = v.replace(`scale=${2 * W}:${2 * H},`, `scale=${2 * W}:${2 * H},dilation,`);
  // soft: each frame blended with the next few, so a screen that snaps from one step to the next eases across in
  // that many frames, and a take whose frames came unevenly moves evenly (Cat, Nov 29: "still choppy"). A still
  // screen is unchanged by it.
  // A slow push in or camera move steps a whole pixel at a time in zoompan, holding still for a few frames between
  // steps; four frames blended after it hide the steps (Nov 29: most of the judder left in Style and the opening).
  if (cam || z0 !== z1) v = v.replace(',trim=end_frame=', ',tmix=frames=4,trim=end_frame=');
  if (soft) v = v.replace(`fps=${FPS},scale=`, `fps=${FPS},tmix=frames=${soft},scale=`);
  // slide: the picture travels in from the right edge to its place over that many seconds, starting gently and
  // gathering speed as it goes, like a camera move (Cat, 2026-10-24: "starts slower and ramps up slightly").
  // lift: [how far, of the frame height, the picture moves up; when it starts to; over how long], so the pattern
  // sheet sits just under its words, not far below them (Cat, 2026-10-25: "such a big gap").
  if (lift) {
    // An optional fourth value is the colour the room left under it is filled with (black unless given).
    const [l, a = -1, d = 0.001, fill = '0x000000'] = lift;
    const px = Math.round(l * H);
    v += `,pad=iw:ih+${px}:0:0:${fill},crop=${W}:${H}:0:'${px}*clip((t-${a})/${d},0,1)'`;
  }
  // drop: how far, of the frame height, the picture sits lower, to leave room for two lines of words above it.
  // pan: how far, of the frame width, the picture moves left, black coming in on the right (a piece that sits at the
  // screen's right edge brought to the middle).
  if (pan) v += `,pad=iw+${Math.round(pan * W)}:ih:0:0:0x000000,crop=${W}:${H}:${Math.round(pan * W)}:0`;
  if (drop) v += `,pad=iw:ih+${Math.round(drop * H)}:0:${Math.round(drop * H)}:0x000000,crop=${W}:${H}:0:0`;
  // sink: film pixels a wall take is set lower, the film's own wall showing above it through a soft edge.
  if (sink) v += `,format=rgba,pad=iw:ih+${sink}:0:${sink}:color=0x00000000,crop=${W}:${H}:0:0,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*clip((Y-${sink})/90,0,1)'`;
  if (slide) v += `,pad=iw*2:ih:iw:0:0x000000,crop=${W}:${H}:x='${W}*(0.3*min(1,t/${slide})+0.7*pow(min(1,t/${slide}),2))':y=0`;
  // tint: [r, g, b] multipliers, e.g. to take the cream pattern paper down to a deeper champagne.
  if (tint) v += `,colorchannelmixer=rr=${tint[0]}:gg=${tint[1]}:bb=${tint[2]}`;
  if (edge) v += `[raw];[raw][1:v]overlay=0:0:shortest=1`;
  // A black screen's take set on the wall as a screen, a hairline of shade round it; the wall is laid under it at the end.
  if (!onWall) {
    // Cut to the screen's content ([x, y, w, h] of the frame), then as large as fits under the words, its corners
    // rounded like a screen's.
    const [cx, cy, cw, ch] = crop ?? [0, 0, 1, 1];
    const [pw, ph] = [Math.round(W * cw), Math.round(H * ch)];
    const [maxW, maxH] = [W * SCREEN.w, H * (1 - BAND.top - 2 * BAND.pad)];
    const s = Math.min(maxW / pw, maxH / ph);
    const [sw, sh] = [2 * Math.round((pw * s) / 2), 2 * Math.round((ph * s) / 2)];
    const top = bandY(sh);
    const R = Math.round(Math.min(sw, sh) * 0.035);
    v += `,crop=${pw}:${ph}:${Math.round(W * cx)}:${Math.round(H * cy)},scale=${sw}:${sh},format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*lte(hypot(max(0,abs(X-${sw / 2})-${sw / 2 - R}),max(0,abs(Y-${sh / 2})-${sh / 2 - R})),${R})',pad=${W}:${H}:${(W - sw) / 2}:${top}:0x00000000`;
  }
  if (over) v += `[base];[${oi}:v]format=rgba,fade=t=in:st=${overAt}:d=${overIn}:alpha=1[o];[base][o]overlay=0:0:shortest=1`;
  overs.forEach(([, when], i) => {
    v += `[b${i}];[${firstOver + i}:v]format=rgba,fade=t=in:st=${when}:d=0.5:alpha=1[w${i}];[b${i}][w${i}]overlay=0:0:shortest=1`;
  });
  const firstNote = firstOver + overs.length;
  notes.forEach(([o, on, off], i) => {
    // A line that comes in before the piece starts (on below 0) is up from its first frame. A handwritten one writes
    // itself on from its moment (transparent until then), then holds.
    const comes = typeof o === 'string' ? (on < 0 ? '' : `,fade=t=in:st=${on}:d=0.45:alpha=1`) : on < 0 ? '' : `,tpad=start_duration=${on.toFixed(3)}:start_mode=add:color=0x00000000:stop_mode=clone:stop_duration=${dur + 1}` + (o.slowIn ? `,fade=t=in:st=${on}:d=${o.slowIn}:alpha=1` : '');
    v += `[n${i}];[${firstNote + i}:v]format=rgba${comes},fade=t=out:st=${off - 0.45}:d=0.45:alpha=1[c${i}];[n${i}][c${i}]overlay=0:0:shortest=1:eof_action=repeat`;
  });
  // cards: [picture, when it comes in, when it goes], a card that glides in a little from the right as it fades in,
  // holds still, and fades away.
  const firstCard = firstNote + notes.length;
  cards.forEach(([, on, off], i) => {
    const glide = Math.round(W * 0.03);
    v += `[q${i}];[${firstCard + i}:v]format=rgba,fade=t=in:st=${on}:d=0.5:alpha=1,fade=t=out:st=${off - 0.4}:d=0.4:alpha=1[d${i}];[q${i}][d${i}]overlay=x='${glide}*pow(1-min(1,max(0,(t-${on})/0.6)),2)':y=0:shortest=1`;
  });
  // strip: { file, x0, x1, y, on } a wide row of cards (in output pixels) that fades in and glides steadily from x0 to x1
  // across the whole piece, like turning through a swatch book (Cat's S2 Slow Strip, 2026-11-02).
  if (strip) {
    const si = firstCard + cards.length;
    v += `[sb];[${si}:v]format=rgba,fade=t=in:st=${strip.on ?? 0.2}:d=0.6:alpha=1[sp];[sb][sp]overlay=x='${strip.x0}+(${strip.x1 - strip.x0})*t/${dur}':y=${strip.y}:shortest=1`;
  }
  // darken: [when it is black, over how long], in piece time: eases a hard cut to black in the take into a fade.
  if (darken) v += `,eq=eval=frame:brightness='-clip((t-${(darken[0] - darken[1]).toFixed(3)})/${darken[1]},0,1)*lt(t,${(darken[0] + 0.05).toFixed(3)})'`;
  // Fades come up from the wall and go back to it.
  v += ',format=rgba';
  // Each fade rests two frames on the bare wall before it turns (the Vault bar's flicker check, Dec 26): a fade out
  // straight into a fade in turns every pixel round on one frame, which reads as a flash.
  const REST = 2 / FPS;
  if (fadeIn) v += `,fade=t=in:st=${fadeIn > 3 * REST ? REST.toFixed(3) : 0}:d=${fadeIn > 3 * REST ? (fadeIn - REST).toFixed(3) : fadeIn}:alpha=1`;
  if (fadeOut) v += `,fade=t=out:st=${(dur - fadeOut).toFixed(3)}:d=${fadeOut > 3 * REST ? (fadeOut - REST).toFixed(3) : fadeOut}:alpha=1`;
  v += `[fg];[${wi}:v]fps=${FPS},scale=${W}:${H},setsar=1[wall];[wall][fg]overlay=0:0:shortest=1,format=yuv420p[v]`;
  execFileSync('ffmpeg', [...args, '-filter_complex', v, '-map', '[v]', '-frames:v', String(frames), '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-r', String(FPS), out]);
  return out;
}

// The Style chapter as one unbroken move (Cat, 2026-10-24: hand-hold on an elegant journey): it opens on the dress
// already drafted from the photo the film has just shown (Cat, 2026-10-24: show that starting from a photo works),
// then refilled in a big print, enlarged, and the drawing tool, enlarged with it, takes the boat neck straight
// across, the hem longer and the waist seam down, and Done goes on to the pattern sheet. The camera glides between the moments, and a big word or two names
// each step. Times are in the style shot, as record-tour-shots.mjs prints them.
/** One frame of the tape shot, as a picture. */
function tapeAcross(t) {
  const out = join(work, `tape-${t}.png`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', join(SHOTS, 'tape.mp4'), '-frames:v', '1', out]);
  return out;
}
// From the "style X" marks record-tour-shots.mjs prints (release W, the calico build, 2026-11-08).
// The moments' times in the style take: from the take's marks.json when the recorder wrote one, else these.
const MARKS = existsSync(join(SHOTS, 'marks.json')) ? JSON.parse(readFileSync(join(SHOTS, 'marks.json'), 'utf8')) : WIDE
  ? { calico: 1.6, questions: 14.4, cloth: 16.0, enlarge: 18.9, draw: 20.9, hem: 23.3, side: 28.9, done: 28.9 }
  : { calico: 1.6, questions: 11.5, cloth: 12.5, enlarge: 15.4, draw: 15.4, hem: 17.9, side: 23.4, done: 23.4 };
// Played at 1.4 times its speed, however long the take (Cat, 2026-11-01: less time on the dress page, no enlarge).
// Ends as Done is tapped, on the drawing: Shop the fabric follows, not the pattern sheet (Cat, 2026-11-02).
// On a phone the take opens on the Fit step, already answered, which only flashed past before Cut (Fable's review,
// Nov 15), so the phone's journey starts on Cut.
const JOURNEY_FROM = WIDE ? Number(process.env.JOURNEY_FROM ?? 2.4) /* opens as the Cut row opens, not on the Shape summary (Fable, Nov 15) */ : Number(process.env.JOURNEY_FROM ?? 2.1);
// It ends before the Fabric step: the swatch grid looked strange in the film, so the fabric shop's own cards stand in for
// it (Cat, Dec 1: "show the fabric store cards instead"). STYLE_END: shot time the Fabric step's dip begins.
// A phone take from the folding Style rows (Dec 25) marks the waist row: it ends once the waist is dropped, before the
// summary that shows the darts row, and holds Dropped still (STYLE_LAST_HOLD) so the pick can be seen.
const STYLE_END = Number(process.env.STYLE_END ?? (WIDE ? MARKS.cloth - 0.4 : GOWN ? MARKS.questions - 0.3 /* the gown: held on the full circle skirt, just before the dip to the cloth */ : MARKS.waist != null ? MARKS.questions - 1.5 /* the page starts to fold back to the summary (with the Darts row) 0.2 s after Dropped is tapped, 1.4 s before this mark */ : MARKS.cloth - 4.1 /* on a phone it ends on the waist seam, before the darts view (Cat, Dec 15: 0:29.9) */));
const JOURNEY = { from: JOURNEY_FROM, to: STYLE_END, dur: Math.round(((STYLE_END + 1.1 - JOURNEY_FROM) / Number(process.env.STYLE_PACE ?? (WIDE ? 2.7 : 1.8 /* the phone's shorter journey at a pace that leaves time to read Pick every detail. (Dec 15) */))) * 10) / 10 }; // quicker through the steps (Cat, Nov 18; Dec 9: "too long here on styling window")
const atOut = (t) => ((t - JOURNEY.from) * JOURNEY.dur) / (JOURNEY.to - JOURNEY.from);
// [shot time, zoom, x, y]: on a computer, the whole page, then in on the enlarged form to draw, and back as the
// pattern comes up. A phone shows the whole screen throughout. Both end framed as the pattern shot opens, so the
// sheet doesn't jump as one dissolves into the other (Cat, 2026-10-25).
// With the drawing shown as just the form (Cat, 2026-11-07), the computer's film stays on the whole frame too.
const STYLE_CAM = (WIDE
  ? [[0.6, 1, 0.5, 0.5], [JOURNEY.to, 1.03, 0.5, 0.5]] // a slow drift in, so the panels don't sit still (Fable, Nov 15)
  : [[0.6, 1, 0.5, 0.5], [JOURNEY.to, 1.02, 0.5, 0.51]]).map(([t, ...r]) => [atOut(t), ...r]);
// No step words over the Style journey: what each move does is left to show itself (Cat, 2026-10-24: "take out
// these headings, just leave it implied"), nor over the pattern: after the photo's own line, the next words are
// "Drafted to your body".
// Except over just the form as it is drawn on (Cat's W3, 2026-11-07): "Draw on your form." from the draw, and "The
// pattern follows." fading in under it as the hem is drawn. Each [lines, from, to] in shot time.
// The calico build (Cat, 2026-11-08): "One question at a time." as the questions are answered, then "Then the cloth."
// as the python drops in. Each [line, from, to, where] in shot time.
// On a phone the take goes to black after the last question, sometimes with its dip's fade lost in the cut: the
// film eases into the black itself (DIP_AT: shot time the take is black). Found in the take itself, the first black
// after the questions begin: a fixed time went stale with a new take and made a second blink (Fable's review, Nov 15).
let blacks;
/** The style take's dips to black, each [start, end] in shot time. */
function blackRuns() {
  if (blacks) return blacks;
  const run = spawnSync('ffmpeg', ['-v', 'info', '-i', join(SHOTS, 'style.mp4'), '-vf', 'blackdetect=d=0.05:pix_th=0.08', '-an', '-f', 'null', '-'], { encoding: 'utf8' });
  if (run.error) throw run.error;
  blacks = [...(run.stderr ?? '').matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  return blacks;
}
const blackAfter = (after) => blackRuns().find(([b]) => b > after);
function firstBlack(after) {
  const run = blackAfter(after);
  return run ? run[0] + 0.05 : 0;
}
const DIP_AT = WIDE ? 0 : Number(process.env.DIP_AT ?? firstBlack(MARKS.calico + 1));
// And the dip into the drawing, where the lines' band ends, so the header doesn't show as it fades.
const DRAW_DIP = WIDE ? 0 : firstBlack(DIP_AT ? DIP_AT + 0.5 : MARKS.cloth) || MARKS.draw + 0.5;
// On a computer there is no dip between them, so one dark band lies under both lines the whole way (an entry with no
// words) and the lines themselves hand over: the app's own header never shows through between.
// One line over the whole journey now (Cat, Nov 18: "Select style details to make it your own" as it clicks through
// neckline, fabric and the rest), on its dark band, so the app's own header never shows through.
const STYLE_LINE = 'Pick every detail.'; // Cat's W3 (Dec 5)
const STYLE_NOTES = WIDE
  ? [[STYLE_LINE, JOURNEY.from, MARKS.done + 2, 'low', true]]
  // On a phone too, one dark band lies under the line the whole way (Fable's review, Nov 15).
  : [[STYLE_LINE, JOURNEY.from, MARKS.done + 2, 'low', true]];
// On a phone the words go a beat sooner: as the dress lengthens the view lifts, and the form's head rose into them
// (Fable's review, Nov 15). On a computer they sit to the left of the form.
const DRAW_OFF = WIDE ? 0 : 1.4;
// One line held through the hem, now the pattern says its own words (the second line was 'The pattern follows.').
// Says what the pen is doing, so the drawing reads (Cat, Nov 17: it wasn't clear what it showed).
// No drawing on the form now (Cat, Nov 18), so no line for it unless the take has one (TOUR_DRAW=1).
const DRAW_NOTES = MARKS.draw < MARKS.done - 1 ? [[['Draw a longer hem', 'on your form.'], MARKS.draw + 0.9, MARKS.done - 1.2 - DRAW_OFF]] : [];
const note2 = (lines) => words(WIDE
  ? `<div class="f" style="padding:44px 0 0 96px"><h1 class="n" style="font-size:37px">${lines.join('<br>')}</h1></div>`
  : `<div class="f" style="padding:38px 0 0 22px"><h1 class="n" style="font-size:32px">${lines.join('<br>')}</h1></div>`);
// D1 One Palette Card (Cat, 2026-11-02): as the dress takes the new cloth, one tall swatch card of it, the app's cream
// label strip under it, glides in beside the form and holds still, gone before the drawing tool opens. Its swatch is
// cut from the dress itself once the cloth is on, so it is the very cloth on the form. CARD_AT: shot time the cloth
// changes on screen, about 1 s after the "style cloth" mark record-tour-shots.mjs prints.
const CARD = { at: Number(process.env.CARD_AT ?? (WIDE ? 4.3 : 5.1)), name: process.env.CARD_NAME ?? 'Snakeskin', colour: process.env.CARD_COLOUR ?? 'Aqua' };
const CARD_OFF = (WIDE ? MARKS.enlarge : MARKS.draw) - 0.3;
async function clothCard() {
  const grab = join(work, 'cloth.png');
  // Phone: the bodice below the neck; computer: the same on the smaller form. On a phone the card covers the
  // whole spec list beside the form, so no half-hidden words show at its edges.
  const [cx, cy, cw, ch] = WIDE ? [630, 430, 120, 190] : [290, 520, 200, 290];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(CARD.at + 0.8), '-i', join(SHOTS, 'style.mp4'), '-frames:v', '1', '-vf', `crop=${cw}:${ch}:${cx}:${cy}`, grab]);
  const cloth = readFileSync(grab).toString('base64');
  const [left, top, w, tex, strip] = WIDE ? [690, 250, 120, 170, 46] : [300, 166, 108, 214, 44];
  return words(`<div style="position:fixed;left:${left}px;top:${top}px;width:${w}px;box-shadow:0 12px 28px rgba(0,0,0,.6)"><div style="height:${tex}px;background:url(data:image/png;base64,${cloth}) center/cover"></div><div style="height:${strip}px;box-sizing:border-box;padding:${WIDE ? 10 : 8}px ${WIDE ? 10 : 8}px;background:linear-gradient(90deg,#ece2cb 0%,#ece2cb 78%,#d3c7ab 100%);font-family:'Chakra Petch',monospace;text-transform:uppercase;white-space:nowrap;overflow:hidden"><div style="font-weight:600;font-size:${WIDE ? 10.5 : 8.5}px;letter-spacing:.16em;color:#151311">${CARD.name}</div><div style="font-size:${WIDE ? 8.5 : 7}px;letter-spacing:.14em;color:#6c6250;margin-top:4px">${CARD.colour}</div></div></div>`);
}
// Where the take is cut and the two sides dissolved into each other instead (Fable's review, Nov 15: no blink to
// black inside the chapter, no snap into the enlarged view). Each [last shot time before, first shot time after]. On a
// phone, the dip after the last question; on a computer, from just before the enlarged view to after the dip that
// brings the drawing up on black.
function styleGaps() {
  if (process.env.STYLE_GAPS === '0') return [];
  if (WIDE) {
    const run = blackAfter(MARKS.enlarge - 0.5);
    return run && MARKS.enlarge - 0.15 < JOURNEY.to - 0.5 ? [[MARKS.enlarge - 0.15, run[1] + 0.3, true]] : [];
  }
  // Both dips: the one before the cloth, and the one into just the form, which the take fades too quickly
  // (Fable's review, Nov 15).
  // The second goes through black, as the computer's does: from the whole screen to just the form a dissolve would
  // show two dresses.
  // The folding rows open Darts by themselves after the cut is picked: dissolve from the picked cut to the waist row.
  // The cut is tapped 1.3 s before the waist mark (the recorder holds each tap that long) and Darts opens 0.2 s after it.
  // The picked Waist seam shows only 0.2 s before Darts opens, so it is held still for 1 s (the dissolve takes part of it).
  // (The gown has no Darts row opening: its boned top and its skirt are a step apart, crossed through the dip between.)
  const darts = !GOWN && MARKS.cut != null && MARKS.waist != null ? [[MARKS.waist - 1.3, MARKS.waist + 0.65 /* the waist row is up 0.6 s after the mark */, false, 1.0]] : [];
  // The gown: the top's rows dissolve straight into the skirt's shapes, past the skirt's closed rows. Through black, the
  // same page went away and came back (Cat, Dec 31: "we see the screen repeat"). GOWN_SKIRT_IN: shot time after the dip
  // that the skirt's shapes are open.
  const skirtIn = Number(process.env.GOWN_SKIRT_IN ?? 0.8);
  return [...darts, ...[[DIP_AT && blackAfter(DIP_AT - 0.2), GOWN ? 'skirt' : false], [DRAW_DIP && blackAfter(DRAW_DIP - 0.2), true]].filter(([run]) => run && run[0] - 0.35 < JOURNEY.to - 0.5).map(([run, black]) => black === 'skirt' ? [run[0] - 0.35, run[1] + skirtIn, false, 0, 0.5] : [run[0] - 0.35, run[1] + 0.3, black])];
}
// The dress turning all round, Seams meet. Hem sits level. (Cat, Dec 9: "scene too long"; it was 8.8 s).
const TURN_DUR = Number(process.env.TURN_DUR ?? 5.6);
const styleJourney = async () => {
  // One at a time: the words are all drawn on the one page.
  const notes = [];
  // Held up across the take's cuts like the band under it, so the one line stays put the whole way (Cat, Nov 18).
  for (const [line, on, off, where, shade = true] of STYLE_NOTES) notes.push([await note(line, where, shade), on, off, true]);
  if (process.env.TOUR_DRAW_FOCUS !== '0') for (const [lines, on, off] of DRAW_NOTES) notes.push([await note2(lines), on, off]);
  // The app now draws its own palette card beside the form (Release 53), so the film's card is off unless CARD=1.
  const cards = process.env.CARD !== '1' ? [] : [[await clothCard(), CARD.at, CARD_OFF]];
  const speed = (JOURNEY.to - JOURNEY.from) / JOURNEY.dur;
  // The journey in parts, split at the gaps, each part its own piece with the words and camera that fall in it.
  const cuts = styleGaps();
  const parts = [];
  let s0 = JOURNEY.from;
  for (const [end, next] of cuts) { parts.push([s0, end]); s0 = next; }
  // Each gap's way across: through black (true) or a dissolve.
  const black = cuts.map(([, , b]) => !!b);
  const holds = cuts.map(([, , , h]) => h ?? 0);
  const xfs = cuts.map(([, , , , x]) => x);
  if (!WIDE && MARKS.waist != null) holds[cuts.length] = Number(process.env.STYLE_LAST_HOLD ?? 0.8);
  parts.push([s0, JOURNEY.to]);
  const camAt = (t) => { const u = (t - JOURNEY.from) / (JOURNEY.to - JOURNEY.from); return STYLE_CAM.length > 1 ? [STYLE_CAM[0][1] + (STYLE_CAM[1][1] - STYLE_CAM[0][1]) * u, 0.5, STYLE_CAM[0][3] + (STYLE_CAM[1][3] - STYLE_CAM[0][3]) * u] : [1, 0.5, 0.5]; };
  const liftAt = JOURNEY.from + (JOURNEY.dur - 2.4) * speed;
  const pieces = [];
  for (const [i, [a, b]] of parts.entries()) {
    const hold = holds[i] ?? 0;
    const dur = Math.round(((b - a) / speed + hold) * 100) / 100;
    const inPart = (t) => (t - a) / speed;
    // A line that runs on past the part's end stays fully up to it, so the dissolve hands it over unbroken; a band
    // that starts the journey is already up as the page fades in, so the app's header never shows (Fable, Nov 15).
    // A line (not the band under it) that runs across a dissolve goes out before it and the next comes in after it,
    // so the two never print over each other.
    const last = i === parts.length - 1;
    const ns = notes.filter(([, on, off]) => off > a && on < b).map(([pic, on, off, band]) => [pic, on <= a ? (i === 0 ? 0.3 /* written on as the screen comes up (Cat, Dec 15) */ : band ? -0.45 : 0.5) : inPart(on), off >= b ? (band || last ? dur + 0.45 : dur - 0.35) : inPart(off)]).filter(([, on, off]) => off - Math.max(on, 0) >= 0.5); // a line that only grazes the part is left out
    const cs = cards.filter(([, on, off]) => off > a && on < b).map(([pic, on, off]) => [pic, inPart(on), inPart(off)]);
    const darkAt = !cuts.length && DIP_AT && DIP_AT > a && DIP_AT < b ? { darken: [inPart(DIP_AT), 0.3] } : {};
    const lifting = LIFT && liftAt < b ? { lift: [LIFT, inPart(liftAt), 1.6] } : {};
    // On a computer the drawing comes up centred on black, away from where the dress stood beside the steps, so a
    // dissolve would show two dresses: it goes through a short fade to black instead.
    pieces.push(await piece({ shot: 'style', soft: 7, from: a, dur, speed, cam: [[0, ...camAt(a)], [dur, ...camAt(b)]], fadeIn: i === 0 ? 0.5 : black[i - 1] ? 0.4 : 0, fadeOut: last ? 0 : black[i] ? 0.4 : 0, notes: ns, cards: cs, ...darkAt, ...lifting, hold }));
  }
  let out = pieces[0];
  for (const [i, p] of pieces.slice(1).entries()) out = await dissolve(out, p, black[i] ? 0.04 : xfs[i] ?? 0.6);
  return out;
};
// Cat (2026-10-22): the cream pattern paper was too bright after the black pages; a deeper champagne here.
// Wide: from the moment the pattern is up, slowed a touch to fill its time (Cat, 2026-10-22: the drawing flashed before it).
// On a phone the sheet rises the last part of the journey, to sit just under 'Your pattern, in seconds.'
const LIFT = 0; // no lift on a phone either now the pattern sheet dissolves in: it cut the Fabric step's swatches and Review button in half (Nov 18 walk)
const PATTERN = WIDE
  ? { from: 1.1, dur: 3.0, speed: 0.8, zoom: [1.6, 1.64], at: [0.36, 0.555], frame: [0.14, 1.1, -0.1, 1.1, 0.002] }
  // Drawn in close so the pieces fill the screen, the steps under the sheet masked off (Cat, 2026-10-29), right up to
  // the sheet's foot, so no view switch or step bar shows under it (Cat, 2026-11-08: cut-off app text).
  // The sheet is chalk now (Nov 14), so it is shown as the app draws it, not toned down, and masked just above the
  // view switches, which sit closer under it.
  : { from: 1.1, dur: 3.2, speed: 0.75, zoom: [2.5, 2.56], at: [0.5, 0.425], frame: [0.12, 0.98, -1, 2, 0.002] };
// On a phone the whole sheet of pages shows, opened under See the pages, the words round it in black (Cat, 2026-10-24:
// 1.6 was too close).
// On a phone the sheet of pages is thin champagne lines on black; lifted so they read (walkthrough, 2026-10-24).
// On a computer the pattern pages sit at the top of Print, beside the summary (Nov 14): the take's first second,
// before it scrolls, drawn in slowly.
const PAGES = { shot: 'print', from: 5.2, speed: 0.75, ...(WIDE ? { from: 0, speed: 0.25, zoom: [1, 1.05], at: [0.5, 0.4], bold: true } : { zoom: [1.08, 1.12], at: [0.5, 0.36], frame: [0.155, 0.62], tint: [1.4, 1.4, 1.4] }) };
// Cat picked P2 (2026-10-25): on a phone the sheet fills the height of the screen, and the camera drifts slowly from
// the left pieces to the right ones, eased at each end. Drawn from the sharp picture of the sheet the recorder takes.
const SHEET = join(SHOTS, 'print-sheet.png');
// On a computer the sheet is wider than tall against a wide frame, so it fills the width and drifts from its top
// pieces down to its foot instead (Fable's review, Nov 15: a still shot of the whole Print page read as clutter).
const [W1, H1] = [W, H];
function sheetPan(dur) {
  // Drawn at twice the film's size and scaled down, so a slow drift moves by half pixels and never steps (Cat, Nov 29:
  // the pan across the pages stuttered at its slow ends).
  const [W, H] = [2 * W1, 2 * H1];
  const out = join(work, 'sheet-pan.mp4');
  const u = `(0.5-0.5*cos(PI*min(1,t/${dur})))`;
  // On a phone the sheet sits under the line over it (Cat, Nov 18: "Print your pattern," above the pages).
  // On a phone drawn in closer, the sheet taller than the space under the line, its foot running off the screen as it
  // drifts across (Cat, Nov 21: zoom in more and move across the page).
  // On a phone the sheet's empty band above its first row of pages is cut off, so the pieces start right under the
  // line (Cat, Dec 1: too much white space above the pattern).
  const th = Math.round(H * (WIDE ? 0.92 : 1.02) / 2) * 2;
  const m = Math.round(W * 0.04);
  const tw = Math.round(W * 0.84 / 2) * 2;
  const [fit, x, y] = WIDE
    ? [`scale=${tw}:-2:flags=lanczos`, String((W - tw) / 2), `if(gt(overlay_h+${2 * m},${H}),${m}-(overlay_h+${2 * m}-${H})*${u},(${H}-overlay_h)/2)`]
    : [`scale=-2:${th}:flags=lanczos`, `${m}-(overlay_w+${2 * m}-${W})*${u}`, String(Math.round(H * 0.17))];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=black:s=${W}x${H}:d=${dur + 0.5}:r=${FPS}`, '-loop', '1', '-framerate', String(FPS), '-t', String(dur + 0.5), '-i', SHEET,
    '-filter_complex', `[1:v]erosion,${WIDE ? '' : 'crop=iw:ih*0.81:0:ih*0.19,'}${fit}[s];[0:v][s]overlay=x='${x}':y='${y}':shortest=1,scale=${W1}:${H1}:flags=lanczos,format=yuv420p[v]`,
    '-map', '[v]', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', out]);
  return out;
}
// The sheet is shown in the app's own chalk, not lifted to white, and its lines thickened so they read at film size
// (Cat, Nov 15: a little darker, like the All round's chalk, and clearer lines).
// On a computer the sheet drifts up under a black band, so it never runs under the line over it (Nov 18).
const pages = (dur, fades) => (existsSync(SHEET) ? piece({ src: sheetPan(dur), dur, ...(WIDE && fades.notes ? { frame: [0.17, 1.1, -1, 2, 0.02] } : {}), ...fades }) : piece({ ...PAGES, dur, ...fades }));
// The Print climax (the critic's review, Nov 16: show the pattern being drafted from her body): her numbers come
// up, then the pattern's own pieces, as the app drew them for her (draft.svg, kept by record-tour-shots.mjs), are drawn
// line by line in the film's champagne on black, outlines first, then the inner lines, the piece names last.
// Rendered frame by frame, so every line is sharp and the timing exact.
const DRAFT = join(SHOTS, 'draft.svg');
const NUMBERS = [['Waist', 62], ['Bust', 82], ['Hips', 90], ['Length', 112], ['Height', 176]];
// wall: drawn in white on the film's wall, as the app's Draft it draws on Cat's cement, without the numbers, set in the
// middle of the wall under the words (Cat, Dec 8: the pattern "should draft clear and beautiful").
// The dress's pattern laid out to fill the screen: the app's Draft it pencil left out (Cat, Dec 8: "take off that big
// draw tool"), and on a phone the pieces packed upright into a tall layout, so they fill the wall under the words
// instead of a thin strip across it (Cat, Dec 8: "can the print and project creatives be verticals"). The pieces are
// the pattern's own, each kept whole and the right way up; only where they sit on the page changes. Cached per run.
let packed;
async function packedDraft() {
  if (packed) return packed;
  const raw = readFileSync(DRAFT, 'utf8').replace(/<g class="pencil"[\s\S]*?<\/g>/, '');
  const aim = WIDE ? 2.1 : 0.72;
  const mixed = process.env.DRAFT_PACK === 'old';
  packed = await page.evaluate(([raw, aim, mixed]) => {
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    document.body.innerHTML = `<div style="position:fixed;left:0;top:0;width:800px;height:800px">${raw}</div>`;
    const svg = document.querySelector('svg');
    svg.setAttribute('width', '800'); svg.setAttribute('height', '800');
    // Each piece starts with its cut line (a solid polygon) and runs to the next one: wrap each in its own group.
    const groups = [];
    for (const el of [...svg.children]) {
      if (el.tagName === 'polygon' && !el.classList.contains('faded') && (!groups.length || groups[groups.length - 1].querySelector('polygon'))) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'piece'); svg.insertBefore(g, el); groups.push(g);
      }
      if (groups.length) groups[groups.length - 1].appendChild(el);
    }
    const boxes = groups.map((g) => { const b = g.getBBox(); return { g, x: b.x, y: b.y, w: b.width, h: b.height }; });
    // Shelf packing, tallest first, trying row widths until the layout's shape is nearest the screen's. A row holds only
    // pieces of about its first piece's height, so small pieces never sit tucked in beside a big one, and the small ones
    // go on top, as the garment reads (Cat, Dec 31: "the way it's placed it's awkward"). DRAFT_PACK=old mixes them.
    const gap = 3, order = [...boxes].sort((p, q) => q.h - p.h);
    const pack = (rowW) => {
      let x = 0, y = 0, rowH = 0, maxW = 0; const at = [];
      for (const b of order) {
        if (x > 0 && (x + b.w > rowW || (!mixed && b.h < rowH * 0.6))) { y += rowH + gap; x = 0; rowH = 0; }
        at.push([b, x, y]); x += b.w + gap; rowH = Math.max(rowH, b.h); maxW = Math.max(maxW, x - gap);
      }
      return { at, w: maxW, h: y + rowH };
    };
    const widest = Math.max(...boxes.map((b) => b.w)), total = boxes.reduce((n, b) => n + b.w + gap, 0);
    let best;
    for (let rw = widest; rw <= total; rw += 0.5) {
      const p = pack(rw), err = Math.abs(Math.log(p.w / p.h / aim));
      if (!best || err < best.err - 1e-6) best = { ...p, err };
    }
    // Each row centred, so the layout is balanced on the wall, its pieces standing on one line; the rows of small
    // pieces first.
    const rows = new Map();
    for (const [b, x, y] of best.at) { if (!rows.has(y)) rows.set(y, []); rows.get(y).push([b, x]); }
    const list = [...rows.values()].map((row) => ({ row, h: Math.max(...row.map(([b]) => b.h)), w: Math.max(...row.map(([b, x]) => x + b.w)) }));
    if (!mixed) list.sort((p, q) => p.h - q.h);
    // A wider gap under a row of small pieces, so they don't crowd the big ones below.
    let y = 0;
    for (const [k, { row, h, w }] of list.entries()) {
      const dx = (best.w - w) / 2;
      for (const [b, x] of row) b.g.setAttribute('transform', `translate(${x + dx - b.x} ${y + (mixed ? 0 : h - b.h) - b.y})`);
      y += h + (!mixed && list[k + 1] && list[k + 1].h > h * 1.6 ? gap * 3 : gap);
    }
    best.h = y - gap;
    svg.setAttribute('viewBox', `-1 -1 ${best.w + 2} ${best.h + 2}`);
    svg.removeAttribute('width'); svg.removeAttribute('height');
    return { svg: svg.outerHTML, aspect: (best.w + 2) / (best.h + 2) };
  }, [raw, aim, mixed]);
  return packed;
}

// Draft it, on the wall, for the film, as the app itself drafts it (Preview.tsx, 64-draft-on-wall.css): the pattern's
// own steps in the app's order (each piece's outline, darts, grain, seam allowance, labels), the step drafting now in
// blush and chalk white once done, a stick of chalk drawing it, and each step's words handwritten under the pieces.
// Only faster than the app (its 1.1 s a step would run half a minute) and laid out to fill the screen, drawn at full
// size so every line is crisp (Cat, Dec 8: "more the way it does in the actual app... a bit too lit up").
// The numbers the form showed (numbersMoment), so the drawing reads as drafted from them.
const DRAFT_FROM = process.env.DRAFT_FROM ?? 'from bust 82, waist 62, hip 90';
async function draftWow(dur) {
  const { svg } = await packedDraft();
  const frames = Math.round(dur * FPS);
  const dir = mkdtempSync(join(work, 'wow-'));
  await page.evaluate(([css, h]) => {
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    const st = document.createElement('style'); st.dataset.edit = '1'; st.textContent = css; document.head.appendChild(st);
    document.body.innerHTML = h;
  }, [`html{background:#5f5f5f url(${WALL_URL}) center/cover no-repeat!important;height:100%}body{margin:0;background:transparent!important}
    .dr{position:fixed;left:0;right:0;top:${Math.round((BAND.top + BAND.pad) * VH)}px;bottom:${Math.round((WIDE ? BAND.pad + 0.11 : 0.2) * VH)}px;display:flex;align-items:center;justify-content:center;padding:0 ${WIDE ? 60 : 14}px}
    .dr svg{width:100%;height:100%;overflow:visible;--paper:transparent;--ink:#f1ece3;filter:drop-shadow(0 0 0.5px rgba(0,0,0,.5))}
    .dr svg *{animation:none!important}
    .dr svg polygon,.dr svg polyline{fill:none!important;stroke:#f1ece3!important;opacity:1!important}
    .dr svg polygon{stroke-width:0.42px}.dr svg polyline{stroke-width:0.24px}
    .dr svg .now{stroke:#e7b3a8!important;stroke-width:0.46px}
    .dr svg text{fill:#f1ece3!important;stroke:none!important;opacity:0}
    .dr svg text.now{fill:#e7b3a8!important}
    .dr svg .pencil *{fill:#f1ece3}
    /* larger, and on a phone above the bottom fifth where a post's caption sits (2f review, Dec 15) */ .cap{position:fixed;left:0;right:0;bottom:${Math.round((WIDE ? BAND.pad : 0.15) * VH)}px;text-align:center;font:400 ${WIDE ? 64 : 36}px/1 'Reenie Beanie',cursive;color:#f2c2b8;text-shadow:0.5px 0 0 rgba(0,0,0,.45),-0.5px 0 0 rgba(0,0,0,.45),0 0.5px 0 rgba(0,0,0,.45),0 -0.5px 0 rgba(0,0,0,.45),0 0 1px rgba(0,0,0,.5);white-space:nowrap}`,
  `<div class="dr">${svg}</div><p class="cap"></p>`]);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.querySelector('.dr svg');
    // The app's own order: every line carries the moment its step starts (animation-delay, a step each 1.1 s).
    const delay = (el) => Number((el.getAttribute('style') ?? '').match(/animation-delay:\s*(\d+)ms/)?.[1] ?? 0);
    const steps = new Map();
    for (const g of svg.querySelectorAll('g.piece')) for (const el of g.querySelectorAll('polygon, polyline, text')) {
      const d = delay(el); if (!steps.has(d)) steps.set(d, { d, els: [], g }); steps.get(d).els.push(el);
    }
    const list = [...steps.values()].sort((p, q) => p.d - q.d);
    const firsts = new Set();
    for (const st of list) {
      const first = !firsts.has(st.g); firsts.add(st.g);
      const has = (sel) => st.els.some((el) => el.matches(sel));
      const words = st.els.filter((el) => el.tagName === 'text').map((el) => el.textContent.trim());
      const name = [...st.g.querySelectorAll('text')].map((el) => el.textContent.trim()).find((t) => /^[A-Z ]+$/.test(t) && /FRONT|BACK|SLEEVE|YOKE|COLLAR|CUFF|FACING|BAND|POCKET|BODICE|SKIRT|PLACKET|TIE/.test(t) && !/CENTRE|LINE/.test(t)) ?? 'piece';
      st.kind = first ? 'outline' : has('polygon') ? 'allowance' : words.some((w) => /GRAIN|FOLD/.test(w)) ? 'grain' : words.length ? 'labels' : 'darts';
      st.words = { outline: `Drafting the ${name.toLowerCase().replace('skirt ', '')}`, darts: 'Taking in darts', grain: [...st.g.querySelectorAll('text')].some((el) => /FOLD/.test(el.textContent)) ? 'Grain and fold' : 'Marking the grain', allowance: 'Adding seam allowance', labels: 'Notches and labels' }[st.kind];
      for (const el of st.els) if (el.tagName !== 'text') { el.removeAttribute('pathLength'); const len = el.getTotalLength(); el.dataset.len = String(len); el.style.strokeDasharray = `${len} ${len}`; el.style.strokeDashoffset = String(len); }
    }
    // The chalk, as the app's pencil, a little smaller.
    const pen = document.createElementNS(NS, 'g'); pen.setAttribute('class', 'pencil');
    pen.innerHTML = '<polygon points="0,0 -0.045,-0.16 0.045,-0.16"/><polygon points="-0.045,-0.16 0.045,-0.16 0.055,-0.22 -0.055,-0.22"/><rect x="-0.055" y="-1" width="0.11" height="0.78"/>';
    pen.querySelectorAll('*').forEach((el) => el.setAttribute('style', 'fill:#f1ece3;stroke:none'));
    svg.appendChild(pen);
    window.__draft = { list, pen, size: svg.viewBox.baseVal.width * 0.07 };
  });
  await page.evaluate((r) => { window.__rush = r; }, process.env.DRAFT_RUSH === '0' ? 1 : Number(process.env.DRAFT_RUSH ?? 0.82));
  for (let f = 0; f < frames; f++) {
    const t = f / FPS;
    await page.evaluate(([t, dur, DRAFT_FROM]) => {
      const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
      const { list, pen, size } = window.__draft, n = list.length;
      // The first steps keep their calm pace, then each comes a little quicker (Cat, Dec 28: "start at this pace then speed up"); DRAFT_RUSH=0 keeps every step the same length
      const a = 0.4, step = (dur - a - 1.4) / n, R = Number(window.__rush ?? 0.82);
      const D = list.map((_, i) => (R >= 1 || i < 3 ? step : step * Math.max(0.35, R ** (i - 2)))), S = D.map((_, i) => a + D.slice(0, i).reduce((x, y) => x + y, 0));
      let tip = null, words = '';
      list.forEach((st, i) => {
        const p = ease((t - S[i]) / (D[i] * 0.85)), now = t >= S[i] && t < S[i] + D[i];
        for (const el of st.els) {
          el.classList.toggle('now', now);
          if (el.tagName === 'text') el.style.opacity = String(p);
          else el.style.strokeDashoffset = String(Number(el.dataset.len) * (1 - p));
        }
        if (now) {
          words = `${String(i + 1).padStart(2, '0')} / ${n}  ${st.words}`;
          const line = st.els.find((el) => el.tagName !== 'text');
          if (line && p < 1) {
            const pt = line.getPointAtLength(Number(line.dataset.len) * p), m = line.getCTM(), r = document.querySelector('.dr svg').getCTM();
            const q = new DOMPoint(pt.x, pt.y).matrixTransform(r.inverse().multiply(m));
            tip = q;
          }
        }
      });
      if (tip) { pen.style.display = ''; pen.setAttribute('transform', `translate(${tip.x} ${tip.y}) rotate(-35) scale(${size})`); } else pen.style.display = 'none';
      // Her own numbers under the drawing in place of the app's step names (Fable's review, Dec 9: the step label was
      // unreadable, and the film said the pattern is hers without showing what makes it so).
      document.querySelector('.cap').textContent = DRAFT_FROM;
    }, [t, dur, DRAFT_FROM]);
    await page.screenshot({ path: join(dir, `f${String(f).padStart(4, '0')}.png`) });
  }
  const out = join(work, `wow-${k++}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, 'f%04d.png'), '-vf', `scale=${W}:${H},format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', String(FPS), out]);
  rmSync(dir, { recursive: true, force: true });
  return out;
}

async function draftFilm(dur, { wall = false } = {}) {
  const svg = readFileSync(DRAFT, 'utf8');
  const frames = Math.round(dur * FPS);
  const dir = mkdtempSync(join(work, 'draft-'));
  const nums = NUMBERS.map(([l, v], i) => `<div class="dn" data-i="${i}"><span class="k">${l}</span><b>${v}</b></div>`).join('');
  await page.evaluate(([css, h]) => {
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    const st = document.createElement('style'); st.dataset.edit = '1'; st.textContent = css; document.head.appendChild(st);
    document.body.innerHTML = h;
  }, [CSS + (wall ? `${WALL_CSS} .dns{display:none!important} .dr svg > :not(polygon):not(polyline):not(text){display:none!important} .dr{padding-top:${Math.round(BAND.top * VH)}px!important;box-sizing:border-box}` : '') + `html,body{background:${wall ? 'transparent' : '#000!important'}}
    .dr{position:fixed;inset:0;display:flex;${WIDE ? 'flex-direction:row;align-items:center;justify-content:center;gap:56px' : 'flex-direction:column;align-items:center;justify-content:center;gap:20px;padding-top:40px'}}
    .dr svg{${WIDE ? `height:${wall ? 580 : 700}px;width:auto` : 'width:424px;height:auto'};--paper:transparent;--ink:${wall ? '#f4eee4' : '#d9c49b'};overflow:visible}
    .dr svg polygon{stroke-width:${WIDE ? 0.32 : 0.42}px}.dr svg polyline{stroke-width:${WIDE ? 0.2 : 0.26}px}
    .dr svg text{fill:${wall ? '#f4eee4' : '#d9c49b'}!important;stroke:none!important;opacity:0}
    .dns{display:flex;${WIDE ? 'flex-direction:column;gap:22px;width:200px' : 'flex-direction:row;gap:16px'}}
    .dn{display:flex;flex-direction:column;gap:6px;opacity:0;${WIDE ? '' : 'align-items:center'}}
    .dn b{font:500 ${WIDE ? 40 : 22}px/1 'Instrument Sans',sans-serif;color:#efe4cc}
    .dn .k{font-size:${WIDE ? 11 : 8}px}`, `<div class="dr"><div class="dns">${nums}</div>${svg}</div>`]);
  await page.evaluate(() => document.fonts.ready);
  // Each line's length, so it can be drawn from its start; the outlines (polygons) first, then the inner lines.
  await page.evaluate(() => {
    const els = [...document.querySelectorAll('.dr svg polygon'), ...document.querySelectorAll('.dr svg polyline')];
    els.forEach((el, i) => { const len = el.getTotalLength(); el.dataset.len = String(len); el.dataset.i = String(i); el.style.strokeDasharray = `${len} ${len}`; el.style.strokeDashoffset = String(len); el.style.fillOpacity = '0'; });
    window.__draftCount = els.length;
  });
  for (let f = 0; f < frames; f++) {
    const t = f / FPS;
    await page.evaluate(([t, dur]) => {
      const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
      // The numbers come up one by one over the first second.
      document.querySelectorAll('.dn').forEach((d) => { d.style.opacity = String(ease((t - 0.15 - Number(d.dataset.i) * 0.18) / 0.35)); });
      // The lines draw from 1.1 s to 1.4 s before the end, each starting a little after the one before.
      const a = 1.1, z = dur - 1.4, n = window.__draftCount;
      document.querySelectorAll('.dr svg polygon, .dr svg polyline').forEach((el) => {
        const i = Number(el.dataset.i), len = Number(el.dataset.len);
        const start = a + ((z - a) * 0.55 * i) / n, p = ease((t - start) / ((z - a) * 0.45));
        el.style.strokeDashoffset = String(len * (1 - p));
      });
      document.querySelectorAll('.dr svg text').forEach((el) => { el.style.opacity = String(ease((t - z + 0.2) / 0.6)); });
    }, [t, dur]);
    await page.screenshot({ path: join(dir, `f${String(f).padStart(4, '0')}.png`) });
  }
  const out = join(work, `draft-${k}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, 'f%04d.png'), '-vf', `scale=${W}:${H},format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', String(FPS), out]);
  rmSync(dir, { recursive: true, force: true });
  return out;
}
const DRAFT_DUR = 5.4;
const draftMoment = async () => piece({ src: await draftFilm(DRAFT_DUR + 0.5), dur: DRAFT_DUR, fadeIn: 0.4, fadeOut: 0.5, notes: [[await note(WIDE ? 'Your numbers become your pattern.' : 'Your numbers,<br>your pattern.', 'low', false), 0.3, DRAFT_DUR - 0.2]] });
// Cat's B Three Checks (2026-10-22): what All round is for, a line at a time over the turning form. On a phone under
// the hem; on a computer to the left of the form. All round is filmed on black (Cat, Nov 15), so the words are the
// film's own gold. Each line is its own picture, all laid out together so they stack in place.
async function threeChecks() {
  const lines = ['Seams meet.', 'Hem sits level.', 'Before you cut.'];
  const size = WIDE ? 54 : 36;
  const pics = [];
  for (let i = 0; i < lines.length; i++) {
    // The first line in the narration's blush, the others champagne (Cat's B2, first line, Nov 22).
    const h = lines.map((l, j) => `<h1 class="t" style="font-size:${size}px;margin:0 0 10px;opacity:${j === i ? 1 : 0}${j === 0 ? ';color:#f2c2b8' : ''}">${l}</h1>`).join('');
    pics.push(await words(WIDE
      ? `<div class="f" style="display:flex;flex-direction:column;justify-content:center;padding-left:96px"><div>${h}</div></div>`
      : `<div class="f" style="display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;padding:0 28px 86px${i === 0 ? ';background:linear-gradient(to top,rgba(0,0,0,.85) 0,rgba(0,0,0,.7) 22%,rgba(0,0,0,0) 40%)' : ''}"><div>${h}</div></div>`)); // a little closer under the dress (Cat, Nov 18); a shade under them, now the dress comes in close behind (R1, Nov 22)
  }
  return pics;
}
// A caption for a step in the Style chapter (Cat, 2026-10-24: not clear what's being picked), in a dark band along
// the top, over the app's own header, so the choices being tapped stay clear.
// On a computer the enlarged preview keeps its view switches top left, so its words sit to the left of the form.
// 'low' sits nearer the picture under it, over the black above the photo and the pattern sheet (Cat, 2026-10-25:
// the photo's words a little too high, and the pattern's at the same height).
// shade false: no dark fade behind the words, where they already sit on black (Cat, 2026-10-25: "so much black blur").
// The film's words are gold (.t), so they read apart from the app's cream headings; on a phone they are 40px, the longer
// lines breaking in two (Cat, 2026-10-30: T1 C; 32px read too small next to the app's bigger headings).
// The shade is near solid down past the words, so a page scrolling under them never shows through (Cat, 2026-10-30).
// V5 (Cat, 2026-11-06), blush and bolder since Nov 18: 32px here on a phone (80px on the 1080-wide film), 37px on the
// computer's; the two-line phone captions are joined into one.
// A phone line too long for one line keeps its break, rather than run off the screen (Nov 18: Cat's longer lines).
// The narration in Cat's handwriting (Dec 5: Reenie Beanie, in blush, written on letter by letter, "to help with where
// to direct the eye"), one line always (Cat, Dec 5: "Don't break onto 2 lines", on a phone too), on the wall above the
// picture: centred at the top on a phone, from the left on a computer. Her W3 words, short and plain. Each line is its
// writing-on, frame by frame, at 12 letters a second, then held: { frames, last } for piece's notes.
// The handwriting half as big again as on Dec 8 (Cat, Dec 8: "Narration text needs increasing size overall to attract
// eye more"), NOTE_SCALE to try others. A line too long for the screen at that size goes on two, each written in turn.
const NOTE_SCALE = Number(process.env.NOTE_SCALE ?? 1.5);
const HAND = WIDE ? { size: 60 * NOTE_SCALE * Number(process.env.WIDE_NOTE ?? 1.5) /* bigger on a computer (Cat, Dec 15: "getting lost on the wall") */, css: 'left:96px;top:52px', max: VW - 192 } : { size: 46 * NOTE_SCALE, css: 'left:0;right:0;top:30px;text-align:center', max: VW - 36 };
// A pencil line drawn along the hem as the dress settles, ticks at its ends, so "Hem sits level." is shown, not only said
// (Fable's review, Dec 9). Where the hem sits on the card is measured from the cut (film pixels): HEM_LINE=x0,x1,y.
const HEM_LINE = (process.env.HEM_LINE ?? (WIDE ? '930,1190,1036' : '355,735,1688')).split(',').map(Number);
async function pencilHem(secs = 0.7) {
  const [x0, x1, y] = HEM_LINE.map((v) => v * (VW / W));
  const dir = mkdtempSync(join(work, 'pencil-'));
  await page.evaluate(([css, h]) => {
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    const st = document.createElement('style'); st.dataset.edit = '1'; st.textContent = css; document.head.appendChild(st);
    document.body.innerHTML = h;
  }, [CSS + `svg{position:fixed;left:0;top:0;width:${VW}px;height:${VH}px;overflow:visible}`, `<svg viewBox="0 0 ${VW} ${VH}"><path id="pl" d="M${x0} ${y - 6} v12 M${x0} ${y} C${x0 + (x1 - x0) * 0.3} ${y + 0.8} ${x0 + (x1 - x0) * 0.7} ${y - 0.8} ${x1} ${y} M${x1} ${y - 6} v12" fill="none" stroke="#f2c2b8" stroke-width="${WIDE ? 2.2 : 1.8}" stroke-linecap="round" style="filter:drop-shadow(0 1px 1px rgba(0,0,0,.55))"/></svg>`]);
  const frames = Math.ceil(secs * FPS);
  const len = await page.evaluate(() => document.getElementById('pl').getTotalLength());
  for (let f = 0; f <= frames; f++) {
    await page.evaluate(([u, len]) => { const el = document.getElementById('pl'); el.style.strokeDasharray = `${len} ${len}`; el.style.strokeDashoffset = String(len * (1 - u)); }, [f / frames, len]);
    await page.screenshot({ path: join(dir, `${String(f).padStart(4, '0')}.png`), omitBackground: true });
  }
  return { frames: join(dir, '%04d.png'), last: join(dir, `${String(frames).padStart(4, '0')}.png`) };
}
const hands = {};
// The wall right of the form on a computer, where 'beside' lines are written (from 780px to a margin at the right).
// Beside the form on a computer: close to it and level with its middle (Cat, Dec 18: "a bit closer to form and a bit
// lower so it fits neatly in the screen"; was left 780, top 401, then 280).
const BESIDE_LEFT = Number(process.env.BESIDE_LEFT ?? 640);
const BESIDE_ROOM = VW - BESIDE_LEFT - 48;
// where 'beside': on a computer, written on the bare wall right of the form, not over its top (Fable's cold read,
// Dec 8: the words ran across the form's shoulders).
const BESIDE_TOP = Number(process.env.BESIDE_TOP ?? 430);
const CAP_NOTE = Number(process.env.CAP_NOTE ?? 0.7), CAP_TOP = Number(process.env.CAP_TOP ?? 8);
async function note(line0, where) {
  const gown = where === 'gown';
  const line = gown ? line0 : line0.replace(/<br>/g, ' ');
  // where 'big': the closing line alone, larger, in the middle of the wall (Cat, Dec 8, 3B).
  // where 'cap' (a phone, the measuring): the stand form stays at the welcome's size and place (Cat, Dec 18), its cap
  // higher than the old pushed-in form's, so the two measuring lines are written a little smaller and higher, clear of it.
  const beside = WIDE && where === 'beside', big = where === 'big' || gown, cap = !WIDE && where === 'cap';
  const key = gown ? `gown:${line}` : beside ? `beside:${line}` : big ? `big:${line}` : cap ? `cap:${line}` : line;
  if (hands[key]) return hands[key];
  // Beside lines a little higher than before (Dec 18): with the stand form at the welcome's size the tape slides in at
  // its waist, under "Measure once." rather than through it (BESIDE_TOP=401 was where they sat).
  // The gown's words: at its waist, as on Cat's sheet (the line's top is its centre less 0.55 of the letter size).
  const gownTop = VH * GOWN_END.cy - (VH * GOWN_END.gh) / 2 + VH * GOWN_END.gh * GOWN_END.ty - GOWN_END.size * 0.55;
  const pos = gown ? (GOWN_END.wl === null ? `left:0;right:0;top:${gownTop}px;text-align:center` : `left:${VW * GOWN_END.wl}px;top:${gownTop}px;text-align:left`) : beside ? `left:${BESIDE_LEFT}px;top:${BESIDE_TOP}px;transform:translateY(-50%);width:${BESIDE_ROOM}px` : big ? (TURN_LOOK === 'faint' ? `left:0;right:0;top:${WIDE ? 40 : 38}%;text-align:center` : WIDE ? 'left:4%;right:50%;top:40%;text-align:center' : 'left:0;right:0;top:5%;text-align:center' /* clear of the solid dress (Dec 25) */) : HAND.css;
  const size = gown ? GOWN_END.size : big ? HAND.size * (WIDE ? 1.7 : 1.35) : cap ? HAND.size * CAP_NOTE : HAND.size, max = big ? VW - 40 : beside ? BESIDE_ROOM : HAND.max;
  const dir = mkdtempSync(join(work, 'hand-'));
  await page.evaluate(([css, h]) => {
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    const st = document.createElement('style'); st.dataset.edit = '1'; st.textContent = css; document.head.appendChild(st);
    document.body.innerHTML = h;
  }, [CSS + `.hw{position:fixed;${pos};margin:0}.hw span{display:inline-block;color:#f2c2b8;font:400 ${size}px/1.05 'Reenie Beanie',cursive;white-space:nowrap;text-shadow:${gown ? INK_EDGE : '0 1px 2px rgba(0,0,0,.55)'}}`, `<p class="hw">${line.split('<br>').map((l) => `<span>${l}</span>`).join('<br>')}</p>`]);
  await page.evaluate(() => document.fonts.load("46px 'Reenie Beanie'").then(() => document.fonts.ready));
  // Beside the form on a computer, a line too long for the wall's right side is written smaller to fit on one line
  // (the 2f review, Dec 15: "Drafted for you." ran off the edge once the laptop words grew).
  // Too wide for one line: split at the space nearest the middle, one line under the other.
  // Beside the form on a computer, wrapped word by word into as many lines as the wall's room needs, at full size
  // (Cat, Dec 15: laptop words big; "Every pattern is drafted to fit you." is long).
  // (Dec 18: closer to the form the room is narrower, and word by word left "you" alone on a third line, so the line is
  // split in two at its middle instead, and written a touch smaller if it must be; BESIDE_WRAP=1 wraps word by word.)
  if (beside && process.env.BESIDE_WRAP === '1') await page.evaluate(([max]) => {
    const el = document.querySelector('.hw span');
    if (el.getBoundingClientRect().width <= max) return;
    const words = el.textContent.split(' '), lines = [];
    let cur = '';
    for (const w of words) { el.textContent = cur ? `${cur} ${w}` : w; if (cur && el.getBoundingClientRect().width > max) { lines.push(cur); cur = w; } else cur = el.textContent; }
    lines.push(cur);
    el.parentElement.innerHTML = lines.map((l) => `<span>${l}</span>`).join('<br>');
  }, [max]);
  const split = await page.evaluate(([max]) => {
    const el = document.querySelector('.hw span');
    if (el.getBoundingClientRect().width <= max) return false;
    const t = el.textContent, mid = t.length / 2;
    let at = -1;
    for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
    if (at < 0) return false;
    el.parentElement.innerHTML = `<span>${t.slice(0, at)}</span><br><span>${t.slice(at + 1)}</span>`;
    return true;
  }, [max]);
  // Beside the form on a computer, a line still too long for the wall right of the form is written a little smaller
  // (the 2f review, Dec 15: "Drafted for you." ran off the edge once the laptop words grew).
  // (and on a phone, Dec 15: the two lines of "Every pattern is drafted to fit you." ran off the sides)
  await page.evaluate(([room]) => { const ss = [...document.querySelectorAll('.hw span')], w = Math.max(...ss.map((x) => x.getBoundingClientRect().width)); if (w > room) for (const x of ss) x.style.fontSize = `${(parseFloat(getComputedStyle(x).fontSize) * room) / w}px`; }, [beside ? BESIDE_ROOM : max]);
  // On a phone a line that fits on one sits half a line lower, in the middle of the room kept for two, so it isn't
  // far above what it is about (Cat, Dec 8: "if narration is one line it can be lowered slightly").
  if (!WIDE && !big && !split) await page.evaluate((dy) => { document.querySelector('.hw').style.top = `${dy}px`; }, (cap ? CAP_TOP : 30) + Math.round(size * 0.525));
  else if (cap) await page.evaluate((y) => { document.querySelector('.hw').style.top = `${y}px`; }, CAP_TOP);
  const letters = line.length;
  const frames = Math.ceil((letters / 12) * FPS) + 3;
  for (let f = 0; f <= frames; f++) {
    // A soft edge a letter wide runs left to right with the writing, along the first line, then the second.
    await page.evaluate(([u, n]) => {
      const els = [...document.querySelectorAll('.hw span')];
      const counts = els.map((e) => e.textContent.length), all = counts.reduce((a, b) => a + b, 0);
      let done = u * all;
      els.forEach((el, i) => {
        const k = Math.max(0, Math.min(1, done / counts[i]));
        done -= counts[i];
        const w = el.getBoundingClientRect().width, soft = w / Math.max(1, counts[i]);
        const edge = Math.min(w + soft, (w + soft) * k);
        el.style.webkitMaskImage = el.style.maskImage = `linear-gradient(to right,#000 ${edge - soft}px,transparent ${edge}px)`;
      });
    }, [f / frames, letters]);
    await page.screenshot({ path: join(dir, `${String(f).padStart(4, '0')}.png`), omitBackground: true });
  }
  return (hands[key] = { frames: join(dir, '%04d.png'), last: join(dir, `${String(frames).padStart(4, '0')}.png`) });
}
// The scroll down the collection's looks, the way down to Print my pattern, and projector mode, as recorded
// (record-tour-shots.mjs: the phone's scrolls are longer).
const COLLECTION = WIDE ? { from: 4.7, dur: 3.4, speed: 0.45, zoom: [1, 1], at: [0.5, 0.5] /* the same scale as the Style screen after it, no jump (Cat, Dec 15) */ } : { from: 4.6, dur: 4.2, speed: 0.5, drop: 0.05, frame: [0.21, 1.1] }; // slow enough to read a look (Fable's review, Dec 9: the looks went past too fast) // shorter at the same slow speed (Cat, Nov 18) // slower again (Cat, Nov 18: the scroll through the collection went too fast) // from the first look, past the page's own title and words (Cat, Nov 17: the line and the app's headings competed) // drawn in on a computer (the critics' reviews, Nov 16: 8 s was long, half the frame empty); slower, so two or three looks can be seen (critic, Nov 17) // on a phone the band above the look is kept black, so Make this look never shows behind the words as the page scrolls (Fable, Nov 15)
// The garment grid drawn in a little and sitting right under its line, the page's question left out in the take
// (Cat, Nov 18: bigger, less empty black); then the Style page's drawing window alone, for the dress the pick opens.
const CHOOSE_IN = WIDE ? { zoom: [1.12, 1.12], at: [0.5, 0.462], drop: 0.045, frame: [0.24, 1.1, -1, 2, 0.02, 0.03] } : { zoom: [1.08, 1.08], at: [0.5, 0.463], drop: 0.1, frame: [0.27, 1.1, -1, 2, 0.02, 0.03] }; // on a phone set lower, under the two lines of words (Dec 8 check: "Design your own look," sat over the page's heading)
const DRESS_WINDOW = WIDE ? [0.22, 0.9, 0.05, 0.665, 0.02, 0.02] : [0.205, 0.655, -1, 2, 0.02, 0.02];
// The Sew take (record-tour-shots.mjs): from just before Start sewing is tapped to the second step coming up.
// On a phone only the step's drawing, its title and the line being ticked show; Close and the rest of the list are
// kept black (Cat, Dec 1: "a bit overwhelming for the context of film").
const SEW = WIDE ? { from: 0.6, dur: 5.0, speed: 1.6, drop: 0.1 } : { from: 0.6, dur: 5.0, speed: 1.6, drop: 0.14, frame: [0.215, 0.745, -1, 2, 0.01, 0.03] };
// A computer has no Review page to scroll (Print my pattern sits beside the drawing), so its projector runs longer.
// Print opens straight on the pattern pieces' sideways scroll, no Review page first (Cat, 2026-11-06), so on a phone
// too there is nothing here; REVIEW=1 brings the scroll down the Review page back.
const REVIEW = WIDE || process.env.REVIEW !== '1' ? undefined : { from: 0.4, dur: 4.4, speed: 1.15 };
// Straight from the pages to a piece on black in projector mode, drawn in close so it fills the screen (Cat,
// 2026-10-29: skip the second scroll down the print page; less blank space). On a phone it sits low and large, its
// foot level with the pattern sheet's (Cat, 2026-10-30: it was cut off under the words).
// On a computer the piece is projected at the right of the screen: drawn in on it, the dart in view (Nov 14).
// On a phone the piece is moved down off camera so its top shows, then framed on the whole piece, with just the line's
// room above it (Cat, Nov 15: no empty black over it, no foot cut off), and the app's ring at the top right left out.
// On a computer, the whole piece too, beside the line (Fable, Nov 15: it was cut off at the foot).
// The computer's piece sits at the right of the screen: drawn in on it, past the toolbar and the corner ring; the
// phone's ring at the right edge is masked (Fable's review, Nov 15).
const PROJECTOR = WIDE ? { from: Number(process.env.PJ_FROM ?? 10.0), dur: 4.2, zoom: [1, 1.02], at: [0.5, 0.35], pan: 0.33, frame: [-0.1, 0.86, -1, 2, 0.03, 0.08] } /* the piece brought to the middle, the bottom fading out above the tools (Nov 18 walk: it sat at the right edge, cut off) */ : { from: Number(process.env.PJ_FROM ?? 11.1), dur: 4.8, zoom: [1.06, 1.08], at: [0.45, 0.4], frame: [-0.1, 0.8, -0.1, 0.95, 0.03, 0.04] }; // smaller again and held longer, its top clear (Cat, Nov 21: still too big, cut off at the top) // smaller on a phone, its top clear of the words (Cat, Nov 18: it got covered by the narration)
// Phone: drawn in a little less and set lower, so the piece sits whole under its two lines of words (Cat, 2026-11-06:
// cut off by the words at the top).
// Start from a photo (Cat, Dec 8): her dress's photo held on the wall, no tape (it "looked tacky"), and beside it the
// app's own drawing of that dress, the long-sleeved mini in its python, whole (recorded with TOUR_HLEN=mini
// TOUR_PROBE_STYLE=1 TOUR_FABRIC=python). PHOTO_HOLD: pin (one pearl-headed dressmaker's pin), pins, clip, thread, tape.
const PHOTO_HOLD = process.env.PHOTO_HOLD ?? 'pin';
async function photoMoment(line = 'Start from a photo.', lineEnd = 4.1) {
  const drawn = await canvasMoment(4.4, `
    const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
    const k = ${WIDE ? 1.6 : 2.1}, px0 = ${WIDE ? 500 : 120}, py0 = ${WIDE ? 300 : 510}; /* lower on a computer, clear of the bigger words (Cat, Dec 15) */ // a computer's pair centred on the wall (Cat, Dec 15: "wonky placement") // lower on a phone, clear of the two lines of words (Cat, Dec 8)
    const iw = 250 * k, ih = 330 * k, pad = 14 * k, pw = iw + 2 * pad, ph = ih + pad + 56 * k;
    // Up from the first frame: the collection dissolves straight into it, no bare wall between (Dec 9).
    const p = 1;
    g.save(); g.globalAlpha = p;
    g.translate(px0 + pw / 2, py0 + ph / 2); g.rotate(-4 * Math.PI / 180);
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 36; g.shadowOffsetY = 18;
    g.fillStyle = '#efe4cc'; g.fillRect(-pw / 2, -ph / 2, pw, ph); g.shadowColor = 'transparent';
    const im = a.photo, s = Math.max(iw / im.width, ih / im.height);
    g.save(); g.beginPath(); g.rect(-pw / 2 + pad, -ph / 2 + pad, iw, ih); g.clip();
    g.drawImage(im, -pw / 2 + pad + (iw - im.width * s) / 2, -ph / 2 + pad + (ih - im.height * s) / 2, im.width * s, im.height * s); g.restore();
    // What holds it, on the photo's top edge.
    const hold = '${PHOTO_HOLD}';
    const pearl = (x, y, r) => { const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r); gr.addColorStop(0, '#fffdf6'); gr.addColorStop(0.35, '#efe7d6'); gr.addColorStop(1, '#bdb4a3');
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 6; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); };
    const shaft = (x, y, len, ang) => { g.save(); g.strokeStyle = '#b9b9b9'; g.lineWidth = 3; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 4; g.shadowOffsetY = 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke(); g.restore(); };
    const top = -ph / 2;
    if (hold === 'pin') { shaft(0, top + 6 * k, 22 * k, 2.18); pearl(0, top + 6 * k, 9 * k); }
    if (hold === 'pins') { shaft(-pw / 2 + 26 * k, top + 16 * k, 20 * k, 2.18); pearl(-pw / 2 + 26 * k, top + 16 * k, 7 * k); shaft(pw / 2 - 30 * k, top + 16 * k, 20 * k, 0.96); pearl(pw / 2 - 30 * k, top + 16 * k, 7 * k); }
    if (hold === 'clip') { const cw = 46 * k, ch = 20 * k; g.save(); g.translate(0, top - 2 * k); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 10; g.shadowOffsetY = 6;
      g.strokeStyle = '#c9c9c9'; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(-cw * 0.35, 0); g.bezierCurveTo(-cw * 0.35, -ch * 1.3, cw * 0.35, -ch * 1.3, cw * 0.35, 0); g.stroke();
      g.fillStyle = '#111'; g.beginPath(); g.moveTo(-cw / 2, 0); g.lineTo(cw / 2, 0); g.lineTo(cw * 0.42, ch); g.lineTo(-cw * 0.42, ch); g.closePath(); g.fill(); g.restore(); }
    if (hold === 'thread') { g.save(); g.strokeStyle = 'rgba(239,228,204,0.9)'; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(-pw / 2 + 30 * k, top + 14 * k); g.lineTo(0, top - 70 * k); g.lineTo(pw / 2 - 30 * k, top + 14 * k); g.stroke(); g.restore(); pearl(0, top - 70 * k, 5 * k); }
    if (hold === 'tape') { g.save(); g.fillStyle = 'rgba(239,228,204,0.78)'; g.rotate(-0.07); g.fillRect(-30 * k, top - 10 * k, 75 * k, 19 * k); g.restore(); }
    g.restore();
    // The app's drawing of it, coming in beside it, then the line between them drawn. The dress centred in its window,
    // the form's head whole under a margin of the window's own dotted paper (Cat, Dec 15: "the dress is not centred",
    // and nothing cut off), the pair level, and one clean line from the photo to it.
    const wide = ${WIDE}, src = a.dress, sx = wide ? 104 : 4, sw = wide ? 336 : 472, sh = src.height;
    const dh = wide ? 640 : 560, topM = 0.06, ch = dh * (1 + topM), dw = dh * sw / sh;
    const pcx = px0 + pw / 2, pcy = py0 + ph / 2;
    const dx = wide ? pcx + pw / 2 + 170 : 560, dy = wide ? pcy - ch / 2 : 1150;
    const d = ease((t - 0.9) / 0.6);
    if (d > 0) {
      a.pat ??= (() => { const c = document.createElement('canvas'); c.width = 44; c.height = 44; c.getContext('2d').drawImage(src, 0, 0, 44, 44, 0, 0, 44, 44); return c; })();
      const ox = dx + (1 - d) * 24, sc = dh / sh;
      g.save(); g.globalAlpha = d; g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 48; g.shadowOffsetY = 24;
      g.beginPath(); g.roundRect(ox, dy, dw, ch, 18); g.fillStyle = '#e6e0d4'; g.fill(); g.shadowColor = 'transparent'; g.clip();
      const pat = g.createPattern(a.pat, 'repeat'); pat.setTransform(new DOMMatrix().translate(ox, dy).scale(sc)); g.fillStyle = pat; g.fillRect(ox, dy, dw, dh * topM + 2);
      g.drawImage(src, sx, 0, sw, sh, ox, dy + dh * topM, dw, dh);
      g.restore();
    }
    const l = ease((t - 1.5) / 0.5);
    if (l > 0) {
      const [x0, y0, x1, y1] = wide ? [pcx + pw / 2 + 40, pcy, dx - 40, pcy] : [500, 1395, 545, 1440];
      const ex = x0 + (x1 - x0) * l, ey = y0 + (y1 - y0) * l;
      g.save(); g.strokeStyle = '#f2c2b8'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke();
      if (l >= 1) { const an = Math.atan2(y1 - y0, x1 - x0), h = 22; g.beginPath(); g.moveTo(x1 - h * Math.cos(an - 0.5), y1 - h * Math.sin(an - 0.5)); g.lineTo(x1, y1); g.lineTo(x1 - h * Math.cos(an + 0.5), y1 - h * Math.sin(an + 0.5)); g.stroke(); }
      g.restore();
    }
  `, { photo: dataUrl(resolve('scripts/tour/photo-python-dress.jpg'), 'image/jpeg'), dress: dataUrl(resolve(`scripts/tour/photo-drawing-${WIDE ? 'wide' : 'phone'}.png`), 'image/png') });
  return piece({ onWall: true, src: drawn, dur: 4.4, fadeIn: 0, fadeOut: 0.5, notes: [[await note(line), 0.2, lineEnd]] }); // 4.4 s, long enough to read the line (Cat, Nov 21)
}
// The cloth chosen on the Style screen itself, the dress seen changing colour (burgundy, blush) and settling on ivory
// (Cat, Dec 15: "if we are showing that we should show the fabric changing"), at a little over life speed, the same
// screen and size as the steps before it. CLOTH_TAKE=0 puts the shop's cards back.
async function clothMoment() {
  const speed = Number(process.env.CLOTH_SPEED ?? 1.2), from = MARKS.cloth + 0.3, to = MARKS.enlarge - 0.3, dur = Math.round(((to - from) / speed) * 100) / 100;
  // Held at the journey's last camera, so the dissolve from it doesn't show the page twice a few pixels apart.
  const c = STYLE_CAM.length > 1 ? [STYLE_CAM[1][1], 0.5, STYLE_CAM[1][3]] : [1, 0.5, 0.5];
  return piece({ shot: 'style', soft: 7, from, dur, speed, cam: [[0, ...c], [dur, ...c]], fadeIn: 0, fadeOut: 0.5, notes: [[await note(STYLE_LINE, 'low'), -1, dur + 0.45]] });
}
async function shopMoment() {
  // The Fabric step's own partner-shop list for the silk picked, gliding down through the swatches (Cat, Nov 14: all
  // literal matches, in place of the strip of cards the film drew). Recorded by record-tour-shots.mjs (shop.mp4).
  // On a computer the list is the narrow column beside the drawing, and the drawing is scrolled away under it: drawn
  // in on the list (a close-up, Cat Nov 14).
  // Under the Style line, which carries on from the steps (Cat, Dec 1: the shop's cards in place of the swatch grid).
  // The cards held as one picture from before the take scrolls, drawn in by the edit: the screen-recorded glide down
  // the list stepped unevenly (Cat, Nov 29: scrolls redone as edit moves).
  const pic = join(work, 'shop-still.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '0.6', '-i', join(SHOTS, 'shop.mp4'), '-frames:v', '1', pic]);
  return piece({ still: pic, dur: 4, ...(WIDE ? { zoom: [1.12, 1.12], at: [0.62, 0.42], drop: 0.1 } : { zoom: [1, 1], at: [0.5, 0.4] }), fadeIn: 0.5, fadeOut: 0.5, notes: [[await note(STYLE_LINE, 'low'), -1, 4.45]] }); // the line goes with the picture, not before it (Fable, Nov 15); 4 s, not 7 (the critic's review, Nov 16)
}
// The opening on the wall (Dec 8, from Cat's Dec 7 note: start "smoothly from the new welcome screen"): the app's own
// drawing of it (filmOpening.ts, the same frames the player draws from the tap until the film takes over), the welcome's
// form gliding from where the welcome draws it to where the waist page does, "How it works" written on above it. Drawn
// frame by frame in the app's page on its wall, at the film's size.
async function wallOpening() {
  const dir = mkdtempSync(join(work, 'open-'));
  // The module's path is the app's own, served by the running app: it is loaded in the page, not here.
  const frames = await page.evaluate(async ([wide, W, H, VW, url, mod]) => {
    const op = await import(mod);
    const P = op.WALL_POSES[wide ? 'wide' : 'tall'];
    document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
    document.body.innerHTML = '';
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    document.body.appendChild(c);
    const g = c.getContext('2d');
    const wall = new Image(); wall.src = url; await wall.decode();
    await document.fonts.load("46px 'Reenie Beanie'");
    const out = [];
    const n = Math.round(op.WALL_OPENING_END * 30);
    for (let i = 0; i < n; i++) {
      const t = i / 30;
      g.setTransform(1, 0, 0, 1, 0, 0);
      const k = Math.max(W / wall.width, H / wall.height);
      g.fillStyle = '#5f5f5f'; g.fillRect(0, 0, W, H);
      g.drawImage(wall, (W - wall.width * k) / 2, (H - wall.height * k) / 2, wall.width * k, wall.height * k);
      g.setTransform(W / VW, 0, 0, W / VW, 0, 0);
      op.paintWallOpening(g, P.from, P.to, t);
      op.paintWallTitle(g, VW, t, op.TITLE_PX[wide ? 'wide' : 'tall'], wide, P.label);
      out.push(c.toDataURL('image/jpeg', 0.95));
    }
    return out;
  }, [WIDE, W, H, VW, WALL_URL, '/src/ui/filmOpening.ts']);
  frames.forEach((d, i) => writeFileSync(join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
  const src = join(work, 'wall-opening.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', String(FPS), src]);
  rmSync(dir, { recursive: true, force: true });
  return piece({ onWall: true, src, dur: frames.length / FPS });
}
// A moment drawn frame by frame on the wall in the app's page, at the film's size: draw is the source of a function
// (g, t, W, H, a) that paints time t, a holds the pictures (loaded from data: addresses) and the film opening's module.
async function canvasMoment(dur, draw, pics = {}) {
  const dir = mkdtempSync(join(work, 'draw-'));
  const n = Math.round(dur * FPS);
  for (let i0 = 0; i0 < n; i0 += 30) {
    const frames = await page.evaluate(async ([W, H, VW, url, mod, src, pics, i0, n, FPS]) => {
      document.head.querySelectorAll('style[data-edit]').forEach((x) => x.remove());
      document.body.innerHTML = '';
      const c = document.createElement('canvas'); c.width = W; c.height = H; document.body.appendChild(c);
      const g = c.getContext('2d');
      const load = (u) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = u; });
      const a = { op: await import(mod), wall: await load(url), k: W / VW };
      for (const [k, u] of Object.entries(pics)) a[k] = await load(u);
      await document.fonts.load("46px 'Reenie Beanie'");
      await document.fonts.load("600 40px 'Archivo Variable'").catch(() => {});
      const fn = new Function('g', 't', 'W', 'H', 'a', src);
      const out = [];
      for (let i = i0; i < Math.min(n, i0 + 30); i++) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        const s = Math.max(W / a.wall.width, H / a.wall.height);
        g.drawImage(a.wall, (W - a.wall.width * s) / 2, (H - a.wall.height * s) / 2, a.wall.width * s, a.wall.height * s);
        fn(g, i / FPS, W, H, a);
        out.push(c.toDataURL('image/jpeg', 0.95));
      }
      return out;
    }, [W, H, VW, WALL_URL, '/src/ui/filmOpening.ts', draw, pics, i0, n, FPS]);
    frames.forEach((d, j) => writeFileSync(join(dir, `${String(i0 + j).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
  }
  const src = join(work, `drawn-${n}-${k++}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', String(FPS), src]);
  rmSync(dir, { recursive: true, force: true });
  return src;
}
const dataUrl = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
// The pieces of the dress's pattern as a picture, drawn in one ink, without their words and dots.
const piecesPic = async (ink, width) => {
  const svg = (await packedDraft()).svg;
  const vb = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vb[2] * 20}" height="${vb[3] * 20}"><style>*{fill:none!important;stroke:${ink}!important;stroke-width:${width}px!important}text,circle{display:none}</style>${inner}</svg>`;
  return { url: `data:image/svg+xml;base64,${Buffer.from(out).toString('base64')}`, aspect: vb[2] / vb[3] };
};
// Measure: the numbers written in pencil on the calico form, each along a dotted tape line round it (Cat, Dec 8: the
// list of measurements on black was dull and "the black bar is not needed"; the plan she said yes to).
// TAPE_WAIST_Y: the tape's level (Cat, Dec 18: raised to the narrowest line it sat "too high", so back at the waist).
const TAPE_NUMBERS = [['bust', '82', -0.55, 0.61], ['waist', '62', Number(process.env.TAPE_WAIST_Y ?? 0.04), 0.43], ['hip', '90', 0.55, 0.61]];
// TAPE_LATE: how much later than before the tape slides in and the numbers follow, so the snap lands on the beat drop.
const TAPE_LATE = Number(process.env.TAPE_LATE ?? 1.1);
// The longer measure line held on once written, so it is read whole before it goes (Cat, Dec 15: it faded before "fit you" finished).
const DRAFT_HOLD = Number(process.env.DRAFT_HOLD ?? 1.5);
const numbersMoment = (dur) => canvasMoment(dur, `
  const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
  // The welcome's form at the size the opening leaves it, coming slowly closer, with no straight edge cut across it and
  // never down to the legs (Cat, Dec 10: "I just want the size of the form to stay the same from the welcome screen and
  // it just comes closer, we never see legs"): drawn without the opening's box, then faded softly in above the shoulders
  // and out below the hip.
  // Since the stand form (Cat, Dec 18) it neither comes closer nor stops: the welcome's size throughout, still turning
  // on its stand at the opening's speed, the clock carried on from the opening (this piece starts under the opening's
  // last half second, its dissolve). NUM_PUSH=0.07 brings back the slow push in.
  const T0 = a.op.WALL_POSES[${WIDE} ? 'wide' : 'tall'].to, push = 1 + ${Number(process.env.NUM_PUSH ?? 0)} * ease(t / ${dur});
  // Cat, Dec 11 ("just keep the form as is and do the movement"): the welcome's own form, its flat top and soft foot,
  // only coming closer, so it is drawn in the opening's box, grown about the form's middle with it.
  const grow = (v, c) => c + (v - c) * push;
  const P = { S: T0.S * push, x: T0.x, y: T0.y, fade: T0.fade, box: { x: grow(T0.box.x, T0.x), y: grow(T0.box.y, T0.y), w: T0.box.w * push, h: T0.box.h * push } };
  const down = 0;
  a.off ??= Object.assign(document.createElement('canvas'), { width: W, height: H });
  const o = a.off.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H);
  o.setTransform(a.k, 0, 0, a.k, 0, 0);
  a.op.paintWallOpening(o, P, P, ${process.env.NUM_PUSH ? 'a.op.WALL_OPENING_END' : 'a.op.WALL_OPENING_END - 0.5 + t'});
  o.setTransform(1, 0, 0, 1, 0, 0);
  const S = P.S * a.k, cx = P.x * a.k, wy = (P.y + down) * a.k;
  g.drawImage(a.off, 0, 0);
  // On a phone the form stands on a dressmaker's stand in black ink, like the stair, drawn in downwards, so the wall
  // under it isn't empty (Cat, Dec 8: "looks like there's an element missing").
  if (${!WIDE && process.env.FORM_STAND === '1'}) { // off: Cat picked none (Dec 8)
    if (a.fb0 === undefined) {
      const col = g.getImageData(Math.round(cx) + 30, 0, 1, H).data; a.fb0 = wy;
      for (let y = Math.round(wy); y < H; y++) if (col[y * 4] > 200 && col[y * 4 + 1] > 190 && col[y * 4 + 2] > 160) a.fb0 = y;
      a.fb0 -= wy;
    }
    const fb = wy + a.fb0, floor = H * 0.93, u = a.k / 2.5, p = ease((t - 0.2) / 1.2);
    g.save(); g.strokeStyle = '#141414'; g.fillStyle = '#141414'; g.lineCap = 'round'; g.lineJoin = 'round';
    const capW = S * 0.34, capH = S * 0.05;
    g.globalAlpha = ease(t / 0.4);
    g.beginPath(); g.moveTo(cx - capW / 2, fb); g.lineTo(cx + capW / 2, fb); g.quadraticCurveTo(cx + capW * 0.18, fb + capH * 1.6, cx + S * 0.03, fb + capH * 1.9); g.lineTo(cx - S * 0.03, fb + capH * 1.9); g.quadraticCurveTo(cx - capW * 0.18, fb + capH * 1.6, cx - capW / 2, fb); g.fill();
    g.globalAlpha = 1;
    const top = fb + capH * 1.9, hub = floor - S * 0.2;
    g.lineWidth = 9 * u; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, top + (hub - top) * Math.min(1, p / 0.7)); g.stroke();
    if (p > 0.35) g.fillRect(cx - 9 * u, top + (hub - top) * 0.45, 18 * u, 22 * u);
    const q = ease((p - 0.7) / 0.3);
    if (q > 0) {
      g.lineWidth = 7 * u;
      for (const [dx, dy] of [[-S * 0.42, S * 0.2], [S * 0.42, S * 0.2], [S * 0.05, S * 0.12]]) {
        g.beginPath(); g.moveTo(cx, hub); g.quadraticCurveTo(cx + dx * 0.5, hub + dy * 0.2, cx + dx * q, hub + dy * q); g.stroke();
        if (q > 0.95) { g.beginPath(); g.arc(cx + dx, hub + dy, 7 * u, 0, Math.PI * 2); g.fill(); }
      }
    }
    g.restore();
  }
  // The waist measured first with the app's tape (Cat, Dec 11: the waist measurement is part of the film; it went when
  // the app's close-up waist page was dropped for cutting the form): a champagne cloth tape with its marks and silver tip
  // slides in from the right and snaps round the whole form's waist, then its number is written. Then bust and hip in pencil.
  const ORDER = { waist: 0, bust: 1, hip: 2 };
  ${JSON.stringify(TAPE_NUMBERS)}.forEach(([name, v, y, r]) => {
    const i = ORDER[name], yy = wy + (y - 0.1) * S, hw = r * S * 1.03, at = (name === 'waist' ? 0.3 : 1.6 + (i - 1) * 0.75) + ${TAPE_LATE} /* the tape snaps shut on the beat drop (Cat, Dec 15: at 0:06.8) */;
    const p = ease((t - at) / (name === 'waist' ? 1.1 : 0.7));
    if (p <= 0) return;
    if (name === 'waist') {
      const drawTape = (g) => {
      // As the app's waist page does it (Cat, Dec 15: "a fitted clean snap on the beat", black marks on champagne): the
      // tape slides in straight from the right, its tip running to the form's left edge, then snaps tight round the
      // waist, fitted edge to edge with a touch of give, and settles.
      // TB: Cat's 2B (Dec 17), the app's drawn tape: flat cloth, the form's ink along both edges, an ink tick each centimetre
      // from the top edge (every fifth longer), a flat black end with a pen stroke of shine, like the stand.
      const TB = ${process.env.TAPE_2B !== '0'}, INK = '#1d1a17';
      const old = ${process.env.TAPE_OLD !== '0'}, th = S * (old ? 0.13 : 0.075), bow = S * 0.07, x0 = cx - hw, x1 = cx + hw, run = W + 20;
      const wrap = ${process.env.TAPE_WRAP !== '0'}, snapS = wrap ? 0.16 : 0.22;
      const sl = ease((t - at) / 0.7), kk = Math.max(0, Math.min(1, (t - at - 0.75) / snapS));
      const snap = kk <= 0 ? 0 : kk >= 1 ? 1 + 0.08 * Math.max(0, 1 - (t - at - 0.97) / 0.18) * Math.sin(Math.min(1, (t - at - 0.97) / 0.18) * Math.PI) : 1 - Math.pow(1 - kk, 3);
      const left = x0 + (run - x0) * (1 - sl), right = x1 + (run - x1) * (1 - Math.min(1, kk));
      // Wrapped (Cat, Dec 15, the original film's moment): once it snaps, the tape is a band seen going round the body,
      // an ellipse's front, a touch thinner and darker where it turns away at the sides.
      const mid = (x) => { if (x <= x0 || x >= x1) return yy; const u = (x - x0) / (x1 - x0); return yy + (wrap ? Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * bow * 0.8 : 4 * u * (1 - u) * bow * 0.5) * snap; };
      const half = (x) => { if (!wrap || x <= x0 || x >= x1) return th / 2; const u = (x - x0) / (x1 - x0); return (th / 2) * (1 - 0.22 * Math.min(1, snap) * (2 * u - 1) ** 4); };
      if (left >= W) return;
      g.save();
      // Old style, wrapped (Cat, Dec 15: "sit around waist like the old one did"): the tape's inner side seen above its
      // front, going round behind the form, so it reads as a ring round the waist, not a strip laid on it.
      // On again with the stand form (Cat, Dec 18: "that 3D view of the tape measure so you can kind of see the see-through
      // of it"): the inside of the ring shows above the front, a little see-through, so the tape reads as wrapped round.
      // TAPE_BACK=0 hides it (Dec 15: the form is solid, the back hidden behind it).
      if (${process.env.TAPE_BACK !== '0'} && old && wrap && snap > 0) {
        const back = (x) => { const u = (x - x0) / (x1 - x0); return mid(x) - half(x) - Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * bow * ${Number(process.env.TAPE_BACK_D ?? 1.0)} * Math.min(1, snap); };
        g.beginPath(); g.moveTo(x0, mid(x0) - half(x0));
        for (let x = x0; x <= x1; x += 3) g.lineTo(x, back(x));
        for (let x = x1; x >= x0; x -= 3) g.lineTo(x, mid(x) - half(x));
        g.closePath();
        if (TB) { g.globalAlpha = Number(${JSON.stringify(process.env.TAPE_BACK_A ?? '0.62')}) * Math.min(1, snap); g.fillStyle = '#c9b68c'; g.fill(); g.globalAlpha = ${Number(process.env.TAPE_BACK_LINE ?? 0.28)} * Math.min(1, snap) /* fainter than the front (Cat, Dec 18) */; g.strokeStyle = INK; g.lineWidth = Math.max(1, th * 0.03); g.beginPath(); for (let x = x0; x <= x1; x += 3) x === x0 ? g.moveTo(x, back(x)) : g.lineTo(x, back(x)); g.stroke(); g.globalAlpha = 1; }
        else { g.fillStyle = '#d9cba4'; g.fill(); g.strokeStyle = 'rgba(70,58,38,.45)'; g.lineWidth = 1.1; g.stroke(); }
      }
      g.beginPath(); g.moveTo(left, mid(left) - half(left));
      for (let x = left; x <= right; x += 3) g.lineTo(x, mid(x) - half(x));
      g.lineTo(right, mid(right) - half(right)); g.lineTo(right, mid(right) + half(right));
      for (let x = right; x >= left; x -= 3) g.lineTo(x, mid(x) + half(x));
      g.closePath();
      const gr = g.createLinearGradient(0, yy - th, 0, yy + th + bow); if (TB) { gr.addColorStop(0, '#d8c59c'); gr.addColorStop(1, '#d8c59c'); } else if (old) { gr.addColorStop(0, '#ece0bd'); gr.addColorStop(1, '#ece0bd'); } // one flat cream, never goldening as it wraps (Cat, Dec 15) else { gr.addColorStop(0, '#e2d2a8'); gr.addColorStop(0.5, '#cfb98e'); gr.addColorStop(1, '#b9a273'); }
      g.fillStyle = gr; if (!TB) { g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5; } g.fill(); g.shadowColor = 'rgba(0,0,0,0)';
      if (wrap && snap > 0 && !old) {
        // The turn away at each side, shaded, and a soft light across the front.
        const sh = g.createLinearGradient(x0, 0, x1, 0), a2 = Math.min(1, snap);
        sh.addColorStop(0, 'rgba(60,44,22,' + (0.42 * a2) + ')'); sh.addColorStop(0.22, 'rgba(60,44,22,0)'); sh.addColorStop(0.5, 'rgba(255,250,235,' + (0.16 * a2) + ')'); sh.addColorStop(0.78, 'rgba(60,44,22,0)'); sh.addColorStop(1, 'rgba(60,44,22,' + (0.42 * a2) + ')');
        g.save(); g.clip(); g.fillStyle = sh; g.fillRect(x0 - 4, yy - th * 2, x1 - x0 + 8, th * 4 + bow * 2); g.restore();
      }
      if (TB) {
        // The form's ink along both edges, as the app draws it, and the ticks hung from the top edge, one per centimetre.
        const u = th / 18, lw = Math.max(1.5, th * 0.05);
        g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = lw;
        for (const sd of [-1, 1]) { g.beginPath(); for (let x = left; x <= right; x += 3) { const y = mid(x) + sd * half(x); x === left ? g.moveTo(x, y) : g.lineTo(x, y); } g.lineTo(right, mid(right) + sd * half(right)); g.stroke(); }
        const cm = 3.9 * u * 5;
        let k = 0;
        for (let x = left + 4.5 * u + cm * 0.5; x < right - u; x += cm, k++) { const tp = mid(x) - half(x), five = k % 5 === 0; g.lineWidth = Math.max(1, u * (five ? 0.85 : 0.65)); g.beginPath(); g.moveTo(x, tp); g.lineTo(x, tp + th * (five ? 0.62 : 0.4)); g.stroke(); }
        // The end that leads in: flat black, the ink line, a short stroke of shine (the stand's knob).
        const L = 4.5 * u, ey = mid(left) - half(left) - 0.3 * u, eh = 2 * half(left) + 0.6 * u;
        g.fillStyle = '#1d1912'; g.fillRect(left, ey, L, eh); g.lineWidth = lw; g.strokeRect(left, ey, L, eh);
        g.strokeStyle = '#a89f8c'; g.lineWidth = Math.max(1, u * 0.5); g.beginPath(); g.moveTo(left + 1.4 * u, ey + 1.5 * u); g.lineTo(left + L - 1 * u, ey + 1.5 * u); g.stroke();
        g.restore();
        return snap;
      }
      g.strokeStyle = 'rgba(70,58,38,.55)'; g.lineWidth = 1.2; g.stroke();
      // Its black marks along the foot, a longer one every fifth, as the app's tape has them; they ride with the tape.
      g.strokeStyle = 'rgba(20,16,10,.9)'; g.lineWidth = ${WIDE ? 1.4 : 1.8};
      let n = 0;
      // Old style (Cat, Dec 15: "more like the old style, thicker"): the original film's ruler marks hang from the top edge.
      if (old) { g.strokeStyle = '#2e281e'; g.lineWidth = ${WIDE ? 1.6 : 2.2}; }
      for (let x = left + S * (old ? 0.05 : 0.02); x < right - S * 0.01; x += S * 0.022, n++) { if (old) { const tp = mid(x) - half(x), l = (n % 5 === 0 ? 0.62 : n % 5 === 2 || n % 5 === 3 ? 0.3 : 0.4) * half(x) * 2 * 0.5; g.beginPath(); g.moveTo(x, tp + 1); g.lineTo(x, tp + 1 + l); g.stroke(); continue; } const b = mid(x) + half(x), l = (n % 5 === 0 ? 0.9 : 0.44) * half(x); g.beginPath(); g.moveTo(x, b); g.lineTo(x, b - l); g.stroke(); }
      // The silver tip on the end that leads in.
      const sg = g.createLinearGradient(0, mid(left) - half(left), 0, mid(left) + half(left)); if (old) { sg.addColorStop(0, '#d6c79f'); sg.addColorStop(1, '#d6c79f'); } else { sg.addColorStop(0, '#f2f2f0'); sg.addColorStop(0.5, '#b8b8b6'); sg.addColorStop(1, '#8e8e8c'); }
      g.fillStyle = sg; if (!(old && snap > 0)) g.fillRect(left - (old ? S * 0.035 : 1), mid(left) - half(left) - (old ? 3 : 1), S * (old ? 0.06 : 0.03), 2 * half(left) + (old ? 6 : 2));
      g.restore();
      return snap;
      };
      // Once it snaps, the tape is cut to the form's own outline, so it turns away behind the body at each side
      // instead of sticking out past it (Cat, Dec 15: "fix so it sits behind back properly").
      a.tc ??= Object.assign(document.createElement('canvas'), { width: W, height: H });
      const tg = a.tc.getContext('2d'); tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, W, H);
      // On a computer the words sit level with the waist right of the form, so the tape comes in from the left, the
      // wall's other side, never through them (Dec 18).
      if (${WIDE}) { tg.save(); tg.translate(2 * cx, 0); tg.scale(-1, 1); }
      const sn = drawTape(tg);
      if (${WIDE}) tg.restore();
      if (${process.env.TAPE_OLD !== '0'} && sn > 0) { tg.globalCompositeOperation = 'destination-in'; tg.drawImage(a.off, 0, 0); tg.globalCompositeOperation = 'source-over'; }
      g.drawImage(a.tc, 0, 0);
    } else {
    // Bust and hip lines kept to the form's own outline (Cat, Dec 15: nothing past the body's edges).
    a.lc ??= Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g0 = g;
    { const g = a.lc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(cx - hw - 20, 0, (2 * hw + 40) * p, H); g.clip();
    g.lineCap = 'round'; g.setLineDash([${WIDE ? '2, 12' : '3, 16'}]);
    g.strokeStyle = 'rgba(20,20,20,0.35)'; g.lineWidth = ${WIDE ? 3 : 4}; // black, not pink (Cat, Dec 15)
    g.beginPath(); g.moveTo(cx - hw, yy); g.quadraticCurveTo(cx, yy - S * 0.05, cx + hw, yy); g.stroke();
    g.strokeStyle = '#1a1714'; g.lineWidth = ${WIDE ? 4 : 6};
    g.beginPath(); g.moveTo(cx - hw, yy); g.quadraticCurveTo(cx, yy + S * 0.07, cx + hw, yy); g.stroke();
    g.restore();
    g.globalCompositeOperation = 'destination-in'; g.drawImage(a.off, 0, 0); g.globalCompositeOperation = 'source-over'; g0.drawImage(a.lc, 0, 0); }
    }
    const text = name + ' ' + v, q = Math.max(0, Math.min(1, (t - at - (name === 'waist' ? 1.1 : 0.35)) / (text.length / 12)));
    if (q <= 0) return;
    g.save();
    g.font = '${WIDE ? 62 : 76}px "Reenie Beanie"'; g.textBaseline = 'middle'; g.textAlign = 'center';
    const tw = g.measureText(text).width, ty = yy - ${WIDE ? 44 : 56}; // every number above its line, bust too (Cat, Dec 15)
    g.beginPath(); g.rect(cx - tw / 2 - 10, ty - 80, (tw + 20) * q, 160); g.clip();
    g.fillStyle = '#3b342c'; g.fillText(text, cx, ty);
    g.restore();
  });
`);
// Print: clean sheets of paper laid on the wall one by one, then the pattern's pieces drawn across them, with clear
// paper above the pieces (Cat, Dec 8: the dotted paper and black bar looked bad; "a bit more blank space at the top").
const printMoment = async (dur) => {
  const pic = await piecesPic('#1a1714', 0.35);
  return canvasMoment(dur, `
    // As wide as the wall allows, never so tall that the paper runs under the words (Cat, Dec 8).
    const aw = Math.min(${WIDE ? 1240 : 900}, ${1 - BAND.top - 2 * BAND.pad} * H / 1.22 * ${pic.aspect});
    const ah = aw / ${pic.aspect}, ox = (W - aw) / 2, oy = ${BAND.top} * H + ((1 - ${BAND.top}) * H - ah) * ${BIAS};
    const cols = ${WIDE ? 4 : 3}, rows = ${WIDE ? 3 : 4}, pw = aw / cols, ph = ah * 1.16 / rows, top = oy - ah * 0.1;
    const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
    // Only the sheets a piece falls on, as the app prints them (pdf.ts: pages with nothing on them aren't printed), so
    // no blank row of paper sits under the pieces (Dec 8 check: the half-empty bottom row looked unbalanced).
    if (!a.used) {
      const o = document.createElement('canvas'); o.width = Math.round(aw); o.height = Math.round(ah);
      const og = o.getContext('2d'); og.drawImage(a.pieces, 0, 0, aw, ah);
      const px = og.getImageData(0, 0, o.width, o.height).data;
      a.used = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x0 = Math.max(0, Math.floor(c * pw)), x1 = Math.min(o.width, Math.ceil((c + 1) * pw));
        const y0 = Math.max(0, Math.floor(top - oy + r * ph)), y1 = Math.min(o.height, Math.ceil(top - oy + (r + 1) * ph));
        let hit = false;
        for (let y = y0; y < y1 && !hit; y += 2) for (let x = x0; x < x1; x += 2) if (px[(y * o.width + x) * 4 + 3] > 40) { hit = true; break; }
        a.used.push(hit);
      }
    }
    let shown = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!a.used[r * cols + c]) continue;
      const p = ease((t - 0.1 - shown++ * 0.09) / 0.4);
      if (p <= 0) continue;
      g.save(); g.globalAlpha = p;
      g.translate(ox + c * pw + pw / 2, top + r * ph + ph / 2 + (1 - p) * 14);
      g.rotate(((r * 7 + c * 3) % 5 - 2) * 0.0045);
      g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
      g.fillStyle = '#f7f3ea'; g.fillRect(-pw / 2 + 3, -ph / 2 + 3, pw - 6, ph - 6);
      // Each page comes out of the printer with its part of the pattern on it (Cat, Dec 8: "not blank first").
      g.shadowColor = 'transparent';
      g.beginPath(); g.rect(-pw / 2 + 3, -ph / 2 + 3, pw - 6, ph - 6); g.clip();
      g.drawImage(a.pieces, ox - (ox + c * pw + pw / 2), oy - (top + r * ph + ph / 2), aw, ah);
      g.restore();
    }
  `, { pieces: pic.url });
};
// Or project it: the same pieces cast in light onto the leopard cloth, as a projector draws them, true size.
const projectMoment = async (dur) => {
  const pic = await piecesPic('#fff3d6', 0.6);
  return canvasMoment(dur, `
    const aw = Math.min(${WIDE ? 1240 : 900}, (${1 - BAND.top - 2 * BAND.pad} * H - 80) * ${pic.aspect}), ah = aw / ${pic.aspect}, ox = (W - aw) / 2, oy = ${BAND.top} * H + ((1 - ${BAND.top}) * H - ah) * ${BIAS};
    const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
    const f = ease(t / 0.5);
    g.save(); g.globalAlpha = f; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40; g.shadowOffsetY = 20;
    g.filter = 'brightness(0.62) saturate(0.8)';
    const fx = ox - 30, fy = oy - 30, fw = aw + 60, fh = ah + 60, s = Math.max(fw / a.cloth.width, fh / a.cloth.height);
    g.beginPath(); g.rect(fx, fy, fw, fh); g.fill(); g.clip(); g.shadowColor = 'transparent';
    g.drawImage(a.cloth, fx + (fw - a.cloth.width * s) / 2, fy + (fh - a.cloth.height * s) / 2, a.cloth.width * s, a.cloth.height * s);
    g.restore();
    const q = ease((t - 0.8) / 1.2);
    if (q > 0) {
      g.save(); g.globalAlpha = q;
      g.filter = 'drop-shadow(0 0 3px #ffffff) drop-shadow(0 0 10px rgba(255,236,190,0.9))';
      g.drawImage(a.pieces, ox, oy, aw, ah);
      g.restore();
    }
  `, { pieces: pic.url, cloth: dataUrl(resolve(GOWN ? 'scripts/tour/fabric-shibori.jpg' : IVORY ? 'scripts/tour/fabric-ivory-silk.jpg' : FLUTTER ? 'scripts/tour/fabric-butter-viscose.jpg' : 'scripts/tour/fabric-leopard.jpg'), 'image/jpeg') });
};
// Sew: the step's own picture large on the wall, its edges stitched in blush as if sewn while you watch (Cat, Dec 8:
// "make the sewing instructions part more wow"). From Sewing mode's step 4, Neaten the edges: the thick lines are where
// the step neatens, so the stitches run along them (made once from the sew take: scripts/tour/sew-step-*, sew-stitch-*).
// Where the phone's step picture is cut in two: between the back yoke and the skirt front (sew-step-phone.png).
const SEW_SPLIT = 0.537;
const sewMoment = (dur) => {
  const tag = WIDE ? 'wide' : 'phone';
  return canvasMoment(dur, `
    const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
    const pic = a.step;
    // Each card: a part of the step's picture [sx, sw] of its width, laid at [x, y, w, h], its stitches wiped on in turn.
    // On a phone the picture's two halves (the top's pieces, the skirt's) go one above the other, so the step fills
    // the wall under the words instead of a thin strip across it (Cat, Dec 8: equal padding, nicely centred).
    let cards;
    if (${WIDE}) {
      const aw = W * 0.66, ah = aw * pic.height / pic.width;
      cards = [[0, 1, (W - aw) / 2, ${BAND.top} * H + ((1 - ${BAND.top}) * H - ah) * ${BIAS}, aw, ah, 0.9, 2.6]];
    } else {
      const cut = ${SEW_SPLIT}, gap = 48, s = Math.min(W * 0.92 / (pic.width * Math.max(cut, 1 - cut)), (${(1 - BAND.top - 2 * BAND.pad) * H} - gap) / (2 * pic.height));
      const ch = pic.height * s, top = ${BAND.top} * H + ((1 - ${BAND.top}) * H - 2 * ch - gap) * ${BIAS};
      cards = [[0, cut, (W - pic.width * cut * s) / 2, top, pic.width * cut * s, ch, 0.8, 1.5], [cut, 1 - cut, (W - pic.width * (1 - cut) * s) / 2, top + ch + gap, pic.width * (1 - cut) * s, ch, 2.1, 1.5]];
    }
    cards.forEach(([sx, sw, x, y, w, h, at, len], i) => {
      const fi = ease((t - i * 0.25) / 0.6);
      if (fi <= 0) return;
      const px = sx * pic.width, pw = sw * pic.width;
      g.save(); g.globalAlpha = fi; g.translate(0, (1 - fi) * 18);
      g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 30; g.shadowOffsetY = 14;
      g.fillStyle = '#d9d2c4'; g.fillRect(x, y, w, h); g.shadowColor = 'transparent';
      g.drawImage(pic, px, 0, pw, pic.height, x, y, w, h);
      const q = ease((t - at) / len);
      if (q > 0) { g.beginPath(); g.rect(x, y, w * q, h); g.clip(); g.drawImage(a.stitch, px, 0, pw, pic.height, x, y, w, h); }
      g.restore();
    });
  `, { step: dataUrl(resolve(`scripts/tour/sew-step-${tag}.png`), 'image/png'), stitch: dataUrl(resolve(`scripts/tour/sew-stitch-${tag}.png`), 'image/png') });
};
// Sew: the app's own sewing demos playing, one step after another, each picture stitching itself in as Sewing mode
// shows it (Cat, Dec 8: "show off sewing section more, have sewing demos playing"). The take walks through the steps
// (record-tour-shots.mjs keeps when each starts in sew-marks.json); each is cut to its picture and title.
// Three steps, each held long enough to see its first line ticked, the tick in the card (Fable's review, Dec 9).
const SEW_DEMO = WIDE ? { crop: [0.01, 0.04, 0.98, 0.84] /* the row of step pictures under it left out, the step larger */, dur: 3.0, steps: 3, from: 1.4, first: 0.9 /* the step before still showed under the room's fade */ } : { crop: [0, 0.1, 1, 0.64], dur: 3.0, steps: 3, from: 1.4 }; // the tick lands about 3.4 s into a step
async function sewDemos(line) {
  const marks = JSON.parse(readFileSync(join(SHOTS, 'sew-marks.json'), 'utf8'));
  // The step before the first mark (the darts) starts one step's length earlier.
  const starts = [marks[0] - (marks[1] - marks[0]), ...marks].slice(0, SEW_DEMO.steps);
  const said = await note(line);
  let out;
  for (const [i, at] of starts.entries()) {
    const last = i === starts.length - 1;
    const pc = await piece({ shot: 'sew', from: at + (SEW_DEMO.from ?? 0.3) + (i === 0 ? SEW_DEMO.first ?? 0 : 0), dur: SEW_DEMO.dur, crop: SEW_DEMO.crop, fadeOut: last ? 0.5 : 0, notes: [[said, i ? -1 : 0.3, SEW_DEMO.dur]] });
    out = out ? await dissolve(out, pc, 0.4) : pc;
  }
  return out;
}
// Describe your vision, made for the film (Cat, Dec 8, 2A): only the page's heading, the idea written in large and the
// dress it becomes drawn big beside it; the small labels, help lines and buttons left out ("too repetitive", "we
// don't need button"). The heading and the idea are the app's own words on that page (MeasureStepsScreen describe).
const IDEA = GOWN ? 'A boned corset gown with a full circle maxi skirt' : IVORY ? 'An ivory maxi dress with long sleeves and a dropped waist' : FLUTTER ? 'A midi dress with flutter sleeves and a dropped waist' : 'A midi dress with long sleeves and a round neck';
// Fewer words (Cat, Dec 15: "boring and way too much writing"): no heading and no rule, only the idea in a few
// handwritten words, and the dress drawing itself down beside them. DESCRIBE_OLD=1 keeps the Dec 8 page.
const DESCRIBE_SHORT = process.env.DESCRIBE_OLD !== '1';
const IDEA_SHORT = IVORY ? 'Ivory maxi, long sleeves, dropped waist.' : IDEA;
// DESCRIBE_MODE (Cat, Dec 15, after the short words didn't work): 'sketch' = no words, the dress drawn in chalk lines
// from the shoulders down, then filled; 'notes' = the dress, then three short handwritten notes pointing to what was
// asked for (ivory, long sleeves, dropped waist). The drawing's grey form neck is cut away in both (the collar).
const DESCRIBE_MODE = process.env.DESCRIBE_MODE ?? 'short';
const describeNew = (dur) => canvasMoment(dur, `
  const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
  const k = a.k, wide = ${WIDE}, d = a.dress, ln = a.lines, mode = ${JSON.stringify(DESCRIBE_MODE)};
  const bandTop = ${BAND.top} * H, bandH = (1 - ${BAND.top}) * H, pad = ${BAND.pad} * H;
  const dh = bandH - 2 * pad, dw = dh * d.width / d.height, dx = wide ? W * 0.56 - dw / 2 : (W - dw) / 2, dy = bandTop + pad;
  const P = (fx, fy) => [dx + fx * dw, dy + fy * dh];
  if (mode === 'sketch') {
    const r = ease((t - 0.2) / 1.9), edge = dy + dh * r, F = 50 * k;
    const fill = ease((t - 2.0) / 0.9);
    if (fill > 0) { g.save(); g.globalAlpha = fill; g.drawImage(d, dx, dy, dw, dh); g.restore(); }
    if (r > 0) {
      const la = 1 - 0.55 * fill;
      g.save(); g.globalAlpha = la; g.beginPath(); g.rect(dx - 40, dy - 40, dw + 80, Math.max(0, edge - F - dy + 40)); g.clip(); g.drawImage(ln, dx, dy, dw, dh); g.restore();
      for (let j = 0; j < 10; j++) { const y0 = edge - F + (F * j) / 10; g.save(); g.globalAlpha = la * (1 - (j + 0.5) / 10); g.beginPath(); g.rect(dx - 40, y0, dw + 80, F / 10 + 0.5); g.clip(); g.drawImage(ln, dx, dy, dw, dh); g.restore(); }
    }
    return;
  }
  if (mode === 'app') {
    // 2D (Cat, Dec 15: "what we are trying to showcase here is that they can describe a garment to get it drafted"):
    // the app's own Describe it field, the idea typed into it, See what we can make pressed, and the dress it reads
    // coming up in its place, as the app does it (the answer page is left out, Cat Dec 1).
    const idea = ${JSON.stringify(IDEA)};
    const pw = Math.min(W - 120 * k, (wide ? 820 : 760) * k), px = (W - pw) / 2;
    const ls = (wide ? 26 : 22) * k, ts = (wide ? 50 : 40) * k, bs = (wide ? 30 : 26) * k;
    g.save(); g.font = '500 ' + ts + "px 'Instrument Sans', sans-serif";
    const lines = ['']; for (const w of idea.split(' ')) { const tl = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(tl).width > pw - 20 * k && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = tl; }
    g.restore();
    const fieldH = lines.length * ts * 1.3 + 30 * k, cardH = ls * 2.2 + fieldH + 40 * k + bs * 2.6;
    const top = bandTop + (bandH - cardH) * 0.36;
    const out = ease((t - 2.95) / 0.7), cin = ease(t / 0.35);
    // The dress the app reads from the words, coming up as the field goes.
    if (out > 0) { g.save(); g.globalAlpha = out; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.shadowOffsetY = 12; g.drawImage(d, dx, dy + (1 - out) * 30 * k, dw, dh); g.restore(); }
    const ca = cin * (1 - out);
    if (ca <= 0) return;
    g.save(); g.globalAlpha = ca; g.translate(0, -out * 40 * k);
    g.fillStyle = '#cfb98e'; g.font = '600 ' + ls + "px 'Archivo Variable', 'Archivo', sans-serif"; g.textBaseline = 'top';
    try { g.letterSpacing = (0.14 * ls) + 'px'; } catch (e) {}
    g.fillText('DESCRIBE IT', px, top);
    try { g.letterSpacing = '0px'; } catch (e) {}
    const fy = top + ls * 2.2;
    // The line to write on (the app's B1 fields), the idea typed onto it with the caret.
    g.strokeStyle = 'rgba(239,228,204,0.55)'; g.lineWidth = Math.max(1.5, 1.4 * k); g.beginPath(); g.moveTo(px, fy + fieldH); g.lineTo(px + pw, fy + fieldH); g.stroke();
    const n = Math.round(idea.length * Math.max(0, Math.min(1, (t - 0.45) / 1.85)));
    g.font = '500 ' + ts + "px 'Instrument Sans', sans-serif"; g.fillStyle = '#efe4cc';
    let left = n, cx2 = px, cy2 = fy + 10 * k;
    lines.forEach((l, i) => { const part = l.slice(0, Math.max(0, left)); left -= l.length + 1; const y = fy + 10 * k + i * ts * 1.3; g.fillText(part, px, y); if (part.length) { cx2 = px + g.measureText(part).width + 3 * k; cy2 = y; } });
    if (t < 2.7 && (Math.floor(t * 2.4) % 2 === 0 || (t > 0.45 && t < 2.3))) { g.fillStyle = '#cfb98e'; g.fillRect(cx2, cy2, 2.5 * k, ts * 1.05); }
    // See what we can make, pressed once the idea is in: it fills champagne, as the app's buttons do.
    const by = fy + fieldH + 40 * k, bh = bs * 2.4, bw = pw, press = ease((t - 2.45) / 0.25);
    g.beginPath(); g.roundRect(px, by, bw, bh, bh / 2);
    g.fillStyle = 'rgba(207,185,142,' + (0.0 + press) + ')'; g.fill();
    g.strokeStyle = '#cfb98e'; g.lineWidth = Math.max(1.5, 1.6 * k); g.stroke();
    g.font = '600 ' + bs + "px 'Instrument Sans', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = press > 0.5 ? '#141414' : '#efe4cc'; g.fillText('See what we can make', px + bw / 2, by + bh / 2);
    g.restore();
    return;
  }
  // notes
  const f = ease((t - 0.1) / 0.8);
  g.save(); g.globalAlpha = f; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.shadowOffsetY = 12; g.drawImage(d, dx, dy, dw, dh); g.restore();
  const ts = wide ? 54 * k : 34 * k, gap = (wide ? 70 : 22) * k;
  // On a phone the words go on two lines, to fit beside the dress.
  const notes = [['ivory', 1.0, P(0.28, 0.62), 'left', 0.62], [wide ? 'long sleeves' : 'long\\nsleeves', 1.7, P(0.93, 0.27), 'right', 0.2], [wide ? 'dropped waist' : 'dropped\\nwaist', 2.4, P(0.08, 0.385), 'left', 0.34]];
  g.font = ts + "px 'Reenie Beanie'"; g.textBaseline = 'middle';
  for (const [text, at, [px, py], side, fy] of notes) {
    const q = ease((t - at) / 0.6); if (q <= 0) continue;
    const rows = text.split('\\n'), tw = Math.max(...rows.map((r) => g.measureText(r).width)), ly = dy + dh * fy - (side === 'right' ? ts * 1.2 : 0);
    const tx = side === 'right' ? dx + dw + gap : dx - gap - tw;
    const ex = side === 'right' ? tx - 10 * k : tx + tw + 10 * k;
    // a fine pencil line from the word to the part, drawn first
    g.save(); g.strokeStyle = 'rgba(239,228,204,0.85)'; g.lineWidth = Math.max(1.5, 1.6 * k); g.lineCap = 'round';
    const lq = Math.min(1, q * 1.6); g.beginPath(); g.moveTo(ex, ly); g.lineTo(ex + (px - ex) * lq, ly + (py - ly) * lq); g.stroke();
    if (lq >= 1) { g.fillStyle = 'rgba(239,228,204,0.95)'; g.beginPath(); g.arc(px, py, 3.2 * k, 0, Math.PI * 2); g.fill(); }
    g.restore();
    const wq = Math.max(0, Math.min(1, (q - 0.25) / 0.75));
    g.save(); g.beginPath(); g.rect(tx - 4, ly - ts * rows.length, (tw + 8) * wq, ts * 2 * rows.length); g.clip();
    g.fillStyle = '#efe4cc'; g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 2; g.shadowOffsetY = 1;
    rows.forEach((r, i) => g.fillText(r, tx, ly + (i - (rows.length - 1) / 2) * ts * 0.95)); g.restore();
  }
`, { dress: dataUrl(resolve('scripts/tour/describe-dress-cut-ivory-noneck.png'), 'image/png'), lines: dataUrl(resolve('scripts/tour/describe-dress-lines-ivory.png'), 'image/png') });
const describeMoment = (dur) => (IVORY && (DESCRIBE_MODE === 'sketch' || DESCRIBE_MODE === 'notes' || DESCRIBE_MODE === 'app') ? describeNew(dur) : describeOld(dur));
const describeOld = (dur) => canvasMoment(dur, `
  const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
  const k = a.k, wide = ${WIDE}, d = a.dress;
  const short = ${DESCRIBE_SHORT};
  const hs = short ? 0 : wide ? 60 * k : 38 * k, ts = short ? (wide ? 74 * k : 46 * k) : wide ? 62 * k : 36 * k;
  // Laid out first, then placed: on a computer the words and the dress side by side, the pair in the middle of the
  // wall under the narration; on a phone the words, then the dress under them, the whole in the middle of it
  // (Cat, Dec 8: equal padding round what sits under the words).
  const colW = wide ? (short ? 520 * k : 720 * k) : W - 120 * k;
  const idea = short ? ${JSON.stringify(IDEA_SHORT)} : ${JSON.stringify(IDEA)}, words = idea.split(' '), lines = [''];
  g.save(); g.font = ts + "px 'Reenie Beanie'";
  for (const w of words) { const tryL = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(tryL).width > colW && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = tryL; }
  g.restore();
  const textH = hs * 2.4 + lines.length * ts * 1.05 + 14 * k;
  const bandTop = ${BAND.top} * H, bandH = (1 - ${BAND.top}) * H, pad = ${BAND.pad} * H;
  let L, hy, dh, dx, dy;
  if (wide) {
    dh = bandH - 2 * pad; const dw = dh * d.width / d.height, gapX = 110 * k, groupW = colW + gapX + dw;
    L = (W - groupW) / 2; hy = bandTop + (bandH - textH) * ${BIAS}; dx = L + colW + gapX; dy = bandTop + pad;
  } else {
    const gapY = 22 * k, maxD = bandH - 2 * pad - textH - gapY;
    dh = maxD; const dw = dh * d.width / d.height;
    L = 60 * k; hy = bandTop + pad; dx = (W - dw) / 2; dy = hy + textH + gapY;
  }
  g.save(); g.fillStyle = '#efe4cc'; g.font = '600 ' + hs + "px 'Archivo Variable', 'Archivo', sans-serif";
  try { g.fontStretch = 'semi-condensed'; } catch (e) {}
  g.textBaseline = 'top';
  if (!short) ['TELL US WHAT YOU', 'HAVE IN MIND.'].forEach((l, i) => g.fillText(l, L, hy + i * hs * 1.02));
  g.restore();
  // The idea, written on as typed, large, in the app's handwriting.
  const n = Math.round(idea.length * Math.max(0, Math.min(1, (t - 0.4) / (short ? 1.6 : 2.4)))), ty = hy + hs * 2.4;
  g.save(); g.fillStyle = '#efe4cc'; g.font = ts + "px 'Reenie Beanie'"; g.textBaseline = 'top';
  let left = n;
  lines.forEach((l, i) => { const part = l.slice(0, Math.max(0, left)); left -= l.length + 1; g.fillText(part, L, ty + i * ts * 1.05); });
  const lineY = ty + lines.length * ts * 1.05 + 14 * k;
  if (!short) { g.fillStyle = '#c8b27f'; g.fillRect(L, lineY, colW, Math.max(2, 1.2 * k)); }
  g.restore();
  // The dress it becomes, drawn big, coming up as the words are written.
  const f = ease((t - 2.5) / 1.0); // the dress comes up once most of the idea is written (Cat, Dec 8: slightly later)
  if (short) {
    // Drawn on from the shoulders down as the words finish, a soft edge leading.
    const r = ease((t - 1.2) / 2.2), dw = dh * d.width / d.height, edge = dy + dh * r, F = 40 * k;
    if (r > 0) {
      g.save(); g.beginPath(); g.rect(dx - 40, dy - 40, dw + 80, Math.max(0, edge - F - dy + 40)); g.clip(); g.drawImage(d, dx, dy, dw, dh); g.restore();
      for (let j = 0; j < 8; j++) { const y0 = edge - F + (F * j) / 8; g.save(); g.globalAlpha = 1 - (j + 0.5) / 8; g.beginPath(); g.rect(dx - 40, y0, dw + 80, F / 8 + 0.5); g.clip(); g.drawImage(d, dx, dy, dw, dh); g.restore(); }
    }
  } else if (f > 0) {
    const dw = dh * d.width / d.height;
    g.save(); g.globalAlpha = f; g.translate(0, (1 - f) * 16);
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 30; g.shadowOffsetY = 16;
    g.drawImage(d, dx, dy, dw, dh); g.restore();
  }
`, { dress: dataUrl(resolve(IVORY ? 'scripts/tour/describe-dress-cut-ivory.png' : FLUTTER ? 'scripts/tour/describe-dress-cut-flutter.png' : 'scripts/tour/describe-dress-cut.png'), 'image/png') });
// A chapter's room (Creative: Chapter art films, Dec 8: the stair on the wall, the door opening, the room): its 4 s cut
// for the film's shape, last second held. CHAPTER_ART points at the folder of cuts.
const ROOMS = process.env.CHAPTER_ART ?? '/mnt/project-files/creative/chapter-films/journey-house/cuts'; // the house journey Cat locked (Dec 8): lights on at each door, the door held through the push
// After the first, a room starts a moment in, on the stair, so the climb isn't played in full four times (Fable, Dec 8).
// Since the journeys (Chapter art, Dec 8: each chapter its own way through one house, in chapter order) no two
// rooms start alike, so each plays its whole 4 s cut.
const ROOM_AGAIN = { from: 0, dur: 4 };
const OPEN_XF = 1.4;
// The hallway fades in slowly and smoothly (Cat, Dec 8: twice), held still on its first frame while it comes up, so the
// light coming on and the door opening are seen after the fade, not under it (Cat, Dec 8: "lights should go on when
// you arrive at doors").
const HALL_HOLD = 0.9;
// The house rooms are out of How it works (Cat, Dec 31: picked "Take them out"); each part flows into the next. HALLS=1
// puts them back.
const HALLS = process.env.HALLS === '1';
const roomMoment = async (name, more = {}) => {
  const src = join(work, `hall-${name}.mp4`);
  if (!existsSync(src)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(ROOMS, `${name}-house-cut4s-${WIDE ? '1920x1080' : '1080x1920'}.mp4`), '-vf', `tpad=start_duration=${HALL_HOLD}:start_mode=clone,format=yuv420p`, '-an', '-c:v', 'libx264', '-crf', '16', '-r', String(FPS), src]);
  return piece({ onWall: true, src, fadeIn: 1.4, fadeOut: 0.4, ...more, dur: (more.dur ?? 4) + HALL_HOLD });
};
// The opening (Cat, 2026-10-22: the old one repeated the loading screen and welcome the viewer had just seen).
const INTRO = process.env.TOUR_INTRO ?? 'wall'; // the wall opening (Dec 8); was W Welcome Push (Cat, 2026-10-30)
const TITLE = `<h1 class="t" style="font-size:${HEAD}px;white-space:nowrap">How it works</h1>`;
const title = async (where = 'centre') => words(where === 'centre'
  ? `<div class="f mid" style="display:flex;background:radial-gradient(ellipse at center,rgba(0,0,0,.55) 0,rgba(0,0,0,0) 60%)">${TITLE}</div>`
  : WIDE
    ? `<div class="f" style="display:flex;flex-direction:column;justify-content:center;padding-left:96px;background:linear-gradient(to right,rgba(0,0,0,.75) 0,rgba(0,0,0,.45) 30%,rgba(0,0,0,0) 42%)">${TITLE}</div>`
    : `<div class="f" style="display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:84px;background:linear-gradient(to top,rgba(0,0,0,.8) 0,rgba(0,0,0,.5) 22%,rgba(0,0,0,0) 34%)">${TITLE}</div>`);
const INTROS = {
  // W Welcome Push (Cat, 2026-10-30: "this smooth zoom in version"): the welcome page as the viewer has just seen it,
  // its words fading as the camera pushes in on the form and it starts to turn, slowly, the title arriving over the
  // body. Recorded by record-tour-shots.mjs with TOUR_WELCOME=1 (welcome.mp4).
  // O1 Gentle Glide (Cat, 2026-11-08): the take moves from its first frame, and so does the film; the app draws the
  // same frames itself from the tap until the film is ready (TourPlayer, filmOpening.ts). Before: the film started
  // once the page's words had gone (1.9 s into the take), the form still at rest: the app laid it
  // over its own page's form and dissolves in (TourPlayer), so the opening carries on from whichever page the play
  // button was on, and the one push in starts from there (Cat, 2026-11-07).
  // tint: the film's thin lines come out paler and whiter than the page draws them (the video's colour is kept at half
  // size, so a hairline loses its champagne), which showed as the film took over from the page (Cat, 2026-11-07: "too
  // white"). Measured on an iPhone: the page's lines against the film's, channel by channel. A computer's browser
  // shows the film a little darker than an iPhone does, so the computer film is taken down only half as far.
  W: async () => [await piece({ shot: 'welcome', from: 0, dur: 3.9, fadeOut: 0.6, tint: WIDE ? [0.94, 0.9, 0.8] : [0.87, 0.835, 0.75], over: await title(), overAt: 0.9, overIn: 0.8 })], // the title sooner and the whole opening quicker (Cat, Nov 18)
  // A Title Card: the words alone, then straight on.
  A: async () => [await piece({ still: await card('', 'How it works'), dur: 2.8, fadeIn: 0.8, fadeOut: 0.5 })],
  // B Straight In: no title at all; the film opens on 01 Measure.
  B: async () => [],
  // C Spin First: the finished dress turning close, the title over it.
  C: async () => [await piece({ shot: 'round', from: 6.5, dur: 3.6, fadeIn: 0.8, fadeOut: 0.5, over: await title(), overAt: 0.6 })],
  // Takes on C (Cat, 2026-10-22).
  // C2 Pull Back: from close on the seams, drawing back to the form as the title arrives.
  // Tightened (Cat, 2026-10-24: too long to start): shorter, the title in sooner.
  C2: async () => [await piece({ shot: 'round', from: 2.4, dur: 3.4, reverse: true, fadeIn: 0.5, fadeOut: 0.5, over: await title(), overAt: 0.8, overIn: 0.7 })],
  // C3 Title First: the words on black, the turning form rising behind them.
  C3: async () => [await piece({ shot: 'round', from: 6.2, dur: 4, fadeIn: 1.8, fadeOut: 0.5, over: await title(), overAt: 0, overIn: 0.6 })],
  // C4 Title Aside: the close turn with the words low (phone) or to the left (computer), the form left clear.
  C4: async () => [await piece({ shot: 'round', from: 6.5, dur: 3.8, fadeIn: 0.8, fadeOut: 0.5, over: await title('aside'), overAt: 0.8, overIn: 0.6 })],
  // C5 Long Push: the whole form, pushed in fast to the seams, the title landing as it gets close.
  // OPENER=<round.mp4> cuts the opening shot from another take: the original dress stays in the opening while Style
  // dresses the form in the one being styled (Cat, 2026-10-24: "it doesn't have to show the dress we are styling yet").
  C5: async () => [await piece({ shot: 'round', src: process.env.OPENER ? resolve(process.env.OPENER) : undefined, from: 0.4, dur: 4.6, speed: 1.8, fadeIn: 0.8, fadeOut: 0.5, over: await title(), overAt: 2.4, overIn: 0.6 })],
  // D Fabric First: the dress flicking through fabrics, the title over it.
  D: async () => [await piece({ shot: 'style', from: 24.4, dur: 3.6, speed: 3, ...(WIDE ? { zoom: [2.1, 2.15], at: [0.41, 0.6], frame: [-0.1, 1.05, -0.1, 0.92] } : { zoom: [1.7, 1.75], at: [0.48, 0.49], frame: [0.23, 0.76] }), fadeIn: 0.8, fadeOut: 0.5, over: await title(), overAt: 0.6 })],
};
const CUTS = {
  // V1 Chapter Words (Cat's pick, 2026-10-22): slow and cinematic, a word or two on a page between the moments;
  // Style is about the clothes: a dress styled with the tools and filled with fabric (Cat, 2026-10-23), then all
  // round on you, drawing closer as it turns (the recorder fills the screen with it; Cat, 2026-10-22).
  words: async () => {
    const f = 0.5;
    // Chapter 1 shows the measuring itself (Cat, Nov 16: "There is no chapter 1"). The times come from the take's
    // tape-marks.json (record-tour-shots.mjs).
    // OPENER_FILM=<walkthrough.mp4> keeps a released film's opening shot and Measure card frame for frame (Cat,
    // 2026-10-24: "go back to that other version exactly"): its first 5.6 s, fades and title already in them.
    const released = process.env.OPENER_FILM ? resolve(process.env.OPENER_FILM) : undefined;
    const marksFile = join(SHOTS, 'tape-marks.json');
    if (!existsSync(marksFile)) throw new Error(`${marksFile} is missing: record the tape shot again (record-tour-shots.mjs writes it)`);
    const T = JSON.parse(readFileSync(marksFile, 'utf8'));
    // Only the marks the cut uses: the waist and the Next past the hips page.
    const lost = ['waist', 'next-2'].filter((m) => typeof T[m] !== 'number');
    if (lost.length) throw new Error(`the tape take stopped early: no ${lost.join(', ')} in ${marksFile}`);
    const span = (from, to, speed) => ({ from, dur: Math.round(((to - from) / speed) * 10) / 10, speed });
    // Each part ends as its last Next is pressed and the page turns, so a line never sits over the next page (the
    // critic's review, Nov 16); the optional weight page is left out.
    const turn = (n) => T[`next-${n}`] + 0.45;
    // Just the form taking the body's shape, the tape round the waist, bust and hips in one run, with the app's own
    // words, numbers and buttons masked off, and one line over it (Cat, Nov 17: "we don't need to show all the
    // measurements going in"; the narration competed with the app text). The length, height and check pages are left out.
    // The waist close-up Cat liked (Nov 18), its number typed in under the tape (the recorder leaves the page's other
    // words out), with a line over it; then the app's own Do these look right? page, every number together, its
    // heading and Weight row masked, under the second line (Cat, Nov 18: "Measure section does need narration").
    // Whole and still, so the opening's form lands on the take's own form (filmOpening's wall opening); the waist page's
    // words are left out in the take itself.
    // On a phone the take is set lower by the opening's TALL_SINK, where the opening lands the form (Cat, Dec 8).
    // On a computer the page's number box, top right, is walled over: it drew as a faint ghost with a glow and a line down
    // the wall beside the words (Cat, Dec 10: "glitchy"); the number is written on the form just after.
    const WAIST_IN = { onWall: true, frame: WIDE ? [-1, 2, -1, 0.6, 0.03, 0.03] : [-1, 0.6, -1, 2, 0.03, 0.04] /* on a phone the typed 62 under the form too, in the app's type (Cat, Dec 10: "62 is wrong font"); the numbers are handwritten on the form next */, sink: WIDE ? 0 : Math.round(60 * (W / VW)) }; // the cm/in switch cut at the right edge masked; on a phone drawn in closer, nearer the size of the opening's form, as far as the typed number allows (Cat, Nov 18: no jarring jump)
    // From the tape round the waist to the number in, ending just before Next is pressed: the recorder holds the
    // number in the take itself, so there is no slowed hold to cut to (Cat, Nov 18: a jarring skip as it went in).
    // From the moment the form has landed on the waist page (the app's own carry is done under the take's dip).
    const WAIST = span(T.waist + 0.32 + Number(process.env.SNAP_SHIFT ?? 0.19), T['next-0'] - 0.15, 1); // SNAP_SHIFT: the tape snaps shut just before the music's beat (Cat, Dec 8: "not quite hitting it"; Dec 9: "doesn't snap early enough"); check each new take
    const said = await note('Measure once.', WIDE ? 'beside' : 'cap');
    const shaping = await piece({ shot: 'tape', ...WAIST, ...WAIST_IN, notes: [[said, 0.15, WAIST.dur + 1]] });
    const CHECK_IN = WIDE ? { zoom: [1.6, 1.63], at: [0.5, 0.5], frame: [0.17, 0.7, 0.18, 0.82, 0.03, 0.02] } : { zoom: [1.12, 1.14], at: [0.5, 0.5], frame: [0.3, 0.705, -1, 2, 0.03, 0.02] };
    const CHECK = { from: (T.check ?? T.end - 2.6) + 0.9, dur: 3.4, speed: 0.6 };
    const drafted = await note(process.env.DRAFTED_LINE ?? 'Every pattern is drafted to fit you.', WIDE ? 'beside' : 'cap'); // the story told whole, Measure once. then this (Cat, Dec 15 12:15 pm)
    // Every measurement the dress is drafted from, the app's Your measurements page gliding down (Cat, Nov 18: show
    // more than the first five); the Do these look right? page when the take has no list.
    const LIST = join(SHOTS, 'list.mp4');
    // The whole list fits a screen, so the take is a short still: slowed to be read, drawn in under the line, and the
    // row offering more measurements masked (no count of measurements anywhere, Cat, Nov 17).
    const LIST_IN = WIDE ? { zoom: [1.2, 1.22], at: [0.5, 0.425], frame: [0.18, 0.915, -1, 2, 0.02, 0.02] } : { zoom: [1, 1.02], at: [0.5, 0.45], drop: 0.05, frame: [0.18, 0.84, -1, 2, 0.02, 0.015] };
    // Drawn in close and moving slowly down the list, held 5.5 s so the line can be read (Cat, Nov 21: closer, and
    // scrolling for interest).
    const listDur = existsSync(LIST) ? 5.5 : 0;
    const LIST_CAM = WIDE ? undefined : [[0, 1.03, 0.5, 0.46], [listDur, 1.03, 0.5, 0.46]]; // held still (a slow camera move stepped a pixel at a time; the take glides itself), the row offering more measurements kept out of sight (no count shown), and not drawn in so far that the names lose their first letters (Nov 29)
    // (The list on black, and before it the Do these look right? page, gave way to the numbers on the form, Dec 8.)
    const measuring = [
      // A released opening (OPENER_FILM) already ends on its own Measure card. No count of measurements: it can be
      // many more than five (Cat, Nov 17).
      // No chapter cards on black (Cat, Dec 7: the wall through to the end): the opening lands on the waist page.
      // The opening lands, then the Measure room (Cat, Dec 8: a room for every chapter), the tape, and the numbers in
      // pencil on the form in place of the list on black.
      // The app's waist page (a close-up cut across the form) left out (Cat, Dec 10: "the form shouldn't get chopped like
      // this, it should just come closer, smoothly"): the opening's whole form comes on closer and the numbers are written
      // on it under both lines. TOUR_TAPE=1 puts the waist page back.
      released ? shaping : process.env.TOUR_TAPE === '1'
        ? await dissolve(await dissolve(await wallOpening(), shaping, 0.5), await piece({ onWall: true, src: await numbersMoment(4.8), dur: 4.8, fadeOut: 0.3, notes: [[drafted, 0.3, 4.5]] }), 0.5)
        : await dissolve(await wallOpening(), /* the form gone quickly, not lingering as a ghost (Fable, Dec 9) */ await piece({ onWall: true, src: await numbersMoment(6.6 + OPEN_XF + TAPE_LATE + DRAFT_HOLD), dur: 6.6 + OPEN_XF + TAPE_LATE + DRAFT_HOLD, fadeOut: 0, notes: [[said, 0.2, 3.0 + TAPE_LATE], [drafted, 3.3 + TAPE_LATE, 6.3 + TAPE_LATE + DRAFT_HOLD]] }), 0.5),
    ];
    // No title card before chapter 1 (Cat, Nov 17: take out this screen): How it works goes straight to Measure.
    // The form fades out at the same pace as the Style room fades in, one crossfade, never the form fading alone on the
    // bare wall first (Cat, Dec 11). The form's piece runs OPEN_XF longer so the film's length and chapter times stay.
    const intoRoom = (room) => dissolve(opening.at(-1), room, OPEN_XF);
    const opening = [
      ...(released ? [await piece({ shot: 'round', src: released, from: 0, dur: 5.6 })] : INTRO === 'wall' ? [] : await INTROS[INTRO]()),
      ...measuring,
    ];
    // TOUR_PREVIEW=1 stops after the opening and the tape, to try an opening without cutting the whole film.
    if (process.env.TOUR_PREVIEW) return opening;
    return [
      ...opening.slice(0, -1),
      // Three ways in, in the order Cat set (Nov 18): design your own, a collection, then a photo, the way the film's
      // own journey goes, so the photo leads straight into Style. One sentence across the three lines, each word
      // after the first in lower case. No close-up of the dress on the form after the photo (Cat, Nov 18: take it out).
      // The garment screen up to the pen's tap on Dress, then the moment Dress fills champagne held a beat: the app
      // moves on in a fifth of a second, too quick to see the pick (Cat, Nov 17: show the selection intentionally).
      // CHOOSE_PICK: shot time Dress fills (found in the take).
      // Design your own look (Cat, Dec 5: look, not garment), as the app does it (Cat picked Something else, Nov 22): the grid, Something else
      // tapped, the idea typed in a little quicker than life (the app's answer left out since Dec 1). Times from the take's choose-marks.json; a take without them (TOUR_GRID=1) cuts the old grid and Dress.
      // The room dissolves into the doors, never back to the bare wall between (Cat, Dec 8: "Art chapters should fade
      // into the next screens").
      ...await (async () => { const [first, ...rest] = await (async () => {
        const said = await note(process.env.WAYS_OLD === '1' ? 'Design your own look,' : 'or design your own look.', 'low');
        // The garment page on a screen like the house looks, not its contents straight on the wall (Cat, Dec 15: "should be
        // consistent... the actual screen background on top of the wall"): the same screen size as every other, its own
        // wall a shade darker so it reads as the screen. CHOOSE_WALL=1 puts it back on the wall.
        const CW = process.env.CHOOSE_WALL === '1';
        const look = CW ? { ...CHOOSE_IN, onWall: true } : { tint: [0.78, 0.78, 0.78], crop: SHOT_CROP.choose, onWall: false };
        const CM = join(SHOTS, 'choose-marks.json');
        if (existsSync(CM)) {
          const C = JSON.parse(readFileSync(CM, 'utf8'));
          // The grid ends just before the app turns the page, and the page comes in once its heading is drawn (about 0.6 s
          // after the tap, the page shows without it for a few frames: ER walk, Nov 29), the two eased across.
          // The grid runs to the tap, and the picked garment, filled champagne, is held there a beat so the choice is seen
          // (Cat, Dec 3: "The selection needs to be shown - so hold there longer"): the app turns the page a moment after.
          // Since Dec 9 the page stays down on the blocks and the tap on Describe your vision is off screen above, so the
          // doors run up to just before the tap (the app turns the page about 0.1 s after it) and hold there a short beat.
          const ONE_WAY = C.glide !== undefined && C.glideBack === undefined;
          const PICK_AT = Number(process.env.PICK_AT ?? (ONE_WAY ? C.tap - 0.12 : C.tap + 0.4)); // still on the doors: the page turns about half a second after the tap (Cat, Dec 8: the page showed twice)
          const grid = span(0.3, PICK_AT, C.glide !== undefined ? 1 : 0.7);
          // The page glides down to the blocks at its own pace, and the way back up is quicker (Cat, Dec 8: "Design scroll
          // back lingers too long").
          // Since Dec 9 the page glides down once and stays (Cat: "not scroll back up"): a take without a way back has no back.
          const back = C.glide !== undefined && C.glideBack !== undefined ? C.glide + 2.0 : undefined;
          const doors = async () => back === undefined || back >= PICK_AT
            ? piece({ shot: 'choose', ...grid, ...look, fadeIn: 0, notes: [[said, 0.2, grid.dur + 1]] })
            : dissolve(
                await piece({ shot: 'choose', ...span(0.3, back, 1), ...look, fadeIn: 0, fadeOut: 0, notes: [[said, 0.2, back + 1]] }),
                await piece({ shot: 'choose', ...span(back, PICK_AT, 1.8), ...look, fadeIn: 0, notes: [[said, -1, (PICK_AT - back) / 1.8 + 1]] }),
                0.04,
              ); // at the take's own pace once the page glides to the blocks and back (Cat, Dec 8) // the doors held longer (Cat, Dec 8: "needs to stay on longer")
          const pickPic = join(work, 'pick-still.png');
          execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(PICK_AT), '-i', join(SHOTS, 'choose.mp4'), '-frames:v', '1', pickPic]);
          // The typing ends as See what we can make is pressed, and the film goes on to the collection: the app's answer
          // ("We can make that") is left out (Cat, Dec 1: "Skip this in how it works").
          // DESCRIBE_MODE=out (Cat, Dec 15: "If we can't showcase it properly ... we have to take it out"): the blocks
          // page goes straight on to Style, the describe page left out.
          if (DESCRIBE_MODE === 'out') return [await dissolve(await doors(), await piece({ still: pickPic, dur: ONE_WAY ? 1.0 : WIDE ? 2.6 : Number(process.env.PICK_HOLD ?? 1.6) /* on a phone shorter, so the opening's piece ends by a beat and isn't held as a faded ghost (Dec 15) */, ...look, fadeOut: f, notes: [[said, -1, ONE_WAY ? 1.6 : 3.2]] }), 0.05)];
          return [
            await dissolve(
              await dissolve(await doors(), await piece({ still: pickPic, dur: ONE_WAY ? 1.0 : 2.6, ...look, notes: [[said, -1, ONE_WAY ? 1.6 : 3.2]] }), 0.05),
              // The page made for the film: its heading, the idea written large, the dress beside it (Cat, Dec 8, 2A).
              await piece({ onWall: true, src: await describeMoment(5.2), dur: 5.2, fadeOut: f, notes: [[said, -1, 4.9]] }),
              0.3,
            ),
          ];
        }
        const pick = Number(process.env.CHOOSE_PICK ?? (WIDE ? 1.36 : 1.34));
        const run = span(0.3, pick, 0.6);
        const hold = await piece({ shot: 'choose', from: pick + 0.02, dur: 2.6, speed: 0.05, ...look, notes: [[said, -1, 2.6]] });
        const drawing = await piece({ shot: 'style', from: 0.2, dur: 3.0, speed: 0.4, frame: DRESS_WINDOW, fadeOut: 0.7, notes: [[said, -1, 2.3]] });
        return [
          await piece({ shot: 'choose', ...run, ...look, fadeIn: 0, notes: [[said, 0.2, run.dur + 1]] }),
          await dissolve(hold, drawing, 1.8),
        ];
      })();
        // The three ways in, the one taken last: a house look, a photo, then describing your own, so the described dress
        // flows straight into the styling (Fable's 10/10 plan, Cat picked it Dec 9). WAYS_OLD=1 keeps the old order.
        if (process.env.WAYS_OLD === '1') return [await dissolve(await intoRoom(await roomMoment('style', { ...ROOM_AGAIN, fadeIn: 0, fadeOut: 0 })), first, 0.6), ...rest, await dissolve(await piece({ shot: 'collection', ...COLLECTION, fadeIn: f, fadeOut: 0, notes: [[await note('choose a house look,'), 0, COLLECTION.dur - 0.3]] }), await photoMoment('or start from a photo.'), 0.6)];
        const ways = await dissolve(await piece({ shot: 'collection', ...COLLECTION, fadeIn: 0, fadeOut: 0, notes: [[await note('Choose a house look,'), 0.2, COLLECTION.dur - 0.3]] }), await photoMoment('start from a photo,'), 0.6);
        if (!HALLS) return [await dissolve(await dissolve(opening.at(-1), ways, OPEN_XF), first, 0.6), ...rest];
        return [await dissolve(await dissolve(await intoRoom(await roomMoment('style', { ...ROOM_AGAIN, fadeIn: 0, fadeOut: 0 })), ways, 0.6), first, 0.6), ...rest];
      })(),
      // Done lands on the pattern sheet, so the pattern follows straight on, then the dress all round (Cat,
      // 2026-10-24: no flash back to the dress between them), each dissolving into the next.
      // Shop the fabric sits with Style, straight after the dress is styled (Cat, 2026-11-02: not after the
      // pattern and All round, next to Print).
      // No pattern sheet after the shop (Cat, Nov 15: cut it, the print pages show the pattern).
      // The drawn hem, then the pattern it redrew (the critic's review, Nov 16: "the pattern follows" was said, not shown).
      // Shop the fabric is left out (Cat, Nov 17: cut it; the cloth is chosen by then and it broke the build to the
      // dress all round), the pattern going straight on to the dress turning. TOUR_SHOP=1 puts it back.
      // No fade in on the pattern (nor out, when the shop follows): a fade inside a dissolve dips it to black.
      // The pattern eases straight into the dress turning, no beat of bare wall between (Dec 8 check).
      await (async () => {
        const drafts = existsSync(join(SHOTS, 'draft.mp4'));
        const before = existsSync(PIECES_MARKS) ? (drafts ? await dissolve(!WIDE && process.env.CLOTH_PHONE !== '1' ? await styleJourney() /* on a phone straight from the styling into the drafting, the fabric left to the laptop (Cat, Dec 15) */ : await dissolve(await styleJourney(), process.env.CLOTH_TAKE === '0' ? await shopMoment() : await clothMoment(), 1.0 /* held still and eased in, no jump into the fabric (Cat, Dec 9) */), await draftItMoment('The pattern follows.'), 0.5) /* the app's pattern screen left out: the drafting on the wall is the pattern (Cat, Dec 8: "Don't show this tool") */ : await dissolve(await dissolve(await styleJourney(), await shopMoment(), 0.6), await piecesMoment(), 0.6)) : process.env.TOUR_SHOP !== '1' ? (existsSync(join(SHOTS, 'draft.mp4')) ? await dissolve(await dissolve(await styleJourney(), await draftItMoment('The pattern follows.'), 0.4), await patternMoment({ dur: 2.6, fadeIn: 0, fadeOut: 0, line: 'The pattern follows.', noteAt: -1 }), 0.4) : await dissolve(await styleJourney(), await patternMoment({ dur: 2.6, fadeIn: 0, fadeOut: 0, line: 'The pattern follows.' }), 0.4)) : await dissolve(await dissolve(await styleJourney(), await patternMoment({ dur: 2.4, fadeIn: 0, fadeOut: 0, line: 'The pattern follows.' }), 0.4), await shopMoment(), 0.6);
        const turn = await piece({ shot: 'round', from: 3, dur: TURN_DUR, speed: 1, fadeIn: 0, fadeOut: 0, ...(WIDE ? { zoom: [1.12, 1.12], at: [0.38, 0.5] /* set right of the words: Before you cut. touched the sleeve (Nov 18) */ } : { zoom: [1, 1], at: [0.5, 0.5] } /* the whole dress, neck to hem, on its card (Fable, Dec 8: the neck was cut off) */), notes: [[await note('Seams meet. Hem sits level.'), 0.6, TURN_DUR - 0.3], ...(process.env.HEM_PENCIL === '0' ? [] : [[await pencilHem(), TURN_DUR - 2.2, TURN_DUR - 0.3]])] });
        beats.turnIn = length(before) - 0.6;
        beats.turnLen = length(turn);
        // The dress turning dissolves into the Print room, print and project, then the Sew room, each into the next, so
        // a hallway comes up out of the scene before it, never a beat of bare wall (Cat, Dec 8: "the hallways scenes
        // need to fade in a bit smoother").
        const printAndSew = async () => {
        const printPiece = await piece({ onWall: true, src: await printMoment(5.0), dur: 5.0, notes: [[await note('Print it,'), 0.5, 4.8]] });
        const printing = await dissolve(HALLS ? await dissolve(
          await roomMoment('print', { ...ROOM_AGAIN, fadeIn: 0, fadeOut: 0 }), printPiece, 0.6) : printPiece,
          await piece({ onWall: true, src: await projectMoment(4.6), dur: 4.6, notes: [[await note('or project it, true size.'), 0.4, 4.3]] }), 0.6);
        // Sew, the step after Print (Cat, Nov 22): the sewing steps playing, from its room.
        const sewSteps = existsSync(join(SHOTS, 'sew-marks.json')) && process.env.TOUR_SEW_DEMOS !== '0' ? await sewDemos('Then sew it, step by step.') : await piece({ onWall: true, src: await sewMoment(4.6), dur: 4.6, fadeIn: 0, fadeOut: f, notes: [[await note('Then sew it, step by step.'), 0.3, 4.4]] });
        const sewing = HALLS ? await dissolve(await roomMoment('sew', { ...ROOM_AGAIN, dur: ROOM_AGAIN.dur + Number(process.env.SEW_HOLD ?? 1.6) /* a beat longer in the room (Cat, Dec 15), and longer again so the black machine is seen whole before the steps (Cat, Dec 27) */, fadeIn: 0, fadeOut: 0 }), sewSteps, Number(process.env.SEW_XF ?? 0.9)) : sewSteps; // a quicker turn into the steps, so the machine doesn't linger faded under them (Cat, Dec 27; was 1.6 from Dec 15)
        const both = await dissolve(printing, sewing, 1.2);
        return both;
        };
        // No All round card here (Cat, Dec 10: "Drop this screen of 3d, can skip seams meet line"): the pattern goes
        // straight on to Print, and the dress turns faded behind the last line instead. TOUR_TURN=1 brings the card back.
        if (process.env.TOUR_TURN !== '1') { beats.turnLen = 0; return beats.turn = await dissolve(before, await printAndSew(), 1.2); }
        return beats.turn = await dissolve(await dissolve(before, turn, 0.6), await printAndSew(), 1.2);
      })(),
      // The All round comes up from black after the pattern, so the turning dress never shows through the sheet.
      // On black (Cat, Nov 15: keep All round on a black background); on a phone lifted in the cut, so its legs clear
      // the three lines under it.
      // Drawn in closer on her dress so the print and cut fill the screen (Nov 17: the teal python follows a dress of Cat's own; the critic saw it small).
      // The whole turn, at the speed it was recorded (Cat, Nov 18: slow down the spin), so it ends facing front as the
      // real dress does; held whole in frame, hem and
      // all, with the words beside it on a computer and under its hem on a phone (the critic's review, Nov 17).
      // From 3 s of the take, so it slows and lands facing front rather than leaving mid-turn; the phone's camera held
      // still, so no frames are blended and the print stays sharp (Cat, Dec 1: "spins too fast and gets blurry"; Fable).
      // Print and the ending as in the Nov 15 film Cat liked (Cat, Nov 17: start from it, change only what she asked).
      // The dress turning, its Print room, print and project, then the Sew room, each dissolving into the next, so a
      // hallway comes up out of the scene before it, never a beat of bare wall (Cat, Dec 8: "the hallways scenes need
      // to fade in a bit smoother").
      // REAL_END=1 closes on her real dress instead (the dress turning dissolving into it), once the shoot's clip is in.
      ...(process.env.REAL_END === '1'
        ? [beats.end = await dissolve(await piece({ shot: 'round', from: 9.6, dur: 3.4, speed: 0.6, fadeIn: 0.8, ...(WIDE ? { zoom: [1.05, 1.08], at: [0.62, 0.5] } : { zoom: [1.12, 1.16], at: [0.5, 0.38] }) }), await realDress(), 1.4)]
        // E3 (Cat, Nov 22): the title over the dress still turning, faded back, so the last thing seen is the garment;
        // its first word in blush, as on the three lines (B2). No line under it.
        : process.env.TOUR_END_ROUND !== '1' ? [beats.end = await houseOverDress()] // the line alone, larger, then the name (Cat, Dec 8, 3B)
        : [beats.end = await piece({ shot: 'round', from: 8.6, dur: 4.5, speed: 0.6, ...(WIDE ? { zoom: [1.05, 1.08], at: [0.62, 0.5] } : { zoom: [1, 1.04], at: [0.5, 0.5] }), fadeIn: 0.8, fadeOut: 1.2, notes: [[await note('Drafted to your body.'), 0.5, 4.5]] })]),
      ...(process.env.REAL_END !== '1' && process.env.TOUR_END_ROUND !== '1' ? [] : [await piece({ onWall: true, still: await endCard(), dur: 4, fadeIn: 0.8, fadeOut: 0.8 })]), // a second longer, so the ending lands (Fable's review, Nov 15)
    ];
  },
};

// The real dress: Cat's own clip (scripts/tour/dress-real.mp4) if there is one, else her photo
// (scripts/tour/photo-python-dress.jpg) drifting slowly closer, framed on its own wall softened and darkened, with the
// last words beside it on a computer and under it on a phone.
const REAL_CLIP = resolve('scripts/tour/dress-real.mp4');
const REAL_PHOTO = resolve('scripts/tour/photo-python-dress.jpg');
async function realDress(dur = 5.2) {
  const framed = join(work, 'real-dress.png');
  // On a computer the dress sits left of centre, the words to its right; on a phone it fills the width above them.
  const fit = WIDE ? `scale=-2:${H}` : `scale=${W}:-2`;
  const place = WIDE ? `overlay=x=${Math.round(W * 0.34)}-w/2:y=0` : 'overlay=x=0:y=(H-h)/2-140';
  // The clip is framed the same way as the photo: piece() stretches whatever it is given to the film's shape, so a
  // phone clip on the wide film (or a wide one on the tall film) would be squashed.
  const clip = existsSync(REAL_CLIP);
  const framedClip = join(work, 'real-dress.mp4');
  const frameIt = `[0:v]split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:2,eq=brightness=-0.32:saturation=0.6[bg];[b]${fit}[fg];[bg][fg]${place}`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', clip ? REAL_CLIP : REAL_PHOTO, '-filter_complex', frameIt, ...(clip ? ['-an', '-t', String(dur + 0.5), framedClip] : ['-frames:v', '1', framed])]);
  const words2 = await words(`<div class="f mid" style="display:flex;${WIDE ? 'padding-left:48%;background:linear-gradient(to right,rgba(0,0,0,0) 30%,rgba(0,0,0,.6) 60%)' : 'justify-content:flex-end;padding-bottom:70px;background:linear-gradient(to top,rgba(0,0,0,.92) 0,rgba(0,0,0,.85) 24%,rgba(0,0,0,0) 42%)'}"><h1 class="t" style="font-size:${HEAD}px">Drafted<br>to your body</h1><p class="l" style="margin-top:18px">Begin with your measurements.</p></div>`);
  return clip
    ? piece({ src: framedClip, dur, fadeOut: 1.2, over: words2, overAt: 0.9, overIn: 0.8 })
    : piece({ still: framed, dur, zoom: [1, 1.05], at: WIDE ? [0.34, 0.45] : [0.5, 0.4], fadeOut: 1.2, over: words2, overAt: 0.9, overIn: 0.8 });
}

// ONLY=shop cuts just the Shop the fabric moment, for checking it on its own; ONLY=pattern, the pattern moment.
// The take is 3.6 s; each PATTERN dur ends just inside it, so the fade out is seen.
// The pattern tools on her pieces (Cat, Nov 18: "or design straight from your pattern"): the bust dart moved to the
// shoulder, then a yoke cut off the back, from the recorder's pattern-marks.json.
const PIECES_MARKS = join(SHOTS, 'pattern-marks.json');
// afterDraft: Draft it comes first, its line already up, so the pieces come straight on under it.
const piecesMoment = async (afterDraft = false) => {
  const M = JSON.parse(readFileSync(PIECES_MARKS, 'utf8'));
  // In three parts, each played clean with no blending (blended over the whole take, the lines being drawn trailed
  // ghosts: Cat, Dec 3, "it glitches in a messy way make it smooth and super duper slick"): the dart line drawn, the
  // yoke line drawn, the finished pieces. Where the app redraws the pieces in one frame (the dart closing, the yoke
  // coming off and the pieces laid out again), the film crosses from one part to the next instead, so nothing jumps.
  const speed = 1.15;
  const moved = M['dart moved'] ?? M.cut - 0.8;
  const cutDone = M['new piece'] ?? M.end - 2;
  const seg = (from, to) => ({ from, dur: Math.round(((to - from) / speed) * 10) / 10, speed });
  const line = await note('The pattern follows.');
  const parts = [seg(0.4, moved - 0.15), seg(moved + 0.35, cutDone - 0.15), seg(cutDone + 0.45, Math.min(M.end - 0.2, cutDone + 2.6))];
  const made = [];
  for (const [k, q] of parts.entries()) {
    // The line is up throughout: each part carries it from its own start, fading only at the very end.
    made.push(await piece({ shot: 'pattern', ...q, fadeIn: k || afterDraft ? 0 : 0.5, fadeOut: k === parts.length - 1 ? f0 : 0, notes: [[line, k || afterDraft ? -1 : 0.3, k === parts.length - 1 ? q.dur - 0.3 : q.dur + 1]] }));
  }
  return dissolve(await dissolve(made[0], made[1], 0.45), made[2], 0.45);
};
const f0 = 0.5;
const patternMoment = async ({ line = WIDE ? 'Your pattern, in seconds.' : 'Your pattern,<br>in seconds.', noteAt = 0.3, ...more } = {}) => piece({ shot: 'pattern', ...PATTERN, fadeIn: 0.4, fadeOut: 0.4, ...more, notes: [[await note(line, 'low', false), noteAt, (more.dur ?? PATTERN.dur) - 0.2]] });
// Draft it: the app's own button pressed, the pattern drafting itself on the wall, step by step with the pencil and its
// captions (Cat, Dec 8: "Do we have watch it draft in there? Add for sure"). A little quicker than life (28 steps).
const DRAFT_IT = WIDE ? { crop: [0.3, 0.3, 0.36, 0.55], from: 1.0, dur: 4.4, speed: 2.6, glow: true } : { crop: [0.36, 0.23, 0.58, 0.3], from: 1.0, dur: 4.4, speed: 2.6, glow: true }; // cut in close to the pieces as they draft on the wall, the app's buttons left outside
const DRAFT_WOW = Number(process.env.DRAFT_WOW ?? 10); // a bit longer on the wall, in place of the app's pattern screen (Cat, Dec 8)
const draftItMoment = async (line) => process.env.DRAFT_TAKE === '1' ? piece({ shot: 'draft', ...DRAFT_IT, notes: [[await note(line), 0.3, DRAFT_IT.dur]] }) : piece({ onWall: true, src: await draftWow(DRAFT_WOW + 0.3), dur: DRAFT_WOW, fadeOut: 0.4, notes: [[await note(line), 0.3, DRAFT_WOW - 0.3]] }); // drawn crisp from the pattern's own lines (draft.svg, kept by the recorder), as Draft it draws them on the wall; DRAFT_TAKE=1 uses the take
const pieces = process.env.ONLY === 'style' ? [await dissolve(await styleJourney(), await draftItMoment('The pattern follows.'), 0.5)] : process.env.ONLY === 'photo' ? [await photoMoment('start from a photo,')] : process.env.ONLY === 'end' ? [await houseOverDress()] : process.env.ONLY === 'printproj' ? [await piece({ onWall: true, src: await printMoment(5.0), dur: 5.0, notes: [[await note('Print it,'), 0.5, 4.8]] }), await piece({ onWall: true, src: await projectMoment(4.6), dur: 4.6, notes: [[await note('or project it, true size.'), 0.4, 4.3]] })] : process.env.ONLY === 'draftit' ? [await draftItMoment('The pattern follows.')] : process.env.ONLY === 'describe' ? [await piece({ onWall: true, src: await describeMoment(4.6), dur: 4.6, notes: [[await note('Design your own look,'), 0.2, 4.3]] })] : process.env.ONLY === 'sew' ? [await piece({ onWall: true, src: await sewMoment(4.6), dur: 4.6, notes: [[await note('Then sew it, step by step.'), 0.3, 4.4]] })] : process.env.ONLY === 'close' ? [await piece({ onWall: true, still: await wallPic(), dur: 4.2, notes: [[await note('Drafted to your body.', 'big'), 0.4, 4.2]] })] : process.env.ONLY === 'real' ? [await realDress()] : process.env.ONLY === 'shop' ? [await shopMoment()] : process.env.ONLY === 'pattern' ? [await patternMoment()] : process.env.ONLY === 'draft' ? [await draftMoment()] : await CUTS.words();
await b.close();
// On the beat (Cat, Dec 8: "it's good when things happen on that beat throughout"): the track's strong beat falls every
// 3 s (3, 6, 9 ...), so each piece is eased a little faster or slower, at most a fifth, to end on one. The first piece
// (the opening, the tape round the waist on the 6 s beat, the numbers) keeps its own pace and is only trimmed or held
// at its tail, so the tape still lands on that beat. BEAT=0 leaves the timing as cut.
const BEAT = Number(process.env.BEAT ?? 3);
if (BEAT > 0 && !process.env.ONLY) {
  let at = 0;
  for (let i = 0; i < pieces.length; i++) {
    const L = length(pieces[i]);
    if (i === pieces.length - 1) break; // the end card runs as long as it is
    const ends = [Math.floor((at + L) / BEAT) * BEAT, Math.ceil((at + L) / BEAT) * BEAT].map((e) => e - at).filter((t) => t > 0.5);
    const fit = (t) => Math.abs(Math.log(t / L));
    const T = ends.sort((x, y) => fit(x) - fit(y))[0];
    // On a phone the first piece now ends on the Choose page fading out, so it is never held at its tail (a held faded
    // frame showed as a ghost of the page on bare wall for a second and a half, Dec 15); the pieces after it find the beat.
    if (i === 0 && T > L) { at += L; continue; }
    if (Math.abs(T - L) > 0.03 && (i === 0 || (T / L >= 0.8 && T / L <= 1.25))) {
      // A piece eased to the beat is blended onto the 30 fps clock (framerate), not resampled with fps: fps dropped or
      // doubled one whole frame every second or so, a skip in the laptop's Print and Sew halls (P48, Dec 26).
      const out = join(work, `beat-${i}.mp4`);
      const frames = Math.round(T * FPS);
      const vf = i === 0 ? (T > L ? `tpad=stop_mode=clone:stop_duration=${(T - L + 0.1).toFixed(3)}` : 'null') : `setpts=PTS*${(T / L).toFixed(5)},framerate=fps=${FPS}`;
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', pieces[i], '-vf', `${vf},format=yuv420p`, '-frames:v', String(frames), '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-r', String(FPS), out]);
      if (beats.turn === pieces[i]) { beats.turnIn *= T / L; beats.turnLen *= T / L; beats.turn = out; }
      if (beats.end === pieces[i]) beats.end = out;
      pieces[i] = out;
      at += T;
    } else at += L;
  }
}
writeFileSync(join(work, 'list.txt'), pieces.map((p) => `file '${p}'`).join('\n'));
const film = join(work, 'film.mp4');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-c', 'copy', film]);
const secs = length(film);
// Each piece's start in the film: the pieces before it, end to end (each measured once).
const lengths = pieces.map(length);
const startOf = (f) => { const i = pieces.indexOf(f); return i < 0 ? undefined : lengths.slice(0, i).reduce((a, n) => a + n, 0); };
const [turnAt, endAt] = [beats.turn && startOf(beats.turn) + beats.turnIn, startOf(beats.end)];
// The music lifts a little into the dress turning all round, settles after it, and drops back under the last line,
// then fades right out to silence with the name (the critic's review, Nov 17).
const lift = turnAt === undefined ? '0' : `0.3*clip((t-${turnAt.toFixed(2)})/1.5,0,1)*(1-clip((t-${(turnAt + beats.turnLen - 1).toFixed(2)})/1.5,0,1))`;
const hush = endAt === undefined ? '0' : `0.35*clip((t-${(endAt + 2.5).toFixed(2)})/2,0,1)`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-i', MUSIC, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-af', `volume='1+${lift}-${hush}':eval=frame,afade=t=in:d=0.4,afade=t=out:st=${(secs - 3.6).toFixed(2)}:d=3.4`, '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', OUT]);
// The hallways' own sound: the music steps back, the light clicks on, the door's latch and swing (Cat, Dec 9: "Sound is
// way off on hallway"). HALL_SOUND=0 leaves the music alone.
if (HALLS && process.env.HALL_SOUND !== '0') {
  const withSound = join(work, 'hall-sound.mp4');
  execFileSync('python3', [resolve('scripts/tour/hall-sound.py'), OUT, withSound, ROOMS], { stdio: 'inherit' });
  execFileSync('cp', [withSound, OUT]);
}
// A WebM copy beside it, for browsers without H.264.
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', OUT, '-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-c:a', 'libopus', '-b:a', '96k', OUT.replace(/\.mp4$/, '.webm')]);
if (!process.env.KEEP_WORK) rmSync(work, { recursive: true, force: true }); // KEEP_WORK=1 keeps the pieces, to find which step of the cut a fault comes from
console.log(`${OUT}: ${secs.toFixed(1)} s`);
