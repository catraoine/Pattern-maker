// The linen cover of the All round dress form (Cat's pick 1C, Dec 25): the museum linen of the stand form
// (ContourForm's linenWeave, Dec 25), with the black tape a real form has down its centre front and back and round its
// bust and waist. Drawn once on a canvas and kept: every All round view shares it.
import * as THREE from 'three';

/** The form's cover and its tape, as the stand form's: the cloth, the darker and lighter threads of the weave, the tape. */
export const LINEN = 0xe7e2d7;
const THREAD_DARK = [70, 64, 54], THREAD_LIGHT = [255, 253, 248], TAPE = '#4a4237';
// Round the form (2048 across) and from the neck to below the hip (1024 down): a thread is under a millimetre, too fine
// to see as a grid at the view's size, so the weave reads as a soft grain and only shows as threads up close.
const W = 2048, H = 1024;

let made: THREE.CanvasTexture | null = null;

/** The cover, laid round the form from the centre back (u 0 and 1) through the centre front (u 0.5), and down from the
 *  neck (v 0); waistV and bustV are where the tape rings go. */
export function linenTexture(waistV: number, bustV: number): THREE.CanvasTexture {
  if (made) return made;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) throw new Error('no 2d canvas for the form');
  const img = g.createImageData(W, H), d = img.data;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = [(LINEN >> 16) & 255, (LINEN >> 8) & 255, LINEN & 255];
  // Each warp and weft thread its own weight, kept small beside the grain of each crossing: with more weight in the
  // threads the rows and columns lined up into graph paper (tried Dec 25).
  const row = Array.from({ length: H }, () => rnd() - 0.5), col = Array.from({ length: W }, () => rnd() - 0.5);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // over-under: at each crossing either the warp or the weft is on top
      const v = ((x + y) % 2 ? row[y] : col[x]) * 0.25 + (rnd() - 0.5) * 0.6, k = (y * W + x) * 4, a = Math.abs(v) * 0.3, c = v < 0 ? THREAD_DARK : THREAD_LIGHT;
      for (let i = 0; i < 3; i++) d[k + i] = base[i] * (1 - a) + c[i] * a;
      d[k + 3] = 255;
    }
  // Slubs, the short thick runs that make linen linen and not calico: mostly along the weft, a few along the warp.
  for (let n = 0; n < 5000; n++) {
    const across = rnd() < 0.8, len = 25 + rnd() * 110, th = 1 + Math.floor(rnd() * 2.2), dl = (rnd() - 0.45) * 0.09;
    const x0 = Math.floor(rnd() * W), y0 = Math.floor(rnd() * H);
    for (let t = 0; t < len; t++) {
      const f = 1 + dl * Math.sin((t / len) * Math.PI);
      for (let w = 0; w < th; w++) {
        const x = (across ? x0 + t : x0 + w) % W, y = (across ? y0 + w : y0 + t) % H, k = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) d[k + c] = Math.min(255, d[k + c] * f);
      }
    }
  }
  g.putImageData(img, 0, 0);
  // The tape: centre front and back from below the neck (a form's neck is bare), and round the bust and the waist.
  g.fillStyle = TAPE;
  for (const u of [0, 0.5, 1]) g.fillRect(u * W - 3, H * 0.09, 6, H);
  for (const v of [waistV, bustV]) g.fillRect(0, v * H - 1.5, W, 3);
  made = new THREE.CanvasTexture(cv);
  made.colorSpace = THREE.SRGBColorSpace;
  // The body's rows run down from the neck, and the canvas's from its top: not flipped, the tape rings sit where they are drawn.
  made.flipY = false;
  made.anisotropy = 8;
  return made;
}
