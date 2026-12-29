// The garment's pieces laid round the body before the sim settles them, by drape() in garment.ts: the top's pieces,
// what hangs from the waist, and the collars. Moved out of garment.ts unchanged when that file was split (Dec 2026).
import { P, Path, p as pt } from '../geometry';
import { Piece } from '../piece';
import { quarterArc } from './quarterArc';
import { foldDepth } from './tierGathers';
import { knob } from './knob';
import { capeFold, capeFromFront } from './cape';
import { foldCorner } from './collarFold';
import type { Panel, Chain, V3 } from './drapeTypes';
import { TAU, GATHER_MESH, CIRCLE_MESH } from './drapeConsts';
import { reflect, ringAt } from './bodyRing';
import { sew } from './builder';
import { creasesOf } from './skirtPrep';
import { reflectRoll } from './collarsOf';
import type { DrapeState } from './drapeState';

export function layTop({ torso, B, neckArc, sp, tipC, coneOf, thick, back, front }: Pick<DrapeState, 'torso' | 'B' | 'neckArc' | 'sp' | 'tipC' | 'coneOf' | 'thick' | 'back' | 'front'>) {
  for (const t of torso) {
    const fold = t.folds?.[0];
    const cw = t.pc.meta.cowl as { L: number; top: number; bustY: number } | undefined;
    const p = B.add(
      t.pc,
      t.back ? 'back' : 'front',
      (q, turned) => {
        const r = turned && fold ? reflect(q, fold[0], fold[1]) : q;
        const c = r.y - t.waistY;
        // A cowl front: above the bust each row is cut wider than the body by the spread the cowl was opened with, most
        // at the fold, nothing at the bust point. The spare width hangs from the neck point as the cowl's fall: the
        // row's cloth from the centre out to where it reaches the neck point lies on a line from the neck point down
        // to the centre front, as deep below the row as that length reaches (the cowl's depth as drafted), and the
        // rest lies on the body from the neck point out, as cut.
        if (cw && r.y < cw.bustY && !turned) {
          const f = (cw.bustY - r.y) / Math.max(1, cw.bustY - cw.top);
          const ex = Math.max(0, cw.L - neckArc) * f;
          const Lr = neckArc + ex;
          if (r.x >= Lr || ex < 0.05) {
            const at = ringAt(sp, r.x - ex, Math.max(c, tipC + 2), false, 1.5);
            return [at[0], c, at[2]];
          }
          // (As a U, not a V: a parabola from the centre front up to the neck point, as deep as its arc is long.)
          const curve = (d: number, v: number): [number, number] => [neckArc * v, d * (1 - v * v)];
          const arcLen = (d: number, upTo = 1) => {
            let acc = 0;
            let last = curve(d, 0);
            for (let k = 1; k <= 40; k++) {
              const q = curve(d, (k / 40) * upTo);
              acc += Math.hypot(q[0] - last[0], q[1] - last[1]);
              last = q;
            }
            return acc;
          };
          let lo = 0;
          let hi = Lr;
          for (let k = 0; k < 24; k++) {
            const mid = (lo + hi) / 2;
            if (arcLen(mid) < Lr) lo = mid;
            else hi = mid;
          }
          const d = ((lo + hi) / 2) * (knob('__cowlSag') ?? 1);
          // (Its place along the curve by cut length from the centre.)
          let v = 0;
          let acc = 0;
          let last = curve(d, 0);
          for (let k = 1; k <= 40 && acc < r.x; k++) {
            const q = curve(d, k / 40);
            const seg = Math.hypot(q[0] - last[0], q[1] - last[1]);
            if (acc + seg >= r.x) {
              v = (k - 1) / 40 + (1 / 40) * ((r.x - acc) / (seg || 1));
              acc = r.x;
              break;
            }
            acc += seg;
            last = q;
            v = k / 40;
          }
          const cy = c + d * (1 - v * v);
          const at = ringAt(sp, neckArc * v, Math.max(cy, tipC + 2), false, 1.5 + (knob('__cowlOff') ?? 2) * (1 - v));
          return [at[0], cy, at[2]];
        }
        const s = knob('__noCone') ? 1 : coneOf?.(c) ?? 1;
        const at = ringAt(sp, r.x / s, Math.max(c, tipC + 2), t.back, 1.5 + (turned ? 1 : 0));
        return [at[0] * s, c, at[2] * s];
      },
      thick,
      t.folds ?? [],
      undefined,
      t.creases ?? [],
    );
    (t.back ? back : front).push(p);
  }
}

// What hangs from the waist (a skirt, a peplum): placed down from its waist edge, sewn to the bodice's waist if there is one.
export function layHanging({ extra, torso, front, B, sp, thick, back, seams, out, slitEdges, o, down }: Pick<DrapeState, 'extra' | 'torso' | 'front' | 'B' | 'sp' | 'thick' | 'back' | 'seams' | 'out' | 'slitEdges' | 'o' | 'down'>) {
  if (extra.skirt?.length && !knob("__noPep")) {
    // A peplum sewn to a bodice's hem (a top cut below the waist) starts where that hem is worn.
    const hemDrop = (() => {
      const t = torso.find((t) => !t.back);
      const f = front.find((p) => p.role === 'front');
      if (!t || !f || !f.mesh.runs.hem) return 0;
      const ys = f.mesh.runs.hem.flat().map((i) => f.mesh.pts[i].y);
      return ys.reduce((a, b) => a + b, 0) / ys.length - t.waistY;
    })();
    const levelOf = new Map<Panel, (q: P) => number>();
    // (A gathered skirt's front and back on the same mesh: with its fullness shown just over 2 on one piece and just
    // under on the other, one was meshed fine and one coarse, and the finer piece hung 3 to 5 cm shorter, so the hem
    // ran unlevel round the body, All round quality 2026-11-04.)
    const fineGathers = !knob('__gathersApart') && extra.skirt.some((pc) => (((pc.meta.gatherShown as number | undefined) ?? 1) > 2) && !pc.meta.tier);
    for (const pc of extra.skirt) {
      const isBack = /back/i.test(pc.name);
      const toHem = pc.meta.sewnTo === 'hem';
      const drop = toHem ? hemDrop : extra.drop ?? 0;
      const R = pc.meta.waistRadius as number | undefined;
      const gather = (pc.meta.gathered as number | undefined) ?? 1;
      let level: (q: P) => number;
      let arcOf: (q: P) => number;
      /** The piece's waist edge as worn, centre to side seam, in cm (gathered folds are fitted to it whole). */
      let worn = 0;
      if (R) {
        level = (q) => Math.hypot(q.x, q.y + R) - R;
        arcOf = (q) => Math.atan2(q.x, q.y + R) * R;
      } else {
        // The waist edge as drawn, read at any point across.
        const { pts, tags } = pc.outline.taggedPoints(12);
        const w = pts.filter((_, i) => tags[i] === 'waist' || tags[i - 1] === 'waist').sort((u, v) => u.x - v.x);
        const waistAt = (x: number) => {
          if (!w.length) return 0;
          if (x <= w[0].x) return w[0].y;
          for (let i = 1; i < w.length; i++) if (x <= w[i].x) return w[i - 1].y + ((w[i].y - w[i - 1].y) * (x - w[i - 1].x)) / (w[i].x - w[i - 1].x || 1);
          return w[w.length - 1].y;
        };
        level = (q) => q.y - waistAt(q.x);
        arcOf = (q) => q.x / gather;
        // The folds meet the side seam whole: a fold cut off part way there, sewn to the next piece's part fold, folded
        // over on itself as a fin (the cropped balloon top's peplum, 2026-11-06, read as crumpled under the bust).
        if (w.length > 1 && !knob('__foldsCut')) worn = Math.abs(w[w.length - 1].x - w[0].x) / gather;
      }
      // A circle skirt starts as the cone its pieces make when their side seams meet, so its hem's fullness is laid
      // out evenly round it and falls into folds, rather than crushed onto the body.
      const span = extra.skirt
        .filter((o) => o.meta.waistRadius === R)
        .reduce((t, o) => t + (((o.meta.angleDeg as number) ?? 0) * Math.PI) / 180, 0);
      const p = B.add(
        pc,
        isBack ? 'peplum-back' : 'peplum-front',
        (q) => {
          // (A high-waisted skirt rises past the waist, its top edge that far above it: there the level runs on up.)
          const lv = pc.meta.rise ? level(q) : Math.max(0, level(q));
          const c = lv + drop;
          if (R && span > 0) {
            const phi = (Math.atan2(q.x, q.y + R) * Math.PI) / span;
            const a = isBack ? Math.PI - phi : phi;
            // The cone holds up to a half circle's hem. Past that (a full circle) the cut round at this level is more
            // than any cone the cloth could fall in: it starts as the half-circle cone, clear of the body, and the rest
            // of the round hangs in even flutes, as it does on the wearer, rather than as a tutu's stiff disc the sim
            // then tears pulling in (All round quality 2026-11-04).
            const b = Math.max(sp.bodyR(a, c) + 1.5, (R + lv) * Math.min(span / Math.PI, 0.5));
            const need = ((R + lv) * span) / Math.PI;
            const n = knob('__flutes') ?? 8;
            const k = 1 + (n * n) / 2;
            const A = need > b && !knob('__noFlutes') ? (-2 * b + Math.sqrt(4 * b * b - 4 * k * (b * b - need * need))) / (2 * k) : 0;
            const rr = b + A * (1 + Math.cos(n * a));
            return [Math.sin(a) * rr, c, Math.cos(a) * rr];
          }
          // Gathered cloth starts in even folds round the waist (as the gathering thread draws it up), so it settles
          // into soft gathers down the skirt rather than one crushed bulge.
          if (!R && gather > 1.05 && !knob("__noFolds")) {
            const lam0 = knob("__lam") ?? 12;
            const lam = worn > 0 ? worn / Math.max(1, Math.round(worn / lam0)) : lam0;
            const k = TAU / lam;
            // (A balloon peplum's outer is gathered at both ends, its hem onto the underskirt as well as its waist, so it starts
            // in gentler folds: seeded as deep as a plain gathered peplum's, a cropped top's big balloon crumpled into
            // fins above the fin check's count, 2026-11-06.)
            const af = knob("__af") ?? (extra.under?.length && /peplum/i.test(pc.name) ? 2 : 3);
            const A = Math.min(knob("__acap") ?? 5, af * Math.sqrt(gather - 1) / k);
            const ph = (k * q.x) / gather;
            return ringAt(sp, arcOf(q), c, isBack, 1 + A * (1 + Math.sin(ph)) + lv * 0.12);
          }
          return ringAt(sp, arcOf(q), c, isBack, 2 + lv * 0.15);
        },
        thick,
        [],
        // (Pressed pleats on a finer mesh cut along each fold, so the fold's step and the shadow under it are crisp.)
        // (A heavily gathered skirt on a finer one too: its many folds need more than a point or two across each.)
        // (A full circle's on a coarser one: twice a half circle's cloth, a maxi took 35 to 40 s to sew, past All round's
        // 30 s limit, so a ball gown showed its drawing as "too new" (SD4). Its flutes are 15 cm and more across, so a
        // point every 2.3 cm still draws them, and it sews in about half the time; bug hunt, Dec 25. Only under a top with
        // a level hem: a circle maxi skirt on its own, high-low in silk, came round through itself on the coarser mesh.)
        pc.meta.pleatFolds ? 1.2 : ((pc.meta.gatherShown as number | undefined) ?? 1) > 2 || (fineGathers && ((pc.meta.gatherShown as number | undefined) ?? 1) > 1.05 && !pc.meta.tier) ? (knob('__gh') ?? GATHER_MESH) : R && span > Math.PI * 0.99 && torso.length && !o.shapedHem ? (knob('__circleMesh') ?? CIRCLE_MESH) : 1.6,
        creasesOf(pc),
      );
      levelOf.set(p, level);
      const top = (isBack ? back : front).filter((t) => t.role === 'front' || t.role === 'back');
      // (A bodice cut whole: its waist's right half, which is the half the skirt is drafted to; the skirt's mirror lies
      // under the bodice's other half.)
      if (top.length) sew(seams, B.chain(top, toHem ? 'hem' : 'waist', out, top.some((t) => t.pc.meta.whole) ? (q) => q.x >= -1e-6 : undefined), B.chain([p], 'waist', out));
      (isBack ? back : front).push(p);
    }
    const pf = B.panels.filter((p) => p.role === 'peplum-front');
    const pb = B.panels.filter((p) => p.role === 'peplum-back');
    if (pf.length && pb.length) {
      const before = seams.length;
      // (A skirt sewn whole has a side seam each side: the wearer's left sewn to the left and the right to the right.)
      if ([...pf, ...pb].some((p) => p.pc.meta.whole))
        for (const sign of [1, -1]) {
          const onSide = (q: P) => q.x * sign > 0;
          sew(seams, B.chain(pf, 'side', levelOf.get(pf[0])!, onSide), B.chain(pb, 'side', levelOf.get(pb[0])!, onSide));
        }
      else sew(seams, B.chain(pf, 'side', levelOf.get(pf[0])!), B.chain(pb, 'side', levelOf.get(pb[0])!));
      // A side slit: the seam left open from the hem up to the slit's end (measured up the seam from the hem).
      if (extra.slitCm) {
        const open = new Set<number>();
        const openTo = new Map<number, number>();
        for (const p of [...pf, ...pb]) {
          const byY = [...new Set((p.mesh.runs.side ?? []).flat())].sort((a, b) => p.mesh.pts[b].y - p.mesh.pts[a].y);
          let dist = 0;
          byY.forEach((i, k) => {
            if (k) dist += Math.hypot(p.mesh.pts[i].x - p.mesh.pts[byY[k - 1]].x, p.mesh.pts[i].y - p.mesh.pts[byY[k - 1]].y);
            if (dist < extra.slitCm!) {
              open.add(p.base + i);
              openTo.set(p.base + i, dist);
            }
          });
        }
        for (const p of pf) slitEdges.push({ p, ids: [...open].filter((g) => g >= p.base && g < p.base + p.mesh.pts.length), toHem: openTo, sign: -1 });
        for (const p of pb) slitEdges.push({ p, ids: [...open].filter((g) => g >= p.base && g < p.base + p.mesh.pts.length), toHem: openTo, sign: 1 });
        const kept = seams.slice(before).filter((q) => !open.has(q.i) || (!open.has(q.j) && !open.has(q.k)));
        seams.length = before;
        seams.push(...kept);
      }
    }
    // Gathered tiers below the yoke: each a rectangle, a quarter of its round each side of the body, gathered onto
    // the edge above and hanging from it.
    if (extra.tiers?.length) {
      let above = { f: { panels: pf, tag: 'tier' }, b: { panels: pb, tag: 'tier' } };
      const edgeC = (panels: Panel[], tag: string) => {
        const ids = panels.flatMap((p) => (p.mesh.runs[tag] ?? []).flat().map((i) => p.start[i][1]));
        return ids.length ? ids.reduce((a, b) => a + b, 0) / ids.length : 0;
      };
      let c0 = (edgeC(pf, 'tier') + edgeC(pb, 'tier')) / 2;
      // How far out each seam stands (0 the yoke's lower edge, i below tier i): 2.5 cm at the yoke, more with the square
      // root of the cloth gathered into the skirt so far.
      const topRound = extra.tiers[0].gatheredTo || 1;
      const tierOff = (i: number) => 2.5 + (knob('__tierFlare') ?? 3) * Math.sqrt(Math.max(0, (i ? extra.tiers![i - 1].round : topRound) / topRound - 1));
      // One set of folds for every tier, so many to a quarter as fit the yoke's quarter at about 5 cm each.
      const folds = Math.max(2, Math.round(quarterArc(sp, c0, false, 2.5) / (knob('__tierLam') ?? 5)));
      for (const [ti, band] of extra.tiers.entries()) {
        const pair: Record<'f' | 'b', Panel> = {} as never;
        for (const side of ['f', 'b'] as const) {
          const isBack = side === 'b';
          const w = band.round / 4;
          const h = band.depth;
          const outline = new Path(pt(0, 0)).line(pt(w, 0), 'waist').line(pt(w, h), 'side').line(pt(0, h), 'hem').line(pt(0, 0), 'fold');
          outline.closed = true;
          const pc = { name: `${band.name} ${isBack ? 'back' : 'front'}`, outline, lines: [], grain: [pt(w / 2, 1), pt(w / 2, h - 1)], notches: [], labels: [], cut: '', seamAllowance: 1, allowances: {}, meta: { gathered: band.ratio, tier: true } } as unknown as Piece;
          const g = band.ratio;
          const lam = 6;
          const k = TAU / lam;
          const A = Math.min(3, (2 * Math.sqrt(Math.max(0, g - 1))) / k);
          const top = c0;
          // Each tier laid across exactly its own quarter of the round, front or back, as it is sewn: tier 1 onto the
          // yoke's quarter, tier 2 onto tier 1's hem, and so on. Each seam stands a little further out than the one above,
          // as the cloth gathered into it pushes it out, and the rest of each tier's width starts in soft folds, the same
          // folds all the way down so they meet at every seam. (Laid on an arc as long as the tier above's whole width,
          // tier 2 and 3 started past the side seam and round into the back; pulled back, they left gaps at the seams and
          // folded fins in the bottom tier, and the skirt fell back to its drawing, 2026-11-13.)
          const offTop = tierOff(ti);
          const offHem = tierOff(ti + 1);
          // (A single band, a drop yoke's lower skirt or a ruffle, keeps the start it has always had: it sits on the edge
          // above's quarter already, and its checks all passed.)
          const start = knob('__oldTiers') || extra.tiers!.length < 2
            ? (q: P) => ringAt(sp, q.x / g, top + q.y, isBack, 2.5 + A * (1 + Math.sin((k * q.x) / g)) + (top + q.y) * 0.02)
            : (q: P) => {
                const t = Math.min(1, Math.max(0, q.y / h));
                const c = top + q.y;
                const off = offTop + (offHem - offTop) * t;
                const Q = quarterArc(sp, c, isBack, off);
                const u = Math.min(1, Math.max(0, q.x / w));
                const spare = w / Math.max(1, Q);
                // (Deep enough that the tier's whole width starts in its folds, up to 3 cm: started shallower, the rest was
                // squeezed flat and crumpled into sharp creases on the finer mesh tight gathers need, Cat Nov 12: "Tight gathers".)
                const Af = knob('__tierSqrtFold') ? Math.min(3, (2 * Math.sqrt(Math.max(0, spare - 1))) / k) : foldDepth(spare, Q / folds, knob('__tierAcap') ?? o.tierFoldCap ?? 3);
                return ringAt(sp, u * Q, c, isBack, off + Af * (1 + Math.sin(TAU * folds * u)));
              };
          // (On a finer mesh than plain cloth, 1.2 cm, so tight gathers can form: at 1.6 cm they could only be wide waves.)
          const p = B.add(pc, isBack ? 'peplum-back' : 'peplum-front', start, thick, [], extra.tiers!.length > 1 && !knob('__oldTiers') ? knob('__tierMesh') ?? 1.2 : 1.6);
          const ab = isBack ? above.b : above.f;
          sew(seams, B.chain(ab.panels, ab.tag, out), B.chain([p], 'waist', out));
          (isBack ? back : front).push(p);
          pair[side] = p;
        }
        sew(seams, B.chain([pair.f], 'side', down), B.chain([pair.b], 'side', down));
        above = { f: { panels: [pair.f], tag: 'hem' }, b: { panels: [pair.b], tag: 'hem' } };
        c0 += band.depth;
      }
    }
    // A balloon hem: the shorter underskirt hangs inside, and the longer, fuller outer skirt is gathered onto its hem,
    // so the outer puffs out and turns under.
    if (extra.under?.length && pf.length && pb.length) {
      for (const p of [...pf, ...pb]) p.thick.forEach((_, i) => (p.thick[i] += 1.2));
      const uf: Panel[] = [];
      const ub: Panel[] = [];
      for (const pc of extra.under) {
        const isBack = /back/i.test(pc.name);
        const { pts, tags } = pc.outline.taggedPoints(12);
        const w = pts.filter((_, i) => tags[i] === 'waist' || tags[i - 1] === 'waist');
        const wy = w.length ? w.reduce((t, q) => t + q.y, 0) / w.length : 0;
        // (Hung from where its outer hangs: a lowered peplum's from the bodice's hem, else the waist seam.)
        const uDrop = pc.meta.sewnTo === 'hem' ? hemDrop : extra.drop ?? 0;
        const p = B.add(pc, isBack ? 'peplum-back' : 'peplum-front', (q) => ringAt(sp, q.x, q.y - wy + uDrop, isBack, 1 + (q.y - wy) * 0.08), thick * 0.6);
        p.hidden = true;
        (isBack ? ub : uf).push(p);
        (isBack ? back : front).push(p);
      }
      for (const [o, u] of [[pf, uf], [pb, ub]] as const) {
        sew(seams, B.chain([...o], 'waist', out), B.chain(u, 'waist', out));
        sew(seams, B.chain([...o], 'balloon', out), B.chain(u, 'balloon', out));
      }
      sew(seams, B.chain(uf, 'side', down), B.chain(ub, 'side', down));
    }
  }
}

// Collars: each stands up from the neck (or from its stand), and turns down at its roll line if it has one.
export function layCollars({ extra, sp, B, back, out, front, thick, poppedPanels, stiffPanels, seams, o }: Pick<DrapeState, 'extra' | 'sp' | 'B' | 'back' | 'out' | 'front' | 'thick' | 'poppedPanels' | 'stiffPanels' | 'seams' | 'o'>) {
  if (extra.collars?.length && !knob("__noCol")) {
    const neckC = sp.cOf(-1.47);
    const fromFold = (pc: Piece) => {
      const f = pc.outline.taggedPoints(4);
      const fx = f.pts.filter((_, i) => f.tags[i] === 'fold' || f.tags[i - 1] === 'fold');
      // A fold down the centre back; a collar drawn with its centre back on x = 0 and only a stub tagged fold has it there.
      // (A band closed by a back zip is cut on the fold at the centre front: its centre back is the edge on x = 0.)
      const tall = pc.meta.foldAt !== 'centre front' && fx.length > 1 && Math.max(...fx.map((q) => q.y)) - Math.min(...fx.map((q) => q.y)) > 1;
      const at = tall ? fx.reduce((t, q) => t + q.x, 0) / fx.length : Math.min(...f.pts.map((q) => q.x));
      return (q: P) => Math.abs(q.x - at);
    };
    const bodyNeck = B.chain(back.filter((t) => t.role === 'back'), 'neck', out);
    const frontNeck = B.chain(front.filter((t) => t.role === 'front'), 'neck', (q) => q.y);
    const ext = B.chain(front.filter((t) => t.role === 'front'), 'opening-neck', (q) => -q.x);
    const joinChains = (...cs: Chain[]): Chain => {
      const ids: number[] = [];
      const ss: number[] = [];
      let off = 0;
      for (const c of cs) {
        if (!c.ids.length) continue;
        c.ids.forEach((i, n) => {
          ids.push(i);
          ss.push(c.s[n] + off);
        });
        off = ss[ss.length - 1];
      }
      return { ids, s: ss };
    };
    let standTop: { panel: Panel; key: (q: P) => number } | undefined;
    for (const drafted of extra.collars) {
      const c = { ...drafted, pc: foldCorner(drafted.pc) };
      const pc = c.pc;
      const roll = c.roll;
      const lift = c.onStand ? 3 : 0;
      // A popped collar (a tailored collar with no roll) stands up round the neck: from its neck edge up to its fall.
      const popped = !roll && pc.outline.tags.includes('gorge');
      // A flat collar (a peter pan): drafted lying on the bodice's own neckline, it lies out from the neck seam over the
      // shoulders and chest, each point as far out along the body's surface as it is cut from the neck edge. (Placed as
      // the others are, by its height above the neck edge, it stood up round the neck as a band and flapped.)
      const flat = !roll && !popped && !c.onStand && !!pc.meta.flat && !knob('__noFlatCollar');
      const tp = pc.outline.taggedPoints(2);
      const nk = tp.pts.filter((_, i) => tp.tags[i] === 'neck');
      // (Its neck edge curves round from the centre back to the centre front, so a point's place along it is its
      // distance along the edge, not across the piece: measured across, the front half of the edge read as the back
      // half again, and the collar was sewn on doubled back over its own shoulder.)
      const alongNeck = (): ((q: P) => number) => {
        const run = [...nk];
        let cut = 0;
        let worst = 0;
        for (let k = 1; k < run.length; k++) {
          const d = Math.hypot(run[k].x - run[k - 1].x, run[k].y - run[k - 1].y);
          if (d > worst) {
            worst = d;
            cut = k;
          }
        }
        // (The tag may run on round the outline's start: joined back up at the one long step.)
        const med = run.length > 2 ? [...run.slice(1).map((q, k) => Math.hypot(q.x - run[k].x, q.y - run[k].y))].sort((a, b) => a - b)[Math.floor((run.length - 1) / 2)] : worst;
        const pts = cut && worst > 3 * med ? [...run.slice(cut), ...run.slice(0, cut)] : run;
        const byFold = fromFold(pc);
        if (byFold(pts[0]) > byFold(pts[pts.length - 1])) pts.reverse();
        const s = [0];
        for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
        return (q: P) => {
          let b = 0;
          let bd = Infinity;
          pts.forEach((n, k) => {
            const d = Math.hypot(n.x - q.x, n.y - q.y);
            if (d < bd) {
              bd = d;
              b = k;
            }
          });
          return s[b];
        };
      };
      // A hood (two pieces, seamed down the centre back and over the crown, worn down): it hangs from the neck seam
      // down the back as a pouch, its centre seam down the spine, its face edge the pouch's side and bottom, and the
      // front ends of its neck edge round on the chest. (Placed as a collar it was wrapped round the neck 10x stretched.)
      const hood = !!pc.meta.hood && !knob('__noHood');
      const hoodNeck = (() => {
        // Its neck edge from the centre back end (the piece's far x) round to the centre front end (x = 0): one curve,
        // so the tagged points are its two ends; a point's place along it is its share of the way across.
        // (A tagged point starts its segment: the edge's far end is the point after its last segment.)
        const ends = tp.pts.filter((_, i) => tp.tags[i] === 'neck' || tp.tags[(i + tp.pts.length - 1) % tp.pts.length] === 'neck');
        const xs = ends.map((q) => q.x);
        const [cf, cb] = [Math.min(...xs), Math.max(...xs)];
        const span = cb - cf || 1;
        const yOf = (x: number) => {
          const a = ends.find((q) => q.x === cb) ?? ends[0];
          const b = ends.find((q) => q.x === cf) ?? ends[0];
          return a.y + ((b.y - a.y) * (cb - x)) / span;
        };
        return { key: (q: P) => Math.min(span, Math.max(0, cb - q.x)), total: span, yAt: (q: P) => yOf(q.x) };
      })();
      const key = hood ? hoodNeck.key : flat && nk.length > 1 ? alongNeck() : fromFold(pc);
      const capeFolds = flat && pc.meta.cape && !knob('__capeNoFolds') ? capeFold(pc) : undefined;
      // Where on the top's neckline, as laid, a cape's neck point at `k` cm along its neck edge is sewn: the front piece
      // from the centre front (the front neck runs from the shoulder), the back from the centre back.
      const capeSeamAt = (() => {
        if (!flat || !pc.meta.cape || knob('__capeRing')) return undefined;
        const chain = capeFromFront(pc) ? frontNeck : bodyNeck;
        if (chain.ids.length < 2) return undefined;
        const total = Math.max(...nk.map((m) => key(m))) || 1;
        const L = chain.s[chain.s.length - 1] || 1;
        const startOf = (g: number): V3 => {
          const bp = B.panels.find((x) => g >= x.base && g < x.base + x.mesh.pts.length)!;
          return bp.start[g - bp.base] as V3;
        };
        return (k: number): V3 => {
          const share = Math.min(1, Math.max(0, k / total));
          const t = (capeFromFront(pc) ? 1 - share : share) * L;
          let j = 1;
          while (j < chain.s.length - 1 && chain.s[j] < t) j++;
          const d = chain.s[j] - chain.s[j - 1];
          const u = d > 1e-9 ? Math.min(1, Math.max(0, (t - chain.s[j - 1]) / d)) : 0;
          const A = startOf(chain.ids[j - 1]);
          const Bp = startOf(chain.ids[j]);
          return [0, 1, 2].map((m) => A[m] * (1 - u) + Bp[m] * u) as V3;
        };
      })();
      const hoodBox = hood ? { x0: Math.min(...tp.pts.map((q) => q.x)), D: Math.max(...tp.pts.map((q) => q.x)) - Math.min(...tp.pts.map((q) => q.x)), top: Math.min(...tp.pts.map((q) => q.y)), bottom: Math.max(...tp.pts.map((q) => q.y)) } : undefined;
      // The hood's centre seam as the piece's far edge: its x at a height up its side (it curves in to the nape), and
      // its height across the top (the crown's curve), so a point's way across is measured from the seam itself.
      const hoodSeam = (() => {
        if (!hood || !hoodBox) return undefined;
        const cp = pc.outline.taggedPoints(1);
        const on = cp.pts.filter((_, i) => cp.tags[i] === 'centre' || cp.tags[(i + cp.pts.length - 1) % cp.pts.length] === 'centre');
        const xMax = hoodBox.x0 + hoodBox.D;
        // The crown: the seam's highest point; below it the seam is the side, above it the top.
        const crown = on.reduce((b, q) => (q.x > b.x ? q : b), on[0]);
        const side = on.filter((q) => q.y >= crown.y - 0.01).sort((a, b) => a.y - b.y);
        const top = on.filter((q) => q.y <= crown.y + 0.01).sort((a, b) => a.x - b.x);
        const lerp = (pts: P[], v: number, by: 'x' | 'y', out: 'x' | 'y') => {
          if (!pts.length) return by === 'y' ? xMax : hoodBox.top;
          if (v <= pts[0][by]) return pts[0][out];
          for (let k = 1; k < pts.length; k++)
            if (v <= pts[k][by]) {
              const f = (v - pts[k - 1][by]) / (pts[k][by] - pts[k - 1][by] || 1);
              return pts[k - 1][out] + (pts[k][out] - pts[k - 1][out]) * f;
            }
          return pts[pts.length - 1][out];
        };
        return { xAt: (y: number) => (y >= crown.y ? lerp(side, y, 'y', 'x') : xMax), yTop: (x: number) => (x <= crown.x ? lerp(top, x, 'x', 'y') : crown.y) };
      })();
      // The hood hung from its neck seam: from the level c0 the seam point below q settled at, and the arc round from
      // the centre back that point lies at.
      const hoodHang = hood && hoodBox
        ? (q: P, c0: number, fracNeck: number, cSeam: number): V3 => {
            // The piece as a square: p across from its centre seam (0) to its face edge (1), u up from its neck edge (0)
            // to its top (1). Hung down the back, the centre seam (up the piece's far edge and back across its top)
            // is the pouch's spine, down = u (1 + p), and the face edge runs from the neck round the shoulder's side
            // down to the spine's foot, across = p (1 - u): a map with no fold in it. The cloth's spare length along
            // the spine folds inside the pouch (not drawn); nothing is stretched.
            const H0 = hoodBox.bottom - hoodBox.top || 1;
            const xC = hoodSeam ? hoodSeam.xAt(q.y) - hoodBox.x0 : hoodBox.D;
            const pp = Math.min(1, Math.max(0, (hoodBox.x0 + xC - q.x) / (xC || 1)));
            const u = Math.min(1, Math.max(0, (hoodBox.bottom - q.y) / H0));
            // (The top at this x: the crown's curve, which is the centre seam too, so the pouch closes on its spine
            // all along it.)
            const uTop = Math.min(1, Math.max(u, (hoodBox.bottom - (hoodSeam ? hoodSeam.yTop(q.x) : hoodBox.top)) / H0));
            const Ld = H0 * (knob('__hoodLen') ?? 0.6);
            // (The pouch hangs as wide as the shoulders for most of its length, then rounds in to its foot: the face
            // edge runs straight down the side before it curves in to meet the spine.)
            const u0 = Math.min(knob('__hoodRound') ?? 0.4, uTop - 0.01);
            const th = u <= u0 ? 0 : (Math.PI / 2) * Math.min(1, (u - u0) / (uTop - u0));
            const across = pp * Math.cos(th);
            // Which way round the body it lies: along the neck seam at the seam (its share of the way from the centre
            // back to the centre front), across the pouch below it. (All from the one level, the nape's: hung each
            // from the level its own bit of seam settled at, two neighbours on the sloping front neckline walked
            // down to places 10 cm apart.)
            const half = halfAt(c0);
            const arcNeck = fracNeck * half;
            const arcPouch = across * quarterAt(c0) * (knob('__hoodW') ?? 0.65);
            // The cloth above the front of the seam first goes back over the shoulder's top to the pouch's side, a
            // centimetre round for each centimetre cut, and only then hangs down. (Swept round as it went down, it
            // passed over the shoulder's point and was stretched 3x between the neck and the shoulder.)
            const arcSide = quarterAt(c0) * (knob('__hoodW') ?? 0.65);
            const sweep = Math.max(0, arcNeck - arcSide);
            const s0 = u * H0;
            const t = Math.min(1, s0 / Math.max(sweep, 1e-6));
            const arcTop = arcNeck + (Math.min(arcNeck, arcSide) - arcNeck) * t;
            const down = (sN: number) => ((Math.max(0, sN - sweep) * (1 + pp)) / 2) * (Ld / H0);
            // (Round the foot the cloth comes down as a quarter circle, not a straight slant to the spine.)
            const d = th > 0 ? down(u0 * H0) + (down(uTop * H0) - down(u0 * H0)) * Math.sin(th) : down(s0);
            // (Down the pouch the cloth drifts from where it hangs to its own place across it: the face edge straight
            // down the side, then round in to the spine's foot. The spine itself stays on the centre, wherever the
            // seam's nape end settled.)
            const g = Math.max(Math.min(1, d / (Ld * (knob('__hoodDrift') ?? 0.5))), 1 - Math.min(1, across / 0.1));
            const at = ringAt(sp, arcTop + (arcPouch - arcTop) * g, c0, true, 0);
            const a = Math.atan2(at[0], at[2]);
            // Straight down from the seam, lying on the body wherever the body below is wider than the neck it hangs
            // from (the shoulders, the back). (Walked out along the body's surface instead, as a flat collar is, the
            // cloth went out level over the shoulders and the back's slope and hung only 11 cm below the nape.)
            // Hanging cloth bridges straight from the seam to where it first meets the body (the shoulders' top from
            // the side of the neck), so it lies on the body's profile's outer hull, not on each level's own width.
            // (The cloth sweeping back over the shoulder runs along its own bit of seam, which on the front sits lower
            // than the nape: swept round at the nape's level it sat 6 cm above the front neck seam, and the seat
            // blend below tore it. By the end of the sweep it is at the nape's level.)
            const cI = c0 + d + (cSeam - c0) * (1 - t);
            const rI = Math.max(hoodHull(a, c0, d), sp.bodyR(a, cI));
            // (The pouch rounds out from the back in its middle and comes back in at its foot.)
            const bulge = (knob('__hoodOff') ?? 4) * Math.sin(Math.PI * Math.min(1, d / Ld)) * (1 - 0.5 * across);
            const R = rI + 1 + bulge;
            return [Math.sin(a) * R, cI, Math.cos(a) * R];
          }
        : undefined;
      // The body's profile down from a level at an angle, as a hung cloth lies on it: the outer hull of its widths,
      // every half centimetre down, at angles 5 degrees apart (read off between them: the body's table is uneven round
      // the shoulder, and two points a degree apart hung 6 cm apart).
      const hoodHulls = new Map<string, number[]>();
      const hoodHull = (a: number, c0: number, d: number): number => {
        const STEP = Math.PI / 36;
        const DS = 0.5;
        const N = 80;
        const hull = (ak: number, ck: number): number[] => {
          const key = `${ak},${ck}`;
          const hit = hoodHulls.get(key);
          if (hit) return hit;
          const r = Array.from({ length: N + 1 }, (_, k) => sp.bodyR(ak, ck + k * DS));
          // The upper hull from the top down: a point under the line between its neighbours on the hull is lifted to it.
          const hv: number[] = [0];
          for (let k = 1; k <= N; k++) {
            while (hv.length > 1) {
              const [i, j] = [hv[hv.length - 2], hv[hv.length - 1]];
              if ((r[j] - r[i]) * (k - i) >= (r[k] - r[i]) * (j - i)) break;
              hv.pop();
            }
            hv.push(k);
          }
          const out = new Array<number>(N + 1);
          for (let h = 1; h < hv.length; h++) {
            const [i, j] = [hv[h - 1], hv[h]];
            for (let k = i; k <= j; k++) out[k] = r[i] + ((r[j] - r[i]) * (k - i)) / (j - i);
          }
          hoodHulls.set(key, out);
          return out;
        };
        const ai = Math.abs(a) / STEP;
        const k0 = Math.min(35, Math.floor(ai));
        const fa = ai - k0;
        const ck = Math.round(c0 * 2) / 2;
        const di = Math.min(N - 1e-6, d / DS);
        const n0 = Math.floor(di);
        const fd = di - n0;
        const at = (ak: number) => {
          const h = hull(ak, ck);
          return h[n0] * (1 - fd) + h[n0 + 1] * fd;
        };
        return at(k0 * STEP) * (1 - fa) + at((k0 + 1) * STEP) * fa;
      };
      const quarterCache = new Map<string, number>();
      const ringTo = (c: number, steps: number) => {
        const ck = `${Math.round(c * 4) / 4},${steps}`;
        const hit = quarterCache.get(ck);
        if (hit !== undefined) return hit;
        const rOf = (a: number, c: number) => sp.bodyR(a, c);
        let t = 0;
        let [px, pz] = [0, -rOf(Math.PI, c)];
        for (let k = 1; k <= steps; k++) {
          const a = Math.PI * (1 - k / 180);
          const r = rOf(a, c);
          const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
          t += Math.hypot(x - px, z - pz);
          [px, pz] = [x, z];
        }
        quarterCache.set(ck, t);
        return t;
      };
      const quarterAt = (c: number) => ringTo(c, 90);
      const halfAt = (c: number) => ringTo(c, 180);
      // A pussy bow: a bias strip folded along its length, standing as a band round the neck, running on past the
      // centre front into a tie that hangs down the front (worn untied). A neck ruffle: a strip folded along its
      // length and gathered into the neck seam, standing up round the neck in soft waves, deeper towards its edge.
      // (Both placed round the neck by the length they were cut, they wrapped round the body again: the tie went on
      // round the back and the ruffle twice round.)
      const bow = !!pc.meta.bow && !roll && !knob('__noBow');
      const gather = typeof pc.meta.ruffle === 'number' && !roll && !knob('__noRuf') ? (pc.meta.ruffle as number) : 0;
      const ys = tp.pts.map((q) => q.y);
      const H = Math.max(...ys) - Math.min(...ys);
      // (The strip's neck edge is one straight run: its length, corner to corner.)
      const neckRun = tp.tags.reduce((t, g, i) => (g === 'neck' ? t + Math.hypot(tp.pts[(i + 1) % tp.pts.length].x - tp.pts[i].x, tp.pts[(i + 1) % tp.pts.length].y - tp.pts[i].y) : t), 0) || 1;
      // (Half way round the neck ring, from the centre back to the centre front: the strip's neck edge is spread over
      // it however long it was cut, so its centre front comes to the body's.)
      const ringHalf = (() => {
        let t = 0;
        const c0 = neckC - 1;
        let [px, pz] = [0, -sp.bodyR(Math.PI, c0)];
        for (let k = 1; k <= 180; k++) {
          const a = Math.PI * (1 - k / 180);
          const r = sp.bodyR(a, c0);
          const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
          t += Math.hypot(x - px, z - pz);
          [px, pz] = [x, z];
        }
        return t;
      })();
      const neckY = nk.length ? nk.reduce((t, q) => t + q.y, 0) / nk.length : 0;
      const neckLen = nk.length ? Math.max(...nk.map((q) => key(q))) : 1;
      const p = B.add(
        pc,
        'collar',
        (q, turned) => {
          const r = turned && roll ? reflectRoll(q, roll, c.roll2) : q;
          if (popped) {
            // Round the neck as a cone: each point at the angle of the neck point below it (centre back to the
            // gorge), rising by its height above the neck edge and leaning out a little as it rises.
            let n = nk[0];
            let bd = Infinity;
            for (const k of nk) {
              const d = Math.hypot(k.x - q.x, k.y - q.y);
              if (d < bd) {
                bd = d;
                n = k;
              }
            }
            const up = Math.abs(q.y - neckY);
            const a = Math.PI * (1 - 0.9 * Math.min(1, key(n) / (neckLen || 1)));
            const R = sp.bodyR(a, neckC) + 1 + up * (knob("__popOut") ?? 0.25);
            return [Math.sin(a) * R, neckC - 1 - up * 0.9, Math.cos(a) * R];
          }
          if (bow || gather) {
            const s0 = key(q);
            const arc = Math.min(1, s0 / neckRun) * ringHalf;
            const d = Math.min(H, Math.abs(q.y - neckY));
            // Folded along its middle: both layers stand together, the outer a little outside the inner.
            const up = Math.min(d, H - d);
            const outer = d > H / 2 ? 1 : 0;
            const c0 = neckC - 1;
            const wave = gather ? Math.sin((s0 / (knob('__rufLam') ?? 6)) * TAU) * (knob('__rufAmp') ?? 0.8) * (up / (H / 2)) : 0;
            const band = ringAt(sp, arc, c0 - up * 0.95, true, 1 + up * (gather ? 0.25 : 0.1) + outer * 0.4 + wave);
            if (!bow || s0 < neckRun - 3) return band;
            // The tie: from the centre front down the front of the body, the strip's width across, turned down over
            // the last few centimetres of the band.
            const tie = ringAt(sp, 0.6 + up, c0 + Math.max(0, s0 - neckRun), false, 1.5 + outer * 0.4);
            const t = Math.max(0, Math.min(1, (s0 - (neckRun - 3)) / 6));
            return [0, 1, 2].map((k) => band[k] * (1 - t) + tie[k] * t) as V3;
          }
          if (hood && hoodHang) return hoodHang(q, neckC - 1, hoodNeck.key(q) / hoodNeck.total, neckC - 1);
          if (flat) {
            let n = nk[0];
            let w = Infinity;
            for (const k of nk) {
              const d = Math.hypot(k.x - q.x, k.y - q.y);
              if (d < w) {
                w = d;
                n = k;
              }
            }
            // (A cape starts from where its neck seam lies on the top's neckline, as laid: started from a ring round the
            // neck at the nape's level, on a scoop or square neck it was 5 to 10 cm above its seam and crumpled as it
            // was pulled down to it.)
            const onSeam = capeSeamAt ? capeSeamAt(key(n)) : undefined;
            const c0 = onSeam ? onSeam[1] : neckC - 1;
            const at = onSeam ?? ringAt(sp, key(n), c0, !capeFromFront(pc), 0);
            const a = Math.atan2(at[0], at[2]);
            // Out along the surface from the neck seam: nearly level over the shoulder's top, down over the chest and back.
            // (The body table steps out at the shoulder's ridge: where the body just below is wider than the point has
            // reached, the point goes out level to meet it before it goes down.)
            let cI = c0;
            let rI = onSeam ? Math.max(sp.bodyR(a, cI), Math.hypot(onSeam[0], onSeam[2])) : sp.bodyR(a, cI);
            // (A cape's way down: 0 going out level, a quarter turn hanging straight down.)
            let th = 0;
            for (let left = w; left > 0; left -= 0.25) {
              const step = Math.min(0.25, left);
              const below = sp.bodyR(a, cI + 0.25);
              // (A cape hangs straight down from the widest of the shoulders, as cloth with weight does, not in along the
              // body under it: laid on the body, its hem lay tucked in round the waist and the cape stood out as a puff.)
              // A cape goes out over the shoulder down its slope, not level from the neck (level, it stood above the
              // shoulder and its tips stood up as points), and turns down over the shoulder's end on a curve, not a
              // corner.
              if (pc.meta.cape && !knob('__capeLay')) {
                if (rI + 1e-6 < below && th === 0) {
                  const slope = Math.min(knob('__capeSlope') ?? 3, (below - rI) / 0.25);
                  const dc = step / Math.sqrt(1 + slope * slope);
                  cI += dc;
                  rI = Math.min(below, rI + slope * dc);
                  continue;
                }
                th = Math.min(Math.PI / 2, th + step / (knob('__capeRound') ?? 4));
                rI += step * Math.cos(th);
                cI += step * Math.sin(th);
                continue;
              }
              if (rI + 1e-6 < below) {
                rI = Math.min(below, rI + step);
                continue;
              }
              const slope = (below - rI) / 0.25;
              cI += step / Math.sqrt(1 + slope * slope);
              rI = sp.bodyR(a, cI);
            }
            let R = Math.max(rI, sp.bodyR(a, cI)) + 1 + (knob('__flatOff') ?? 0.4);
            if (capeFolds) R += capeFolds(q, R, w);
            return [Math.sin(a) * R, cI, Math.cos(a) * R];
          }
          const cc = neckC - 1 - lift + r.y;
          // The fall lies out over the stand and spreads as it goes down onto the shoulders: its longer outer edge
          // takes a wider ring, so it starts smooth rather than ruffled.
          const beyond = turned && roll ? Math.max(0, cc - (neckC - 1 - lift + Math.max(roll[0].y, roll[1].y))) : 0;
          // (A shirt's fall, turned down over its stand, flares out from the roll as its longer outer edge lets it: the
          // further from the fold, the further out from the neck.)
          const flare = turned && roll && !pc.outline.tags.includes('gorge') ? Math.hypot(q.x - r.x, q.y - r.y) / 2 : 0;
          // (A funnel stands away from the neck as it rises: its top edge is cut longer than its neck edge. Set on the
          // neck's own ring it overran the ring's length, and the two halves' front ends crossed at the centre front.)
          const funnel = pc.meta.band === 'funnel' && !knob('__noFunnel') ? Math.max(0, neckY - r.y) * (knob('__funOut') ?? 0.3) : 0;
          return ringAt(sp, key(q) * (knob("__ck") ?? 1), cc, true, 1 + funnel + (turned ? 1.2 + beyond * 0.25 + flare * (knob('__fallOut') ?? 0.7) : 0));
        },
        thick,
        roll ? (c.roll2 ? [roll, c.roll2] : [roll]) : [],
        1.2,
      );
      if (popped) poppedPanels.push(p);
      // A shirt's collar and stand (no lapel: no gorge) are interfaced: they keep the shape they were set in round the
      // neck, moved only as the seam each is sewn by moves.
      // (A flat collar is soft cloth lying on the shoulders: it settles with the body under it, not re-set stiff.)
      else if (!p.mesh.runs.gorge && !knob('__softCollar') && !(flat && !knob('__flatStiff')) && !(hood && knob('__hoodSoft')) && !pc.meta.knit)
        // (A bow, a ruffle and a hood keep the shape they were set in, carried by the seam. A knit band is not interfaced:
        // it settles with the neck under it; kept stiff on a T-shirt's lower dropped-shoulder neck, its front flipped out.)
        stiffPanels.push({ p, by: c.onStand ? 'stand' : 'neck', roll: roll ?? undefined, key, carry: bow || gather || hood ? () => true : undefined, hang: hoodHang });
      const stiff = stiffPanels.find((x) => x.p === p);
      if (c.onStand && standTop) {
        sew(seams, B.chain([p], 'stand', key), B.chain([standTop.panel], 'stand', standTop.key));
        if (stiff) stiff.on = standTop;
      } else {
        const target = pc.meta.collarTo === 'extension' ? joinChains(bodyNeck, frontNeck, ext) : joinChains(bodyNeck, frontNeck);
        // A tailored collar's neck edge runs on along the lapel's gorge: sewn as one seam, so the short gorge end of the
        // collar isn't made to gather the whole gorge line up into a point.
        if (p.mesh.runs.gorge && !knob("__oldGorge")) sew(seams, joinChains(B.chain([p], 'neck', key), B.chain([p], 'gorge', key)), joinChains(target, B.chain(front, 'gorge', (q) => -q.x)));
        // (A shirt worn open: its stiff collar is laid on the neckline after, as it settles with the fronts turned back,
        // not sewn to it while it settles, which would hold the turned neckline up round the neck.)
        // (A cape is two pieces, each sewn to its own half of the neckline: the back to the back neck from the centre
        // back, the front to the front neck from the shoulder. Each sewn along the whole neckline, the front piece's
        // centre front was sewn to the centre back and pulled the top's front neck round the body.)
        else if (pc.meta.cape && !knob('__capeWhole')) sew(seams, capeFromFront(pc) ? B.chain([p], 'neck', (q) => -key(q)) : B.chain([p], 'neck', key), capeFromFront(pc) ? frontNeck : bodyNeck);
        else if (!(o.rollFront && stiff)) sew(seams, B.chain([p], 'neck', key), target);
        if (stiff) stiff.target = target;
        if (p.mesh.runs.stand) standTop = { panel: p, key };
      }
      if (p.mesh.runs.gorge && knob("__oldGorge")) sew(seams, B.chain([p], 'gorge', (q) => q.y * -1), B.chain(front, 'gorge', (q) => -q.x));
    }
  }
}
