// The drawn look for the measuring clips (Cat, Dec 9: keep the real 3D body, but in the calico form's colour with ink
// lines, over the wall; then "more refined and with a face"). The same body and tapes as measure3d.ts, drawn flat in
// calico with one soft tone of shade, a head with a face, and an even ink line found from the picture itself (where
// the depth breaks, the surface creases, or one thing meets another), so every frame of a clip is a finished drawing.
import * as THREE from 'three';

/** The head as scripts/body-table/head.py writes it: in the form's units, `ring` being how much of each point is the
 *  neck's own (laid on the form's neck so head and body meet with no step). Each eye is its centre and radius. */
export interface HeadData { pos: number[]; idx: number[]; ring: number[]; eyes: [number, number, number, number][] }

export type Hair = 'none' | 'bun';
export type Eyes = 'statue' | 'ink' | 'lash';
export interface DrawnLook {
  head: HeadData;
  /** The calico, its tone of shade, and the ink. */
  calico: string;
  tone: string;
  ink: string;
  hair: Hair;
  eyes: Eyes;
  /** Brows and a tint on the lips, drawn on. */
  paint: boolean;
  /** The head's size beside the body's own (1 = as the body it came from). */
  headScale: number;
  /** The line's weight, in screen pixels at a 720-wide frame. */
  line: number;
  /** How much the jaw is drawn in toward the chin (0 = as the body it came from). */
  jaw: number;
  /** The calico form's seam lines drawn on the body. */
  seams: boolean;
  /** How far the ears stand out (1 = as the body it came from). */
  ears: number;
  /** The lips' tone. */
  lip: string;
  /** How much of the form is in shade: 0 none (flat calico), 1 a full tone down the side away from the light. */
  shade: number;
}

// Each thing drawn writes a number in the picture's alpha, so a line can be put wherever two different things meet
// (tape on body, hair on skin) though they lie at the same depth.
const ID = { body: 1, head: 0.97, hair: 0.8, tape: 0.68, eye: 0.56, iris: 0.44 };

const VERT = /* glsl */ `
  attribute vec3 nat;
  varying vec3 vN;
  varying vec3 vNat;
  varying vec2 vUv;
  void main() {
    vN = normalMatrix * normal;
    vNat = nat;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 calico;
  uniform vec3 tone;
  uniform vec3 ink;
  uniform float id;
  uniform float shadeAmt;
  uniform float isHead;
  uniform float hairKind;
  uniform vec4 headBox; // crown y, chin y, back z, front z of the head as it came (y runs down)
  uniform sampler2D paint;
  uniform float hasPaint;
  uniform vec4 paintBox; // x0, y0, width, height of the painted face, in the head's own units
  uniform sampler2D map;
  uniform float hasMap;
  uniform float plain;
  uniform float seams;
  varying vec3 vN;
  varying vec3 vNat;
  varying vec2 vUv;

  // Where the hair lies on the head: from a hairline high on the forehead, back over the ear and down to the nape.
  float hairAt(vec3 p) {
    float h = (p.y - headBox.x) / (headBox.y - headBox.x); // 0 crown, 1 chin
    float d = (p.z - headBox.z) / (headBox.w - headBox.z); // 0 back, 1 front
    float side = abs(p.x);
    // The hairline's height at each depth: low at the nape, over the ear, up to the forehead, with a soft peak at
    // the centre front and the temples drawn back a little.
    float line = mix(0.80, 0.47, smoothstep(0.05, 0.19, d));
    line = mix(line, 0.50, smoothstep(0.30, 0.37, d));
    line = mix(line, 0.43, smoothstep(0.39, 0.52, d));
    line = mix(line, 0.215, smoothstep(0.52, 0.9, d));
    // Rounded down toward the temples, as a hairline is.
    line += 0.03 * smoothstep(0.08, 0.26, side) * smoothstep(0.7, 0.95, d);
    return 1.0 - smoothstep(-0.004, 0.004, h - line);
  }

  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    // One soft tone of shade down the side away from the light (upper left, as the app's drawings are lit).
    float d = dot(n, normalize(vec3(-0.55, 0.45, 0.70))) * 0.5 + 0.5;
    float lit = mix(1.0, smoothstep(0.33, 0.47, d), shadeAmt);
    vec3 col = mix(tone, calico, lit);
    float a = id;
    if (seams > 0.5 && vNat.y > -1.47 && vNat.y < 1.02) {
      // The calico form's own seams, drawn on the body: centre front and back, and a panel line each side through
      // the fullest point of the bust, in to the waist and out again to the hip.
      float y = vNat.y;
      float panel = y < -0.58 ? mix(0.36, 0.40, smoothstep(-1.34, -0.58, y)) : y < 0.1 ? mix(0.40, 0.30, smoothstep(-0.58, 0.1, y)) : mix(0.30, 0.42, smoothstep(0.1, 0.9, y));
      float dx = min(abs(vNat.x), abs(abs(vNat.x) - panel));
      float wpx = fwidth(vNat.x) * 0.9;
      float seam = (1.0 - smoothstep(wpx * 0.5, wpx * 1.4, dx)) * step(abs(vNat.x), 0.6) * smoothstep(1.02, 0.94, y) * smoothstep(-1.47, -1.40, y);
      col = mix(col, ink, seam * 0.85);
    }
    if (hasMap > 0.5) col = texture2D(map, vUv).rgb;
    if (plain > 0.5) col = calico;
    if (isHead > 0.5) {
      if (hasPaint > 0.5 && vNat.z > headBox.z + (headBox.w - headBox.z) * 0.45) {
        vec2 uv = (vNat.xy - paintBox.xy) / paintBox.zw;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
          vec4 p = texture2D(paint, uv);
          col = mix(col, p.rgb, p.a);
        }
      }
      if (hairKind > 0.5) {
        float hr = hairAt(vNat);
        // The hair in ink, with a quiet lighter band where the light catches it.
        // Fine strands drawn back from the face, and a quiet lighter band where the light catches it.
        float ang = atan(vNat.x, vNat.z - mix(headBox.z, headBox.w, 0.45));
        float strand = smoothstep(0.82, 1.0, abs(sin(ang * 34.0 + vNat.y * 9.0))) * 0.5;
        vec3 hairCol = mix(ink, ink * 2.4 + 0.03, max(strand * 0.6, smoothstep(0.60, 0.82, d) * 0.5));
        col = mix(col, hairCol, hr);
        a = mix(a, ${ID.hair.toFixed(2)}, step(0.5, hr));
      }
    }
    gl_FragColor = vec4(col, a);
  }
`;

const EDGE = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tNormal;
  uniform sampler2D tDepth;
  uniform vec2 px;
  uniform vec3 ink;
  uniform float near;
  uniform float far;
  uniform float weight;
  varying vec2 vUv;
  float depthAt(vec2 uv) {
    float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
    return 2.0 * near * far / (far + near - z * (far - near));
  }
  vec3 toSrgb(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }
  void main() {
    vec4 c = texture2D(tColor, vUv);
    float z = depthAt(vUv);
    vec3 n = texture2D(tNormal, vUv).xyz * 2.0 - 1.0;
    float edge = 0.0;
    // The face is drawn with a finer pen than the body, so its features stay clear when the whole figure is small.
    float face = step(0.955, c.a) * (1.0 - step(0.985, c.a)) + step(0.3, c.a) * (1.0 - step(0.6, c.a));
    float w = weight * mix(1.0, 0.55, clamp(face, 0.0, 1.0));
    // Looked for a little further out for the outline than for the lines inside it, so the outline is the firmer.
    for (int i = 0; i < 4; i++) {
      vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, 1.0) : i == 2 ? vec2(0.7, 0.7) : vec2(0.7, -0.7);
      vec2 wide = o * px * w;
      vec2 fine = o * px * w * 0.6;
      float za = depthAt(vUv + wide), zb = depthAt(vUv - wide);
      // A break in depth, not a slope: the two sides do not average to the middle.
      edge = max(edge, smoothstep(0.035, 0.07, abs(za + zb - 2.0 * z) / z * 8.0));
      vec4 ca = texture2D(tColor, vUv + wide), cb = texture2D(tColor, vUv - wide);
      edge = max(edge, smoothstep(0.03, 0.06, max(abs(ca.a - c.a), abs(cb.a - c.a))) * step(0.01, max(c.a, max(ca.a, cb.a))));
      vec3 na = texture2D(tNormal, vUv + fine).xyz * 2.0 - 1.0, nb = texture2D(tNormal, vUv - fine).xyz * 2.0 - 1.0;
      float bend = max(1.0 - dot(n, na), 1.0 - dot(n, nb));
      // Creases are drawn on the head only (nose, lips, lids, ears): on the body they scratched at the underarm,
      // where the arm's skin folds against the side.
      edge = max(edge, smoothstep(0.35, 0.6, bend) * clamp(face, 0.0, 1.0) * 0.9);
    }
    float cover = step(0.01, c.a);
    vec3 col = mix(c.rgb, ink, edge);
    float alpha = max(cover, edge);
    gl_FragColor = vec4(toSrgb(col) * alpha, alpha);
  }
`;

/** The brows and lips, drawn once on a small sheet laid on the face from straight ahead. */
function facePaint(look: DrawnLook, eyes: HeadData['eyes']) {
  const W = 1024, H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // The sheet covers 0.6 of a form unit each way, the eyes on its level a third of the way down.
  const size = 0.6;
  const x0 = -size / 2, y0 = eyes[0][1] - size / 3;
  const X = (x: number) => ((x - x0) / size) * W, Y = (y: number) => ((y - y0) / size) * H;
  const ey = eyes[0][1], ex = Math.abs(eyes[0][0]);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = look.ink;
  g.fillStyle = look.ink;
  // A stroke through the points given, as wide at each as its third number: a pen line that swells and tapers.
  const pen = (pts: [number, number, number][], alpha = 1) => {
    const N = 48;
    const at = (t: number) => {
      const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i;
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cr = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (c2 - a) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (3 * b - a - 3 * c2 + d) * u * u * u);
      return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), Math.max(0, cr(p0[2], p1[2], p2[2], p3[2]))];
    };
    const up: [number, number][] = [], down: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const a = at(i / N), b = at(Math.min(1, i / N + 0.01)), a0 = at(Math.max(0, i / N - 0.01));
      const dx = b[0] - a0[0], dy = b[1] - a0[1], l = Math.hypot(dx, dy) || 1;
      up.push([a[0] - (dy / l) * a[2] / 2, a[1] + (dx / l) * a[2] / 2]);
      down.push([a[0] + (dy / l) * a[2] / 2, a[1] - (dx / l) * a[2] / 2]);
    }
    g.beginPath();
    for (const q of [...up, ...down.reverse()]) g.lineTo(X(q[0]), Y(q[1]));
    g.closePath();
    g.globalAlpha = alpha;
    g.fill();
    g.globalAlpha = 1;
  };
  for (const s of [-1, 1]) {
    // A brow: soft and fairly straight, fullest a third of the way out, tapering to nothing past the eye.
    pen([[s * (ex - 0.066), ey - 0.07, 0.006], [s * (ex - 0.04), ey - 0.078, 0.015], [s * (ex + 0.01), ey - 0.089, 0.013], [s * (ex + 0.055), ey - 0.088, 0.008], [s * (ex + 0.088), ey - 0.07, 0.001]], 0.78);
    // The upper lash line: firm along the lid, with a short flick past the outer corner.
    if (look.eyes !== 'statue') pen([[s * (ex - 0.052), ey + 0.004, 0.002], [s * (ex - 0.03), ey - 0.015, 0.007], [s * ex, ey - 0.0235, 0.011], [s * (ex + 0.034), ey - 0.014, 0.011], [s * (ex + 0.052), ey - 0.002, 0.008], [s * (ex + 0.068), ey - 0.012, 0.001]]);
  }
  // The lips, in a tone of the calico a little deeper than its shade.
  const my = ey + 0.277, mw = 0.094;
  g.fillStyle = look.lip;
  g.beginPath();
  g.moveTo(X(-mw), Y(my));
  g.bezierCurveTo(X(-mw * 0.55), Y(my - 0.012), X(-0.04), Y(my - 0.03), X(-0.022), Y(my - 0.027));
  g.quadraticCurveTo(X(-0.008), Y(my - 0.025), X(0), Y(my - 0.019));
  g.quadraticCurveTo(X(0.008), Y(my - 0.025), X(0.022), Y(my - 0.027));
  g.bezierCurveTo(X(0.04), Y(my - 0.03), X(mw * 0.55), Y(my - 0.012), X(mw), Y(my));
  g.bezierCurveTo(X(mw * 0.6), Y(my + 0.03), X(0.035), Y(my + 0.041), X(0), Y(my + 0.041));
  g.bezierCurveTo(X(-0.035), Y(my + 0.041), X(-mw * 0.6), Y(my + 0.03), X(-mw), Y(my));
  g.fill();
  return { tex: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, flipY: false }), box: new THREE.Vector4(x0, y0, size, size) };
}

export function drawnLook(renderer: THREE.WebGLRenderer, scene: THREE.Scene, turning: THREE.Group, bodies: THREE.Mesh[], look: DrawnLook, formR: (a: number, y: number) => number, neckY: number) {
  const col = (c: string) => new THREE.Color(c);
  const base = () => ({
    calico: { value: col(look.calico) }, tone: { value: col(look.tone) }, ink: { value: col(look.ink) }, id: { value: ID.body }, shadeAmt: { value: look.shade },
    isHead: { value: 0 }, seams: { value: 0 }, hairKind: { value: 0 }, headBox: { value: new THREE.Vector4() }, paint: { value: null as THREE.Texture | null }, hasPaint: { value: 0 },
    paintBox: { value: new THREE.Vector4() }, map: { value: null as THREE.Texture | null }, hasMap: { value: 0 }, plain: { value: 0 },
  });
  const drawn = (over: Record<string, unknown> = {}, offset = 1) => {
    const uniforms = base() as Record<string, { value: unknown }>;
    for (const [k, v] of Object.entries(over)) uniforms[k].value = v;
    return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
  };
  const needs = (g: THREE.BufferGeometry) => {
    const n = g.getAttribute('position').count;
    if (!g.getAttribute('nat')) g.setAttribute('nat', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.getAttribute('normal')) g.computeVertexNormals();
  };
  // Everything already in the scene, redrawn: the body in calico, the tape and string flat in their own colours.
  const bodyMat = drawn({ seams: look.seams ? 1 : 0 });
  bodyMat.extensions = { ...bodyMat.extensions, derivatives: true } as typeof bodyMat.extensions;
  turning.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    needs(m.geometry);
    if (bodies.includes(m)) {
      // The body's own points, for the seams drawn on it.
      m.geometry.setAttribute('nat', m.geometry.getAttribute('position').clone());
      m.material = bodyMat;
      return;
    }
    const old = m.material as THREE.MeshStandardMaterial;
    if (!old.isMeshStandardMaterial) return;
    const neg = old.polygonOffsetFactor < 0;
    m.material = old.map ? drawn({ map: old.map, hasMap: 1, id: ID.tape }, neg ? -2 : 1) : drawn({ calico: old.color.clone(), plain: 1, id: ID.tape }, neg ? -2 : 0);
    if (old.map) (m.material as THREE.ShaderMaterial).polygonOffsetUnits = -4;
  });
  for (const o of scene.children) if ((o as THREE.Mesh).isMesh) o.visible = false; // the floor ring belongs to the studio look

  // The head: set on the form's neck, its own neck drawn onto the form's neck ring where they meet.
  const h = look.head;
  const n = h.pos.length / 3;
  const pos = new Float32Array(n * 3);
  let crown = Infinity, chin = -Infinity, back = Infinity, front = -Infinity;
  for (let i = 0; i < n; i++) {
    const y = h.pos[i * 3 + 1], z = h.pos[i * 3 + 2];
    if (h.ring[i] < 0.05) {
      crown = Math.min(crown, y);
      back = Math.min(back, z);
      front = Math.max(front, z);
    }
  }
  // The chin: the lowest point well forward of the neck.
  for (let i = 0; i < n; i++) if (h.pos[i * 3 + 2] > front - (front - back) * 0.25) chin = Math.max(chin, h.pos[i * 3 + 1]);
  const k = look.headScale;
  // Scaled about where the skull sits on the neck, so a smaller head still meets the neck.
  const pivot: [number, number, number] = [0, neckY - 0.12, (back + front) / 2 - 0.05];
  for (let i = 0; i < n; i++) {
    const x = h.pos[i * 3], y = h.pos[i * 3 + 1], z = h.pos[i * 3 + 2];
    // The jaw drawn in a touch toward the chin, for a finer face.
    const hh = (y - crown) / (chin - crown), jaw = 1 - look.jaw * Math.min(1, Math.max(0, (hh - 0.55) / 0.4));
    // The ears laid closer to the head: seen from the front they stood out too far for so small a drawing.
    const dd = (z - back) / (front - back), ear = Math.abs(x) > 0.3 && dd < 0.5 && hh > 0.4 && hh < 0.85 ? (0.3 + (Math.abs(x) - 0.3) * look.ears) / Math.abs(x) : 1;
    const sx = pivot[0] + (x * jaw * ear - pivot[0]) * k, sy = pivot[1] + (y - pivot[1]) * k, sz = pivot[2] + (z - pivot[2]) * k;
    const a = Math.atan2(x, z), w = h.ring[i];
    // The head's neck comes a little way down over the form's, a hair outside it, so no join shows between them.
    const ry = Math.min(y, neckY + 0.06), Ro = formR(a, ry) * 1.004;
    pos.set([sx * (1 - w) + Math.sin(a) * Ro * w, sy * (1 - w) + ry * w, sz * (1 - w) + Math.cos(a) * Ro * w], i * 3);
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  hg.setAttribute('nat', new THREE.Float32BufferAttribute(h.pos, 3));
  hg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  const idx = h.idx.slice();
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  // The neck's foot is gathered onto one ring: its flattened triangles are left out, and the ring's points face
  // straight out as the form's neck does, so no crease is found there to draw a line on.
  const low = (i: number) => h.ring[i] > 0.98 && pos[i * 3 + 1] >= neckY + 0.059;
  const kept: number[] = [];
  for (let i = 0; i < idx.length; i += 3) if (!(low(idx[i]) && low(idx[i + 1]) && low(idx[i + 2]))) kept.push(idx[i], idx[i + 1], idx[i + 2]);
  hg.setIndex(kept);
  hg.computeVertexNormals();
  const outward = () => {
    const nor = hg.getAttribute('normal');
    for (let i = 0; i < n; i++) {
      if (h.ring[i] <= 0.9) continue;
      // Out from the form's own surface there: across the ring, tipped by how the neck widens going down.
      const a = Math.atan2(pos[i * 3], pos[i * 3 + 2]), y = pos[i * 3 + 1];
      const slope = (formR(a, y + 0.01) - formR(a, y - 0.01)) / 0.02, l = Math.hypot(1, slope);
      nor.setXYZ(i, Math.sin(a) / l, -slope / l, Math.cos(a) / l);
    }
  };
  outward();
  if (look.hair !== 'none') {
    // The hair stands a little off the skull (the same hairline as the shader's hairAt), so it reads as hair drawn
    // back and not as a cap painted on.
    const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const mix = (a: number, b: number, t: number) => a + (b - a) * t;
    const nor = hg.getAttribute('normal');
    for (let i = 0; i < n; i++) {
      const hh = (h.pos[i * 3 + 1] - crown) / (chin - crown), d = (h.pos[i * 3 + 2] - back) / (front - back), side = Math.abs(h.pos[i * 3]);
      let line = mix(0.8, 0.47, sm(0.05, 0.19, d));
      line = mix(line, 0.5, sm(0.3, 0.37, d));
      line = mix(line, 0.43, sm(0.39, 0.52, d));
      line = mix(line, 0.215, sm(0.52, 0.9, d));
      line += 0.03 * sm(0.08, 0.26, side) * sm(0.7, 0.95, d);
      const lift = 0.03 * k * sm(0, 0.09, line - hh);
      pos[i * 3] += nor.getX(i) * lift;
      pos[i * 3 + 1] += nor.getY(i) * lift;
      pos[i * 3 + 2] += nor.getZ(i) * lift;
    }
    hg.getAttribute('position').needsUpdate = true;
    hg.computeVertexNormals();
    outward();
  }
  const paint = look.paint ? facePaint(look, h.eyes) : undefined;
  const headMat = drawn({ id: ID.head, isHead: 1, hairKind: look.hair === 'none' ? 0 : 1, headBox: new THREE.Vector4(crown, chin, back, front), paint: paint?.tex ?? null, hasPaint: paint ? 1 : 0, paintBox: paint?.box ?? new THREE.Vector4() });
  turning.add(new THREE.Mesh(hg, headMat));
  const at = (p: number[]) => new THREE.Vector3(pivot[0] + (p[0] - pivot[0]) * k, pivot[1] + (p[1] - pivot[1]) * k, pivot[2] + (p[2] - pivot[2]) * k);
  for (const e of h.eyes) {
    const r = e[3] * k;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), drawn({ id: ID.eye, shadeAmt: 0, calico: col(look.calico).lerp(col('#ffffff'), 0.35) }, 0));
    needs(ball.geometry);
    ball.position.copy(at(e));
    turning.add(ball);
    if (look.eyes === 'ink') {
      // The iris: a cap of ink on the front of the eye, looking straight ahead.
      const iris = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 32, 12, 0, Math.PI * 2, 0, 0.46), drawn({ id: ID.iris, plain: 1, calico: col(look.ink) }, 0));
      needs(iris.geometry);
      iris.rotation.x = Math.PI / 2;
      iris.position.copy(at(e));
      turning.add(iris);
    }
  }
  if (look.hair === 'bun') {
    // A low knot at the back of the head, clear of the nape so the neck's tapes are never hidden.
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13 * k, 32, 20), drawn({ id: ID.hair, plain: 1, calico: col(look.ink).multiplyScalar(1.25) }, 0));
    needs(bun.geometry);
    bun.scale.set(1.1, 0.92, 0.85);
    bun.position.copy(at([0, crown + (chin - crown) * 0.5, back - 0.045]));
    turning.add(bun);
  }

  const colour = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const normals = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const edge = new THREE.ShaderMaterial({
    uniforms: { tColor: { value: colour.texture }, tNormal: { value: normals.texture }, tDepth: { value: colour.depthTexture }, px: { value: new THREE.Vector2() }, ink: { value: col(look.ink) }, near: { value: 0.05 }, far: { value: 50 }, weight: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: EDGE,
    transparent: true,
    depthTest: false,
  });
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edge));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NoToneMapping;
  const size = new THREE.Vector2();
  const render = (camera: THREE.PerspectiveCamera) => {
    renderer.getDrawingBufferSize(size);
    if (colour.width !== size.x || colour.height !== size.y) {
      colour.setSize(size.x, size.y);
      normals.setSize(size.x, size.y);
    }
    edge.uniforms.px.value.set(1 / size.x, 1 / size.y);
    edge.uniforms.near.value = camera.near;
    edge.uniforms.far.value = camera.far;
    // The line keeps its weight whatever size the frame is recorded at.
    edge.uniforms.weight.value = look.line * (size.x / 720);
    renderer.setRenderTarget(colour);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = normalMat;
    renderer.setRenderTarget(normals);
    renderer.setClearColor(0x8080ff, 1);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(quadScene, quadCam);
  };
  return { render };
}
