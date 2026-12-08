// A trim band in All round (trimBands.ts): laid over a sleeve's sewn cloth as a second, thin layer that follows it
// exactly. Each point of the sleeve keeps where it lay on the flat pattern piece (its uv, in cm), so the band sits at
// its true height above the sleeve's hem, round the whole sleeve, however the cloth has settled.
import * as THREE from 'three';
import { type TrimBand, bandDepth, hemLine } from '../engine/trimBands';
import { BAND_REPEAT } from './bandTile';

/**
 * The band's layer for one sewn sleeve: its faces that reach the band, with their own uv along the band (in repeats)
 * and up it (0 at its lower edge to 1 at its upper). `uv` is the panel's flat piece, x then -y for each point. None
 * when no face reaches the band (a band placed higher than the sleeve is long).
 */
export function sleeveBandGeometry(g: THREE.BufferGeometry, uv: ArrayLike<number>, band: TrimBand, repeat = BAND_REPEAT): THREE.BufferGeometry | undefined {
  const n = uv.length / 2;
  const flat = Array.from({ length: n }, (_, i) => ({ x: uv[i * 2], y: -uv[i * 2 + 1] }));
  const hem = hemLine(flat);
  const depth = bandDepth(band.kind);
  const bu = new Float32Array(n * 2);
  const t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const up = hem(flat[i].x) - flat[i].y;
    t[i] = (up - band.above) / depth;
    bu[i * 2] = flat[i].x / repeat;
    bu[i * 2 + 1] = t[i];
  }
  const idx = g.getIndex();
  if (!idx) return undefined;
  const keep: number[] = [];
  const a = idx.array;
  for (let k = 0; k < a.length; k += 3) {
    const lo = Math.min(t[a[k]], t[a[k + 1]], t[a[k + 2]]);
    const hi = Math.max(t[a[k]], t[a[k + 1]], t[a[k + 2]]);
    if (hi >= 0 && lo <= 1) keep.push(a[k], a[k + 1], a[k + 2]);
  }
  if (!keep.length) return undefined;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.getAttribute('position'));
  out.setAttribute('normal', g.getAttribute('normal'));
  if (g.getAttribute('shade')) out.setAttribute('shade', g.getAttribute('shade'));
  out.setAttribute('uv', new THREE.BufferAttribute(bu, 2));
  out.setIndex(keep);
  return out;
}

/** The band's picture as a texture: repeating along the band, clamped up it so nothing shows past its edges. */
export function bandTexture(tile: HTMLCanvasElement | string, maxAniso: number): THREE.Texture {
  const tex = typeof tile === 'string' ? new THREE.TextureLoader().load(tile) : new THREE.CanvasTexture(tile);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
