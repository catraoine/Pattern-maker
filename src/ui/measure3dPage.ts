// The recording page for the 3D measuring clips (measure3d.html): the recorder sets each frame through window.__frame.
import '@fontsource/instrument-sans/500.css';
import type { DrawnLook, Eyes, Hair, HeadData } from './measure3dDrawn';
import { createMeasureScene, shotFor, type Finish, type Lift, type MeasureFrame } from './measure3d';

const q = new URLSearchParams(location.search);
const id = q.get('id') ?? 'waist';
const shot = shotFor(id) ?? { path: [] };
const canvas = document.getElementById('c') as HTMLCanvasElement;
const w = Number(q.get('w') ?? 720);
const h = Number(q.get('h') ?? 1280);
canvas.style.width = `${w}px`;
canvas.style.height = `${h}px`;
const pose = q.get('pose');
const wholeName = q.get('whole');
const whole = wholeName ? await (await fetch(`/measure-limbs/body-${wholeName}.json`)).json() : undefined;
const limbs = pose ? await (await fetch(`/measure-limbs/limbs-${pose}.json`)).json() : undefined;
// The drawn look: ?drawn=1 with the head's choices (hair, eyes, paint, head size, line weight, shade).
// Five faces to choose from (?fc=1..5), each a set of the face's own numbers; any one can still be set by name.
const FACES: Record<string, Record<string, string | number>> = {
  1: { eye: 1, jaw: 0.06, iris: 0.46, pupil: 0.17, light: 0, lashes: 0, lips: 1, brow: 0.4 },
  2: { eye: 1.14, jaw: 0.1, iris: 0.5, pupil: 0.19, light: 0.06, lashes: 3, lips: 1.15, brow: 0.5 },
  3: { eye: 1.08, jaw: 0.08, iris: 0, pupil: 0.36, light: 0.09, lashes: 2, lips: 1.1, brow: 0.5 },
  4: { eyes: 'lowered', eye: 1, jaw: 0.08, iris: 0, pupil: 0, light: 0, lashes: 3, lips: 1.12, brow: 0.45 },
  5: { eye: 1.08, jaw: 0.2, iris: 0.48, pupil: 0.18, light: 0.055, lashes: 1, lips: 1.22, brow: 0.45 },
};
const face = FACES[q.get('fc') ?? '1'] ?? FACES[1];
const fnum = (k: string) => Number(q.get(k) ?? face[k]);
const drawn: DrawnLook | undefined = q.get('drawn') === '1'
  ? {
      head: (await (await fetch('/measure-limbs/head.json')).json()) as HeadData,
      calico: q.get('calico') ?? '#efe6d2', tone: q.get('tone') ?? '#d9c8a8', ink: q.get('ink') ?? '#2b2418',
      hair: (q.get('hair') ?? 'bun') as Hair, eyes: (q.get('eyes') ?? face.eyes ?? 'ink') as Eyes, paint: q.get('paint') !== '0',
      headScale: Number(q.get('head') ?? 1.05), line: Number(q.get('line') ?? 1.5), shade: Number(q.get('shading') ?? 1), jaw: fnum('jaw'), eye: fnum('eye'), iris: fnum('iris'), pupil: fnum('pupil'), light: fnum('light'), lashes: fnum('lashes'), lips: fnum('lips'), brow: fnum('brow'), ears: Number(q.get('ears') ?? 0.55), seams: q.get('seams') !== '0', lines: q.get('fill') !== '1', lip: q.get('lip') ?? '#cdb596',
    }
  : undefined;
const scene = createMeasureScene(canvas, shot, (q.get('look') ?? 'none') as Lift, q.get('limbs') !== '0', (q.get('finish') ?? 'satin') as Finish, limbs, q.get('tape') === 'dark', q.get('shade') ?? undefined, q.get('face') ? { face: q.get('face')!, ink: q.get('ink') ?? '#2b2418' } : undefined, q.get('shadow') === '1', whole, Number(q.get('tw') ?? 1.6), id, q.get('knot') === 'front', drawn);
// The clip's spoken-style directions, written over the foot of the frame (Cat, Nov 11: key directions in text).
const caption = document.createElement('div');
// On a band of the chalk itself, so the words never sit over the dark form; the band stays put, only the words fade.
const band = document.createElement('div');
band.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${Math.round(h * 0.17)}px;background:linear-gradient(to bottom,rgba(220,213,199,0),#dcd5c7 28%)`;
caption.style.cssText = `position:absolute;left:0;right:0;bottom:${Math.round(h * 0.045)}px;padding:0 ${Math.round(w * 0.08)}px;text-align:center;font:500 ${Math.round(w * 0.047)}px/1.3 'Instrument Sans',sans-serif;color:#2b2418;opacity:0`;
if (drawn && q.get('bg') === 'chalk') {
  // On flat chalk (Dec 15: the How to do it card is chalk in the light look, and the clip sits in it seamlessly): the
  // words in ink with a close chalk halo, so they still read where they lie over the calico body in a close view.
  document.documentElement.style.background = 'none';
  document.body.style.background = '#e9e4da';
  document.body.style.cssText += `;width:${w}px;height:${h}px;position:relative;overflow:hidden`;
  band.style.display = 'none';
  const halo = Math.max(2, Math.round(w * 0.004));
  caption.style.textShadow = Array.from({ length: 8 }, () => `0 0 ${halo}px #e9e4da`).join(',');
} else if (drawn) {
  // Over the wall, untouched: the words in cream with a hairline of shadow, and no chalk band.
  document.documentElement.style.background = 'none';
  document.body.style.background = `#5f5f5f url(/wall/cement-${w > h ? 'wide' : 'tall'}.jpg) center/cover`;
  document.body.style.cssText += `;width:${w}px;height:${h}px;position:relative;overflow:hidden`;
  band.style.display = 'none';
  caption.style.color = '#f2ece0';
  // A close halo of ink round each letter: in a close view the words lie over the calico body, where cream alone is lost.
  const halo = Math.max(2, Math.round(w * 0.004));
  caption.style.textShadow = Array.from({ length: 8 }, () => `0 0 ${halo}px #2b2418`).join(',');
}
document.body.append(band, caption);
await document.fonts.load(`500 20px 'Instrument Sans'`);
const win = window as unknown as { __frame: (f: MeasureFrame, text?: string, show?: number) => void; __cm: number; __view: unknown; __ready: boolean };
win.__frame = (f, text = '', show = 0) => {
  scene.render(f, w, h);
  caption.textContent = text;
  caption.style.opacity = String(show);
};
win.__cm = scene.total;
win.__view = scene.view;
win.__ready = true;
