import { useEffect, useRef } from 'react';
import type { FormKind, MeasurementId } from '../measurements';
import { eyeClosedNow, useEyeClosed } from './EasierReading';
import { CALICO_FORM, DARK, FORM_SEAM, INK, WALL_INK, type Tone } from './palette';
import { LEG, LEG_FLOOR, LEG_KNEE, LEG_X } from '../engine/form';
import { lightOf } from './allRoundCloth';
import { filmTapeFront } from './filmTape';

// The dress form, drawn in contour lines on black: one figure for every screen (Cat, 2026-10-18: the body must
// stay the same everywhere). It has a faceless head like an artist's wooden mannequin, about 8 cm of neck, and
// legs to the feet drawn as fine outlines like the Style page's (Cat, 2026-10-20). The welcome shows it without
// the legs, with a light passing across it once (Cat's C1 Light Pass). The measuring pages show the whole
// figure and play an ivory tape once to where each measurement goes.

// Champagne lines (Cat's G4 pick), matching --gild and --gild-glow in styles.css.
// The form's lines and the ground they fade into: black and champagne here, the window's own colours when All round
// paints the figure (paintFigure's tone). Set only for the length of one painting.
let ink: Tone = DARK;
// With the eye closed the wall gives way to black, and the form is the champagne line drawing again rather than calico
// (Cat's pick 19B, Dec 6), on the welcome and the measuring pages alike.
const lineForm = () => eyeClosedNow();
// The tape: an ivory band with tick marks, like a real tape measure.
/** The tape's own colours, as the first page's strip draws it (--tape and --tape-ink in styles.css), so the tape
 *  round the body is the same tape that was pulled across the top (Cat, 2026-10-24). */
const TAPE = '#e3d3ad';
/** The tape as it is being painted: the ivory strip on black, champagne round the calico form, where ivory would vanish
 *  into the cloth. Set only for the length of one painting, like `ink`. */
let tapeFill = TAPE;
/** The quiet marks on the measuring picture (the floor, "Seen from the back"), drawn on the cement wall. */
let noteInk = '';
const TAPE_INK = '#2b2418';
/** The measuring pages' cloth tape, champagne (Cat's T1, Dec 5), a shade lighter than the app's champagne lines. */
const TAPE_CLOTH = '#d8c59c';
/** The tape's marks and numbers are laid out on an 18px strip and scale with the tape's width (TAPE_PX). */
const STRIP_PX = 18;

// TRIAL knobs for Cat's look pick (Dec 17), not for shipping: 'top' frames the neck and shoulders and softens any crop,
// 'light' gives the calico a soft side light.
const HEAD_UP = 1.0;
/** TRIAL (ink): the drawn stand's flat colours, silver or black ('inkblack'). */
const standInk = () => (formLook().includes('inkblack') ? { main: '#1d1912', light: '#4a4339', shine: '#a89f8c' } : { main: '#c9c8c3', light: '#e4e3de', shine: ink.gild });
/** TRIAL (pole): how far the stand and the neck's metal cap have faded in, 0 to 1 (they come in just after the form). */
let poleIn = 1;
const formLook = () => (typeof window === 'undefined' ? '' : (window as unknown as { __formLook?: string }).__formLook ?? '');
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Pt = [number, number, number?];

/** Smooth curve through keypoints (Catmull-Rom). */
function spline(keys: [number, number][]) {
  return (y: number) => {
    const n = keys.length;
    if (y <= keys[0][0]) return keys[0][1];
    if (y >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (keys[i + 1][0] < y) i++;
    const p0 = keys[Math.max(i - 1, 0)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(i + 2, n - 1)];
    const d = p2[0] - p1[0], u = (y - p1[0]) / d;
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * d;
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * d;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
  };
}

// Half-width of the form from neck (top) to hip (bottom); the waist sits at y = 0.1. A dressmaker's form
// (Cat's pick N1): a short, full neck and broad, nearly level shoulders that round off at the arm.
const R_WOMENSWEAR = spline([
  [-1.75, 0.15], [-1.55, 0.155], [-1.47, 0.17], [-1.43, 0.25], [-1.38, 0.42], [-1.32, 0.52], [-1.22, 0.57],
  [-1.05, 0.58], [-0.8, 0.59], [-0.55, 0.61],
  [-0.3, 0.53], [-0.05, 0.45], [0.1, 0.43], [0.3, 0.49], [0.55, 0.61], [0.8, 0.65], [1.05, 0.63], [1.3, 0.58],
]);
// The menswear form (Cat's B2 Two Forms, 2026-10-18; shape M1 Tailor's Form, 2026-10-20): a suit-maker's form,
// with a full neck, wide squared shoulders and the chest tapering in a clean V to a straight waist and hip.
const R_MENSWEAR = spline([
  [-1.75, 0.19], [-1.55, 0.195], [-1.47, 0.215], [-1.43, 0.33], [-1.4, 0.56], [-1.35, 0.68], [-1.26, 0.72],
  [-1.1, 0.71], [-0.85, 0.665], [-0.55, 0.615],
  [-0.3, 0.575], [-0.05, 0.55], [0.1, 0.545], [0.3, 0.55], [0.55, 0.565], [0.8, 0.575], [1.05, 0.565], [1.3, 0.545],
]);
// Every drawing below reads the form through R. Each paint picks the person's form first (JS paints one canvas
// at a time, so two forms on one screen each draw their own).
let R = R_WOMENSWEAR;
// The welcome's own womenswear form is a touch curvier than the true form: fuller at the bust and hips, a little less
// so at the shoulders, the waist as it is (Cat's pick A, Dec 6: "same distance but slightly fuller body, curvier").
// The measuring pages keep the true form, and so does menswear.
const WELCOME_FULLER = 0.06;
const curvier = (base: (y: number) => number) => (y: number) => {
  const away = Math.abs(y - 0.1);
  const shoulders = y < -0.9 ? Math.max(0.4, 1 - ((-0.9 - y) / 0.4) * 0.6) : 1;
  return base(y) * (1 + WELCOME_FULLER * Math.min(1, away / 0.45) * shoulders);
};
const curvierBy = (base: (y: number) => number, by: number) => (y: number) => base(y) + (curvier(base)(y) - base(y)) * by;
const R_WOMENSWEAR_WELCOME = curvier(R_WOMENSWEAR);
const pickForm = (kind: FormKind = 'womenswear', welcome = false) => {
  R = kind === 'menswear' ? R_MENSWEAR : welcome ? R_WOMENSWEAR_WELCOME : R_WOMENSWEAR;
  armOff = kind === 'menswear' ? 0.15 : 0;
};
// The form's own neck starts at -1.66: short and full, like a dressmaker's form.
const YS = Array.from({ length: 221 }, (_, i) => -1.66 + (2.96 * i) / 220);
const DEPTH = 0.16;
const LINES = 23;
const FLOOR = LEG_FLOOR;
const KNEE = LEG_KNEE;

function stroke(g: CanvasRenderingContext2D, a: Pt, b: Pt) {
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(b[0], b[1]);
  g.stroke();
}

function taper(g: CanvasRenderingContext2D, pts: Pt[], frac: number, width: (u: number) => number) {
  const n = Math.floor((pts.length - 1) * clamp(frac, 0, 1));
  for (let i = 1; i <= n; i++) {
    g.lineWidth = width(i / (pts.length - 1));
    stroke(g, pts[i - 1], pts[i]);
  }
}

/** One line through the points, drawn as far as `frac` of the way along. */
function path(g: CanvasRenderingContext2D, pts: Pt[], frac = 1) {
  const n = Math.floor((pts.length - 1) * clamp(frac, 0, 1));
  if (n < 1) return;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}

// The head and neck. Proportions from a real body at the app's scale (about 22.5 cm to a unit, waist at 0.1,
// floor at LEG_FLOOR): the head is about 21 cm, chin at -1.72 and crown at -2.66, so about 8 cm of neck shows
// above the form. The head is an almond, a little fuller at the crown and narrowing to the chin like a soft
// heart, with no face. The neck runs up into it.
export const HEAD_TOP = -2.66;
const HEAD_C = -2.19, HEAD_H = 0.47, HEAD_W = 0.33;
const headHalf = (t: number) => HEAD_W * Math.pow(Math.sin(t), 0.92) * (0.84 + 0.2 * Math.cos(t));
const headY = (t: number) => HEAD_C - HEAD_H * Math.cos(t);
/** The head in form units, for drawings made at another scale (Draw on your form): its outline round from the
 *  chin, and its long lines, each a list of [x, y] points. The chin is at HEAD_CHIN. */
export const HEAD_CHIN = HEAD_C + HEAD_H;
/** Centimetres to one form unit, at the proportions the head is drawn to. */
export const CM_PER_UNIT = 22.5;
export function headLines(lines = 9): { outline: [number, number][]; lines: [number, number][][] } {
  const ts = Array.from({ length: 49 }, (_, i) => (Math.PI * i) / 48);
  const outline = [...ts.map((t): [number, number] => [headHalf(t), headY(t)]), ...[...ts].reverse().map((t): [number, number] => [-headHalf(t), headY(t)])];
  return {
    outline,
    lines: Array.from({ length: lines }, (_, j) => {
      const u = Math.cos((Math.PI * (j + 0.5)) / lines);
      return ts.slice(1, -1).map((t): [number, number] => [u * headHalf(t), headY(t)]);
    }),
  };
}
const HEAD_TS = Array.from({ length: 91 }, (_, i) => (Math.PI * i) / 90);
const NECK_YS = Array.from({ length: 18 }, (_, i) => -2.0 + (0.34 * i) / 17);
/** How bright each long line is, by where it sits across the front (u from -1 at the left to 1 at the right). */
type Light = (u: number) => number;
const EVEN: Light = () => 0.7;

/** The neck above the form and the head on it. `spin` turns the lines round, as the form turns. */
function paintHead(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, light: Light = EVEN, spin = 0, alpha = 1, neck = true) {
  g.strokeStyle = ink.gild;
  // The neck: the form's long lines carry on up past its top and into the head.
  for (let j = 0; neck && j < 2 * LINES; j++) {
    const th = (Math.PI * (j + 0.5)) / LINES - spin;
    if (Math.sin(th) <= 1e-6) continue;
    const u = Math.cos(th);
    g.globalAlpha = alpha * light(u);
    g.lineWidth = lw * 0.6 * (1 - 0.35 * Math.abs(u));
    path(g, NECK_YS.map((y): Pt => [cx + u * R(y) * S, Y(y) + Math.sin(th) * R(y) * S * DEPTH]));
  }
  g.globalAlpha = alpha;
  g.lineWidth = lw;
  if (neck) {
    path(g, NECK_YS.map((y): Pt => [cx - R(y) * S, Y(y)]));
    path(g, NECK_YS.map((y): Pt => [cx + R(y) * S, Y(y)]));
  }
  // Black inside the head, so the top of the neck disappears into the jaw.
  const outline: Pt[] = [...HEAD_TS.map((t): Pt => [cx + headHalf(t) * S, Y(headY(t))]), ...[...HEAD_TS].reverse().map((t): Pt => [cx - headHalf(t) * S, Y(headY(t))])];
  g.globalAlpha = alpha;
  g.fillStyle = ink.ground;
  g.beginPath();
  outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  const inner = HEAD_TS.slice(1, -1);
  for (let j = 0; j < 22; j++) {
    const th = (Math.PI * (j + 0.5)) / 11 - spin;
    if (Math.sin(th) <= 1e-6) continue;
    const u = Math.cos(th);
    g.globalAlpha = alpha * light(u);
    g.lineWidth = lw * 0.6 * (1 - 0.35 * Math.abs(u));
    path(g, inner.map((t): Pt => [cx + u * headHalf(t) * S, Y(headY(t)) + Math.sin(th) * headHalf(t) * S * DEPTH]));
  }
  g.globalAlpha = alpha;
  g.lineWidth = lw * 1.1;
  path(g, outline);
  g.globalAlpha = 1;
}

// The legs, as fine outlines like the legs on the Style page: one unbroken outer line from the hip down the leg
// to the floor, the inner lines parting at the crotch, and the form's own lines fading out above its hem.
const LEG_DOWN = Array.from({ length: Math.round((FLOOR - 0.9) / 0.02) + 1 }, (_, i) => 0.9 + i * 0.02);
const CROTCH = 1.36;
function paintLegs(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, k = 1) {
  if (k <= 0) return;
  const f0 = Y(0.95), f1 = Y(1.3) + S * 0.14;
  const fade = g.createLinearGradient(0, f0, 0, f1);
  fade.addColorStop(0, `rgba(${ink.groundRgb},0)`);
  fade.addColorStop(1, ink.ground);
  g.globalAlpha = k;
  g.fillStyle = fade;
  g.fillRect(cx - S * 0.8, f0, S * 1.6, f1 - f0 + 2);
  g.strokeStyle = ink.gild;
  const blend = (y: number) => {
    const q = inOut(clamp((y - 1.2) / 0.3, 0, 1));
    return (1 - q) * R(Math.min(y, 1.3)) + q * (LEG_X + LEG(Math.max(y, 1.3)));
  };
  const inner = LEG_DOWN.filter((y) => y >= CROTCH + 0.02);
  for (const sx of [-1, 1]) {
    const c0 = cx + sx * LEG_X * S;
    g.globalAlpha = k;
    g.lineWidth = lw * 1.1;
    path(g, LEG_DOWN.map((y): Pt => [cx + sx * blend(y) * S, Y(y)]));
    g.globalAlpha = k * 0.7;
    g.lineWidth = lw * 0.8;
    path(g, [[cx, Y(CROTCH)], ...inner.map((y): Pt => [c0 - sx * LEG(y) * S, Y(y)])]);
    stroke(g, [c0 - LEG(FLOOR) * S, Y(FLOOR)], [c0 + LEG(FLOOR) * S, Y(FLOOR)]);
  }
  g.globalAlpha = 1;
}

/** The torso: outline and long lines, each drawn as far as given; `spin` turns the long lines round. */
function paintTorso(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, light: Light = EVEN, outline = 1, lines = 1, spin = 0, half: (y: number) => number = R) {
  g.strokeStyle = ink.gild;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const edge = (u: number) => lw * (0.5 + Math.sin(Math.PI * u));
  g.globalAlpha = 1;
  taper(g, YS.map((y): Pt => [cx - half(y) * S, Y(y)]), outline, edge);
  taper(g, YS.map((y): Pt => [cx + half(y) * S, Y(y)]), outline, edge);
  if (lines <= 0) return;
  for (let j = 0; j < 2 * LINES; j++) {
    const th = (Math.PI * (j + 0.5)) / LINES - spin;
    if (Math.sin(th) <= 1e-6) continue;
    const u = Math.cos(th);
    g.globalAlpha = light(u);
    g.lineWidth = lw * 0.6 * (1 - 0.35 * Math.abs(u));
    path(g, YS.map((y): Pt => [cx + u * R(y) * S, Y(y) + Math.sin(th) * R(y) * S * DEPTH]), lines);
  }
  g.globalAlpha = 1;
}

/** The view a welcome-sized canvas shows: a little above the crown down to the hem, which fades out. */
const REST_TOP = -2.8;
/** Where the form sits in a canvas of this size: centred, or to the right of the title in a wide window. */
function layout(w: number, h: number) {
  const S = Math.min(w * 0.6, (h * 0.96) / (1.3 - REST_TOP));
  const cx = w > h * 1.25 && w >= 900 ? w * 0.64 : w / 2;
  const wy = h * 0.04 + (0.1 - REST_TOP) * S;
  return { S, cx, wy, lw: lineFor(S), Y: (y: number) => wy + (y - 0.1) * S };
}
const lineFor = (S: number) => Math.max(0.7, S / 252) * 1.2;
/** The scale the welcome last drew its form at, in pixels to a form unit. The measuring pages start from it, and the
 *  tape keeps the welcome's proportion to the body at every zoom (Cat, 2026-10-21). */
let pageOneScale: number | undefined;
/** The welcome's tape is this many pixels wide against the form at the welcome's scale, and the first page's strip
 *  the same; it never grows (Cat, 2026-10-21). 26px from Cat's C (2026-10-27: 18px read as a hairline ruler). */
const TAPE_PX = 26;
/** The welcome's own framing: the torso from the neck to the hips, the shoulders well inside the picture and no head
 *  in view. Framed higher than the old close crop (Cat's B, Dec 5): in calico the close crop read as a slab, and
 *  Menswear's straight form lost its shoulders altogether. */
function welcomeLayout(w: number, h: number, plain = false, whole = false, seen?: number) {
  // The waitlist keeps its close crop (Cat kept that page as it is, Nov 29).
  // On a phone the welcome's frame crops the picture above Begin, so the form shows from the shoulders to the hips. On
  // a computer the whole picture shows (`whole`), and at the phone's scale the form ran on down to the legs with wall to
  // spare each side. There it is framed the way the phone's crop frames it, and so drawn bigger: it fills the picture
  // and the legs are out of it (Cat, Dec 6: "on laptop take out legs and zoom in to fill more space").
  const fill = !plain && whole;
  // `seen` is how much of a cropped picture's height is in view. On a short phone the words and Begin take a bigger share
  // of the screen, so less of the picture shows: sized from the whole picture, the form was cut off just under the
  // waist and read as a vase (Cat, Dec 6: "why form so weird there?"). It is sized to what is in view instead, so the
  // hips are always in the picture; the numbers give a tall phone the same form as before.
  // A frame not laid out yet measures nothing: then the picture's own height stands in.
  const room = seen && seen > 0 ? seen : h * 0.752;
  const S = plain ? Math.min(w * 0.82, h * 0.46) : fill ? Math.min(w * 0.68, h * 0.448) : Math.min(w * 0.6, h * 0.34, room * 0.452);
  // The measuring pages size their form from the welcome's: they keep the old close crop's scale, so framing the
  // welcome higher doesn't shrink the form under the tape.
  const crop = Math.min(w * 0.82, h * 0.46);
  if (crop > 0) pageOneScale = crop;
  const cx = w / 2;
  if (!plain && formLook().includes('pole')) {
    // TRIAL: the whole half-length form in view, its cap near the top and a length of its stand below.
    const span = fill ? h : room;
    const S4 = Math.min(w * (fill ? 0.5 : 0.48), span * (fill ? 0.245 : 0.245));
    const wy4 = span * 0.05 + (0.1 + 1.66 + 0.42) * S4;
    return { S: S4, cx, wy: wy4, lw: lineFor(S4), Y: (y: number) => wy4 + (y - 0.1) * S4 };
  }
  if (!plain && formLook().includes('head')) {
    // TRIAL: room above the neck for the model's head.
    const span = fill ? h : room;
    const S3 = Math.min(w * (fill ? 0.6 : 0.55), span * (fill ? 0.3 : 0.31));
    const wy3 = span * 0.04 + (1.81 + HEAD_UP) * S3;
    return { S: S3, cx, wy: wy3, lw: lineFor(S3), Y: (y: number) => wy3 + (y - 0.1) * S3 };
  }
  if (!plain && formLook().includes('top')) {
    // The whole top in view: the neck's cap a little under the top of the picture, the hips near its foot.
    const span = fill ? h : room;
    const S2 = Math.min(w * (fill ? 0.68 : 0.6), span * (fill ? 0.36 : 0.37));
    const wy2 = span * 0.05 + 1.76 * S2 + S2 * 0.05;
    return { S: S2, cx, wy: wy2, lw: lineFor(S2), Y: (y: number) => wy2 + (y - 0.1) * S2 };
  }
  const wy = plain ? h * 0.5 : fill ? 1.38 * S : Math.min(h * 0.47, room * 0.625);
  return { S, cx, wy, lw: lineFor(S), Y: (y: number) => wy + (y - 0.1) * S };
}

/** The bottom of the form fades into the black from here (a fraction of the canvas height). */
export const FADE_FROM = 0.78;

function fadeBottom(g: CanvasRenderingContext2D, w: number, h: number) {
  const fade = g.createLinearGradient(0, h * FADE_FROM, 0, h);
  fade.addColorStop(0, `rgba(${ink.groundRgb},0)`);
  fade.addColorStop(1, `rgba(${ink.groundRgb},1)`);
  g.globalAlpha = 1;
  g.fillStyle = fade;
  g.fillRect(0, h * FADE_FROM, w, h * (1 - FADE_FROM));
}

/** On the cement wall the canvas is see-through, so the form's hem fades into the wall itself, not into a colour. */
function fadeToWall(g: CanvasRenderingContext2D, w: number, h: number) {
  const fade = g.createLinearGradient(0, h * FADE_FROM, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.save();
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.fillRect(0, h * FADE_FROM, w, h * (1 - FADE_FROM));
  g.restore();
}

/**
 * The form at rest, as the welcome leaves it: head, neck and torso, no legs, the hem fading into the black.
 * The pages between the welcome and the measuring (the check page, what to make) show it the same way.
 */
function settledForm(g: CanvasRenderingContext2D, w: number, h: number, outline = 1, lines = 1, light: Light = EVEN) {
  g.globalAlpha = 1;
  g.fillStyle = ink.ground;
  g.fillRect(0, 0, w, h);
  const { S, cx, lw, Y } = layout(w, h);
  paintTorso(g, S, cx, Y, lw, light, outline, lines);
  if (lines > 0) paintHead(g, S, cx, Y, lw, light, 0, Math.min(1, lines * 1.5));
  fadeBottom(g, w, h);
}

// The welcome (Cat's T5 Drawn Down): the outline draws, or arrives already drawn from the loading screen, then
// all the long lines are drawn down together from the shoulders. A close crop, so the head is out of view.
const OUTLINE = 1000;
const DOWN = 1300;
// On the cement wall (Cat, Dec 5): the loading screen's champagne outline arrives, then the calico form comes up inside
// it, the same calico form the measuring pages use, and the outline fades as it does. The calico is painted on a
// layer of its own and laid on whole, so its own outline and seams fade in together.
let layer: HTMLCanvasElement | undefined;
/** A clear layer the size of `g`'s canvas, drawn to in the same units. */
function onLayer(g: CanvasRenderingContext2D) {
  // A canvas not laid out yet (a reload mid-measuring) is 0 by 0, and Safari throws on drawing a 0 by 0 layer.
  if (!g.canvas.width || !g.canvas.height) return null;
  layer ??= document.createElement('canvas');
  if (layer.width !== g.canvas.width || layer.height !== g.canvas.height) {
    layer.width = g.canvas.width;
    layer.height = g.canvas.height;
  }
  const l = layer.getContext('2d');
  if (!l) return null;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, layer.width, layer.height);
  l.setTransform(g.getTransform());
  l.lineCap = 'round';
  l.lineJoin = 'round';
  return l;
}
/** The layer laid on `g` whole, at `alpha`. */
function layOn(g: CanvasRenderingContext2D, alpha: number) {
  if (!layer?.width || !layer.height) return;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = alpha;
  g.drawImage(layer, 0, 0);
  g.restore();
}
/** The waitlist's own welcome, as it was before the wall: champagne lines drawn down on black (Cat kept the waitlist page
 *  as it is, Nov 29; the wall reaches it only if she says so). */
function drawPlain(g: CanvasRenderingContext2D, w: number, h: number, t: number, drawn: boolean) {
  const t0 = drawn ? 0 : OUTLINE;
  g.globalAlpha = 1;
  g.fillStyle = ink.ground;
  g.fillRect(0, 0, w, h);
  const { S, cx, lw, Y } = welcomeLayout(w, h, true);
  paintTorso(g, S, cx, Y, lw, EVEN, drawn ? 1 : inOut(seg(t, 0, OUTLINE - 100)), inOut(seg(t, t0, t0 + DOWN)));
  fadeBottom(g, w, h);
}

/** Each welcome canvas's form as it was last drawn: its scale and waist height, at the canvas size it was drawn for. */
const drawnAs = new WeakMap<HTMLElement, { S: number; wy: number; w: number; h: number }>();
/** Whether all of the welcome's picture is in view: false where its frame crops it from below (a phone). */
const showsWholeIn = (canvas: HTMLElement, h: number) => {
  const frame = canvas.parentElement;
  return !frame || frame.clientHeight >= h - 1;
};
const showsWhole = (canvas: HTMLCanvasElement) => showsWholeIn(canvas, canvas.clientHeight);
/** How much of the welcome's picture is in view where its frame crops it (a phone); nothing where it all shows. */
const heightInView = (canvas: HTMLCanvasElement) => (showsWhole(canvas) ? undefined : canvas.parentElement?.clientHeight);
/** The welcome form's scale and waist height on its own canvas as it stands on the page, for the film's opening, whose
 *  form starts exactly on it. */
export function welcomeFormOn(canvas: HTMLElement, w: number, h: number) {
  // As it was last drawn, where that was at this size: the waitlist's frame shrinks over its form as the words rise, with
  // the canvas itself unchanged, so it isn't redrawn, and the frame's height now would frame a smaller form than the one
  // on screen. The film's opening then started from that smaller form, a jump on the tap (Cat, Dec 9).
  const d = drawnAs.get(canvas);
  if (d && Math.abs(d.w - w) < 1 && Math.abs(d.h - h) < 1) return { S: d.S, wy: d.wy };
  const whole = showsWholeIn(canvas, h);
  const { S, wy } = welcomeLayout(w, h, false, whole, whole ? undefined : canvas.parentElement?.clientHeight);
  return { S, wy };
}
function draw(g: CanvasRenderingContext2D, w: number, h: number, t: number, drawn: boolean) {
  const t0 = drawn ? 0 : OUTLINE;
  // From the loading screen the calico form arrives whole: its paper piece has just become it (paperToForm.ts).
  const k = drawn ? 1 : inOut(seg(t, t0, t0 + DOWN));
  // TRIAL (pole): the stand and the cap fade in smoothly once the form has arrived, about a second.
  poleIn = inOut(seg(t, drawn ? 150 : t0 + DOWN, (drawn ? 150 : t0 + DOWN) + 1000));
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  const { S, cx, wy, lw, Y } = welcomeLayout(w, h, false, showsWhole(g.canvas), heightInView(g.canvas));
  anchor = { canvas: g.canvas, S, x: cx, y: Y(0.1) };
  drawnAs.set(g.canvas, { S, wy, w, h });
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (lineForm()) {
    paintTorso(g, S, cx, Y, lw, EVEN, drawn ? 1 : inOut(seg(t, 0, OUTLINE - 100)), k);
    fadeToWall(g, w, h);
    return;
  }
  if (k > 0) {
    const l = onLayer(g);
    if (l) {
      const was = ink;
      ink = CALICO_FORM;
      try {
        paintCalicoFigure(l, S, cx, Y, lw, 0);
      } finally {
        ink = was;
      }
      layOn(g, k);
    }
  }
  if (k < 1) {
    // paintTorso sets its own alpha, so the outline goes on a layer and the layer fades. It is in the wall's light
    // colour, the loading screen's, so nothing changes colour at the hand-over.
    const l = onLayer(g);
    if (l) {
      const was = ink;
      ink = { ...DARK, gild: WALL_INK };
      try {
        paintTorso(l, S, cx, Y, lw, EVEN, drawn ? 1 : inOut(seg(t, 0, OUTLINE - 100)), 0);
      } finally {
        ink = was;
      }
      layOn(g, 1 - k);
    }
  }
  if (!formLook().includes('pole')) fadeToWall(g, w, h);
}

/** Where the welcome's calico form stands in a picture of this size, for the loading screen, whose paper piece becomes
 *  it: the scale, the centre line, the height of each body level and the form's half-width there. `whole` says the whole
 *  picture is in view, not cropped by the welcome's frame; `seen` is the height in view where it is cropped. */
export function welcomeForm(w: number, h: number, kind: FormKind | undefined, whole: boolean, seen?: number) {
  const { S, cx, Y, lw } = welcomeLayout(w, h, false, whole, seen);
  // The true form is put back after each reading: the film's opening and the 3D body read the form without picking it.
  const side = (y: number) => {
    pickForm(kind, true);
    const r = calicoSide(y);
    pickForm(kind);
    return r;
  };
  return { S, cx, Y, lw, side };
}

/** The welcome's finished calico form, painted whole and not yet faded into the wall: the loading screen lays it over its
 *  own paper as the two become one, so the hand-over to the welcome changes nothing on screen. */
export function paintWelcomeForm(g: CanvasRenderingContext2D, w: number, h: number, kind: FormKind | undefined, whole: boolean, seen?: number) {
  pickForm(kind, true);
  poleIn = 0;
  const { S, cx, lw, Y } = welcomeLayout(w, h, false, whole, seen);
  const was = ink;
  ink = CALICO_FORM;
  try {
    paintCalicoFigure(g, S, cx, Y, lw, 0);
  } finally {
    ink = was;
    // Back to the true form, for anything that reads the form without picking it.
    pickForm(kind);
  }
}

/** The welcome's calico form at any scale and place, turned by `spin`: the How it works film's opening carries it from
 *  the welcome to the waist page on the wall (filmOpening.ts), the same form the page and the measuring pages draw.
 *  `fuller` runs from 1, the welcome's own curvier form, to 0, the measuring pages' true one: the opening eases between
 *  them as one form, so no line fades out on the way (Cat, Dec 8: lines disappeared in the cross-fade). */
export function paintCalicoAt(g: CanvasRenderingContext2D, S: number, cx: number, wy: number, spin: number, fuller: number) {
  pickForm(undefined);
  if (fuller > 0) R = fuller >= 1 ? R_WOMENSWEAR_WELCOME : curvierBy(R_WOMENSWEAR, fuller);
  const was = ink;
  ink = CALICO_FORM;
  turning = true;
  poleIn = 1;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  try {
    paintCalicoFigure(g, S, cx, (y) => wy + (y - 0.1) * S, lineFor(S), spin);
  } finally {
    ink = was;
    turning = false;
    pickForm(undefined);
  }
}

// When the app opens on the welcome screen, the loading screen reshapes its bodice into this form's outline.
// 'wait' draws nothing until then; 'drawn' starts with the outline already in place; 'fresh' plays it all.
export type FormStart = 'wait' | 'drawn' | 'fresh';

/** A canvas sized to its box at the screen's pixel density, repainted when the box changes size. */
function useCanvas(paintAt: (g: CanvasRenderingContext2D, w: number, h: number, now: number) => boolean, deps: unknown[], wait = false) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g || wait) return;
    let gone = false;
    let frame = 0;
    let size = { w: 0, h: 0 };
    let last = 0;
    const fit = () => {
      // Its laid-out size, not what a transform shows: the form carried in from the page before eases from a scale
      // (Cat's M3), and measured mid-ease the form was drawn for the bigger box, then sat small once the ease ended
      // (Cat, Dec 5: "Did the tie at the waist screen get shorter?"). The fractional box when nothing is scaling it.
      const b = canvas.getBoundingClientRect();
      const r = Math.abs(b.width - canvas.offsetWidth) > 1 || Math.abs(b.height - canvas.offsetHeight) > 1 ? { width: canvas.offsetWidth, height: canvas.offsetHeight } : b;
      // Up to an iPhone's own 3 pixels a point: at 2 the tape's fine marks went soft on a phone (Cat, Dec 10: "make the tape
      // measure look crisper").
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      size = { w: r.width, h: r.height };
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const tick = (now: number) => {
      last = now;
      if (paintAt(g, size.w, size.h, now)) frame = requestAnimationFrame(tick);
    };
    fit();
    const ro = new ResizeObserver(() => {
      fit();
      if (last) paintAt(g, size.w, size.h, last);
    });
    ro.observe(canvas);
    // Wait for the fonts so nothing is laid out against a fallback face.
    const go = () => !gone && (frame = requestAnimationFrame(tick));
    if (document.fonts?.ready) document.fonts.ready.then(go, go);
    else go();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller passes the redraw list (deps); paintAt and wait are read fresh each frame
  }, deps);
  return ref;
}

const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ContourForm({ start: from = 'fresh', kind, plain = false }: { start?: FormStart; kind?: FormKind; plain?: boolean }) {
  const begun = useRef(0);
  // Redrawn, not replayed, when the eye opens or closes.
  const closed = useEyeClosed();
  const ref = useCanvas(
    (g, w, h, now) => {
      const drawn = from === 'drawn';
      // From the loading screen the form arrives finished: one paint, nothing to play.
      const end = (drawn ? 0 : OUTLINE + DOWN + 300) + (formLook().includes('pole') ? 1400 : 0);
      if (!begun.current) begun.current = now;
      const t = stillMotion() ? end : Math.min(now - begun.current, end);
      pickForm(kind, !plain);
      (plain ? drawPlain : draw)(g, w, h, t, drawn);
      // For the carry into measuring: the welcome's own form repainted as the true form, so the still matches the form it
      // lands on (the welcome draws it a little fuller at bust and hip, which showed as a second outline, FJ walk).
      if (!plain && anchor?.canvas === g.canvas) anchor.trueForm = () => { pickForm(kind); draw(g, w, h, end, true); };
      // Back to the true form: the film's opening and the 3D body read the form without picking it.
      pickForm(kind);
      return t < end;
    },
    [from, kind, plain, closed],
    from === 'wait',
  );
  useEffect(() => () => void (begun.current = 0), [from, kind, plain]);
  return <canvas ref={ref} className="contour" aria-hidden="true" />;
}

// ---------------------------------------------------------------------------------------------------------
// The measuring pages: the whole figure, head to feet, and a tape that plays once to where the measurement
// goes, then stays. The camera eases from where the last page left it to frame the whole measure first.
// Girths slide in level from the right edge (of the form's column on a computer, of the screen on a phone) at
// their own height, then wrap round the front with the back following faintly. Lengths come in level at their
// start, then follow the body. Height rises from the floor to the top of the head. Measurements taken at the
// back turn the figure round first. No labels and no numbers.

/** The arms, for the arm measurements: each edge is a distance from the centre at a height; the outer edge
 *  starts on the form's shoulder, the inner one at the underarm, where the form's own side takes over above it. */
const ARM_OUT_W = spline([[-1.4, 0.42], [-1.3, 0.62], [-1.15, 0.74], [-0.95, 0.79], [-0.6, 0.795], [-0.1, 0.775], [0.3, 0.79], [0.9, 0.785], [1.15, 0.77], [1.3, 0.79], [1.5, 0.78], [1.62, 0.74]]);
const ARM_IN_W = spline([[-0.9, 0.6], [-0.6, 0.605], [-0.1, 0.635], [0.3, 0.645], [0.9, 0.675], [1.15, 0.69], [1.3, 0.67], [1.5, 0.68], [1.62, 0.72]]);
/** The menswear form's shoulders are 0.15 wider a side, so its arms hang that much further out. */
let armOff = 0;
const ARM_OUT = (y: number) => ARM_OUT_W(y) + armOff;
const ARM_IN = (y: number) => ARM_IN_W(y) + armOff;
const ARM_YS = Array.from({ length: 121 }, (_, i) => -1.4 + (3.02 * i) / 120);
const UNDERARM = -0.9;
/** Where the shoulder point sits on the arm's outer edge, and the wrist bone. */
const SHOULDER_POINT = -1.25;
const WRIST = 1.15;

function paintArms(g: CanvasRenderingContext2D, S: number, cx: number, lw: number, Y: (y: number) => number) {
  const inner = ARM_YS.filter((y) => y >= UNDERARM);
  for (const side of [-1, 1]) {
    const X = (r: number) => cx + side * r * S;
    // Black out the form's lines behind the arm, up to the form's own side.
    g.globalAlpha = 1;
    g.fillStyle = ink.ground;
    g.beginPath();
    ARM_YS.forEach((y, i) => (i ? g.lineTo(X(ARM_OUT(y)), Y(y)) : g.moveTo(X(ARM_OUT(y)), Y(y))));
    [...inner].reverse().forEach((y) => g.lineTo(X(ARM_IN(y)), Y(y)));
    ARM_YS.filter((y) => y < UNDERARM).reverse().forEach((y) => g.lineTo(X(R(y)), Y(y)));
    g.fill();
    g.strokeStyle = ink.gild;
    g.lineWidth = lw;
    path(g, ARM_YS.map((y): Pt => [X(ARM_OUT(y)), Y(y)]));
    path(g, inner.map((y): Pt => [X(ARM_IN(y)), Y(y)]));
    g.globalAlpha = 0.45;
    g.lineWidth = lw * 0.45;
    for (let j = 1; j < 4; j++) path(g, inner.map((y): Pt => [X(ARM_IN(y) + ((ARM_OUT(y) - ARM_IN(y)) * j) / 4), Y(y)]));
  }
  g.globalAlpha = 1;
}

const LEG_YS = Array.from({ length: 141 }, (_, i) => 1.2 + (3.5 * i) / 140);

/**
 * The whole figure at any scale, for the views that turn it round (the All round shape preview): `turn`
 * (radians) spins its long lines, head and legs round. `legs` fades the legs in (0 to 1).
 */
/** The form's black satin (Cat's F5 Satin and Light): from the deepest black, through the satin's warm charcoal, to its
 *  glint; `lit` and `shine` as lightOf gives them for the cloth, so the form and the garment on it are lit alike. */
function satinColour(lit: number, shine: number): string {
  const t = clamp((lit - 0.25) / 0.8, 0, 1);
  const k = Math.min(1, shine * 1.4);
  const ch = (lo: number, hi: number) => Math.round(lo + (hi - lo) * t + (95 - (lo + (hi - lo) * t)) * k);
  // The deepest satin is the page's shadow, so the form never goes darker than the ground's shade.
  return `rgb(${ch(8, 62)},${ch(3, 55)},${ch(2, 42)})`;
}

/** Where a dress form's neck ends (form units): the side of the neck meets the shoulder at -1.47, the top is about
 *  7 cm above it. The real body's neck ring there is the one the top is cut across. */
const NECK_TOP = -1.75;

/** The flat top of the neck on a dress form: the neck's ring at `yTop`, filled as a surface facing up and lit
 *  as the satin is. Drawn after the sides, since the form is seen from a touch above. */
function paintNeckTop(
  g: CanvasRenderingContext2D,
  S: number,
  cx: number,
  Y: (y: number) => number,
  spin: number,
  half: (y: number) => number,
  shape: (a: number, y: number) => number,
  yTop: number,
  depth = DEPTH,
) {
  const { lit, shine } = lightOf(0, -1, 0, 'gloss');
  g.globalAlpha = 1;
  g.fillStyle = satinColour(lit * 0.85, shine * 0.5);
  g.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = -Math.PI + (2 * Math.PI * i) / 72;
    const r = half(yTop) * shape(a, yTop);
    const th = a + spin;
    const x = cx + Math.sin(th) * r * S;
    const y = Y(yTop) + Math.cos(th) * r * S * depth;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
  g.fill();
}

/** The form as a black satin mannequin, turned by `spin`, from `yTop` (the chin) to `yBottom`: the real body's rings
 *  (`half` and `shape`, as engine/body.ts gives them) laid as small lit patches, the far half left out. The light is
 *  the cloth's, so through a neckline the chest reads as the same satin form the Style page draws. */
function paintSatinBody(
  g: CanvasRenderingContext2D,
  S: number,
  cx: number,
  Y: (y: number) => number,
  spin: number,
  half: (y: number) => number,
  shape: (a: number, y: number) => number,
  yTop: number,
  yBottom: number,
  depth = DEPTH,
) {
  const NA = 72;
  const DY = 0.03;
  const rows = Math.max(1, Math.round((yBottom - yTop) / DY));
  const at = (a: number, y: number): [number, number, number] => {
    const r = half(y) * shape(a, y);
    const th = a + spin;
    return [cx + Math.sin(th) * r * S, Y(y) + Math.cos(th) * r * S * depth, Math.cos(th) * r];
  };
  const quads: { q: [number, number][]; z: number; fill: string }[] = [];
  for (let i = 0; i < NA; i++) {
    const a0 = -Math.PI + (2 * Math.PI * i) / NA;
    const a1 = a0 + (2 * Math.PI) / NA;
    const am = (a0 + a1) / 2;
    const th = am + spin;
    if (Math.cos(th) < -0.05) continue;
    for (let j = 0; j < rows; j++) {
      const y0 = yTop + (yBottom - yTop) * (j / rows);
      const y1 = yTop + (yBottom - yTop) * ((j + 1) / rows);
      const p = [at(a0, y0), at(a1, y0), at(a1, y1), at(a0, y1)];
      // The normal: out from the ring, tipped up where the body widens going down (the shoulders, the hips).
      const r0 = half(y0) * shape(am, y0);
      const r1 = half(y1) * shape(am, y1);
      const slope = (r1 - r0) / (y1 - y0);
      // Round the body the ring's own direction: its reach changing with the angle tilts the normal round.
      const ra = half(y0) * shape(a1, y0) - half(y0) * shape(a0, y0);
      const tilt = Math.atan2(ra, ((r0 + r1) / 2) * ((2 * Math.PI) / NA));
      const nth = th - tilt;
      const { lit, shine } = lightOf(Math.sin(nth), -slope, Math.cos(nth), 'gloss');
      if (Math.cos(nth) <= 0) continue;
      quads.push({ q: p.map(([x, y]) => [x, y] as [number, number]), z: (p[0][2] + p[2][2]) / 2, fill: satinColour(lit, shine) });
    }
  }
  quads.sort((a, b) => a.z - b.z);
  g.globalAlpha = 1;
  for (const { q, fill } of quads) {
    const mx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
    const my = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    g.fillStyle = fill;
    g.beginPath();
    q.forEach(([x, y], k) => {
      // Each patch a touch bigger than itself, so no hairline shows between neighbours.
      const l = Math.hypot(x - mx, y - my) || 1;
      const gx = x + ((x - mx) / l) * 0.7;
      const gy = y + ((y - my) / l) * 0.7;
      if (k) g.lineTo(gx, gy);
      else g.moveTo(gx, gy);
    });
    g.closePath();
    g.fill();
  }
}

export function paintFigure(
  g: CanvasRenderingContext2D,
  S: number,
  cx: number,
  Y: (y: number) => number,
  lw: number,
  legs = 1,
  withArms = false,
  turn?: number,
  body?: { half: (y: number) => number; shape: (a: number, y: number) => number; satin?: boolean; head?: boolean; tone?: Tone },
) {
  ink = body?.tone ?? DARK;
  try {
    paintFigureIn(g, S, cx, Y, lw, legs, withArms, turn, body);
  } finally {
    ink = DARK;
  }
}

function paintFigureIn(
  g: CanvasRenderingContext2D,
  S: number,
  cx: number,
  Y: (y: number) => number,
  lw: number,
  legs: number,
  withArms: boolean,
  turn: number | undefined,
  body: { half: (y: number) => number; shape: (a: number, y: number) => number; satin?: boolean; head?: boolean } | undefined,
) {
  const spin = turn ?? 0;
  if (turn === undefined) {
    paintTorso(g, S, cx, Y, lw);
    paintLegs(g, S, cx, Y, lw, legs);
    if (withArms) paintArms(g, S, cx, lw, Y);
    paintHead(g, S, cx, Y, lw);
    return;
  }
  // Turning, the lines run all the way round and only the front half shows, easing out at the sides. All round turns
  // the real body (engine/body.ts): its own half-width and cross-section at each height, so its edge is the widest its
  // ring reaches across the view and each long line lies on its surface. Without one the form turns as a plain oval.
  const half = body?.half ?? R;
  const shape = body?.shape ?? (() => 1);
  const cs = Math.cos(spin), ss = Math.sin(spin);
  if (body?.satin) {
    // The satin form (Cat, 2026-10-27: the real body with the satin finish). With a head, the satin runs from the chin
    // down, the neck's own ring carried on up to the jaw. Without one (All round, Cat 2026-10-27: the head didn't
    // turn, so keep it off) it is a dress form: the neck ends about 7 cm above the shoulders in a flat top.
    const withHead = body.head !== false;
    const top = withHead ? -2.0 : NECK_TOP;
    const neckHalf = (y: number) => half(Math.max(y, NECK_TOP));
    const neckShape = (a: number, y: number) => shape(a, Math.max(y, NECK_TOP));
    paintSatinBody(g, S, cx, Y, spin, neckHalf, neckShape, top, 1.3);
    if (!withHead) paintNeckTop(g, S, cx, Y, spin, neckHalf, neckShape, top);
    const alpha = g.globalAlpha;
    g.globalAlpha = 1;
    paintLegsTurned(g, S, cx, Y, lw, legs, spin);
    if (withHead) paintHead(g, S, cx, Y, lw, (u) => 0.7 * Math.min(1, Math.sqrt(Math.max(0, 1 - u * u)) * 6), spin, 1, false);
    g.globalAlpha = alpha;
    return;
  }
  const edge = (y: number) => {
    let best = 0;
    for (let i = 0; i < 48; i++) {
      const a = (Math.PI * 2 * i) / 48;
      best = Math.max(best, Math.abs(Math.sin(a + spin)) * half(y) * shape(a, y));
    }
    return best;
  };
  paintTorso(g, S, cx, Y, lw, EVEN, 1, 0, 0, edge);
  for (let j = 0; j < 2 * LINES; j++) {
    const al = (Math.PI * (j + 0.5)) / LINES;
    const th = al - spin;
    const front = Math.sin(th);
    if (front <= 0) continue;
    const c = Math.cos(th);
    g.globalAlpha = 0.7 * Math.min(1, front * 6);
    g.lineWidth = lw * 0.6 * (1 - 0.35 * Math.abs(c));
    path(g, YS.map((y): Pt => {
      // al runs from the right side round the front: the angle from straight ahead is its complement.
      const r = half(y) * shape(Math.atan2(Math.cos(al), Math.sin(al)), y);
      const bx = r * Math.cos(al), bz = r * Math.sin(al);
      return [cx + (bx * cs + bz * ss) * S, Y(y) + (bz * cs - bx * ss) * S * DEPTH];
    }));
  }
  if (withArms) paintArms(g, S, cx, lw, Y);
  paintLegsTurned(g, S, cx, Y, lw, legs, spin);
  paintHead(g, S, cx, Y, lw, (u) => 0.7 * Math.min(1, Math.sqrt(Math.max(0, 1 - u * u)) * 6), spin);
}

/** The legs as the form turns: each leg's lines round its own axis, the far leg fainter. */
function paintLegsTurned(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, legs: number, spin: number) {
  if (legs <= 0) return;
  g.strokeStyle = ink.gild;
  for (const side of [-1, 1]) {
    const lx = cx + side * LEG_X * Math.cos(spin) * S;
    const dy = -side * LEG_X * Math.sin(spin) * S * DEPTH;
    const behind = -side * Math.sin(spin) < 0 ? 0.6 : 1;
    g.globalAlpha = legs * behind;
    g.lineWidth = lw;
    for (const e of [-1, 1]) path(g, LEG_YS.map((y): Pt => [lx + e * LEG(y) * S, Y(y) + dy]));
    for (const th of Array.from({ length: 12 }, (_, j) => (Math.PI * (j + 0.5)) / 6 - spin)) {
      if (Math.sin(th) <= 0) continue;
      g.globalAlpha = legs * 0.45 * behind * Math.min(1, Math.sin(th) * 4);
      g.lineWidth = lw * 0.45;
      path(g, LEG_YS.map((y): Pt => [lx + Math.cos(th) * LEG(y) * S, Y(y) + dy]));
    }
  }
}

/** A tape: a champagne band along the points, the strip's colours, with a tick every few millimetres and a longer one every fifth. */
function tape(g: CanvasRenderingContext2D, pts: Pt[], tw: number, alpha = 1) {
  if (pts.length < 2 || alpha <= 0) return;
  g.globalAlpha = alpha;
  g.strokeStyle = tapeFill;
  g.lineWidth = tw;
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  path(g, pts);
  g.strokeStyle = TAPE_INK;
  g.lineWidth = Math.max(0.6, tw * 0.08);
  const gap = tw * 0.55;
  let acc = 0, k = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (!d) continue;
    const nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    while (acc + d >= k * gap) {
      const f = (k * gap - acc) / d, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, L = k % 5 ? 0.28 : 0.5;
      stroke(g, [x - nx * tw * 0.5, y - ny * tw * 0.5], [x - nx * tw * (0.5 - L), y - ny * tw * (0.5 - L)]);
      k++;
    }
    acc += d;
  }
  g.lineCap = 'round';
  g.globalAlpha = 1;
}

/** A tape lying round something: a band of even height `tw` straight up and down at every point, the way a
 *  tape looks wrapped round a body (a stroked line fattens at the sides into a plate). Marks hang from its
 *  top edge; `marks` off draws a plain band, for the back. */
function band(g: CanvasRenderingContext2D, pts: Pt[], tw: number, alpha = 1, marks = true) {
  if (pts.length < 2 || alpha <= 0) return;
  const drawnTape = formLook().match(/tape([ABC])/)?.[1];
  if (drawnTape) return drawnBand(g, pts, tw, alpha, marks, drawnTape);
  const outline = (dy: number) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y - tw / 2 + dy) : g.moveTo(x, y - tw / 2 + dy)));
    for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + tw / 2 + dy);
    g.closePath();
  };
  // A real cloth tape (Cat's T1, Dec 5: "make that tape measure look real, like fabric", like her own in the social
  // clips): a faint shadow where it lies on the form, champagne cloth with fine threads running along it, a soft light
  // on its upper half.
  if (marks) {
    g.globalAlpha = alpha * 0.16;
    g.fillStyle = '#1d1a17';
    outline(tw * 0.09);
    g.fill();
  }
  g.globalAlpha = alpha;
  g.fillStyle = tapeFill;
  outline(0);
  g.fill();
  const along = (off: number) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + off) : g.moveTo(x, y + off)));
    g.stroke();
  };
  g.save();
  outline(0);
  g.clip();
  g.strokeStyle = '#000';
  g.lineWidth = Math.max(0.35, tw * 0.02);
  for (let k = -6; k <= 6; k++) {
    g.globalAlpha = alpha * (k % 2 ? 0.015 : 0.03);
    along((k / 13) * tw);
  }
  const top = Math.min(...pts.map((q) => q[1])) - tw, bottom = Math.max(...pts.map((q) => q[1])) + tw;
  const light = g.createLinearGradient(0, pts[0][1] - tw / 2, 0, pts[0][1] + tw / 2);
  light.addColorStop(0, 'rgba(255,255,255,.26)');
  light.addColorStop(0.45, 'rgba(255,255,255,0)');
  light.addColorStop(1, 'rgba(0,0,0,.07)');
  g.globalAlpha = alpha;
  g.fillStyle = light;
  g.fillRect(-1e4, top, 2e4, bottom - top);
  g.restore();
  // A fine darker hem along both edges, so the tape reads as a crisp woven strip and not a soft blur (Cat, Dec 10).
  g.strokeStyle = TAPE_INK;
  g.lineWidth = Math.max(0.5, tw * 0.035);
  g.globalAlpha = alpha * 0.45;
  along(-tw / 2);
  along(tw / 2);
  if (marks) {
    // As on Cat's own tape: a fine line right across at each centimetre, the millimetres as short ticks on the top
    // edge and the inches as short ticks on the bottom edge, counted from the metal end at pts[0]. No numbers
    // (Cat, 2026-10-28): drawn at the screen's scale, not the body's, they read as a tiny waist.
    const u = tw / STRIP_PX;
    const cm = 3.9 * u * 5;
    g.strokeStyle = TAPE_INK;
    g.lineCap = 'butt';
    const along1 = (step: number, mark: (x: number, y: number, k: number, nx: number, ny: number) => void) => {
      let acc = 0, k = 0;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const d = Math.hypot(x1 - x0, y1 - y0);
        if (!d) continue;
        while (acc + d >= k * step) {
          const f = (k * step - acc) / d;
          mark(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, k, 0, 1);
          k++;
        }
        acc += d;
      }
    };
    const across = (x: number, y: number, nx: number, ny: number, a: number, b: number) =>
      stroke(g, [x + nx * a, y + ny * a], [x + nx * b, y + ny * b]);
    g.lineWidth = Math.max(0.35, u * 0.55);
    along1(cm / 5, (x, y, k, nx, ny) => {
      const at = k % 5 === 0;
      g.globalAlpha = alpha * (at ? 0.95 : 0.8);
      across(x, y, nx, ny, -tw / 2, at ? tw / 2 : -tw / 2 + 3 * u);
    });
    g.globalAlpha = alpha * 0.8;
    along1(cm * 2.54, (x, y, _k, nx, ny) => across(x, y, nx, ny, tw / 2 - 3.5 * u, tw / 2));
    // The metal end, fine and silver like the tip of Cat's tape (Cat, Dec 5: "refined and delicate"): a narrow cap
    // flush with the cloth, brushed light across its width, a hairline of shine along the top and the crimp where it
    // grips the tape.
    const [hx, hy] = pts[0];
    const L = 4;
    const metal = g.createLinearGradient(0, hy - tw / 2, 0, hy + tw / 2);
    metal.addColorStop(0, '#9aa0a6');
    metal.addColorStop(0.32, '#f4f5f6');
    metal.addColorStop(0.58, '#d2d6da');
    metal.addColorStop(1, '#868b91');
    g.globalAlpha = alpha;
    g.fillStyle = metal;
    g.fillRect(hx - L * u, hy - tw / 2 - 0.2 * u, L * u, tw + 0.4 * u);
    g.strokeStyle = '#5d6268';
    g.lineWidth = Math.max(0.3, 0.35 * u);
    g.globalAlpha = alpha * 0.6;
    stroke(g, [hx - 0.6 * u, hy - tw / 2], [hx - 0.6 * u, hy + tw / 2]);
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.globalAlpha = alpha;
    stroke(g, [hx - (L - 0.4) * u, hy - tw / 2 + 0.3 * u], [hx - 0.9 * u, hy - tw / 2 + 0.3 * u]);
    g.lineCap = 'round';
  }
  g.globalAlpha = 1;
}

/** TRIAL (Cat, Dec 17): the tape drawn in the house's hand, like the stand: flat cloth, the form's ink line along both
 *  edges, ink marks, and a flat black end with a pen stroke of shine. A: every mark as today; B: centimetres only,
 *  from the top edge; C: as B, with a pen's slight waver in its edges and marks. */
function drawnBand(g: CanvasRenderingContext2D, pts: Pt[], tw: number, alpha: number, marks: boolean, style: string) {
  const u = tw / STRIP_PX;
  const pen = style === 'C';
  // A slow waver, the same every frame for a given spot along the tape, so it never shimmers.
  const wob = (x: number, k: number) => (pen ? Math.sin(x * 0.045 + k) * tw * 0.02 + Math.sin(x * 0.13 + 2 * k) * tw * 0.008 : 0);
  const edge = (side: number) => pts.map(([x, y]): Pt => [x, y + (side * tw) / 2 + wob(x, side > 0 ? 1.3 : 0)]);
  const top = edge(-1), bot = edge(1);
  g.globalAlpha = alpha;
  g.fillStyle = tapeFill;
  g.beginPath();
  top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]);
  g.closePath();
  g.fill();
  g.strokeStyle = ink.gild;
  g.lineWidth = Math.max(1, tw * 0.05);
  g.lineCap = 'round';
  path(g, top);
  path(g, bot);
  if (!marks) {
    g.globalAlpha = 1;
    return;
  }
  const cm = 3.9 * u * 5;
  const step = style === 'A' ? cm / 5 : cm;
  g.lineCap = 'round';
  let acc = 0, k = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (!d) continue;
    while (acc + d >= k * step) {
      const f = (k * step - acc) / d, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
      const yTop = y - tw / 2 + wob(x, 0);
      if (style === 'A') {
        const at = k % 5 === 0;
        g.lineWidth = Math.max(0.6, u * (at ? 0.75 : 0.55));
        stroke(g, [x, yTop], [x, at ? y + tw / 2 + wob(x, 1.3) : yTop + 3 * u]);
      } else {
        // Centimetres only, from the top edge: every fifth a little longer, as a ruler drawn by hand.
        const five = k % 5 === 0;
        const len = tw * (five ? 0.62 : 0.4) * (pen ? 0.9 + 0.2 * Math.abs(Math.sin(k * 1.7)) : 1);
        g.lineWidth = Math.max(0.7, u * (five ? 0.85 : 0.65));
        stroke(g, [x, yTop], [x + (pen ? Math.sin(k * 2.3) * u * 0.6 : 0), yTop + len]);
      }
      k++;
    }
    acc += d;
  }
  // The end: flat black with the ink line and a short stroke of shine, like the stand's knob.
  const [hx, hy] = pts[0];
  const L = 4.5;
  g.fillStyle = '#1d1912';
  g.fillRect(hx - L * u, hy - tw / 2 - 0.3 * u, L * u, tw + 0.6 * u);
  g.strokeStyle = ink.gild;
  g.lineWidth = Math.max(1, tw * 0.05);
  g.strokeRect(hx - L * u, hy - tw / 2 - 0.3 * u, L * u, tw + 0.6 * u);
  g.strokeStyle = '#a89f8c';
  g.lineWidth = Math.max(0.7, u * 0.5);
  stroke(g, [hx - (L - 1) * u, hy - tw / 2 + 1.2 * u], [hx - 1.4 * u, hy - tw / 2 + 1.2 * u]);
  g.globalAlpha = 1;
}

/** The first `frac` of a line, by length. */
function partial(pts: Pt[], frac: number): Pt[] {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let left = lens.reduce((a, b) => a + b, 0) * clamp(frac, 0, 1);
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length && left > 0; i++) {
    const f = Math.min(1, left / (lens[i - 1] || 1));
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.ceil((lens[i - 1] * f) / 6));
    for (let s = 1; s <= n; s++) out.push([a[0] + (b[0] - a[0]) * ((f * s) / n), a[1] + (b[1] - a[1]) * ((f * s) / n)]);
    left -= lens[i - 1];
  }
  return out;
}

/** A dot at each end of a length, its name beside it out on the wall with a fine line in to the dot. Each end shows
 *  once the tape has reached it; `run` is negative when the tape runs from the second end to the first. */
function markEnds(g: CanvasRenderingContext2D, w: number, a: Pt, b: Pt, names: Ends, run: number, cx: number, half: (y: number) => number, tw: number, Y: (y: number) => number) {
  const back = run < 0;
  const r = Math.abs(run);
  // Which body level a canvas height is, to find the body's edge beside each end.
  const levelOf = (py: number) => {
    let lo = -2.5, hi = 6;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (Y(mid) < py) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const ends: [Pt, string, number][] = [
    [a, names[0], back ? seg(r, 0.85, 1) : seg(r, 0, 0.12)],
    [b, names[1], back ? seg(r, 0, 0.12) : seg(r, 0.85, 1)],
  ];
  // Two ends on the centre line (the back length) put their names on the same side, the right, clear of "Seen from the back"; else each goes out on
  // its own side, and an end on the centre line takes the side the other end isn't on.
  const sideOf = (p: Pt, other: Pt) => (Math.abs(p[0] - cx) > 2 ? Math.sign(p[0] - cx) : Math.abs(other[0] - cx) > 2 ? -Math.sign(other[0] - cx) : 1);
  g.save();
  // 9px on a phone's picture, up to 12px on a computer's wider one.
  const px = Math.round(Math.min(12, Math.max(9, w / 75)));
  g.font = `500 ${px}px 'Chakra Petch', sans-serif`;
  try {
    (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px / 6}px`;
  } catch {
    // Older browsers draw the names without tracking.
  }
  g.textBaseline = 'middle';
  ends.forEach(([p, name, alpha], i) => {
    if (alpha <= 0) return;
    g.globalAlpha = alpha;
    const side = sideOf(p, i ? a : b);
    const edgeX = cx + side * (half(levelOf(p[1])) + tw * 1.1 + 6);
    const words = name.toUpperCase();
    const room = side > 0 ? w - edgeX - 6 : edgeX - 6;
    const lines = g.measureText(words).width <= room || !words.includes(' ') ? [words] : words.split(' ');
    const lh = px * 1.25;
    const wide = Math.max(...lines.map((l) => g.measureText(l).width));
    const x0 = side > 0 ? edgeX : edgeX - 2 - wide;
    // A name that would run into something already written (the "Seen from the back" note on a small phone,
    // pretend-tester walk, release FH) steps down below it, its line slanting up to the dot.
    let ny = p[1];
    for (const [l, r, top, bottom] of [...(camera?.names ?? [])].sort((u, v) => u[2] - v[2])) {
      if (x0 < r && x0 + wide + 2 > l && ny - (lines.length * lh) / 2 < bottom + 3 && ny + (lines.length * lh) / 2 > top - 3) ny = bottom + 3 + (lines.length * lh) / 2;
    }
    // Over the eye in a phone picture's corner, a name goes up above it instead.
    if (eyeBox && x0 < eyeBox[1] && ny + (lines.length * lh) / 2 > eyeBox[2] - 3) ny = eyeBox[2] - 3 - (lines.length * lh) / 2;
    // The fine line from the name in to the dot.
    g.strokeStyle = noteInk || ink.gild;
    g.globalAlpha = alpha * 0.7;
    g.lineWidth = 1;
    stroke(g, [edgeX - side * 3, ny], [p[0] + side * 4, p[1]]);
    g.globalAlpha = alpha;
    g.fillStyle = noteInk || ink.gild;
    g.textAlign = side > 0 ? 'left' : 'right';
    g.shadowColor = 'rgba(0,0,0,.55)';
    g.shadowBlur = 1.5;
    lines.forEach((l, n) => g.fillText(l, edgeX + side * 2, ny + (n - (lines.length - 1) / 2) * lh));
    camera?.names.push([x0, x0 + wide + 2, ny - (lines.length * lh) / 2, ny + (lines.length * lh) / 2]);
    g.shadowBlur = 0;
    // The dot: dark on the calico, with a light ring so it holds on the tape too.
    g.beginPath();
    g.arc(p[0], p[1], 3.4, 0, Math.PI * 2);
    g.fillStyle = TAPE_INK;
    g.fill();
    g.strokeStyle = '#f4efe4';
    g.lineWidth = 1.2;
    g.stroke();
  });
  g.restore();
}

/** Where each measurement's tape goes. Points are [across from the centre, down] in form units. */
type Tape =
  | { kind: 'height'; ends?: Ends }
  | { kind: 'girth'; y: number }
  /** Down your side: in level at `from`, over the curve of the hip to its widest point, then straight down. */
  | { kind: 'side'; from: number; to: number; ends?: Ends }
  /** Down the centre back, with the figure turned round. */
  | { kind: 'back'; from: number; to: number; ends?: Ends }
  | { kind: 'front'; from: number; to: number; ends?: Ends }
  | { kind: 'path'; pts: [number, number][]; back?: boolean; ends?: Ends }
  | { kind: 'arm'; at: number | 'length'; ends?: Ends }
  | { kind: 'crotch' };

/** What each end of a length is called, start first, marked on the form with a dot and a short name beside it: a
 *  tester's helper couldn't find the shoulder point, and the tape ran on past the body so its ends didn't show (Clarity
 *  check, Dec 6). */
type Ends = [string, string];

/** Points from the flat dress-form figure the drawings were first made on (200 x 420) in form units. */
const FIG_Y: [number, number][] = [[40, -1.75], [56, -1.5], [76, -1.3], [88, -1.08], [104, -0.78], [150, 0.1], [208, 0.82], [232, 1.3]];
function figY(y: number) {
  let i = 0;
  while (i < FIG_Y.length - 2 && FIG_Y[i + 1][0] < y) i++;
  const [a, b] = [FIG_Y[i], FIG_Y[i + 1]];
  return a[1] + ((y - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}
const fig = (pts: [number, number][]): [number, number][] => pts.map(([x, y]) => [((x - 100) / 56) * 0.58, figY(y)]);
// Round the arm joint: from the shoulder point (-1.28) down to the underarm (-0.88), just in from the side.
const ARMHOLE = Array.from({ length: 33 }, (_, i): [number, number] => [0.51 + 0.09 * Math.sin((i / 32) * 2 * Math.PI), -1.08 - 0.2 * Math.cos((i / 32) * 2 * Math.PI)]);

/** The bust point on the old figure's scale: level with the full bust tape (-0.58), not 4.5 cm above it. */
const APEX = 114.5;
/** The bust point's height in form units, for the test that keeps it on the bust line. */
export const BUST_POINT_Y = figY(APEX);

const TAPES: Partial<Record<MeasurementId, Tape>> = {
  height: { kind: 'height', ends: ['Floor', 'Top of head'] },
  full_bust: { kind: 'girth', y: -0.58 },
  waist: { kind: 'girth', y: 0.1 },
  full_hip: { kind: 'girth', y: 0.82 },
  // Snug up under the arms, above the bust.
  high_bust: { kind: 'girth', y: -0.95 },
  // Snug round the ribcage, just under the bust where a bra band sits.
  underbust: { kind: 'girth', y: -0.4 },
  // From the shoulder down over the bust to between the legs (the back half is the same again).
  torso_loop: { kind: 'path', pts: fig([[132, 64], [129, APEX], [118, 150], [106, 206], [100, 232]]) },
  neck: { kind: 'girth', y: -1.5 },
  waist_to_hip: { kind: 'side', from: 0.1, to: 0.82, ends: ['Waist', 'Hip'] },
  front_waist_to_hip: { kind: 'front', from: 0.1, to: 0.82, ends: ['Waist', 'Hip'] },
  waist_to_knee: { kind: 'side', from: 0.1, to: KNEE, ends: ['Waist', 'Knee'] },
  waist_to_floor: { kind: 'side', from: 0.1, to: FLOOR, ends: ['Waist', 'Floor'] },
  // Seated, down the side to the chair: the seat is level with the crotch.
  crotch_depth: { kind: 'side', from: 0.1, to: CROTCH, ends: ['Waist', 'Seat'] },
  crotch_length: { kind: 'crotch' },
  back_waist_to_hip: { kind: 'back', from: 0.1, to: 0.82, ends: ['Waist', 'Hip'] },
  // From the bone where the neck meets the shoulders.
  nape_to_waist: { kind: 'back', from: -1.47, to: 0.1, ends: ['Neck bone', 'Waist'] },
  armscye: { kind: 'path', pts: ARMHOLE },
  shoulder_width: { kind: 'path', pts: fig([[46, 76], [154, 76]]), back: true, ends: ['Shoulder point', 'Shoulder point'] },
  shoulder_length: { kind: 'path', pts: fig([[115, 60], [152, 73]]), ends: ['Side of neck', 'Shoulder point'] },
  across_back: { kind: 'path', pts: fig([[54, 96], [146, 96]]), back: true },
  across_front: { kind: 'path', pts: fig([[56, 86], [144, 86]]) },
  front_hps_to_waist: { kind: 'path', pts: fig([[113, 59], [129, APEX], [129, 150]]), ends: ['Side of neck', 'Waist'] },
  bust_depth: { kind: 'path', pts: fig([[113, 59], [129, APEX]]), ends: ['Side of neck', 'Bust point'] },
  apex_separation: { kind: 'path', pts: fig([[71, APEX], [129, APEX]]), ends: ['Bust point', 'Bust point'] },
  // From the middle of the waist up to the shoulder point, as the how-to says.
  front_shoulder_slope: { kind: 'path', pts: fig([[100, 150], [152, 73]]), ends: ['Waist', 'Shoulder point'] },
  back_shoulder_slope: { kind: 'path', pts: fig([[100, 150], [152, 73]]), back: true, ends: ['Waist', 'Shoulder point'] },
  arm_length: { kind: 'arm', at: 'length', ends: ['Shoulder point', 'Wrist bone'] },
  upper_arm: { kind: 'arm', at: -0.55 },
  wrist: { kind: 'arm', at: WRIST },
};

export const ON_FORM: Partial<Record<MeasurementId, number>> = { full_bust: -0.58, waist: 0.1, full_hip: 0.82 };
/** The menswear form's tapes: the chest across the fullest part of the ribcage, under the shoulders. */
const ON_MENSWEAR_FORM: Partial<Record<MeasurementId, number>> = { full_bust: -0.62, waist: 0.1, full_hip: 0.8 };
const onFormFor = (kind?: FormKind) => (kind === 'menswear' ? ON_MENSWEAR_FORM : ON_FORM);
const tapeFor = (id: MeasurementId, kind?: FormKind): Tape | undefined => {
  const y = onFormFor(kind)[id];
  if (y !== undefined) return { kind: 'girth', y };
  // No bust point on the menswear form: the front length runs straight from the side of the neck to the waist.
  if (kind === 'menswear' && id === 'front_hps_to_waist') return { kind: 'path', pts: [[0.135, -1.47], [0.3, 0.1]], ends: ['Side of neck', 'Waist'] };
  return TAPES[id];
};
const isBack = (t: Tape) => t.kind === 'back' || (t.kind === 'path' && !!t.back);

/** Where on the body each measurement's name sits beside the form (Cat's M3b, 2026-10-21): the girth's level, the
 *  middle of a length, the crown for height. Arms and the crotch have no one place, so a list with them stays a list. */
export function labelLevel(id: MeasurementId, kind?: FormKind): number | undefined {
  const t = tapeFor(id, kind);
  if (!t) return undefined;
  switch (t.kind) {
    case 'height':
      return HEAD_TOP;
    case 'girth':
      return t.y;
    case 'side':
    case 'back':
    case 'front':
      return (t.from + t.to) / 2;
    case 'path':
      return t.pts.reduce((a, p) => a + p[1], 0) / t.pts.length;
    default:
      return undefined;
  }
}

/** The measuring form's camera as last drawn, for the names beside it: where a body level falls on the canvas,
 *  and how far out the body reaches there. */
/** `names`: where the end names drawn this frame sit on the canvas, left, right, top and bottom, so the names beside
 *  the form on a computer can keep clear of them. */
let camera: { canvas: HTMLCanvasElement; Y: (y: number) => number; x: (y: number) => number; names: [number, number, number, number][] } | undefined;
/** Where the eye for easier reading sits over a phone's measuring picture, [left, right, top, bottom], if it does. */
let eyeBox: [number, number, number, number] | undefined;
export const readCamera = () => (camera?.canvas.isConnected ? camera : undefined);

/** What the camera frames for a tape, top and bottom in form units: always the whole measure. */
function viewFor(t: Tape): [number, number] {
  switch (t.kind) {
    case 'height':
      return [HEAD_TOP - 0.15, FLOOR + 0.14];
    case 'girth':
      return [Math.max(HEAD_TOP - 0.15, t.y - 1.5), t.y + 1.4];
    case 'side':
      return [t.from - 0.5, t.to > 1.6 ? t.to + 0.14 : t.to + 0.6];
    case 'back':
    case 'front':
      return [Math.max(HEAD_TOP - 0.15, t.from - 0.5), t.to + 0.6];
    case 'path': {
      const ys = t.pts.map((p) => p[1]);
      return [Math.max(HEAD_TOP - 0.15, Math.min(...ys) - 0.6), Math.max(...ys) + 0.6];
    }
    case 'arm':
      return t.at === 'length' ? [-1.9, 1.75] : [t.at - 1.0, t.at + 1.0];
    case 'crotch':
      return [-0.5, 1.95];
  }
}

/** True when a measuring page has a tape of its own; the rest would show the figure with no tape. */
export const hasDemo = (id: MeasurementId) => !!tapeFor(id);
/** The view each tape frames and whether it is taken at the back, for the tests. */
export const tapeView = (id: MeasurementId) => {
  const t = tapeFor(id);
  return t && { view: viewFor(t), back: isBack(t), kind: t.kind };
};

// The camera and the figure's turn carry on from page to page: each page starts where the last one left off.
// The first page starts from the welcome's framing: its scale, the waist in the middle (Cat, 2026-10-21).
/** Where the camera looks (the body level in the middle of the picture) and the stretch of body it frames, top and
 *  bottom in form units; with none it is as close as the welcome. */
type Cam = { y: number; view?: [number, number] };
/** The welcome's scale on this canvas, never wider than the welcome lets the body be. */
const pageOne = (w: number, h: number) => Math.min(pageOneScale ?? Math.min(w * 0.82, h * 0.46), w * 0.82);
/** The camera for a measure. The girths stay as close as the welcome, the camera moving up or down the body to each;
 *  the lengths draw back to frame the whole of them. */
function camFor(t: Tape | undefined): Cam {
  if (t?.kind === 'girth') return { y: t.y };
  const view: [number, number] = t ? viewFor(t) : [REST_TOP, 1.6];
  return { y: (view[0] + view[1]) / 2, view };
}
/** How close a camera is on this canvas, in pixels to a form unit. */
function scaleOf(c: Cam, w: number, h: number) {
  if (!c.view) return pageOne(w, h);
  const pad = Math.max(10, h * 0.03);
  return Math.min((h - 2 * pad) / (c.view[1] - c.view[0]), w * 0.42);
}
let lastCam: Cam | undefined;
/** Where the form last drawn on the welcome or a measuring picture has its waist level, and its scale, in its canvas's
 *  own pixels: the next page's form starts from there (Cat's M3 Form carries through). By the form itself, not the
 *  picture's box, since the welcome frames the form differently from the measuring pages. */
let anchor: { canvas: HTMLCanvasElement; S: number; x: number; y: number; trueForm?: () => void } | undefined;
/** The form as it is on screen now, from the last form drawn, for the page opening next to carry over: a still of it,
 *  where that still sits, and its waist level and scale (all in screen pixels). */
export function formAnchor(): FormCarry | undefined {
  anchor?.trueForm?.();
  if (!anchor?.canvas.isConnected || !anchor.canvas.width || !anchor.canvas.height) return undefined;
  const c = anchor.canvas;
  const b = c.getBoundingClientRect();
  const k = c.offsetWidth ? b.width / c.offsetWidth : 1;
  const img = document.createElement('canvas');
  img.width = c.width;
  img.height = c.height;
  img.getContext('2d')?.drawImage(c, 0, 0);
  const box = { left: b.left, top: b.top, width: b.width, height: b.height };
  return { S: anchor.S * k, x: b.left + anchor.x * k, y: b.top + anchor.y * k, img, box, seen: seenOf(c, box) };
}
/** The part of a picture that shows on screen: on a phone the welcome's canvas runs on below its frame, which crops it
 *  (50-full-form.css), so the still of it is cut to what was in view (release FJ walk: the uncut still covered the
 *  waist page's words). */
function seenOf(c: HTMLElement, box: Box): Box {
  let l = box.left, t = box.top, r = box.left + box.width, b = box.top + box.height;
  for (let e = c.parentElement; e && e !== document.body; e = e.parentElement) {
    const st = getComputedStyle(e);
    if (st.overflowX === 'visible' && st.overflowY === 'visible') continue;
    const f = e.getBoundingClientRect();
    if (st.overflowX !== 'visible') { l = Math.max(l, f.left); r = Math.min(r, f.right); }
    if (st.overflowY !== 'visible') { t = Math.max(t, f.top); b = Math.min(b, f.bottom); }
  }
  return r > l && b > t ? { left: l, top: t, width: r - l, height: b - t } : box;
}
type Box = { left: number; top: number; width: number; height: number };
export type FormCarry = FormAnchor & { img: HTMLCanvasElement; box: Box; seen: Box };
export type FormAnchor = { S: number; x: number; y: number };
/** Where a measuring picture this size will first draw the form's waist level, and at what scale, in its own pixels:
 *  it starts from the camera the page before left (TapeDemo). */
export function nextAnchor(w: number, h: number): FormAnchor {
  const from = lastCam ?? { y: 0.1 };
  const S = scaleOf(from, w, h);
  return { S, x: w / 2, y: h / 2 - (from.y - 0.1) * S };
}
let lastTurn = 0;
// Cat's speed pick (2026-10-20): the first five pages play in full; after that the camera and tape go about
// twice as fast, since by then the tape needs less showing.
const played = new Set<MeasurementId>();
const ZOOM = 1000;
const PLAY = 2600;
/** How far into a girth's play its tape lies level across the body, ready to wrap. */
const WRAP_FROM = 0.55;

/** A length that starts or ends at the waist, measured from the string tied round it (Cat's D, 2026-10-24). */
const startsAtWaist = (t: Tape) => (t.kind === 'side' || t.kind === 'back' || t.kind === 'front') && (t.from === 0.1 || t.to === 0.1);

/** The string tied round the waist: a thin ring, its back half faint, with a small bow at the front. */
function paintWaistString(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, at = R(0.1)) {
  const r = at * S + lw;
  const wy = Y(0.1);
  g.save();
  g.strokeStyle = ink.gild;
  g.lineWidth = Math.max(1.2, lw * 1.6);
  g.globalAlpha = 0.35;
  g.beginPath();
  g.ellipse(cx, wy, r, r * DEPTH, 0, Math.PI, 2 * Math.PI);
  g.stroke();
  g.globalAlpha = 1;
  g.beginPath();
  g.ellipse(cx, wy, r, r * DEPTH, 0, 0, Math.PI);
  g.stroke();
  const by = wy + r * DEPTH;
  g.beginPath();
  g.ellipse(cx - r * 0.09, by, r * 0.08, r * 0.045, -0.3, 0, 2 * Math.PI);
  g.ellipse(cx + r * 0.09, by, r * 0.08, r * 0.045, 0.3, 0, 2 * Math.PI);
  g.moveTo(cx, by);
  g.lineTo(cx - r * 0.06, by + r * 0.2);
  g.moveTo(cx, by);
  g.lineTo(cx + r * 0.07, by + r * 0.18);
  g.stroke();
  g.restore();
}

/** The long lines that stay on the calico form, as angles round it: the centre front and two princess seams, like the
 *  seams of a real dress form's cover, and a line near each side to show it is round. */
const SEAM_ANGLES = [Math.PI / 2, Math.PI / 2 - 0.62, Math.PI / 2 + 0.62, 0.12, Math.PI - 0.12];

/** The film's turning form (paintCalicoAt) has ten lines all the way round, evenly spaced while it turns, so they
 *  sweep past at one steady spacing and keep their own kind of line (Cat, Dec 8: "the lines on the form are
 *  inconsistent when it spins"). Facing front they settle on the app's own lines (SEAM_ANGLES; the rest are behind),
 *  so the film hands over to the app without a jump. The app's own back and side views are unchanged. */
let turning = false;
const TURN_SEAMS: { even: number; rest: number; kind: 'centre' | 'princess' | 'side' }[] = [
  [Math.PI / 2, 'centre'], [Math.PI / 2 + 0.62, 'princess'], [Math.PI - 0.12, 'side'], [Math.PI + 0.12, 'side'], [(3 * Math.PI) / 2 - 0.62, 'princess'],
  [(3 * Math.PI) / 2, 'centre'], [(3 * Math.PI) / 2 + 0.62, 'princess'], [2 * Math.PI - 0.12, 'side'], [2 * Math.PI + 0.12, 'side'], [(5 * Math.PI) / 2 - 0.62, 'princess'],
].map(([rest, kind], k) => ({ even: Math.PI / 2 + (k * 2 * Math.PI) / 10, rest: rest as number, kind: kind as 'centre' | 'princess' | 'side' }));

/** The form in calico from the neck to the floor: one filled shape for the body and both legs, the ink outline round it,
 *  and its seams following the body as it turns. The head and arms are painted after, in the same calico.
 *  The legs grow out of the hips rather than hang from them (Cat, Dec 5: "must they be so disjointed?"): the outer line
 *  runs from the hip to the knee in one long curve, the thighs nearly meet under a rounded crotch, and the princess seams
 *  carry on down the middle of each leg, the way a full-length form's cover is sewn. */
/** The calico form's side, as a half-width at each height. From the widest hip (0.82) to the knee the side is one long,
 *  gently rounded line that only ever narrows, then it carries on down the calf. The old blend bulged at the hip and
 *  pinched in where the leg began, so the legs looked stuck on (Cat, Dec 6: "this body doesn't look nice on the legs, it
 *  just doesn't attach well"; her pick 18B). The loading screen's paper becomes this same side, so the two always match. */
function calicoSide(y: number) {
  if (y <= 0.82) return R(y);
  const hipX = R(0.82);
  const kneeX = LEG_X + LEG(KNEE);
  if (y > KNEE) return kneeX - (LEG(KNEE) - LEG(y));
  return hipX - (hipX - kneeX) * Math.pow(clamp((y - 0.82) / (KNEE - 0.82), 0, 1), 1.55);
}

function paintCalicoFigure(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, spin: number) {
  const smooth = (u: number) => inOut(clamp(u, 0, 1));
  const outer = calicoSide;
  // The inner edge's distance from the centre: the thighs part from the crotch in a soft V that is still narrow at the
  // knee, rather than a slit that runs straight up the middle; below the knee each leg keeps its own inner side.
  const KNEE_GAP = 0.059;
  const gap = (y: number) => (y > KNEE ? KNEE_GAP + (LEG(KNEE) - LEG(y)) * 0.5 : 0.004 + (KNEE_GAP - 0.004) * Math.pow(clamp((y - CROTCH) / (KNEE - CROTCH), 0, 1), 0.85));
  const ys = YS.filter((y) => y < 0.82);
  const down = Array.from({ length: Math.round((FLOOR - 0.82) / 0.02) + 1 }, (_, i) => 0.82 + i * 0.02);
  const inner = down.filter((y) => y > CROTCH);
  const sideX = (sx: number, y: number) => cx + sx * (y < 0.82 ? R(y) : outer(y)) * S;
  const innerX = (sx: number, y: number) => cx + sx * gap(y) * S;
  const outline: Pt[] = [
    ...[...ys, ...down].map((y): Pt => [sideX(-1, y), Y(y)]),
    ...[...inner].reverse().map((y): Pt => [innerX(-1, y), Y(y)]),
    [cx, Y(CROTCH)],
    ...inner.map((y): Pt => [innerX(1, y), Y(y)]),
    ...[...ys, ...down].reverse().map((y): Pt => [sideX(1, y), Y(y)]),
  ];
  // TRIAL (pole): a half-length form, cut at the top of the thighs, on a thin black stand, as a real dress form.
  const pole = formLook().includes('pole');
  const CUT = CROTCH - 0.06;
  g.globalAlpha = 1;
  g.fillStyle = ink.ground;
  g.beginPath();
  outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  if (formLook().includes('light')) {
    // A soft light from the upper left: each row shaded across its own width, so the cloth reads round.
    g.save();
    g.beginPath();
    outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.clip();
    // Row by row, one CSS pixel at a time and edge to edge, so the rows never overlap into stripes.
    const top = Math.floor(Y(ys[0])), foot = Math.ceil(Y(FLOOR));
    for (let py = top; py < foot; py++) {
      const y = 0.1 + (py + 0.5 - Y(0.1)) / S;
      const half = (y < 0.82 ? R(Math.max(y, ys[0])) : outer(y)) * S;
      const x0 = cx - half, x1 = cx + half;
      const gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(60,48,32,0.12)');
      gr.addColorStop(0.14, 'rgba(255,252,244,0.10)');
      gr.addColorStop(0.32, 'rgba(255,252,244,0.20)');
      gr.addColorStop(0.55, 'rgba(255,252,244,0)');
      gr.addColorStop(0.82, 'rgba(60,48,32,0.08)');
      gr.addColorStop(1, 'rgba(60,48,32,0.24)');
      g.fillStyle = gr;
      g.fillRect(x0 - 2, py, x1 - x0 + 4, 1);
    }
    // A little shade under the bust and at the waist, where the body turns away from the light.
    const sh = g.createLinearGradient(0, Y(-0.7), 0, Y(0.5));
    sh.addColorStop(0, 'rgba(60,48,32,0)');
    sh.addColorStop(0.45, 'rgba(60,48,32,0.07)');
    sh.addColorStop(1, 'rgba(60,48,32,0)');
    g.fillStyle = sh;
    g.fillRect(cx - S, Y(-0.7), 2 * S, Y(0.5) - Y(-0.7));
    g.restore();
  }
  if (formLook().includes('top')) {
    // The neck's flat top, as on a real dress form: an oval cap, a shade darker than the cloth.
    const nr = R(ys[0]) * S;
    g.fillStyle = '#ddd2ba';
    g.strokeStyle = ink.gild;
    g.lineWidth = Math.max(1, lw * 0.8);
    g.beginPath();
    g.ellipse(cx, Y(ys[0]), nr, nr * DEPTH * 2.2, 0, 0, 2 * Math.PI);
    g.fill();
    g.stroke();
    if (pole || formLook().includes('cap')) {
      // TRIAL: the metal neck cap of a real form: a brushed steel plate, a short post and a round knob.
      const y0 = Y(ys[0]), ry = nr * DEPTH * 2.2;
      // TRIAL (ink): drawn in the house's hand: flat champagne with the form's own ink line, no metal shading.
      const inked = formLook().includes('ink');
      const steel = (x0: number, x1: number): CanvasGradient | string => {
        if (inked) return standInk().main;
        const m = g.createLinearGradient(x0, 0, x1, 0);
        m.addColorStop(0, '#5c5a56');
        m.addColorStop(0.3, '#d9d7d2');
        m.addColorStop(0.45, '#f4f3ef');
        m.addColorStop(0.7, '#9a9893');
        m.addColorStop(1, '#4a4844');
        return m;
      };
      g.save();
      g.globalAlpha = poleIn;
      const pr = nr * 0.86, band = nr * 0.16;
      g.lineWidth = inked ? Math.max(1, lw * 0.85) : Math.max(0.8, lw * 0.6);
      g.strokeStyle = inked ? ink.gild : '#2b2620';
      g.fillStyle = steel(cx - pr, cx + pr);
      g.beginPath();
      g.ellipse(cx, y0, pr, ry * 0.86, 0, 0, Math.PI);
      g.lineTo(cx - pr, y0 - band);
      g.ellipse(cx, y0 - band, pr, ry * 0.86, 0, Math.PI, 2 * Math.PI);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = inked ? standInk().light : '#e6e4df';
      g.beginPath();
      g.ellipse(cx, y0 - band, pr, ry * 0.86, 0, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
      const pw = nr * 0.16, ph = nr * 0.5;
      g.fillStyle = steel(cx - pw, cx + pw);
      g.fillRect(cx - pw, y0 - band - ph, 2 * pw, ph);
      g.strokeRect(cx - pw, y0 - band - ph, 2 * pw, ph);
      const br = nr * 0.3, by = y0 - band - ph - br * 0.85;
      const ball = g.createRadialGradient(cx - br * 0.35, by - br * 0.35, br * 0.1, cx, by, br);
      ball.addColorStop(0, '#ffffff');
      ball.addColorStop(0.4, '#cfcdc8');
      ball.addColorStop(1, '#55534f');
      g.fillStyle = inked ? standInk().main : ball;
      g.beginPath();
      g.arc(cx, by, br, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
      if (inked) {
        // A short ink stroke for its shine, as a pen would draw it.
        g.lineWidth = Math.max(0.8, lw * 0.6);
        g.strokeStyle = standInk().shine;
        g.beginPath();
        g.arc(cx, by, br * 0.6, Math.PI * 1.1, Math.PI * 1.45);
        g.stroke();
      }
      g.restore();
    }
  }
  g.strokeStyle = ink.gild;
  g.lineWidth = Math.max(1.1, lw * 0.95);
  for (const sx of [-1, 1]) {
    path(g, [...ys, ...down].map((y): Pt => [sideX(sx, y), Y(y)]));
    // The inner leg, from the round of the crotch down to the floor.
    path(g, [[cx, Y(CROTCH)], ...inner.map((y): Pt => [innerX(sx, y), Y(y)])]);
    // The foot: a short level line across the bottom of the leg.
    stroke(g, [sideX(sx, FLOOR), Y(FLOOR)], [innerX(sx, FLOOR), Y(FLOOR)]);
  }
  g.strokeStyle = FORM_SEAM;
  g.lineWidth = 0.75;
  // Turning, the lines move from the app's places to even spacing in the first part of the turn and back in the last.
  // The ten lines repeat every half turn (the back's are the front's turned round), so they settle at a half turn too.
  const off = Math.abs(spin - Math.round(spin / Math.PI) * Math.PI);
  const rest = 1 - smooth(off / 0.7);
  const seams = turning
    ? TURN_SEAMS.map((sm) => ({ a: sm.even + (sm.rest - sm.even) * rest, kind: sm.kind as string | undefined }))
    : SEAM_ANGLES.map((a) => ({ a, kind: undefined as string | undefined }));
  // TRIAL (top): the neck stays smooth, the seams start at the cover's neckline rather than running up to the cap.
  const sys = formLook().includes('top') ? ys.filter((y) => y >= -1.49) : ys;
  for (const { a, kind } of seams) {
    const th = a - spin;
    if (Math.sin(th) <= 1e-6) continue;
    const u = Math.cos(th);
    // A line turning round to the edge fades as it goes, and never sits outside the outline (the turning form drew it
    // just past its edge, as a second outline).
    const edge = smooth((0.999 - Math.abs(u)) / 0.006);
    if (edge <= 0) continue;
    const onBody = (y: number): Pt => [cx + u * Math.min(R(y), outer(y) * 0.985) * S, Y(y) + Math.sin(th) * R(y) * S * DEPTH];
    const centre = kind ? kind === 'centre' : Math.abs(u) < 0.05;
    const princess = kind ? kind === 'princess' : !centre && Math.abs(u) < 0.75;
    if (princess) {
      // The princess seam leaves the hip for the middle of its thigh and fades out there, so the leg reads as part of
      // the same cover.
      const sx = Math.sign(u);
      // A line passing across the front keeps to the body while it turns, rather than jumping to the other leg.
      const toLeg = kind ? rest : 1;
      const legMid = (y: number) => (outer(y) + gap(y)) / 2;
      // Turning, every line runs the same length (to the top of the legs), easing back to its own as it settles.
      const r = kind ? rest : 1;
      const maxY = 2.1 * r + (CROTCH - 0.02) * (1 - r), fadeY = 1.5 * r + 1.1 * (1 - r);
      const pts = [...sys, ...down.filter((y) => y < maxY)].map((y): Pt => {
        const [x0, y0] = onBody(Math.min(y, 1.3));
        const q = smooth((y - 0.7) / 0.8) * toLeg;
        // The seam's drop for the body's round eases away by 1.3, where the leg takes over, rather than stopping there: a
        // sudden stop jumped the line up and drew a short second stroke beside it (release FK walk, laptop hips page).
        const drop = (y0 - Y(Math.min(y, 1.3))) * (1 - smooth((y - 1.0) / 0.3));
        return [x0 + (cx + sx * legMid(y) * S - x0) * q, Y(y) + drop];
      });
      const fadeFrom = pts.findIndex((_, i) => [...sys, ...down][i] >= fadeY);
      g.globalAlpha = 0.7 * edge;
      path(g, pts.slice(0, fadeFrom + 1));
      for (let i = fadeFrom; i < pts.length - 1; i++) {
        g.globalAlpha = 0.7 * edge * (1 - (i - fadeFrom) / (pts.length - 1 - fadeFrom));
        stroke(g, pts[i], pts[i + 1]);
      }
    } else {
      // The centre front ends at the crotch; the lines at the sides fade out over the hip.
      const r = kind ? rest : 1;
      const to = centre ? CROTCH - 0.02 : 1.15 * r + (CROTCH - 0.02) * (1 - r);
      const pts = sys.concat(down).filter((y) => y < to).map(onBody);
      const fadeFrom = Math.floor(pts.length * (centre ? 0.8 + 0.2 * r : 0.8));
      g.globalAlpha = 0.7 * edge;
      path(g, pts.slice(0, fadeFrom));
      for (let i = fadeFrom; i < pts.length - 1; i++) {
        g.globalAlpha = 0.7 * edge * (1 - (i - fadeFrom) / (pts.length - fadeFrom));
        stroke(g, pts[i], pts[i + 1]);
      }
    }
  }
  // The neckline of the cover, round the front at the base of the neck.
  g.globalAlpha = 0.7;
  g.beginPath();
  g.ellipse(cx, Y(-1.47), R(-1.47) * S, R(-1.47) * S * DEPTH, 0, 0, Math.PI);
  g.stroke();
  g.globalAlpha = 1;
  if (pole) {
    // The legs dissolve below the cut as the stand fades in, so the paper's form turns into the stand's without a jump.
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = poleIn;
    g.fillStyle = '#000';
    g.fillRect(cx - 4 * S, Y(CUT), 8 * S, 6 * S);
    g.restore();
    const rx = (CUT <= 0.82 ? R(CUT) : outer(CUT)) * S, ry = rx * DEPTH, yb = Y(CUT);
    // The pole first, so the form's foot sits over its top.
    const pw = 0.032 * S;
    const pg = g.createLinearGradient(cx - pw, 0, cx + pw, 0);
    pg.addColorStop(0, '#0d0b09');
    pg.addColorStop(0.4, '#4a453e');
    pg.addColorStop(1, '#0d0b09');
    g.save();
    // The stand fades into the wall below, and in as a whole once the form has arrived.
    const len = 3.4 * S;
    const inked = formLook().includes('ink');
    g.fillStyle = inked ? standInk().main : pg;
    g.globalAlpha = poleIn;
    g.fillRect(cx - pw, yb, 2 * pw, len);
    if (inked) {
      g.strokeStyle = ink.gild;
      g.lineWidth = Math.max(1, lw * 0.85);
      stroke(g, [cx - pw, yb], [cx - pw, yb + len]);
      stroke(g, [cx + pw, yb], [cx + pw, yb + len]);
    }
    const out = g.createLinearGradient(0, yb + len * 0.5, 0, yb + len);
    out.addColorStop(0, 'rgba(0,0,0,0)');
    out.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = 1;
    g.fillStyle = out;
    g.fillRect(cx - pw - 1, yb + len * 0.5, 2 * pw + 2, len * 0.5 + 1);
    g.restore();
    g.globalAlpha = poleIn;
    const fw = 0.055 * S, fh = 0.07 * S;
    const fg = g.createLinearGradient(cx - fw, 0, cx + fw, 0);
    fg.addColorStop(0, '#6a6864');
    fg.addColorStop(0.45, '#e2e0db');
    fg.addColorStop(1, '#5a5854');
    g.fillStyle = inked ? standInk().light : fg;
    g.fillRect(cx - fw, yb + ry * 0.6, 2 * fw, fh);
    if (inked) {
      g.strokeStyle = ink.gild;
      g.lineWidth = Math.max(1, lw * 0.85);
      g.strokeRect(cx - fw, yb + ry * 0.6, 2 * fw, fh);
    }
    g.globalAlpha = poleIn;
    g.fillStyle = ink.ground;
    g.beginPath();
    g.ellipse(cx, yb, rx, ry, 0, 0, Math.PI);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(60,48,32,0.10)';
    g.fill();
    g.strokeStyle = ink.gild;
    g.lineWidth = Math.max(1.1, lw * 0.95);
    g.beginPath();
    g.ellipse(cx, yb, rx, ry, 0, 0, Math.PI);
    g.stroke();
    g.globalAlpha = 1;
  }
  if (formLook().includes('head') && HEAD.complete && HEAD.naturalWidth) {
    // TRIAL: the measuring model's own head (36 turns rendered from measure3d.html) set on the form's neck, turning
    // with it. The model turns the other way to this drawing's spin.
    const turn = (((-spin % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
    const k = Math.round((turn / (2 * Math.PI)) * 36) % 36;
    const sc = (2 * R(ys[0]) * S) / 128;
    g.drawImage(HEAD, (k % 6) * 360, Math.floor(k / 6) * 380, 360, 380, cx - 180 * sc, Y(ys[0]) + 2 - 315 * sc, 360 * sc, 380 * sc);
  }
}
const HEAD = typeof Image === 'undefined' ? ({} as HTMLImageElement) : new Image();
if (formLook().includes('head')) {
  HEAD.onload = () => window.dispatchEvent(new Event('resize'));
  HEAD.src = '/head-trial.png';
}

/** One frame of a measuring page: `z` is how far the camera has come (0 to 1), `p` how far the tape has played. The
 *  form is calico on Cat's cement wall (the canvas is left clear, the wall shows through), the tape champagne (colour list
 *  place 9, Dec 2026), so the measuring pages draw the way the
 *  Style window and What to make do. */
function paintTape(g: CanvasRenderingContext2D, w: number, h: number, from: Cam, to: Cam, turn: [number, number], z: number, p: number, t: Tape | undefined) {
  const was = ink;
  const zl = lineForm();
  ink = zl ? DARK : CALICO_FORM;
  tapeFill = zl ? TAPE : TAPE_CLOTH;
  // The floor line and "Seen from the back" sit on the wall, so they are the calico's light colour, not its ink.
  noteInk = zl ? '' : WALL_INK;
  try {
    paintTapeOn(g, w, h, from, to, turn, z, p, t);
    if (!zl && formLook().includes('top')) {
      const f = g.createLinearGradient(0, 0, 0, h * 0.07);
      f.addColorStop(0, 'rgba(0,0,0,1)');
      f.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = f;
      g.fillRect(0, 0, w, h * 0.07);
      g.restore();
    }
  } finally {
    ink = was;
    tapeFill = TAPE;
    noteInk = '';
  }
}

function paintTapeOn(g: CanvasRenderingContext2D, w: number, h: number, from: Cam, to: Cam, turn: [number, number], z: number, p: number, t: Tape | undefined) {
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  if (!w || !h) return;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const e = inOut(z);
  // The zoom eases evenly in and out (by ratio), the camera gliding up or down the body with it.
  const S0 = scaleOf(from, w, h), S1 = scaleOf(to, w, h);
  const S = S0 * (S1 / S0) ** e;
  const cy = from.y + (to.y - from.y) * e;
  const cx = w / 2;
  const wy = h / 2 - (cy - 0.1) * S;
  const Y = (y: number) => wy + (y - 0.1) * S;
  camera = { canvas: g.canvas, Y, x: (y: number) => cx - R(y) * S, names: [] };
  // On a phone the eye for easier reading sits in the bottom-left corner of the picture as it shows (66-eye-dim.css;
  // the canvas runs on below it, hidden): the tape's end names keep clear of it.
  eyeBox = undefined;
  const hero = g.canvas.parentElement;
  // How much of the picture shows: on a short phone the canvas runs on below a strip only a few form units tall.
  const foot = hero ? Math.min(h, hero.getBoundingClientRect().bottom - g.canvas.getBoundingClientRect().top) : h;
  if (hero && typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches) eyeBox = [0, 46, foot - 46, foot];
  anchor = { canvas: g.canvas, S, x: cx, y: wy };
  const lw = lineFor(S);
  const spin = turn[0] + (turn[1] - turn[0]) * e;
  const arms = t?.kind === 'arm';

  if (lineForm()) {
    paintTorso(g, S, cx, Y, lw, EVEN, 1, 1, spin);
    paintLegs(g, S, cx, Y, lw);
    if (arms) paintArms(g, S, cx, lw, Y);
    paintHead(g, S, cx, Y, lw, EVEN, spin);
  } else {
    paintCalicoFigure(g, S, cx, Y, lw, spin);
    if (arms) paintArms(g, S, cx, lw, Y);
    // The head plain calico with its outline: no lines across it, as the body has none.
    if (!formLook().includes('head')) paintHead(g, S, cx, Y, lw, () => 0, spin);
  }
  if (t && startsAtWaist(t)) paintWaistString(g, S, cx, Y, lw);
  // The floor, faint and dashed, when the measure goes down to it.
  // The same for the chair seat crotch depth is taken sitting on, and the ruler held level across the front at
  // the hip for the front waist to hip.
  const level = !t ? undefined : t.kind === 'height' || (t.kind === 'side' && t.to > 4) ? FLOOR : t.kind === 'side' && t.to === CROTCH ? CROTCH : t.kind === 'front' ? t.to : undefined;
  if (level !== undefined) {
    g.save();
    // The floor is on the wall, in its light colour; the chair seat and the ruler cross the calico body, in its ink.
    g.strokeStyle = level === FLOOR ? noteInk || ink.gild : ink.gild;
    g.globalAlpha = 0.4;
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    stroke(g, [cx - S * 0.9, Y(level)], [cx + S * 0.95, Y(level)]);
    g.restore();
  }
  // Taken at the back: once the figure has turned, a quiet note says so (it looks the same from either side).
  if (t && isBack(t)) {
    g.save();
    g.globalAlpha = turn[0] === turn[1] ? 1 : seg(e, 0.8, 1);
    g.fillStyle = noteInk || ink.gild;
    g.font = "500 9px 'Chakra Petch', sans-serif";
    try {
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '2px';
    } catch {
      // Older browsers draw the note without tracking.
    }
    // On a narrow phone picture one line ran into the figure (cold read EI, Nov 26): there it takes two short lines.
    if (12 + g.measureText('SEEN FROM THE BACK').width > w * 0.3) {
      g.fillText('SEEN FROM', 12, 22);
      g.fillText('THE BACK', 12, 35);
      camera.names.push([12, 14 + g.measureText('SEEN FROM').width, 13, 38]);
    } else {
      g.fillText('SEEN FROM THE BACK', 12, 22);
      camera.names.push([12, 14 + g.measureText('SEEN FROM THE BACK').width, 13, 25]);
    }
    g.restore();
  }
  if (!t || p <= 0) return;

  // The tape is one size everywhere, close in on the waist or pulled back for the height (Fable's concept A, Cat, Nov 15),
  // but never wider than a third of a form unit: in a phone's small pictures, the figure drawn small for an arm, a back
  // or the height, the 26px tape stood beside it as a thick block (release FI walk). A computer's pictures keep 26px.
  // Nor wider than an eighth of the picture that shows: on a short phone the waist, bust and hip pictures are a strip,
  // where the close-in 26px tape stood a third of the torso high (release FJ walk at 375 x 553).
  const tw = Math.min(TAPE_PX, S * 0.33, Math.max(8, foot * 0.125));
  const edge = w + tw;
  const k = inOut(seg(p, 0, WRAP_FROM));
  const m = inOut(seg(p, WRAP_FROM, 0.85));
  const run = inOut(seg(p, 0, 0.85));
  const front = (y: number) => Y(y) + R(y) * S * DEPTH;

  switch (t.kind) {
    case 'height': {
      // Beside the body, clear of its widest point: on a phone's small picture the tape, one width everywhere, covered
      // the figure (pretend-tester walk, release FH).
      let widest = 0;
      for (let y = HEAD_TOP; y <= FLOOR; y += 0.05) widest = Math.max(widest, R(y));
      const off = Math.max(0.72 * S, widest * S + tw * 0.5 + 2);
      const side = cx + off;
      const pts: Pt[] = [[side, Y(FLOOR)], [side, Y(HEAD_TOP)]];
      tape(g, partial(pts, run), tw);
      // Where it starts and stops, as on the other lengths (pretend-tester walk, release FH).
      if (t.ends) markEnds(g, w, pts[0], pts[1], t.ends, run, cx, () => off - tw * 0.55, tw, Y);
      return;
    }
    case 'girth':
      return wrap(g, cx, Y(t.y), R(t.y) * S + lw * 0.5, DEPTH, edge, k, m, tw);
    case 'side': {
      // From the start, over the curve of the hip to its widest point, then straight down. No tail in level from the
      // side: the start's name sat on it (pretend-tester walk, release FH), and the other lengths start at their end.
      const widest = 0.8;
      const pts: Pt[] = [];
      for (let y = t.from; y <= Math.min(t.to, widest) + 1e-6; y += 0.02) pts.push([cx + R(y) * S + tw * 0.55, Y(y)]);
      if (t.to > widest) pts.push([cx + R(widest) * S + tw * 0.55, Y(t.to)]);
      tape(g, partial(pts, run), tw);
      if (t.ends) markEnds(g, w, pts[0], pts[pts.length - 1], t.ends, run, cx, (y) => R(y) * S, tw, Y);
      return;
    }
    case 'back':
    case 'front': {
      // Only between the measure's two ends: a tail in from the picture's edge hid where it started (Clarity, Dec 6).
      const pts: Pt[] = [[cx, front(t.from)], [cx, front(t.to)]];
      tape(g, partial(pts, run), tw);
      if (t.ends) markEnds(g, w, pts[0], pts[1], t.ends, run, cx, (y) => R(y) * S, tw, Y);
      return;
    }
    case 'path': {
      // Drawn against the womenswear form: on another, each point keeps its share of the width at its height.
      const drawn: Pt[] = t.pts.map(([x, y]): Pt => [cx + x * (R(y) / R_WOMENSWEAR(y)) * S, Y(y)]);
      let pts = drawn;
      // Paths start where the tape starts; one across the body is run from its right-hand end.
      const [a, b] = [pts[0], pts[pts.length - 1]];
      if (Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * 0.3 && a[0] < b[0]) pts = [...pts].reverse();
      // Only between the measure's two ends, never in from the picture's edge: the tail running on past the body hid
      // where the measure started and stopped (Clarity, Dec 6). The armhole, a loop, has no ends to mark.
      tape(g, partial(pts, run), tw);
      if (t.ends) markEnds(g, w, drawn[0], drawn[drawn.length - 1], t.ends, run * (pts === drawn ? 1 : -1), cx, (y) => R(y) * S, tw, Y);
      return;
    }
    case 'arm': {
      if (t.at === 'length') {
        const ys = Array.from({ length: 61 }, (_, i) => SHOULDER_POINT + ((WRIST - SHOULDER_POINT) * i) / 60);
        const pts = ys.map((y): Pt => [cx + ARM_OUT(y) * S + tw * 0.55, Y(y)]);
        // Shoulder point to wrist bone only: the tail in level from the picture's edge stuck out past the arm and hid
        // where the measure starts (pretend-tester walk, release FH).
        tape(g, partial(pts, run), tw);
        if (t.ends) markEnds(g, w, pts[0], pts[pts.length - 1], t.ends, run, cx, (y) => ARM_OUT(y) * S, tw, Y);
        return;
      }
      const mid = cx + ((ARM_IN(t.at) + ARM_OUT(t.at)) / 2) * S;
      const r = ((ARM_OUT(t.at) - ARM_IN(t.at)) / 2) * S + lw * 0.5;
      return wrap(g, mid, Y(t.at), r, DEPTH * 2, edge, k, m, tw * 0.8);
    }
    case 'crotch': {
      // From the centre front waist down the front, under between the legs and up the back to the centre back
      // waist. The back, behind the figure, is faint and just to one side.
      const bottom = 1.3;
      const back = (y: number) => Y(y) - R(y) * S * DEPTH;
      const ys = Array.from({ length: 31 }, (_, i) => 0.1 + ((bottom - 0.1) * i) / 30);
      const dip = Y(CROTCH) + 4;
      // The back run sits a tape and a half to the side, so it reads as its own half of the measure.
      const off = tw * 1.5;
      const under = Array.from({ length: 13 }, (_, i): Pt => {
        const u = i / 12;
        return [cx + off * u, front(bottom) + (dip - front(bottom)) * Math.sin(Math.PI * u) - (front(bottom) - back(bottom)) * u];
      });
      const down: Pt[] = [[edge, front(0.1)], ...ys.map((y): Pt => [cx, front(y)]), ...under.slice(0, 7)];
      const up: Pt[] = [...under.slice(6), ...[...ys].reverse().map((y): Pt => [cx + off, back(y)])];
      const lenOf = (pts: Pt[]) => pts.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
      const share = lenOf(down) / (lenOf(down) + lenOf(up));
      tape(g, partial(down, run / share), tw);
      if (run > share) tape(g, partial(up, (run - share) / (1 - share)), tw * 0.8, 0.55);
      return;
    }
  }
}

/** A tape round something at height y: in level from the edge, then round the front, the back following. */
function wrap(g: CanvasRenderingContext2D, cx: number, y: number, r: number, depth: number, edge: number, k: number, m: number, tw: number) {
  const N = 80;
  const pts: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const q = 1 - k + (k * i) / N;
    // Level, the left end of the tape lies at the left of the body; wrapped, it lies at the same place on the
    // ring, so the tape closes round without flipping.
    const A: Pt = [cx - r + q * (edge - (cx - r)), y];
    const a = Math.PI * (1 - q);
    const B: Pt = [cx + r * Math.cos(a), y + Math.sin(a) * r * depth];
    pts.push([A[0] + (B[0] - A[0]) * m, A[1] + (B[1] - A[1]) * m]);
  }
  if (m > 0.9 && !filmTapeFront()) {
    const back = Array.from({ length: N + 1 }, (_, i): Pt => {
      const a = Math.PI * (1 + i / N);
      return [cx + r * Math.cos(a), y + Math.sin(a) * r * depth];
    });
    band(g, back, tw * 0.7, 0.15 * seg(m, 0.9, 1), false);
  }
  band(g, pts, tw);
}

/** 'play' plays the measurement's tape once; 'still' is the welcome's form at rest with no tape; 'all' has the
 *  base girths' tapes on it, for the check page; 'ready' glides to where the measurement's tape will go and waits there
 *  with no tape, so the page after it only wraps the tape (What are you sewing?, Cat's M3 Form carries through, Dec 5). */
type DemoMode = 'play' | 'still' | 'all' | 'ready';

/** The tapes round the form at rest, for the check page. */
function allTapes(g: CanvasRenderingContext2D, w: number, h: number, kind?: FormKind) {
  const { S, cx, Y } = layout(w, h);
  const tw = clamp(w * 0.03, 6, 11);
  for (const y of Object.values(onFormFor(kind))) wrap(g, cx, Y(y!), R(y!) * S + lineFor(S) * 0.5, DEPTH, w, 1, 1, tw * 0.8);
}

/** One measurement's how-to: the figure with the tape played once to where it goes. Change `replay` to play it
 *  again from the start. */
export function TapeDemo({ id, mode = 'play', kind, replay = 0 }: { id: MeasurementId; name?: string; mode?: DemoMode; kind?: FormKind; replay?: number }) {
  const closed = useEyeClosed();
  const run = useRef<{ start: number; from: Cam; to: Cam; turn: [number, number]; zoom: number; hold: number; play: number } | null>(null);
  const ref = useCanvas(
    (g, w, h, now) => {
      pickForm(kind);
      if (mode !== 'play' && mode !== 'ready') {
        settledForm(g, w, h);
        if (mode === 'all') allTapes(g, w, h, kind);
        return false;
      }
      const t = tapeFor(id, kind);
      if (!run.current) {
        const fast = played.size >= 5 && !played.has(id);
        played.add(id);
        const to = camFor(t);
        const from = lastCam ?? { y: 0.1 };
        const turnTo = t && isBack(t) ? Math.PI : 0;
        const same = Math.abs(from.y - to.y) < 1e-3 && from.view?.[0] === to.view?.[0] && from.view?.[1] === to.view?.[1] && lastTurn === turnTo;
        // Carried down from the page before, the tape arrives already level across the body and only wraps.
        run.current = { start: now, from, to, turn: [lastTurn, turnTo], zoom: same ? 0 : fast ? ZOOM / 2 : ZOOM, hold: 0, play: fast ? PLAY / 2 : PLAY };
        lastCam = to;
        lastTurn = turnTo;
      }
      const r = run.current;
      const el = stillMotion() ? Infinity : now - r.start;
      const z = r.zoom ? clamp(el / r.zoom, 0, 1) : 1;
      const lead = r.hold ? WRAP_FROM : 0;
      const p = lead + (1 - lead) * clamp((el - r.zoom - r.hold) / (r.play * (1 - lead)), 0, 1);
      // Ready: the glide only, the tape held back for the next page.
      if (mode === 'ready') {
        paintTape(g, w, h, r.from, r.to, r.turn, z, 0, t);
        return z < 1;
      }
      paintTape(g, w, h, r.from, r.to, r.turn, z, el < r.zoom + r.hold ? 0 : p, t);
      return p < 1;
    },
    [id, mode, kind, replay, closed],
  );
  // Each new page or replay starts a fresh run from where the camera is now.
  useEffect(() => () => void (run.current = null), [id, mode, kind, replay]);
  return <canvas ref={ref} className="contour" aria-hidden="true" />;
}

/** The three girths the first pages take, round the front of the form (Cat's C Tape Lines + T1, 2026-10-30): the waist
 *  as the string tied round it, the first measure and where the lengths start from, marked CM / IN once on a short rule
 *  to its right; the bust and hip as dotted lines. */
function paintTapeLines(g: CanvasRenderingContext2D, S: number, cx: number, Y: (y: number) => number, lw: number, kind: FormKind) {
  const at = (id: 'full_bust' | 'waist' | 'full_hip') => labelLevel(id, kind) ?? ON_FORM[id]!;
  for (const y of [at('full_bust'), at('full_hip')]) {
    const r = R(y);
    const pts = Array.from({ length: 41 }, (_, i): Pt => {
      const th = (Math.PI * i) / 40;
      return [cx - Math.cos(th) * r * S, Y(y) + Math.sin(th) * r * S * DEPTH];
    });
    g.strokeStyle = ink.gild;
    g.globalAlpha = 0.95;
    g.lineWidth = Math.max(1.2, lw * 1.3);
    g.setLineDash([2, 3]);
    path(g, pts);
    g.setLineDash([]);
  }
  const wy = at('waist');
  const r = R(wy);
  paintWaistString(g, S, cx, (y: number) => Y(wy) + (y - 0.1) * S, lw, r);
  const name = 'CM / IN';
  g.font = `600 10px ${getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace'}`;
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = '2px';
  // Just clear of the widest girth, kept inside the canvas.
  const widest = Math.max(R(at('full_bust')), r, R(at('full_hip')));
  const labelX = Math.min(cx + widest * S + 28, g.canvas.clientWidth - g.measureText(name).width - 4);
  g.globalAlpha = 0.6;
  g.lineWidth = 0.8;
  stroke(g, [cx + r * S + 8, Y(wy)], [labelX - 6, Y(wy)]);
  g.globalAlpha = 1;
  g.fillStyle = INK;
  g.fillText(name, labelX, Y(wy));
}

/** One form at rest, small, for choosing which form to draft on. `tapes` dims its lines and marks the bust, the waist
 *  string and the hip. */
export function FormPicture({ kind, tapes = false }: { kind: FormKind; tapes?: boolean }) {
  const ref = useCanvas(
    (g, w, h) => {
      pickForm(kind);
      // The body only, neck to hem, filling the card (Cat, 2026-10-21: no head on the first page).
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      const S = Math.min(w * 0.6, (h * 0.94) / (1.3 + 1.7));
      const wy = h * 0.03 + (0.1 + 1.7) * S;
      const Y = (y: number) => wy + (y - 0.1) * S;
      paintTorso(g, S, w / 2, Y, lineFor(S), tapes ? () => 0.4 : EVEN, 1, 1);
      if (tapes) paintTapeLines(g, S, w / 2, Y, lineFor(S), kind);
      fadeToWall(g, w, h);
      return false;
    },
    [kind, tapes],
  );
  return <canvas ref={ref} className="form-picture" aria-hidden="true" />;
}

/** Where each girth belongs on the form, read off its outline: bust is the widest point above the waist,
 *  waist the narrowest, hip the widest below. The tapes are tested against these so a drawing can't drift. */
export function formLandmarks(): Record<'full_bust' | 'waist' | 'full_hip', number> {
  const find = (a: number, b: number, better: (r: number, best: number) => boolean) => {
    let at = a;
    for (let y = a; y <= b; y += 0.001) if (better(R(y), R(at))) at = y;
    return at;
  };
  return {
    full_bust: find(-1.1, -0.2, (r, b) => r > b),
    waist: find(-0.3, 0.5, (r, b) => r < b),
    full_hip: find(0.4, 1.3, (r, b) => r > b),
  };
}

/** The floor, how deep the form's rings look, and the legs' half-width down from the crotch and how far apart they
 * stand, for drawing a garment round the same body (FORM_HIP and FORM_CROTCH are in engine/form.ts, which a worker
 * reads without loading React). */
export const FORM_FLOOR = FLOOR;
export const FORM_DEPTH = DEPTH;
export const FORM_LEG = LEG;
export const FORM_LEG_X = LEG_X;
export { FORM_CROTCH } from '../engine/form';
