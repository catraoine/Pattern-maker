import { useEffect, useRef, useState } from 'react';
import { paintWelcomeForm, welcomeCut, welcomeForm } from './ContourForm';
import { paintPaper, rowsOf, type Stage } from './paperToForm';
import type { FormKind } from '../measurements';
import { CALICO_FORM, GLOW as PALE, INK, WALL_INK } from './palette';

// The loading screen shown when the app opens, one thing at a time (Cat's M1, 2026-10-18): MAISON TRACÉ
// appears and rises into the header, then a pen drafts a pattern piece on the wall. When the app opens on the
// welcome screen the pen drafts half a front, the paper fills with calico and becomes the welcome's dress form,
// exactly where it sits (Cat's A, Opens on the fold, Dec 6; paperToForm.ts), and the welcome takes over with
// nothing changing on screen. A tap or key skips it.

const NAME_IN = 400; // the name has faded in
const RISE: [number, number] = [700, 1300]; // the name rises into the header
const PEN: [number, number] = [1400, 3200]; // the pen drafts the block
const DRAW = 3200; // the drawing is complete by here
const HOLD = 3500; // then the whole screen fades away
const FADE = 400;
// On the welcome the pen drafts sooner, and the paper then opens on its fold, closes its darts and takes the body, all
// at 0.6 of the first pace, so Join can be tapped about 4s in, not 8 (house cold read, Dec 28; Cat's 3A, Dec 29).
const PAPER_PEN: [number, number] = [660, 1620];
const PAPER_FILL: [number, number] = [1620, 1830];
const OPEN: [number, number] = [1890, 2370];
const DART: [number, number] = [2340, 2580];
const BODY: [number, number] = [2550, 3150];
const ASPECT = 0.58; // the block's width to its height

// On Cat's cement wall (Dec 5) the line is the calico's light colour, the same as the calico form it hands over to:
// champagne was too low against the mid grey.
const LINE = WALL_INK;
const BRIGHT = PALE;
const STAMP_GOLD = '#cfb98e';
const TEXT = INK;
const GLOW = 'rgba(246,226,182,.9)';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Pt = [number, number];

const line = (a: Pt, b: Pt, n: number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);

const quad = (a: Pt, c: Pt, b: Pt, n: number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, v = 1 - u;
    return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]];
  });

/**
 * A front bodice block in a unit box, as one closed pen stroke: neck, shoulder, armhole, side seam, waist dart,
 * centre front. Cat's L1 Slim Dart (2026-10-21): taller than wide like a real front bodice, with the dart at its
 * true size so the waist no longer splits into two legs.
 */
export const BODICE: Pt[] = [
  quad([0, 0.17], [0.22, 0.165], [0.27, 0], 30),
  line([0.27, 0], [0.82, 0.075], 30),
  quad([0.82, 0.075], [0.71, 0.37], [0.98, 0.42], 40),
  line([0.98, 0.42], [0.92, 1], 34),
  line([0.92, 1], [0.56, 1], 18),
  line([0.56, 1], [0.5, 0.7], 16),
  line([0.5, 0.7], [0.44, 1], 16),
  line([0.44, 1], [0, 1], 22),
  line([0, 1], [0, 0.17], 34),
].reduce<Pt[]>((all, part) => all.concat(all.length ? part.slice(1) : part), []);

/** Where the welcome's form is, and which form it draws, so the paper can land on it. `cut` is where the welcome's frame crops the form from below, when it does (a phone). */
/** `cut` is where the welcome's frame crops its picture; `seen`, without a cut, is the height in view the form is sized
 *  to where it shows below the frame too (the waitlist on a phone, held at its size with the words up). */
type FormBox = { x: number; y: number; w: number; h: number; kind?: FormKind; cut?: number; seen?: number };
const seenIn = (box: FormBox) => (box.cut ? box.cut - box.y : box.seen);

function polyTo(g: CanvasRenderingContext2D, pts: Pt[], frac: number): Pt {
  const n = Math.floor((pts.length - 1) * clamp(frac, 0, 1));
  if (n < 1) return pts[0];
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
  return pts[n];
}

function pen(g: CanvasRenderingContext2D, p: Pt, r: number) {
  g.save();
  g.globalAlpha = 1;
  g.fillStyle = BRIGHT;
  g.shadowColor = GLOW;
  g.shadowBlur = 12;
  g.beginPath();
  g.arc(p[0], p[1], r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Where the header's name sits, so the name can rise into it. */
type Word = { text: string; x: number; y: number; w: number; h: number };
type NameSpot = { x: number; y: number; w: number; h: number; font: string; tracking: string; words?: Word[] };

function findName(): NameSpot | null {
  const el = document.querySelector<HTMLElement>('.topbar .brand span');
  const r = el?.getBoundingClientRect();
  if (!el || !r || !r.width) return null;
  const cs = getComputedStyle(el);
  // The welcome's stamp stacks MAISON over TRACÉ (Cat's S1, Dec 5): the name rises as two lines, each to its own word.
  const stacked = [...el.querySelectorAll<HTMLElement>('.stamp-word')];
  if (stacked.length) {
    const ws = getComputedStyle(stacked[0]);
    const words = stacked.map((s) => {
      const b = s.getBoundingClientRect();
      return { text: (s.textContent ?? '').toUpperCase(), x: b.left, y: b.top, w: b.width, h: b.height };
    });
    return { x: r.left, y: r.top, w: r.width, h: r.height, font: `${ws.fontWeight} ${ws.fontSize} ${ws.fontFamily}`, tracking: ws.letterSpacing, words };
  }
  return { x: r.left, y: r.top, w: r.width, h: r.height, font: `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, tracking: cs.letterSpacing };
}

let ROWS_OF: ReturnType<typeof rowsOf> | undefined;
let formLayer: HTMLCanvasElement | undefined;

/** The opening on the welcome: the pen drafts the paper piece, and the paper becomes the form (paperToForm.ts). */
function drawPaper(g: CanvasRenderingContext2D, w: number, h: number, t: number, box0: FormBox) {
  const box = centred(box0, w);
  const f = welcomeForm(box.w, box.h, box.kind, !box.cut && !box.seen, seenIn(box));
  const body = { S: f.S, cx: box.x + f.cx, Y: (y: number) => box.y + f.Y(y), side: f.side };
  const lw = Math.max(1.1, f.lw * 0.95);
  const bh = Math.min(f.S * 1.5, (w * 0.4) / ASPECT), bw = bh * ASPECT;
  // A little below where the form's own top half will be, so the piece sits in the middle of the wall while it is drafted.
  const y0 = body.Y(0.1) - bh + f.S * 0.35;
  const open = seg(t, OPEN[0], OPEN[1]);
  // The folded piece is drafted in the middle of the wall; as it opens, its fold slides to the centre line.
  const paper = { hx: w / 2 - bw * 0.49 * (1 - inOut(open)), y0, bw, bh };
  const b = seg(t, BODY[0], BODY[1]);
  g.save();
  if (b > 0) {
    // The welcome's picture starts at the form's shoulders. The crop comes down to that line early in the turn, before
    // the paper's neck rises, so no neck stands up above the form only to be cut off as the welcome takes over.
    const from = Math.min(box.y, y0 - lw * 3);
    g.beginPath();
    g.rect(0, from + (box.y - from) * inOut(clamp(b / 0.3, 0, 1)), w, h);
    g.clip();
  }
  g.lineWidth = lw;
  if (t < PAPER_PEN[1]) {
    const pts: Pt[] = BODICE.map(([x, y]) => [paper.hx + x * bw, y0 + y * bh]);
    const k = inOut(seg(t, PAPER_PEN[0], PAPER_PEN[1]));
    const tip = polyTo(g, pts, k);
    if (k > 0 && k < 1) pen(g, tip, lw * 1.6);
  } else {
    ROWS_OF ??= rowsOf(BODICE);
    const fill = seg(t, PAPER_FILL[0], PAPER_FILL[1]);
    // The welcome's own form is laid over the paper as the two become one shape, and the last frame is the form alone,
    // so the hand-over changes nothing.
    const q = seg(b, 0.72, 1);
    const st: Stage = { open, dart: seg(t, DART[0], DART[1]), body: b, fill, ink: fill, over: q, marks: fill * (1 - seg(t, OPEN[0] - 150, OPEN[0] + 100)) };
    if (q < 1) paintPaper(g, ROWS_OF, paper, body, st, lw);
    if (b > 0) {
      // The welcome's form stands cut at the thighs (Cat's 1I, Dec 17), so as the hips draw down the paper ends on the
      // same clean edge as the form laid over it (cleared before that form is drawn, so its round edge stays), rather
      // than fading into the wall (a fading hem read as a pale smear).
      const cut = box.y + welcomeCut(box.w, box.h, !box.cut && !box.seen, seenIn(box));
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.fillRect(0, cut, w, h - cut);
      g.globalCompositeOperation = 'source-over';
    }
    if (q > 0) {
      const dpr = g.getTransform().a;
      formLayer ??= document.createElement('canvas');
      const lwid = Math.round(box.w * dpr), lhei = Math.round(box.h * dpr);
      if (lwid && lhei) {
        if (formLayer.width !== lwid || formLayer.height !== lhei) { formLayer.width = lwid; formLayer.height = lhei; }
        const l = formLayer.getContext('2d');
        if (l) {
          l.setTransform(1, 0, 0, 1, 0, 0);
          l.clearRect(0, 0, lwid, lhei);
          l.setTransform(dpr, 0, 0, dpr, 0, 0);
          l.lineCap = 'round';
          l.lineJoin = 'round';
          paintWelcomeForm(l, box.w, box.h, box.kind, !box.cut && !box.seen, seenIn(box));
          g.globalAlpha = q;
          g.drawImage(formLayer, box.x, box.y, box.w, box.h);
          g.globalAlpha = 1;
          // On a phone the welcome's frame crops its picture above the words (box.cut): the form ends there too, so
          // nothing shows under the frame's edge that the welcome then cuts off.
          if (box.cut) g.clearRect(0, box.cut, w, h - box.cut);
        }
      }
    }
  }
  g.restore();
}

function draw(g: CanvasRenderingContext2D, w: number, h: number, t: number, box: FormBox | null, spot: NameSpot | null) {
  g.globalAlpha = 1;
  // The canvas is left clear: the wall behind it is the .loading box's own background.
  g.clearRect(0, 0, w, h);
  g.strokeStyle = LINE;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  if (box) {
    drawPaper(g, w, h, t, box);
    drawName(g, w, h, t, spot);
    return;
  }
  // Opening anywhere else: the block is drafted and filled, and the screen fades.
  const bw = Math.min(w * 0.7, h * 0.62 * ASPECT), bh = bw / ASPECT;
  const x0 = (w - bw) / 2, y0 = (h - bh) / 2 + 20;
  const lw = Math.max(1, bw / 200);
  const bodice: Pt[] = BODICE.map(([x, y]) => [x0 + x * bw, y0 + y * bh]);
  // Once the pen has closed the block, it fills with calico (colour list place 14, Cat's B).
  const cloth = seg(t, PEN[1] - 150, PEN[1] + 250);
  if (cloth > 0) {
    g.globalAlpha = cloth;
    g.fillStyle = CALICO_FORM.ground;
    g.beginPath();
    bodice.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }
  g.lineWidth = lw;
  // The block, drawn in one stroke
  const f = inOut(seg(t, PEN[0], PEN[1]));
  const tip = polyTo(g, bodice, f);
  if (f > 0 && f < 1) pen(g, tip, lw * 1.6);

  drawName(g, w, h, t, spot);
}

function drawName(g: CanvasRenderingContext2D, w: number, h: number, t: number, spot: NameSpot | null) {
  // The name: it appears in the middle, then rises to its place in the header
  const r = inOut(seg(t, RISE[0], RISE[1]));
  const to = spot ? { x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 } : { x: w / 2, y: 40 };
  g.save();
  g.globalAlpha = seg(t, 0, NAME_IN);
  // Gold where it lands on the snakeskin stamp, so the hand-over doesn't change colour.
  g.fillStyle = spot?.words ? STAMP_GOLD : spot ? LINE : TEXT;
  g.font = spot?.font ?? "500 12px 'Chakra Petch', sans-serif";
  try {
    (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = spot?.tracking ?? '4px';
  } catch {
    // Older browsers draw the name without tracking.
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const k = 1.5 - 0.5 * r;
  if (spot?.words) {
    // Each word from its place in the stack, centred on the screen, to its place in the stamp. The letter spacing
    // trails after the last letter, so each word is centred on its letters alone.
    const lead = (spot.words[1]?.y ?? spot.words[0].y) - spot.words[0].y;
    spot.words.forEach((word, i) => {
      const fromY = h * 0.45 + (i - (spot.words!.length - 1) / 2) * lead * 1.5;
      const at = { x: word.x + word.w / 2, y: word.y + word.h / 2 };
      g.save();
      g.translate(w / 2 + (at.x - w / 2) * r, fromY + (at.y - fromY) * r);
      g.scale(k, k);
      g.fillText(word.text, 0, 0);
      g.restore();
    });
  } else {
    const x = w / 2 + (to.x - w / 2) * r, y = h * 0.45 + (to.y - h * 0.45) * r;
    g.translate(x, y);
    g.scale(k, k);
    g.fillText('MAISON TRACÉ', 0, 0);
  }
  g.restore();
}

/** The form's box moved to the middle of the window, where the welcome's form starts before it slides to its place. */
const centred = (box: FormBox, w: number): FormBox => ({ ...box, x: w / 2 - box.w / 2 });

interface Props {
  onDone: () => void;
  /** Where the welcome's form is, when the app is opening on the welcome screen. */
  findForm?: () => FormBox | null;
  /** Called as the loading screen starts to leave: true if the paper became the form. */
  onHandoff?: (drawn: boolean) => void;
}

export function LoadingScreen({ onDone, findForm, onHandoff }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  const handoff = useRef(onHandoff);
  handoff.current = onHandoff;
  const find = useRef(findForm);
  find.current = findForm;

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let start = 0;
    let frame = 0;
    let started = false;
    let size = { w: 0, h: 0 };
    let box: FormBox | null = null;
    let spot: NameSpot | null = null;
    let end = DRAW;
    const timers: number[] = [];

    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size = { w: r.width, h: r.height };
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const paint = (t: number) => {
      // Find the form again as the paper opens, in case the screen has changed size
      if (box && t >= OPEN[0]) box = find.current?.() ?? box;
      draw(g, size.w, size.h, t, box, spot);
    };
    let handed = false;
    const handOver = (drawn: boolean) => {
      if (!handed) {
        handed = true;
        handoff.current?.(drawn);
      }
      // The welcome paints its form on its next frame. When the paper has become that form, this screen starts to
      // fade only once it is there underneath, so the form doesn't dip towards the wall for a frame between the two.
      if (drawn) frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => setLeaving(true))));
      else setLeaving(true);
    };
    const leave = (after: number, drawn: boolean) => {
      timers.push(window.setTimeout(() => handOver(drawn), after));
      timers.push(window.setTimeout(() => done.current(), after + FADE));
    };
    const tick = (now: number) => {
      if (!start) start = now;
      const t = now - start;
      paint(Math.min(t, end));
      if (t < end) frame = requestAnimationFrame(tick);
    };

    fit();
    const ro = new ResizeObserver(() => {
      fit();
      if (still || (start && performance.now() - start >= end)) paint(end);
    });
    ro.observe(canvas);

    const go = () => {
      if (started) return;
      started = true;
      if (still) {
        spot = findName();
        paint(DRAW);
        leave(1200, false);
        return;
      }
      box = find.current?.() ?? null;
      spot = findName();
      if (box) end = BODY[1];
      frame = requestAnimationFrame(tick);
      leave(box ? end : HOLD, !!box);
    };
    // Wait briefly for the name's font so it isn't drawn in a fallback face.
    if (document.fonts?.ready) document.fonts.ready.then(go, go);
    timers.push(window.setTimeout(go, 600));

    const skip = () => {
      timers.forEach(clearTimeout);
      handOver(false);
      timers.push(window.setTimeout(() => done.current(), FADE));
    };
    canvas.addEventListener('click', skip);
    window.addEventListener('keydown', skip);

    return () => {
      started = true;
      // The layer the form was painted on is only for the opening: let it go.
      formLayer = undefined;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      ro.disconnect();
      canvas.removeEventListener('click', skip);
      window.removeEventListener('keydown', skip);
    };
  }, []);

  return (
    <div className={leaving ? 'loading leaving' : 'loading'} role="status" aria-label="Loading Maison Tracé">
      <canvas ref={ref} aria-hidden="true" />
    </div>
  );
}
