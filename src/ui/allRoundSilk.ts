// The grain of a silk in All round, close up: the How it works ending's ivory silk gown read as smooth plastic when the
// view was brought in to show its making (Cat, Dec 28: "really seeing all the construction and perfection"). A silk's
// own threads are far too fine to draw, so what shows is what the eye sees of a silk up close: the faint lines of the
// weft across the cloth, and here and there a slub, a thicker run of thread that catches the light a little differently.
// Drawn once on a canvas, kept, and laid as the cloth's relief and the colour of its sheen.
import * as THREE from 'three';

/** How many cm of cloth one tile of the grain covers, and its size in pixels. */
const SILK_TILE_CM = 4;
const S = 512;

let made: THREE.CanvasTexture | null = null;

/** The silk's grain: mid grey, the weft lines and slubs lighter (raised). Tiled across the cloth; its uv is in cm. */
export function silkGrain(): THREE.CanvasTexture {
  if (made) return made;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d');
  if (!g) throw new Error('no 2d canvas for the silk');
  const img = g.createImageData(S, S), d = img.data;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const v = new Float32Array(S * S);
  // The weft: a line every few pixels (a third of a mm or so), each its own weight, so they read as a soft cross grain
  // and not as ruling.
  for (let y = 0; y < S; y++) {
    const w = (rnd() - 0.5) * 0.5 + (y % 3 === 0 ? 0.35 : 0);
    for (let x = 0; x < S; x++) v[y * S + x] = w + (rnd() - 0.5) * 0.25;
  }
  // The slubs: short thicker runs along the weft, fading in and out along their length. (Wrapped at the tile's edges so
  // the tiles meet without a seam.)
  for (let n = 0; n < 45; n++) {
    const len = 120 + rnd() * 380, th = 1.5 + rnd() * 2, x0 = rnd() * S, y0 = rnd() * S, h = 0.3 + rnd() * 0.4;
    for (let t = 0; t < len; t++) {
      const f = Math.sin((t / len) * Math.PI) * h;
      for (let k = -Math.ceil(th); k <= Math.ceil(th); k++) {
        const a = Math.max(0, 1 - Math.abs(k) / th);
        const x = Math.floor(x0 + t) % S, y = ((Math.floor(y0 + k) % S) + S) % S;
        v[y * S + x] += f * a;
      }
    }
  }
  for (let i = 0; i < S * S; i++) {
    const c = Math.max(0, Math.min(255, 128 + v[i] * 40));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = c;
    d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  made = new THREE.CanvasTexture(cv);
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.repeat.set(1 / SILK_TILE_CM, 1 / SILK_TILE_CM);
  made.anisotropy = 8;
  return made;
}
