// The finishing passes for sleeves, run by drape() in garment.ts once the sim has settled the cloth: a set-in cap, a
// puff's crown, a bishop's hem, a cuff, the armhole closed. Moved out of garment.ts unchanged when that file was split
// (Dec 2026).
import { knob } from './knob';
import { puffUnder } from './puffUnder';
import { TAU } from './drapeConsts';
import { bandGeom } from './extraPanels';
import type { DrapeState } from './drapeState';

// A set-in sleeve's cap: its ease is shrunk away, so the cap sits round the top of the arm no fuller than the sleeve
// at its bicep, not standing off it in a ball. Its seam stays where it is sewn; the cloth a little way in settles.
export function easeSleeveCap({ extra, o, sp, B, cuffPanel, res }: Pick<DrapeState, 'extra' | 'o' | 'sp' | 'B' | 'cuffPanel' | 'res'>) {
  if (!extra.puff && !o.boxy && !knob('__noCapSettle')) {
    const arm = sp.arm;
    const ab = [arm.b[0] - arm.a[0], arm.b[1] - arm.a[1], arm.b[2] - arm.a[2]];
    const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    for (const p of B.panels.filter((q) => q.role === 'sleeve' && q !== cuffPanel)) {
      const cap = (p.mesh.runs.armhole ?? []).flat().map((i) => p.mesh.pts[i]);
      if (!cap.length) continue;
      // (A raglan's half is half the sleeve round; its shoulder piece lies on the body, not round the arm.)
      const xs = (p.yoke ? B.panels.filter((q) => q.yoke) : [p]).flatMap((q) => q.mesh.pts.map((r) => r.x));
      const Rb = (Math.max(...xs) - Math.min(...xs)) / TAU + 0.4;
      p.mesh.pts.forEach((q, i) => {
        if (p.yoke?.[i]) return;
        let dc = Infinity;
        for (const c of cap) dc = Math.min(dc, Math.hypot(c.x - q.x, c.y - q.y));
        const t = Math.min(1, dc / 3);
        const w = t * t * (3 - 2 * t);
        if (w <= 0) return;
        const I = (p.base + i) * 3;
        const e = res[I] >= 0 ? 1 : -1;
        const r = [res[I] * e - arm.a[0], res[I + 1] - arm.a[1], res[I + 2] - arm.a[2]];
        const u = (r[0] * ab[0] + r[1] * ab[1] + r[2] * ab[2]) / L2;
        const d = [r[0] - ab[0] * u, r[1] - ab[1] * u, r[2] - ab[2] * u];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1e-9;
        if (dl <= Rb) return;
        const k = (w * (dl - Rb) * 0.75) / dl;
        res[I] -= d[0] * k * e;
        res[I + 1] -= d[1] * k;
        res[I + 2] -= d[2] * k;
      });
    }
  }
}

// A puff sleeve: the gathered crown stands out round the arm, fullest midway, drawn in to its band.
export function standPuffCrown({ extra, sp, B, res }: Pick<DrapeState, 'extra' | 'sp' | 'B' | 'res'>) {
  if (extra.puff) {
    const arm = sp.arm;
    const ab = [arm.b[0] - arm.a[0], arm.b[1] - arm.a[1], arm.b[2] - arm.a[2]];
    const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    for (const p of B.panels.filter((q) => q.role === 'sleeve')) {
      const ys = p.mesh.pts.map((q) => q.y);
      const y0 = Math.min(...ys);
      // A gigot (sleeveGigot.ts) stands out only over its head, from the crown down to its fitted elbow: stood out down
      // its whole length as a short puff is, its fullest point fell at the elbow and stretched the close forearm (Cat's
      // era picks, Dec 25). Its bigger head stands further out.
      const elbow = p.pc.meta.gigotElbow as number | undefined;
      const H = elbow ? elbow - y0 : Math.max(...ys) - y0;
      // (Stood out by 0.12 of its gathers, a Bold gigot's head stretched its cloth; 0.1 keeps it smooth, Dec 25.)
      const P = (elbow ? Math.min(4.25, extra.puff * 0.1) : Math.min(3.2, extra.puff * 0.22)) * (knob("__puff") ?? 1);
      // (The seam into the armhole stays where it is sewn: on a short puff the underarm is well down the sleeve, and
      // stood out with the crown it pulled 3 cm off the bodice's armhole, All round quality 2026-11-07.)
      const seam = knob('__puffSeam') === 0 ? [] : (p.mesh.runs.armhole ?? []).flat().map((i) => p.mesh.pts[i]);
      const half = Math.max(...p.mesh.pts.map((q) => Math.abs(q.x))) || 1;
      p.mesh.pts.forEach((q, i) => {
        const t = (q.y - y0) / H;
        let dc = Infinity;
        for (const c of seam) dc = Math.min(dc, Math.hypot(c.x - q.x, c.y - q.y));
        const { ramp, stand } = puffUnder(q.x, half);
        const ts = seam.length ? Math.min(1, dc / ramp) : 1;
        const off = P * Math.sin(Math.PI * Math.min(1, t * 1.05)) * ts * ts * (3 - 2 * ts) * stand;
        const I = (p.base + i) * 3;
        const e = res[I] >= 0 ? 1 : -1;
        const r = [res[I] * e - arm.a[0], res[I + 1] - arm.a[1], res[I + 2] - arm.a[2]];
        const u = Math.max(0, (r[0] * ab[0] + r[1] * ab[1] + r[2] * ab[2]) / L2);
        const d = [r[0] - ab[0] * u, r[1] - ab[1] * u, r[2] - ab[2] * u];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1e-9;
        const k = off / dl;
        res[I] += d[0] * k * e;
        res[I + 1] += d[1] * k;
        res[I + 2] += d[2] * k;
      });
    }
  }
}

// A bishop sleeve: its full hem is gathered onto a narrow band at the wrist, so the cloth above blouses out round
// the arm and is drawn in hard at the band.
// A shirt cuff, laid after the sim: the sleeve's last few cm gathered in to the cuff, and the cuff a firm tube round
// the wrist below it (interfaced, it holds its shape), folded in half, its outer layer just over its inner.
export function gatherBishopHem({ cuffPanel, sp, B, res }: Pick<DrapeState, 'cuffPanel' | 'sp' | 'B' | 'res'>) {
  if (cuffPanel) {
    const arm = sp.arm;
    const ab = [arm.b[0] - arm.a[0], arm.b[1] - arm.a[1], arm.b[2] - arm.a[2]];
    const Lab = Math.hypot(ab[0], ab[1], ab[2]);
    const dn = ab.map((v) => v / Lab);
    const bp = cuffPanel.mesh.pts;
    const W = Math.max(...bp.map((q) => q.x)) - Math.min(...bp.map((q) => q.x));
    const x0 = Math.min(...bp.map((q) => q.x));
    const y0b = Math.min(...bp.map((q) => q.y));
    const Lb2 = Math.max(...bp.map((q) => q.y)) - y0b;
    const { round: bandRound, tie: bandTie, wrap: bandWrap } = bandGeom(cuffPanel.pc, Lb2);
    const rc = bandRound / TAU + 0.3;
    let hemU = 0;
    let nH = 0;
    for (const p of B.panels.filter((q) => q.role === 'sleeve' && q !== cuffPanel)) {
      const ys = p.mesh.pts.map((q) => q.y);
      const y0 = Math.min(...ys);
      const H = Math.max(...ys) - y0;
      p.mesh.pts.forEach((q, i) => {
        const fromHem = y0 + H - q.y;
        const I = (p.base + i) * 3;
        const e = res[I] >= 0 ? 1 : -1;
        const r = [res[I] * e - arm.a[0], res[I + 1] - arm.a[1], res[I + 2] - arm.a[2]];
        const u = Math.max(0, r[0] * dn[0] + r[1] * dn[1] + r[2] * dn[2]);
        if (fromHem < 0.5) {
          hemU += u;
          nH++;
        }
        // (A plain shirt sleeve hangs straight to its cuff: drawn in over a longer stretch, to a little over the cuff.)
        const Z = knob('__cuffDraw') ?? 16;
        if (fromHem > Z) return;
        const d = [r[0] - dn[0] * u, r[1] - dn[1] * u, r[2] - dn[2] * u];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1e-9;
        const w = Math.pow(1 - fromHem / Z, 1.5);
        const want = dl * (1 - w) + Math.min(dl, rc * (1 + (0.25 * fromHem) / Z) + 0.3) * w;
        const k = want / dl - 1;
        res[I] += d[0] * k * e;
        res[I + 1] += d[1] * k;
        res[I + 2] += d[2] * k;
      });
    }
    hemU /= nH || 1;
    const ov0 = [1 - dn[0] * dn[0], -dn[0] * dn[1], -dn[0] * dn[2]];
    const ol = Math.hypot(ov0[0], ov0[1], ov0[2]);
    const ov = ov0.map((v) => v / ol);
    const fv = [dn[1] * ov[2] - dn[2] * ov[1], dn[2] * ov[0] - dn[0] * ov[2], dn[0] * ov[1] - dn[1] * ov[0]];
    if (fv[2] < 0) fv.forEach((_, k) => (fv[k] = -fv[k]));
    bp.forEach((q, i) => {
      const x = q.x - x0;
      const side = x > W / 2 ? 1 : -1;
      // Its two layers a cloth apart. The mesh's last points either side of the fold (its lower edge) are stretched to
      // it, the outer layer's down to the edge and the inner's a little short of it: the edge then turns up and in,
      // under the outer layer, and reads as a clean folded edge rather than the inner layer's raw rim below.
      const v0 = Math.min(x, W - x);
      const reach = side > 0 ? 0.1 : 0.5;
      const t = Math.min(1, Math.max(0, (v0 - (W / 2 - 3)) / 3));
      const v = Math.min(W / 2 - reach, v0 + 1.7 * t);
      const along = q.y - y0b - bandTie;
      const th = (TAU * Math.min(bandWrap, Math.max(0, along))) / bandWrap;
      const off = side > 0 ? 0.2 : -0.1;
      const rr = rc + off;
      const I = (cuffPanel!.base + i) * 3;
      // (A tie cuff's ties: from where the band's ends meet, on the outside of the wrist, each hangs on down past the
      // hand, the two side by side, the strip's width across.)
      const past = along < 0 ? -along : Math.max(0, along - bandWrap);
      const tie = (along < 0 ? -1 : 1) * (0.4 + v0 + 0.2 * (side > 0 ? 1 : 0));
      // (Each turns down out of the band over its first few centimetres, not at a crease.)
      const tt = Math.min(1, past / (knob('__tieTurn') ?? 4));
      for (let k = 0; k < 3; k++) {
        const onBand = arm.a[k] + dn[k] * (hemU - 0.5 + v) + rr * (Math.cos(th) * ov[k] + Math.sin(th) * fv[k]);
        const hung = arm.a[k] + dn[k] * (hemU - 0.5 + W / 2 + past) + (rr + side * 0.15) * (Math.cos(th) * ov[k] + Math.sin(th) * fv[k]) + tie * fv[k];
        res[I + k] = onBand * (1 - tt) + hung * tt;
      }
    });
  }
}

export function layCuffs({ extra, fullCuffed, sp, B, bishopHere, res, cuffPanel }: Pick<DrapeState, 'extra' | 'fullCuffed' | 'sp' | 'B' | 'bishopHere' | 'res' | 'cuffPanel'>) {
  if ((extra.cuff && !extra.cuffBand) || fullCuffed) {
    const arm = sp.arm;
    const ab = [arm.b[0] - arm.a[0], arm.b[1] - arm.a[1], arm.b[2] - arm.a[2]];
    const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const rc = (extra.cuff ?? 0) / TAU + 0.4;
    if (extra.cuff && !extra.cuffBand) for (const p of B.panels.filter((q) => q.role === 'sleeve')) {
      const ys = p.mesh.pts.map((q) => q.y);
      const y0 = Math.min(...ys);
      const H = Math.max(...ys) - y0;
      // (A bishop sleeve blouses out above its band by the fullness gathered into it, or its own share of it, see
      // bishopRound.)
      const hemW = (() => {
        const hx = (p.mesh.runs.hem ?? []).flat().map((i) => p.mesh.pts[i].x);
        return hx.length ? Math.max(...hx) - Math.min(...hx) : 0;
      })();
      const S = Math.max(1.6, (hemW / TAU - rc) * (knob('__bishopK') ?? bishopHere?.swell ?? 1));
      // (Drawn in over the last tenth of the sleeve, or over about one and a half times its swell when that is longer: a
      // full bishop, 2.3 times the arm at its hem, swells 8 cm and drawn in over 7 cm stretched the cloth above the band
      // to 2.9 times its cut, 2026-11-06.)
      // (Never from above three quarters down, where the swell is fullest: on a short sleeve that would damp it.)
      const w0 = knob('__bishopW0') ?? Math.max(0.75, Math.min(0.9, 1 - (1.5 * S + 2) / H));
      p.mesh.pts.forEach((q, i) => {
        const t = (q.y - y0) / H;
        if (t < 0.55) return;
        const I = (p.base + i) * 3;
        const e = res[I] >= 0 ? 1 : -1;
        const r = [res[I] * e - arm.a[0], res[I + 1] - arm.a[1], res[I + 2] - arm.a[2]];
        const u = Math.max(0, (r[0] * ab[0] + r[1] * ab[1] + r[2] * ab[2]) / L2);
        const d = [r[0] - ab[0] * u, r[1] - ab[1] * u, r[2] - ab[2] * u];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1e-9;
        // Fullest a little above the band, then drawn in over the last few cm.
        // (Fullest just above the band, where the gathers drop the cloth.)
        const swell = S * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.55) / 0.41)) ** (knob('__bishopP') ?? 1.8));
        const w = Math.min(1, Math.max(0, (t - w0) / (1 - w0))) ** 1.5;
        // (Less on the side toward the body, where the arm hangs close and there is no room for it.)
        const inner = Math.max(0, -d[0] / dl);
        const want = (dl + Math.max(0, swell) * (1 - (knob('__bishopIn') ?? 0.7) * inner)) * (1 - w) + rc * w;
        const k = want / dl - 1;
        res[I] += d[0] * k * e;
        res[I + 1] += d[1] * k;
        res[I + 2] += d[2] * k;
      });
    }
    // (Toward the body, where the arm hangs close, the sim folded a bishop sleeve's fullness flat in small pleats that
    // drew as a jagged edge beside the waist. There each point is set round the arm by where it lies across the cut,
    // the underarm seam facing the body, so the cloth lies in one smooth sheet; the outer side keeps its drape.)
    if (!knob('__noSlvOpen'))
      for (const p of B.panels.filter((q) => q.role === 'sleeve' && q !== cuffPanel)) {
        const pts = p.mesh.pts;
        const ys = pts.map((q) => q.y);
        const y0 = Math.min(...ys);
        const H = Math.max(...ys) - y0;
        const sf = (p.mesh.runs['sleeve-front'] ?? []).flat(), sb = (p.mesh.runs['sleeve-back'] ?? []).flat();
        if (!sf.length || !sb.length) continue;
        const near = (q: { x: number; y: number }, run: number[]) => {
          let e = Infinity;
          for (const j of run) e = Math.min(e, Math.hypot(pts[j].x - q.x, pts[j].y - q.y));
          return e;
        };
        const L = Math.sqrt(L2);
        const ax = [ab[0] / L, ab[1] / L, ab[2] / L];
        // Each point in the arm's own terms: along it, round it (0 toward the body) and out from it.
        const cyl = pts.map((q, i) => {
          const I = (p.base + i) * 3;
          const e = res[I] >= 0 ? 1 : -1;
          const r = [res[I] * e - arm.a[0], res[I + 1] - arm.a[1], res[I + 2] - arm.a[2]];
          const u = r[0] * ax[0] + r[1] * ax[1] + r[2] * ax[2];
          const c = [arm.a[0] + ax[0] * u, arm.a[1] + ax[1] * u, arm.a[2] + ax[2] * u];
          const toBody = [-c[0], 0, -c[2]];
          const k = toBody[0] * ax[0] + toBody[2] * ax[2];
          const n0 = [toBody[0] - ax[0] * k, -ax[1] * k, toBody[2] - ax[2] * k];
          const l1 = Math.hypot(n0[0], n0[1], n0[2]) || 1;
          const n1 = n0.map((v) => v / l1);
          const n2 = [ax[1] * n1[2] - ax[2] * n1[1], ax[2] * n1[0] - ax[0] * n1[2], ax[0] * n1[1] - ax[1] * n1[0]];
          const d = [r[0] - ax[0] * u, r[1] - ax[1] * u, r[2] - ax[2] * u];
          const df = near(q, sf), db = near(q, sb);
          return { e, u, c, n1, n2, rho: Math.hypot(d[0], d[1], d[2]), th: Math.atan2(d[0] * n2[0] + d[1] * n2[1] + d[2] * n2[2], d[0] * n1[0] + d[1] * n1[1] + d[2] * n1[2]), s: df / (df + db || 1), t: (q.y - y0) / H };
        });
        // Which way round the cut runs.
        let dir = 0;
        for (const c of cyl) if (c.s > 0.15 && c.s < 0.35 && c.t > 0.4) dir += Math.sign(c.th);
        const sg = dir >= 0 ? 1 : -1;
        const T0 = knob('__soT0') ?? 0.15;
        // (Clear of the armhole, which is sewn to the bodice and stays where it hangs.)
        const ah = (p.mesh.runs.armhole ?? []).flat();
        const wOf = cyl.map((c, i) => {
          const off = Math.min(c.s, 1 - c.s) * TAU;
          return (
            Math.min(1, near(pts[i], ah) / (knob('__soAh') ?? 1.5)) *
            Math.min(1, Math.max(0, (c.t - T0) / 0.1)) *
            Math.min(1, Math.max(0, (0.97 - c.t) / 0.05)) *
            Math.min(1, Math.max(0, 1 - (off - (knob('__soA') ?? 1.3)) / (knob('__soF') ?? 0.4)))
          );
        });
        cyl.forEach((c, i) => {
          const w = wOf[i];
          if (!w) return;
          // Out from the arm as far as the cloth beside it, along the arm, on this side.
          let m = 0, n = 0;
          cyl.forEach((o, j) => {
            if (wOf[j] < 0.5 || Math.abs(o.u - c.u) > 1.5) return;
            m += o.rho;
            n++;
          });
          const rho = n ? m / n : c.rho;
          // Spread evenly round from where the sim's own drape takes over on one side, past the seam, to the other,
          // so the two meet.
          const off = Math.min(c.s, 1 - c.s) * TAU, front = c.s < 0.5;
          const ob = (knob('__soA') ?? 1.3) + (knob('__soF') ?? 0.4);
          const bnd = [0, 0, 0, 0];
          for (const o of cyl) {
            const oo = Math.min(o.s, 1 - o.s) * TAU;
            if (Math.abs(o.u - c.u) > 1.5 || Math.abs(oo - ob) > 0.25) continue;
            const f2 = o.s < 0.5 ? 0 : 2;
            bnd[f2] += o.th;
            bnd[f2 + 1]++;
          }
          if (!bnd[1] || !bnd[3]) return;
          const tF = bnd[0] / bnd[1];
          let tB = bnd[2] / bnd[3];
          // (The short way round, through the seam.)
          if (sg > 0 && tB > tF) tB -= TAU;
          if (sg < 0 && tB < tF) tB += TAU;
          let thp = tB + ((tF - tB) * (front ? ob + off : ob - off)) / (2 * ob);
          if (thp > Math.PI) thp -= TAU;
          if (thp < -Math.PI) thp += TAU;
          let dth = thp - c.th;
          if (dth > Math.PI) dth -= TAU;
          if (dth < -Math.PI) dth += TAU;
          const th = c.th + dth * w, R = c.rho + (rho - c.rho) * w;
          const I = (p.base + i) * 3;
          const v = [0, 1, 2].map((k) => c.c[k] + R * (Math.cos(th) * c.n1[k] + Math.sin(th) * c.n2[k]));
          res[I] = v[0] * c.e;
          res[I + 1] = v[1];
          res[I + 2] = v[2];
        });
      }
  }
}

export function closeArmholes({ bodArm, res, B }: Pick<DrapeState, 'bodArm' | 'res' | 'B'>) {
  if (bodArm.length && !knob('__noArmClose')) {
    const segs: [number, number][] = [];
    for (const p of bodArm) for (const r of p.mesh.runs.armhole) for (let k = 1; k < r.length; k++) segs.push([p.base + r[k - 1], p.base + r[k]]);
    const onArm = (X: number[]) => {
      let best = X, bd = Infinity;
      for (const [a, b] of segs) {
        const A = [res[a * 3], res[a * 3 + 1], res[a * 3 + 2]], Bv = [res[b * 3], res[b * 3 + 1], res[b * 3 + 2]];
        const ab = [Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]];
        const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1e-9;
        const t = Math.max(0, Math.min(1, ((X[0] - A[0]) * ab[0] + (X[1] - A[1]) * ab[1] + (X[2] - A[2]) * ab[2]) / L2));
        const Q = [A[0] + ab[0] * t, A[1] + ab[1] * t, A[2] + ab[2] * t];
        const d = Math.hypot(Q[0] - X[0], Q[1] - X[1], Q[2] - X[2]);
        if (d < bd) [bd, best] = [d, Q];
      }
      return { Q: best, d: bd };
    };
    const R = knob('__armR') ?? 4;
    for (const p of B.panels.filter((q) => !q.hidden && q.role === 'sleeve' && q.mesh.runs.armhole?.length)) {
      const edge = p.mesh.runs.armhole.flat();
      const moves = new Map<number, number[]>();
      for (const e of edge) {
        const I = (p.base + e) * 3;
        const { Q, d } = onArm([res[I], res[I + 1], res[I + 2]]);
        // (Only a gap: a point already on the armhole, or one far off it, a sleeve this pass does not know, is left.)
        if (d < 0.15 || d > 3) continue;
        moves.set(e, [Q[0] - res[I], Q[1] - res[I + 1], Q[2] - res[I + 2]]);
      }
      if (!moves.size) continue;
      const pts = p.mesh.pts;
      pts.forEach((q, i) => {
        let wS = 0;
        const dv = [0, 0, 0];
        let near = 0;
        for (const [e, m] of moves) {
          const w = Math.max(0, 1 - Math.hypot(pts[e].x - q.x, pts[e].y - q.y) / R);
          if (w <= 0) continue;
          wS += w * w;
          near = Math.max(near, w);
          for (let k = 0; k < 3; k++) dv[k] += m[k] * w * w;
        }
        if (!wS) return;
        const f = moves.has(i) ? 1 : near;
        for (let k = 0; k < 3; k++) res[(p.base + i) * 3 + k] += (dv[k] / wS) * f;
      });
    }
  }
}
