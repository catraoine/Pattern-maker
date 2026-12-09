// The drawn look for the measuring clips (Cat, Dec 9: keep the real 3D body, but in the calico form's colour with ink
// lines, over the wall; then "more refined and with a face"). The same body and tapes as measure3d.ts, drawn flat in
// calico with one soft tone of shade, a head with a face, and an even ink line found from the picture itself (where
// the depth breaks, the surface creases, or one thing meets another), so every frame of a clip is a finished drawing.
import * as THREE from 'three';

/** The head as scripts/body-table/head.py writes it: in the form's units, `ring` being how much of each point is the
 *  neck's own (laid on the form's neck so head and body meet with no step). Each eye is its centre and radius. */
export interface HeadData { pos: number[]; idx: number[]; ring: number[]; eyes: [number, number, number, number][] }

export type Hair = 'none' | 'bun';
export type Eyes = 'statue' | 'ink' | 'lash' | 'lowered';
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
  /** Lines only, no colour (Cat, Dec 9): the hair in the calico, the eyes left light, the lips a line. */
  lines: boolean;
  /** The calico form's seam lines drawn on the body. */
  seams: boolean;
  /** How far the ears stand out (1 = as the body it came from). */
  ears: number;
  /** How much wider the eyes are opened (1 = as the body it came from). */
  eye: number;
  /** The eye's drawing: how big the ring of the iris and the pupil are (0 = none), the point of light in the pupil, and how many lashes. */
  iris: number;
  pupil: number;
  light: number;
  lashes: number;
  /** How full the lips are (1 = as the body it came from) and how heavy the brows (1 = full weight). */
  lips: number;
  brow: number;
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
  varying vec3 vObjN;
  varying vec3 vNat;
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vPos = position;
    vObjN = normal;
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
  uniform float lines;
  uniform float coil; // a knot of hair: its radius, for the lines that wind round it
  uniform float knotY; // the knot's height on the head as it came, where the hair's strands gather
  uniform vec3 seamY; // the chin's, the eyes' and the crown's heights as the head stands
  varying vec3 vPos;
  varying vec3 vObjN;
  varying vec3 vN;
  varying vec3 vNat;
  varying vec2 vUv;

  const float PART = 0.035;
  // How far a point is from a stroke between two others.
  float segD(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
  }
  // Where the hair lies on the head: from a hairline high on the forehead, back over the ear and down to the nape.
  float hairAt(vec3 p) {
    float h = (p.y - headBox.x) / (headBox.y - headBox.x); // 0 crown, 1 chin
    float d = (p.z - headBox.z) / (headBox.w - headBox.z); // 0 back, 1 front
    float side = abs(p.x);
    // The hairline's height at each depth: low at the nape, over the ear, up to the forehead, with a soft peak at
    // the centre front and the temples drawn back a little.
    // Down to the nape all the way round the back, and right in behind the ear (Cat, Dec 9: she looked bald behind
    // her ears), then up and over the ear. It slopes from the ear lobe back down to the nape, so there is no square step.
    float line = mix(0.89, 0.73, smoothstep(0.1, 0.34, d));
    line = mix(line, 0.47, smoothstep(0.33, 0.42, d));
    line = mix(line, 0.50, smoothstep(0.44, 0.5, d));
    line = mix(line, 0.45, smoothstep(0.52, 0.6, d));
    // Low on the forehead and full at the temples (Cat, Dec 9: the first hairline looked receding).
    line = mix(line, 0.275, smoothstep(0.64, 0.88, d));
    // Rounded down toward the temples, as a hairline is.
    line += 0.07 * smoothstep(0.1, 0.27, side) * smoothstep(0.7, 0.95, d);
    // A small notch where the hair parts, a little off centre.
    line -= 0.03 * exp(-pow((p.x - PART) / 0.022, 2.0)) * smoothstep(0.75, 0.95, d);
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
    if (seams > 0.5 && isHead < 0.5 && vPos.y < 1.02) {
      // The calico form's own seams, drawn on the body: centre front and back, and a panel line each side from the
      // side of the neck, out along the shoulder, through the fullest point of the bust, in to the waist and out
      // again to the hip.
      float y = vPos.y;
      float panel = y < -1.34 ? mix(0.15, 0.36, smoothstep(-1.56, -1.34, y)) : y < -0.58 ? mix(0.36, 0.40, smoothstep(-1.34, -0.58, y)) : y < 0.1 ? mix(0.40, 0.30, smoothstep(-0.58, 0.1, y)) : mix(0.30, 0.42, smoothstep(0.1, 0.9, y));
      float dx = min(abs(vPos.x), abs(abs(vPos.x) - panel));
      float wpx = fwidth(vPos.x) * 0.9;
      float seam = (1.0 - smoothstep(wpx * 0.5, wpx * 1.4, dx)) * step(abs(vPos.x), 0.6) * smoothstep(1.02, 0.94, y);
      col = mix(col, ink, seam * 0.85);
    }
    if (hasMap > 0.5) col = texture2D(map, vUv).rgb;
    if (plain > 0.5) col = calico;
    if (coil > 0.0) {
      // The knot's own lines: hair wound round and tucked in.
      float turn = atan(vPos.x, vPos.y), out2 = length(vPos.xy) / coil;
      float f = turn * 2.0 + out2 * 9.0 + 0.4 * sin(turn * 3.0);
      col = mix(col, ink, (1.0 - smoothstep(0.0, fwidth(f) * 1.3, abs(sin(f)))) * 0.7 * step(0.12, out2));
    }
    if (isHead > 0.5) {
      if (hasPaint > 0.5 && vNat.z > headBox.z + (headBox.w - headBox.z) * 0.45) {
        vec2 uv = (vNat.xy - paintBox.xy) / paintBox.zw;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
          vec4 p = texture2D(paint, uv);
          col = mix(col, p.rgb, p.a);
        }
      }
      float hr = hairKind > 0.5 ? hairAt(vNat) : 0.0;
      // The jawline, drawn as a line of its own where the jaw turns under (Cat, Dec 9: "a bit more of a strong
      // jawline", "not fading in her neck"): beside so wide a neck there is no break in depth to find it by.
      float jh = (vNat.y - headBox.x) / (headBox.y - headBox.x), jd = (vNat.z - headBox.z) / (headBox.w - headBox.z);
      if (hr < 0.5 && jh > 0.7 && jd > 0.38) {
        // From under the ear, round the angle of the jaw, and along it toward the chin; seen from the side only (from
        // the front the face's own outline is already the line), and fading out before the chin.
        vec2 q = vec2(jd, jh);
        float dj = min(min(segD(q, vec2(0.425, 0.76), vec2(0.45, 0.875)), segD(q, vec2(0.45, 0.875), vec2(0.6, 0.94))), segD(q, vec2(0.6, 0.94), vec2(0.77, 0.985)));
        float jw = fwidth(jh) * 1.9;
        float seen = smoothstep(0.3, 0.55, n.z) * smoothstep(0.3, 0.6, abs(normalize(vObjN).x)) * (1.0 - smoothstep(0.66, 0.77, jd)) * smoothstep(0.76, 0.8, jh);
        col = mix(col, ink, (1.0 - smoothstep(jw * 0.45, jw, dj)) * seen);
      }
      // Not on the underside of the chin, where the lines wandered.
      if (seams > 0.5 && hr < 0.5 && (vNat.y < headBox.y - 0.04 || vNat.y > headBox.y + 0.05)) {
        // The seams carried up the neck and over the face (Cat, Dec 9): the centre line, and the panel lines up the
        // sides of the neck and the face, clear of the eyes.
        float y = vPos.y;
        float panel = y > seamY.x ? 0.15 : y > seamY.y ? mix(0.218, 0.15, smoothstep(seamY.y, seamY.x, y)) : mix(0.2, 0.218, smoothstep(seamY.z, seamY.y, y));
        float dx = min(abs(vPos.x), abs(abs(vPos.x) - panel));
        float wpx = fwidth(vPos.x) * 0.9;
        col = mix(col, ink, (1.0 - smoothstep(wpx * 0.5, wpx * 1.4, dx)) * step(abs(vPos.x), 0.27) * 0.85);
      }
      if (hr > 0.0) {
        float ang = atan(vNat.x, vNat.z - mix(headBox.z, headBox.w, 0.45));
        if (lines > 0.5) {
          // Hair in the calico itself, told by its lines alone: strands drawn back from the face toward the knot,
          // a little uneven and broken, as hair pulled back loosely is.
          // Each strand runs from the face over the head to the knot: a line of one bearing about the knot's level.
          float bearing = atan(vNat.x, knotY - vNat.y + 0.35);
          float f = bearing * 24.0 + 0.5 * sin(vNat.z * 17.0 + bearing * 4.0) + 1.6 * sign(vNat.x - PART) * smoothstep(0.5, 0.95, (vNat.z - headBox.z) / (headBox.w - headBox.z));
          float lane = floor(f / 3.14159);
          float broken = step(0.42, fract(sin(lane * 12.9898) * 43758.5453 + vNat.z * 2.6));
          float strand = (1.0 - smoothstep(0.0, fwidth(f) * 1.3, abs(sin(f)))) * broken * 0.7;
          // The part: a line from the hairline back over the top, fading out before the crown; the strands each
          // side of it fall away from it.
          float dpt = (vNat.z - headBox.z) / (headBox.w - headBox.z);
          float part = (1.0 - smoothstep(0.0, fwidth(vNat.x) * 1.6, abs(vNat.x - PART - 0.02 * (1.0 - dpt)))) * smoothstep(0.42, 0.62, dpt);
          col = mix(col, mix(col, ink, max(strand, part * 0.85)), hr);
        } else {
          float strand = smoothstep(0.82, 1.0, abs(sin(ang * 34.0 + vNat.y * 9.0))) * 0.5;
          vec3 hairCol = mix(ink, ink * 2.4 + 0.03, max(strand * 0.6, smoothstep(0.60, 0.82, d) * 0.5));
          col = mix(col, hairCol, hr);
        }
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
      // On the head a smaller break counts, so the jaw is drawn as a line where it stands clear of the neck.
      float brk = mix(1.0, 0.6, clamp(face, 0.0, 1.0));
      edge = max(edge, smoothstep(0.035 * brk, 0.07 * brk, abs(za + zb - 2.0 * z) / z * 8.0));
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
  // The lids as the wider eye leaves them: out from the eye's middle by as much.
  const ew = 1 + (look.eye - 1) * 0.85, eh = 1 + (look.eye - 1) * 1.15;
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
    const bw = look.lines ? look.brow : 1;
    // A brow: soft, lifting to a gentle arch two thirds of the way out, tapering to nothing past the eye.
    const by = ey - 0.02 * (eh - 1) - 0.004;
    pen([[s * (ex - 0.068), by - 0.068, 0.005 * bw], [s * (ex - 0.04), by - 0.079, 0.015 * bw], [s * (ex + 0.012), by - 0.094, 0.013 * bw], [s * (ex + 0.056), by - 0.094, 0.008 * bw], [s * (ex + 0.092), by - 0.074, 0.001]], look.lines ? 1 : 0.78);
    // The upper lash line: firm along the lid, with a flick past the outer corner, and a few lashes toward it.
    const L = (dx: number, dy: number, w: number): [number, number, number] => [s * (ex + dx * ew), ey + dy * eh, w];
    if (look.eyes === 'lowered') {
      // Lids lowered: the lash line as one soft curve, dipping, with the lashes falling from it.
      pen([L(-0.052, 0.004, 0.003), L(-0.03, 0.015, 0.012), L(0.002, 0.02, 0.016), L(0.032, 0.015, 0.015), L(0.054, 0.004, 0.009), L(0.072, -0.008, 0.001)]);
      for (const [dx, dy, len] of [[0.006, 0.02, 0.012], [0.022, 0.018, 0.014], [0.038, 0.012, 0.014]].slice(0, look.lashes)) pen([L(dx, dy, 0.004), L(dx + len * 0.4, dy + len * 0.8, 0.0025), L(dx + len * 0.9, dy + len * 1.05, 0.0005)]);
    } else if (look.eyes !== 'statue') {
      pen([L(-0.052, 0.004, 0.002), L(-0.03, -0.015, 0.007 * bw + 0.003), L(0, -0.0235, 0.011 * bw + 0.004), L(0.034, -0.014, 0.011 * bw + 0.004), L(0.052, -0.002, 0.008 * bw + 0.002), L(0.074, -0.016, 0.001)]);
      for (const [dx, dy, len] of [[0.02, -0.021, 0.012], [0.034, -0.015, 0.014], [0.046, -0.007, 0.014]].slice(0, look.lashes)) pen([L(dx, dy, 0.004), L(dx + len * 0.55, dy - len * 0.75, 0.0025), L(dx + len, dy - len * 1.05, 0.0005)]);
    }
  }
  // The lips, in a tone of the calico a little deeper than its shade.
  const my = ey + 0.277, mw = 0.094, lf = look.lips;
  g.fillStyle = look.lip;
  g.lineWidth = (0.0035 / size) * W;
  g.beginPath();
  g.moveTo(X(-mw), Y(my));
  g.bezierCurveTo(X(-mw * 0.55), Y(my - 0.012 * lf), X(-0.04), Y(my - 0.03 * lf), X(-0.022), Y(my - 0.027 * lf));
  g.quadraticCurveTo(X(-0.008), Y(my - 0.025 * lf), X(0), Y(my - 0.019 * lf));
  g.quadraticCurveTo(X(0.008), Y(my - 0.025 * lf), X(0.022), Y(my - 0.027 * lf));
  g.bezierCurveTo(X(0.04), Y(my - 0.03 * lf), X(mw * 0.55), Y(my - 0.012 * lf), X(mw), Y(my));
  g.bezierCurveTo(X(mw * 0.6), Y(my + 0.03 * lf), X(0.035), Y(my + 0.041 * lf), X(0), Y(my + 0.041 * lf));
  g.bezierCurveTo(X(-0.035), Y(my + 0.041 * lf), X(-mw * 0.6), Y(my + 0.03 * lf), X(-mw), Y(my));
  if (look.lines) g.stroke();
  else g.fill();
  return { tex: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, flipY: false }), box: new THREE.Vector4(x0, y0, size, size) };
}

export function drawnLook(renderer: THREE.WebGLRenderer, scene: THREE.Scene, turning: THREE.Group, bodies: THREE.Mesh[], look: DrawnLook, formR: (a: number, y: number) => number, neckY: number) {
  const col = (c: string) => new THREE.Color(c);
  const base = () => ({
    calico: { value: col(look.calico) }, tone: { value: col(look.tone) }, ink: { value: col(look.ink) }, id: { value: ID.body }, shadeAmt: { value: look.shade },
    isHead: { value: 0 }, seams: { value: 0 }, lines: { value: look.lines ? 1 : 0 }, coil: { value: 0 }, knotY: { value: 0 }, seamY: { value: new THREE.Vector3() }, hairKind: { value: 0 }, headBox: { value: new THREE.Vector4() }, paint: { value: null as THREE.Texture | null }, hasPaint: { value: 0 },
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
  // A prettier face (Cat, Dec 9: "a bit prettier, bigger eyes"): the eyes opened wider and the lips a little fuller,
  // each by drawing the face out from its own middle, fading to nothing round it.
  const hp = Float32Array.from(h.pos);
  const my0 = h.eyes[0][1] + 0.277;
  for (let i = 0; i < n; i++) {
    if (h.pos[i * 3 + 2] < (back + front) / 2) continue;
    let x = h.pos[i * 3], y = h.pos[i * 3 + 1];
    for (const e of h.eyes) {
      const dx = x - e[0], dy = y - e[1], w = Math.exp(-(dx * dx + dy * dy) / (0.07 * 0.07));
      x = e[0] + dx * (1 + (look.eye - 1) * 0.85 * w);
      y = e[1] + dy * (1 + (look.eye - 1) * 1.15 * w);
    }
    const mdy = y - my0, mw = Math.exp(-(x * x) / (0.12 * 0.12) - (mdy * mdy) / (0.05 * 0.05));
    y = my0 + mdy * (1 + (look.lips - 1) * mw);
    hp[i * 3] = x;
    hp[i * 3 + 1] = y;
  }
  const sm01 = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
  // Scaled about where the skull sits on the neck, so a smaller head still meets the neck.
  const pivot: [number, number, number] = [0, neckY - 0.12, (back + front) / 2 - 0.05];
  for (let i = 0; i < n; i++) {
    const x = hp[i * 3], y = hp[i * 3 + 1], z = hp[i * 3 + 2];
    // The jaw drawn in a touch toward the chin, for a finer face.
    const hh = (y - crown) / (chin - crown), jaw = 1 - look.jaw * Math.min(1, Math.max(0, (hh - 0.55) / 0.4));
    // The ears laid closer to the head: seen from the front they stood out too far for so small a drawing.
    const dd = (z - back) / (front - back), ear = Math.abs(x) > 0.3 && dd < 0.5 && hh > 0.4 && hh < 0.85 ? (0.3 + (Math.abs(x) - 0.3) * look.ears) / Math.abs(x) : 1;
    // A fuller chin and a firmer jaw (Cat, Dec 9: "her chin is too small", "a bit more of a strong jawline"): the lower
    // face is drawn a little longer and the chin a little forward, so the jaw stands clear of the neck all the way
    // round and its edge is drawn as one line. It also covers the top of the form's neck, which showed as a second
    // line under her chin.
    const low = sm01((hh - 0.7) / 0.28) * (1 - h.ring[i]) * sm01((dd - 0.3) / 0.12);
    const cdy = 0.07 * low, cdz = 0.04 * low * sm01((dd - 0.55) / 0.3);
    const sx = pivot[0] + (x * jaw * ear - pivot[0]) * k, sy = pivot[1] + (y + cdy - pivot[1]) * k, sz = pivot[2] + (z + cdz - pivot[2]) * k;
    const a = Math.atan2(x, z), w = h.ring[i];
    // The head's neck comes a little way down over the form's, a hair outside it, so no join shows between them.
    const ry = Math.min(y, neckY + 0.06), Ro = formR(a, ry) * 1.004;
    pos.set([sx * (1 - w) + Math.sin(a) * Ro * w, sy * (1 - w) + ry * w, sz * (1 - w) + Math.cos(a) * Ro * w], i * 3);
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  hg.setAttribute('nat', new THREE.Float32BufferAttribute(hp, 3));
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
      let line = mix(0.89, 0.73, sm(0.1, 0.34, d));
      line = mix(line, 0.47, sm(0.33, 0.42, d));
      line = mix(line, 0.5, sm(0.44, 0.5, d));
      line = mix(line, 0.45, sm(0.52, 0.6, d));
      line = mix(line, 0.275, sm(0.64, 0.88, d));
      line += 0.07 * sm(0.1, 0.27, side) * sm(0.7, 0.95, d);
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
  const headMat = drawn({ id: ID.head, isHead: 1, seams: look.seams ? 1 : 0, seamY: new THREE.Vector3(pivot[1] + (chin - pivot[1]) * k, pivot[1] + (h.eyes[0][1] - pivot[1]) * k, pivot[1] + (crown - pivot[1]) * k), hairKind: look.hair === 'none' ? 0 : 1, headBox: new THREE.Vector4(crown, chin, back, front), paint: paint?.tex ?? null, hasPaint: paint ? 1 : 0, paintBox: paint?.box ?? new THREE.Vector4() });
  turning.add(new THREE.Mesh(hg, headMat));
  const at = (p: number[]) => new THREE.Vector3(pivot[0] + (p[0] - pivot[0]) * k, pivot[1] + (p[1] - pivot[1]) * k, pivot[2] + (p[2] - pivot[2]) * k);
  for (const e of h.eyes) {
    // A bigger eye to fill the wider lids, set back so it does not bulge.
    const r0 = e[3] * k, r = r0 * (1 + (look.eye - 1) * 0.8);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), drawn(look.eyes === 'lowered' ? { id: ID.head, shadeAmt: 0 } : { id: ID.eye, shadeAmt: 0, calico: col(look.calico).lerp(col('#ffffff'), 0.35) }, 0));
    needs(ball.geometry);
    const eyeAt = at(e);
    eyeAt.z -= (r - r0) * 0.75;
    ball.position.copy(eyeAt);
    turning.add(ball);
    if (look.eyes === 'ink') {
      // The iris: a cap on the front of the eye, looking straight ahead. In ink; or, drawn in lines only, left light
      // with its edge drawn and a small pupil.
      const cap = (rad: number, lift: number, colour: THREE.Color, tip = 0) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r * lift, 32, 12, 0, Math.PI * 2, 0, rad), drawn({ id: ID.iris, plain: 1, calico: colour }, 0));
        needs(m.geometry);
        m.rotation.x = Math.PI / 2 + tip;
        m.rotation.z = tip;
        m.position.copy(eyeAt);
        turning.add(m);
      };
      if (look.lines) {
        if (look.iris) cap(look.iris, 1.012, col(look.calico).lerp(col('#ffffff'), 0.2));
        if (look.pupil) cap(look.pupil, 1.02, col(look.ink));
        // A point of light in the pupil, which is most of what makes an eye look alive.
        if (look.light) cap(look.light, 1.03, col('#ffffff'), 0.13);
      } else cap(0.46, 1.012, col(look.ink));
    }
  }
  if (look.hair === 'bun') {
    // A low, loose knot at the nape (Cat, Dec 9: a messy bun, low): a few uneven coils with strands escaping, high
    // enough to stay clear of the bone at the back of the neck, where the neck and back length tapes start.
    const hy = crown + (chin - crown) * 0.72, hz = back + 0.04;
    headMat.uniforms.knotY.value = hy;
    // In lines: a loose knot (Cat, Dec 9: "looser and more charming"), several soft uneven coils slipping a little
    // to one side, each wound with its own lines. Each coil: x, y, z, radius, tilt.
    const coils: [number, number, number, number, number][] = look.lines
      ? [[0.01, 0, 0, 0.15, 0.2], [0.1, 0.07, -0.025, 0.1, -0.5], [-0.1, 0.045, -0.02, 0.092, 0.7], [-0.03, -0.1, -0.03, 0.085, 0.1], [0.05, 0.13, -0.035, 0.07, -0.2]]
      : [[0, 0, 0, 0.13, 0]];
    coils.forEach(([x, y, z, rad, tilt], i) => {
      const m = look.lines ? drawn({ id: [0.84, 0.76, 0.8][i % 3], coil: rad * k }, 0) : drawn({ id: ID.hair, plain: 1, calico: col(look.ink).multiplyScalar(1.25) }, 0);
      const coil = new THREE.Mesh(new THREE.SphereGeometry(rad * k, 40, 24), m);
      needs(coil.geometry);
      coil.scale.set(1.12, 0.9, 0.7);
      coil.rotation.z = tilt;
      coil.position.copy(at([x, hy + y, hz - z]));
      turning.add(coil);
    });
    if (look.lines) {
      // Loose hair as soft chunks, not wires (Cat, Dec 9): each lock a little body of hair in the calico, fullest in
      // its middle and tapering to a point, so it is drawn by its outline. Two fall by the face in front of the ears,
      // the rest slip from the knot at the nape. A point is across the head, down it (0 crown, 1 chin) and
      // front to back (0 back, 1 front).
      const P = (x: number, hDown: number, d: number): [number, number, number] => [x, crown + (chin - crown) * hDown, back + (front - back) * d];
      const locks: { pts: [number, number, number][]; w: number }[] = [
        { pts: [P(0.25, 0.3, 0.66), P(0.285, 0.43, 0.7), P(0.3, 0.56, 0.7), P(0.285, 0.7, 0.68), P(0.262, 0.83, 0.69), P(0.275, 0.93, 0.72)], w: 0.024 },
        { pts: [P(-0.25, 0.3, 0.66), P(-0.285, 0.43, 0.7), P(-0.302, 0.55, 0.7), P(-0.29, 0.67, 0.68), P(-0.268, 0.77, 0.69), P(-0.28, 0.85, 0.71)], w: 0.021 },
        { pts: [P(-0.08, 0.84, 0.1), P(-0.14, 0.93, 0.13), P(-0.14, 1.03, 0.18), P(-0.18, 1.12, 0.22)], w: 0.024 },
        { pts: [P(0.09, 0.86, 0.1), P(0.13, 0.95, 0.14), P(0.11, 1.04, 0.19), P(0.14, 1.1, 0.22)], w: 0.019 },
        { pts: [P(-0.01, 0.9, 0.08), P(-0.04, 0.98, 0.12), P(-0.01, 1.06, 0.16)], w: 0.015 },
      ];
      for (const { pts, w } of locks) {
        const curve = new THREE.CatmullRomCurve3(pts.map((q) => at(q)));
        const SEG = 36, RAD = 8;
        const g = new THREE.TubeGeometry(curve, SEG, w * k, RAD, false);
        const p = g.getAttribute('position');
        const c = new THREE.Vector3(), v = new THREE.Vector3(), out = new THREE.Vector3(), mid = at([0, 0, (back + front) / 2]);
        for (let i = 0; i <= SEG; i++) {
          const t = i / SEG;
          curve.getPointAt(t, c);
          // Full where it leaves the hair (its root lies under the hair, so it grows out of it), drawn out to a point.
          const taper = Math.pow(1 - Math.pow(t, 1.7), 0.75) * (0.85 + 0.15 * Math.sin(Math.PI * t));
          for (let j = 0; j <= RAD; j++) {
            const n = i * (RAD + 1) + j;
            v.fromBufferAttribute(p, n).sub(c).multiplyScalar(taper);
            // Laid flat against the head, as a lock of hair lies, by taking most of its thickness out of the way
            // that points out from the head.
            out.set(c.x, 0, c.z - mid.z).normalize();
            v.addScaledVector(out, -0.6 * v.dot(out)).add(c);
            p.setXYZ(n, v.x, v.y, v.z);
          }
        }
        g.computeVertexNormals();
        const lock = new THREE.Mesh(g, drawn({ id: 0.8 }, 0));
        needs(lock.geometry);
        turning.add(lock);
      }
    }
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
