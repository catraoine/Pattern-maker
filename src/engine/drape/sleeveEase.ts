// A sleeve's cap eased before the sim settles it, by drape() in garment.ts: its ease shrunk away, its bias give over the
// arm, and the drop the cap can't take given to the upper arm. Moved out of garment.ts unchanged when that file was
// split (Dec 2026).
import { knob } from './knob';
import type { DrapeState } from './drapeState';
import type { Panel } from './drapeTypes';
import type { P } from '../geometry';

// (`only` keeps the cap points whose ease is shrunk: a gigot's head, see gigotHead.ts.)
export function shrinkCapEase({ capRatio, capEase, o, B, rest, edges, only }: Pick<DrapeState, 'capRatio' | 'capEase' | 'o' | 'B' | 'rest' | 'edges'> & { only?: (p: Panel, q: P) => boolean }) {
  if (capRatio < 1 && capEase !== 0 && !o.flatCrown) {
    for (const p of B.panels) {
      if (p.role !== 'sleeve') continue;
      const cap = (p.mesh.runs.armhole ?? []).flat().map((i) => p.mesh.pts[i]).filter((q) => !only || only(p, q));
      if (!cap.length) continue;
      const lo = p.base;
      const hi = p.base + p.mesh.pts.length;
      for (let e = 0; e < rest.length; e++) {
        const u = edges[2 * e];
        const v = edges[2 * e + 1];
        if (u < lo || u >= hi || v < lo || v >= hi) continue;
        const a = p.mesh.pts[u - lo];
        const b = p.mesh.pts[v - lo];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        let d = Infinity;
        for (const q of cap) d = Math.min(d, Math.hypot(q.x - mid.x, q.y - mid.y));
        const w = Math.max(0, 1 - d / (knob("__capW") ?? (o.boxy ? 10 : 9)));
        rest[e] *= 1 - (1 - capRatio) * w * capEase;
      }
    }
  }
}

export function giveCapBias({ capGive, extra, o, B, cuffPanel, rest, edges }: Pick<DrapeState, 'capGive' | 'extra' | 'o' | 'B' | 'cuffPanel' | 'rest' | 'edges'>) {
  if (capGive > 0 && !extra.puff && !o.boxy) {
    for (const p of B.panels) {
      if (p.role !== 'sleeve' || p === cuffPanel) continue;
      const capH = (p.pc.meta.capHeight as number) ?? 15;
      const ys = p.mesh.pts.map((q) => q.y);
      const y0 = Math.min(...ys);
      const lo = p.base;
      const hi = p.base + p.mesh.pts.length;
      for (let e = 0; e < rest.length; e++) {
        const u = edges[2 * e];
        const v = edges[2 * e + 1];
        if (u < lo || u >= hi || v < lo || v >= hi) continue;
        const a = p.mesh.pts[u - lo];
        const b = p.mesh.pts[v - lo];
        const t = ((a.y + b.y) / 2 - y0) / capH;
        if (t > 1.15) continue;
        const w = t < 1 ? 1 : 1 - (t - 1) / 0.15;
        const dy = Math.abs(a.y - b.y);
        const L = rest[e] || 1e-9;
        rest[e] = Math.hypot(Math.abs(a.x - b.x), dy * (1 + capGive * w));
        if (!(rest[e] > 0)) rest[e] = L;
      }
    }
  }
}

export function giveUpperArm({ armGive, extra, o, B, cuffPanel, rest, edges }: Pick<DrapeState, 'armGive' | 'extra' | 'o' | 'B' | 'cuffPanel' | 'rest' | 'edges'>) {
  if (armGive > 0 && !extra.puff && !o.boxy) {
    for (const p of B.panels) {
      if (p.role !== 'sleeve' || p === cuffPanel) continue;
      const capH = (p.pc.meta.capHeight as number) ?? 15;
      const ys = p.mesh.pts.map((q) => q.y);
      const y0 = Math.min(...ys);
      // (Only a sleeve long enough to reach the forearm.)
      if (Math.max(...ys) - y0 < capH + 25) continue;
      const span = 20;
      const lo = p.base;
      const hi = p.base + p.mesh.pts.length;
      for (let e = 0; e < rest.length; e++) {
        const u = edges[2 * e];
        const v = edges[2 * e + 1];
        if (u < lo || u >= hi || v < lo || v >= hi) continue;
        const a = p.mesh.pts[u - lo];
        const b = p.mesh.pts[v - lo];
        const y = (a.y + b.y) / 2 - y0;
        const from = capH + (knob('__armGiveFrom') ?? 8);
        if (y < from || y > from + span) continue;
        const L = rest[e] || 1e-9;
        rest[e] = Math.hypot(Math.abs(a.x - b.x), Math.abs(a.y - b.y) * (1 + armGive / span));
        if (!(rest[e] > 0)) rest[e] = L;
      }
    }
  }
}
