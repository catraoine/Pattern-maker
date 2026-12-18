import { FADE_FROM, paintCalicoAt, paintFigure } from './ContourForm';

/** The How it works film's opening, O1 Gentle Glide (Cat, 2026-11-08: the old one sat still while the film loaded,
 *  then jumped forward and turned, "creepy"; she wants it "sexy and seductive"). From the tap, the welcome's form
 *  glides in, 1.15 times over 3.5 s (less far and quicker since Cat's Nov 18 notes: the form got too big), softly in and out, while it turns from a standstill, easing up to 8 degrees a
 *  second over 1.5 s. One move, starting at once. The film's welcome take is drawn from this (record-tour-shots.mjs,
 *  TOUR_WELCOME=1), and the player draws the same frames itself until the film is ready (TourPlayer), so nothing
 *  waits on the film loading. */
const OPENING = { push: 0.15, pushS: 3.5, turnDeg: 8, rampS: 1.5, wordsS: 0.4 };

/** The film's How it works title over the opening, and the opening's fade to black, in seconds from the tap: as
 *  edit-tour.mjs cuts them (its W intro: the title in at 0.9 s over 0.8 s, the piece 3.9 s long fading out over its
 *  last 0.6 s). The stand-in draws them too, so the title is there however late the film takes over (Cat, Nov 18:
 *  on her phone the film came in after the title and the start looked choppy). */
const OPENING_TITLE = { at: 0.9, inS: 0.8, outAt: 3.3, outS: 0.6, text: 'How it works' };

const sine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));

/** How far the push has come (0 to 1), the zoom, and the turn (radians), t seconds after the tap. */
export function openingAt(t: number) {
  const p = sine(t / OPENING.pushS);
  const rate = (OPENING.turnDeg * Math.PI) / 180;
  const r = OPENING.rampS;
  const tt = Math.max(0, t);
  return { p, z: 1 + OPENING.push * p, turn: rate * (tt < r ? (tt * tt) / (2 * r) : tt - r / 2) };
}

type FormRect = { x: number; y: number; w: number; h: number };

/** The opening's form at t, on g, in the pixels of a page vw x vh whose welcome form canvas is r (g's transform takes
 *  those pixels to wherever it is drawn): black behind it within the form's canvas, its hem fading into the black. */
export function paintOpening(g: CanvasRenderingContext2D, r: FormRect, vw: number, vh: number, t: number) {
  const { p, z, turn } = openingAt(t);
  const cx0 = r.x + r.w / 2, cy0 = r.y + r.h / 2;
  const cx = cx0 + (vw / 2 - cx0) * p, cy = cy0 + (vh / 2 - cy0) * p;
  g.save();
  g.transform(z, 0, 0, z, cx - (z * r.w) / 2, cy - (z * r.h) / 2);
  g.beginPath();
  g.rect(0, 0, r.w, r.h);
  g.clip();
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000000';
  g.fillRect(0, 0, r.w, r.h);
  const S = Math.min(r.w * 0.82, r.h * 0.46), wy = r.h * 0.5;
  g.strokeStyle = '#cfb98e';
  paintFigure(g, S, r.w / 2, (y) => wy + (y - 0.1) * S, Math.max(0.7, S / 252) * 1.2, 0, false, turn);
  g.globalAlpha = 1;
  const fade = g.createLinearGradient(0, r.h * FADE_FROM, 0, r.h);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fade;
  g.fillRect(0, r.h * FADE_FROM, r.w, r.h * (1 - FADE_FROM) + 1);
  g.restore();
}

const ramp = (x: number) => Math.max(0, Math.min(1, x));

/** The opening's title and its fade to black at t, on g in the film page's pixels (vw x vh), drawn as the film's own:
 *  champagne heading type centred on a soft dark pool, size px. */
export function paintTitle(g: CanvasRenderingContext2D, vw: number, vh: number, t: number, px: number) {
  const T = OPENING_TITLE;
  const on = ramp((t - T.at) / T.inS);
  const out = ramp((t - T.outAt) / T.outS);
  g.save();
  if (on > 0) {
    g.globalAlpha = on;
    // The film's pool behind the words: an ellipse to the page's corners, dark at the middle, gone by 60% out.
    g.save();
    g.translate(vw / 2, vh / 2);
    g.scale((vw / 2) * Math.SQRT2, (vh / 2) * Math.SQRT2);
    const pool = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    pool.addColorStop(0, 'rgba(0,0,0,0.55)');
    pool.addColorStop(0.6, 'rgba(0,0,0,0)');
    g.fillStyle = pool;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
    g.font = `600 ${px}px 'Archivo Variable', sans-serif`;
    if ('fontStretch' in g) g.fontStretch = 'semi-condensed';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#cfb98e';
    g.fillText(T.text.toUpperCase(), vw / 2, vh / 2);
  }
  if (out > 0) {
    g.globalAlpha = out;
    g.fillStyle = '#000000';
    g.fillRect(0, 0, vw, vh);
  }
  g.restore();
}

/** The form's place in the film's own pixels: its scale and waist level, and the box it is seen in (the page crops it),
 *  with how much of that box's foot fades into the wall (a fraction of its height; 0 is a clean edge). */
type FormPose = { S: number; x: number; y: number; box: { x: number; y: number; w: number; h: number }; fade: number };

/** The opening on Cat's cement wall (Dec 7: the film "needs to start completing smoothly from the new welcome screen",
 *  all on the concrete). No black: the welcome's calico form stays on the wall where the page left it, "How it works"
 *  writes itself on in her blush handwriting, and the form glides, turning a little and back, to where the waist page
 *  draws it, so the film's first measuring page takes over with the form already in place. The page's wall shows
 *  behind; nothing here paints the wall. */
// The glide, the turn and the label rising all start together, slowly, so the tape round the waist that follows lands
// on the music's 6 s beat (Cat, Dec 8: "that move with the font going up happens while the form starts coming closer
// and spinning in"; "the tape hits around the waist at the same time as the beat drops").
// The turn is half way round, always the same way (Cat, Dec 8: the turn out and back "kind of changes spin direction";
// Dec 9: the slow spin, "half as long"): its lines are evenly spaced all round, so the back turned to the front lands
// its seams exactly where the waist page draws them. The glide eases
// in and out more gently than a plain sine (Cat, Dec 8: "could be smoother"). The title stays up until just before the
// first line writes on (Cat, Dec 9: "how it works should linger a bit longer").
const WALL_OPENING = { glideAt: 0.1, glideS: 5.05, turn: Math.PI, titleAt: 0.4, perLetter: 1 / 12, labelAt: 0.1, labelS: 2.2, titleOut: 4.2, titleOutS: 0.6 };
/** When the wall opening has landed on the waist page: the film carries on from here. */
export const WALL_OPENING_END = WALL_OPENING.glideAt + WALL_OPENING.glideS;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
let wallLayer: HTMLCanvasElement | undefined;

/** How far the wall opening's glide has come at t, 0 to 1: the player eases the film's frame to the screen with it. */
const smoother = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * u * (u * (6 * u - 15) + 10);
};
export const wallGlide = (t: number) => ((window as unknown as { __formLook?: string }).__formLook?.includes('spot') ? 0 : smoother((t - WALL_OPENING.glideAt) / WALL_OPENING.glideS));

/** The wall opening's form at t on g, in the film's pixels: from pose a (the welcome) to pose b (the waist page). */
export function paintWallOpening(g: CanvasRenderingContext2D, a: FormPose, b: FormPose, t: number) {
  const O = WALL_OPENING;
  const k = wallGlide(t);
  // The turn eases in and out over a fifth of the glide at each end and turns at one even speed between, so its
  // fastest is as slow as the time allows (Cat, Dec 8: "make spin a bit slower and smooth"; Dec 9: "spin slower").
  const u = Math.max(0, Math.min(1, (t - O.glideAt) / O.glideS)), r = 0.22;
  const turned = u < r ? (u * u) / (2 * r * (1 - r)) : u > 1 - r ? 1 - ((1 - u) * (1 - u)) / (2 * r * (1 - r)) : (u - r / 2) / (1 - r);
  // TRIAL (spot): no glide in; one whole turn in place under a spotlight, ending face on.
  const spot = (window as unknown as { __formLook?: string }).__formLook?.includes('spot');
  const spin = (spot ? 2 * Math.PI : O.turn) * turned;
  const S = lerp(a.S, b.S, k), x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), fade = (window as unknown as { __formLook?: string }).__formLook?.includes('pole') ? 0 : lerp(a.fade, b.fade, k);
  const box = { x: lerp(a.box.x, b.box.x, k), y: lerp(a.box.y, b.box.y, k), w: lerp(a.box.w, b.box.w, k), h: lerp(a.box.h, b.box.h, k) };
  const look = (window as unknown as { __formLook?: string }).__formLook ?? '';
  if (look.includes('head') || look.includes('top')) {
    // TRIAL: the box opens upward so the whole neck (or her head) stays in view all through the glide: never cropped.
    const up = Math.max(0, box.y - (y - (look.includes('head') ? 3.3 : look.includes('pole') ? 2.5 : 2.0) * S));
    box.y -= up;
    box.h += up;
    // TRIAL (pole): and downward, so the stand is never cut by the box.
    if (look.includes('pole')) box.h += 3.5 * S;
  }
  // On a layer the size of g's canvas, in the same units, so the foot can fade to see-through, showing the wall.
  const c = g.canvas;
  if (!c.width || !c.height) return;
  wallLayer ??= document.createElement('canvas');
  if (wallLayer.width !== c.width || wallLayer.height !== c.height) Object.assign(wallLayer, { width: c.width, height: c.height });
  const l = wallLayer.getContext('2d');
  if (!l) return;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, c.width, c.height);
  l.setTransform(g.getTransform());
  l.save();
  l.beginPath();
  l.rect(box.x, box.y, box.w, box.h);
  l.clip();
  // The welcome's curvier form eases into the waist page's true one as it moves: one form, its lines never fading.
  paintCalicoAt(l, S, x, y, spin, 1 - sine((k - 0.2) / 0.6));
  if ((window as unknown as { __formLook?: string }).__formLook?.includes('top')) {
    // A crop at the top fades into the wall, rather than cutting the form off flat.
    const f = l.createLinearGradient(0, box.y, 0, box.y + box.h * 0.06);
    f.addColorStop(0, 'rgba(0,0,0,1)');
    f.addColorStop(1, 'rgba(0,0,0,0)');
    l.globalCompositeOperation = 'destination-out';
    l.fillStyle = f;
    l.fillRect(box.x, box.y, box.w, box.h * 0.06);
    l.globalCompositeOperation = 'source-over';
  }
  if (fade > 0) {
    const top = box.y + box.h * (1 - fade);
    const f = l.createLinearGradient(0, top, 0, box.y + box.h);
    f.addColorStop(0, 'rgba(0,0,0,0)');
    f.addColorStop(1, 'rgba(0,0,0,1)');
    l.globalCompositeOperation = 'destination-out';
    l.fillStyle = f;
    l.fillRect(box.x, top, box.w, box.h * fade + 1);
    l.globalCompositeOperation = 'source-over';
  }
  l.restore();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(wallLayer, 0, 0);
  g.restore();
}

/** Where the welcome's handwritten How it works sits on its page, in the film's pixels: its middle and its size. */
type LabelPose = { x: number; y: number; size: number };

/** "How it works" on the wall at t, in the film's narration hand (Reenie Beanie, one line at the top, centred on a phone,
 *  from the left on a wide screen). With the welcome's own label (Cat's L2, Dec 8) it starts where the page wrote it,
 *  small and in dark pencil on the form, and rises to the narration's place, growing and turning blush; without one it
 *  writes itself on there, letter by letter. Gone as the form lands. */
export function paintWallTitle(g: CanvasRenderingContext2D, vw: number, t: number, px: number, wide: boolean, label?: LabelPose) {
  const O = WALL_OPENING;
  const text = OPENING_TITLE.text;
  const out = ramp((t - O.titleOut) / O.titleOutS);
  if (out >= 1) return;
  g.save();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  // Where the narration's line sits: its middle, at its full size.
  g.font = `${px}px 'Reenie Beanie', cursive`;
  const wEnd = g.measureText(text).width;
  // On a phone a little lower than before, where a one-line narration sits (Cat, Dec 8: How it works "doesn't have to go
  // sooo high").
  // On a computer the narration is written on the wall right of the form (where the editor's 'beside' line sits
  // in the opening's pixels), so it rises there, clear of the form, not onto its top edge (Dec 11).
  const end = { x: wide ? 793 + wEnd / 2 : vw / 2, y: wide ? 381 : 112 - px * 0.3 };
  g.globalAlpha = 1 - out;
  if (label) {
    const k = smoother((t - O.labelAt) / O.labelS);
    // It floats up off the calico to the narration's line, at the narration's size, turning blush (Cat, Dec 11: "Revert
    // to how it works floating up to the narration line and size above"; reverses Dec 10's "no travel").
    const size = label.size + (px - label.size) * k;
    g.font = `${size}px 'Reenie Beanie', cursive`;
    // Dark pencil to blush as it lifts off the calico onto the wall; the hairline of shade comes with the wall.
    const mix = (a: number, b: number) => Math.round(a + (b - a) * k);
    g.fillStyle = `rgb(${mix(59, 242)},${mix(52, 194)},${mix(44, 184)})`;
    g.shadowColor = `rgba(0,0,0,${0.55 * k})`;
    g.shadowBlur = 2;
    g.shadowOffsetY = 1;
    g.fillText(text, label.x + (end.x - label.x) * k, label.y + (end.y - label.y) * k);
    g.restore();
    return;
  }
  const shown = (t - O.titleAt) / O.perLetter;
  if (shown <= 0) {
    g.restore();
    return;
  }
  g.textAlign = 'left';
  const x0 = end.x - wEnd / 2;
  // A soft mask that runs left to right with the letters, a letter wide, so each one comes on as if written.
  const edge = x0 + (wEnd * Math.min(shown, text.length + 1)) / text.length;
  const soft = wEnd / text.length;
  const m = g.createLinearGradient(edge - soft, 0, edge, 0);
  m.addColorStop(0, 'rgba(242,194,184,1)');
  m.addColorStop(1, 'rgba(242,194,184,0)');
  // A hairline of shade hugging the letters, so they read on the wall as the app's wall words do.
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = 2;
  g.shadowOffsetY = 1;
  g.fillStyle = m;
  g.fillText(text, x0, end.y);
  g.restore();
}

/** The film's opening on the wall (the player and the film's editor): where the welcome take's page draws its form, and where the waist
 *  page the film opens on draws it, in the take's page pixels, as the app drew them in release FL (measured from the
 *  app's own form, ContourForm's formAnchor, with the take's header left out as record-tour-shots.mjs does). Re-measure
 *  if the welcome's or the measuring pages' layout changes. */
/** How it works at the narration's size: on a computer the bigger narration (Cat, Dec 15: "make how it works text bigger to match"). */
export const TITLE_PX = { tall: 60, wide: 135 } as const;
export const WALL_POSES: Record<'tall' | 'wide', { from: FormPose; to: FormPose; label: LabelPose }> = {
  tall: {
    from: { S: 176.8, x: 216, y: 340.45, box: { x: 16, y: 96.05, w: 400, h: 395.89 }, fade: 0.3 },
    // The whole form, neck to hip, a little closer than the welcome's, never cut across (Cat, Dec 10: "the form shouldn't
    // get chopped like this, it should just come closer, smoothly"); its box opens past the screen, fading out below the hip.
    to: { S: 212.16, x: 216, y: 490.6, box: { x: -24, y: 197, w: 480, h: 475.07 }, fade: 0.3 }, // down 24 again so the two-line "Every pattern is drafted to fit you." sits just above it (Cat, Dec 15 12:15 pm)
    // The welcome's handwritten How it works (Cat's L2), which rises from here into the film's words.
    label: { x: 216, y: 169.81, size: 34 },
  },
  wide: {
    from: { S: 286.54, x: 468.41, y: 508.25, box: { x: 257.72, y: 112.83, w: 421.19, h: 643.17 }, fade: 0.22 },
    to: { S: 329.52, x: 468.41, y: 534.7, box: { x: 226.12, y: 80, w: 484.37, h: 739.6 }, fade: 0.22 },
    label: { x: 468.31, y: 248.77, size: 44 },
  },
};
