// A garment's pieces laid round the body and sewn: each piece as cloth (mesh2d.ts), placed near where it is worn, its
// seams, darts, collar and sleeves joined by the outline's own tags, then settled on the body (sim.ts). What comes back
// is the cloth as the pattern cuts it, so whatever the pattern has (a peplum, a collar, a lapel turned back) is there.
import { P, Path, p as pt } from '../geometry';
import type { TierBand } from '../skirtVolume';
import { Piece } from '../piece';
import type { BodiceDraft } from '../bodice';
import type { OuterDraft } from '../outerwear';
import { isBishop, type SleeveDraft } from '../sleeve';
import type { DressDraft } from '../dress';
import type { SkirtDraft } from '../skirt';
import type { TrousersDraft } from '../trousers';
import { quarterArc } from './quarterArc';
import { foldDepth, layTierGathers } from './tierGathers';
import { dartsOf } from '../marks';
import { yokesJoined } from '../seams';
import { SimInput, simulate } from './sim';
import { trouserDetails } from './trouserLines';
import { levelSkirtHem } from './levelHem';
import { closeHemCorners } from './hemCorners';
import { Space, boxed } from './space';
import { fairBiasSkirt } from './biasFair';
import { knob, setKnob } from './knob';
import { bishopRound } from './bishopRound';
import { frontPins, tapeRollLines } from './rollLine';
import { boxPoint } from './boxPleats';
import { fairFrontCentre } from './fairFront';
import { pressCollar, standStiff } from './structured';
import { cropHold } from './cropHold';
import { fanned, flutterPlace, holdLantern, lanternPlace } from './flutter';
import { closeBalloonHem } from './balloonHem';
import { droopShoulders } from './vestShoulder';
import { fitWaist } from './waistFit';
import { layTurnbackCuff } from './turnbackCuff';
import { capeFold, capeFromFront, capeRadius, seatCapeNeck } from './cape';
import { seatSleeves } from './sleeveSeat';
import { heavyChainK } from './heavyHold';
import { wholeSkirt } from './wholeSkirt';
import { fullHemLevel } from './hemWidth';
import { droppedFlareCut, selfGap } from './skirtApart';
import { madeUpSkirt } from '../skirtPockets';
import { foldCorner } from './collarFold';
import type { V3, Panel, Draped, Chain, TorsoPiece, DrapeOptions, PleatFold, DrapeExtra, SlitEdge, StiffPanel } from './drapeTypes';
import { TAU, FACED, STIFF_BEND_MAX, HOOD_BEND, stiffBendNow, STIFF_THICK, fullCircle, GATHER_MESH, GATHER_SELF_EVERY, SHADOW_CORE } from './drapeConsts';
import { halfRing, arcFromBack, ringAt, distLine, reflect } from './bodyRing';
import { Builder, sew, dartLegs, isShell } from './builder';
import { narrowed, spanOf, creasesOf, foldAt, hungSkirt } from './skirtPrep';
import { ownHalf, halfPiece, mirrorPiece, cowlFront } from './halves';
import { reflectRoll, collarsOf } from './collarsOf';
import { trouserPanels, bandGeom, laySleeveRuffle, layLegRuffle } from './extraPanels';
import { pleatsOwnLength, levelWaistAndHem, dropYokeTier, flareHem, evenTwoPieceFlare, levelGathers, biasSlip, layFlounce, seatBands, smoothFold, balloonHem } from './skirtPasses';
import { easeSleeveCap, standPuffCrown, gatherBishopHem, layCuffs, closeArmholes } from './sleevePasses';
import { easeCentreBack, hangFromStraps, fallAsCurtain, tapePlungeEdge, sewWholeBodiceWaist, closeBodiceSeams, relaxBodice, layBodiceWaist } from './topPasses';
import { holdPoppedCollars, creaseRollLines, closeTailoredNeckline, drawJacketNeckIn, layJacketNeckline, smoothCanvassedFront, smoothPlacket, layExtension, pressLapels, followLapelCollarEnds, turnTailoredCollarFall, turnShirtCollarFalls, lieStandOnShirt, smoothOpenCollars, closePoloBack, layPoloEdge, layButtonStand } from './collarPasses';
import { hangFromYoke, snapGatheredSideSeams, smoothGatheredCentres } from './gatherPasses';
import { drawNewSeams, placeButtons } from './drawPasses';
import { easeOverArmStumps, smoothFreeEdges, fillDarts, holdCoatFlare, clampToBody } from './clothPasses';
export { collarsOf } from './collarsOf';
export { isShell } from './builder';
export type { Panel, Draped, DrapeOptions } from './drapeTypes';

export function drape(sp: Space, torso: TorsoPiece[], extra: DrapeExtra, o: DrapeOptions): Draped {
  if (o.boxy) sp = boxed(sp);
  // (Not a skirt to be sewn whole, a diagonal hem's: wholeSkirt.ts.)
  if (extra.skirt) extra = { ...extra, skirt: extra.skirt.map((pc) => (pc.meta.sewWhole ? pc : halfPiece(pc))).map(narrowed) };
  const B = new Builder(sp);
  // A side slit's open edges (each point's distance up the seam from the hem), for the parting drawn after the sim.
  const slitEdges: SlitEdge[] = [];
  const poppedPanels: Panel[] = [];
  const stiffPanels: StiffPanel[] = [];
  let legs: SimInput['legs'];
  const thick = o.thick ?? 0.35;
  const front: Panel[] = [];
  const back: Panel[] = [];
  const tipC = sp.tip.c;
  // A jacket or coat flared below the waist starts as the cone its cloth makes there (each level as wide round as
  // the pieces are across), so it settles with the flare held out from the hip rather than crushed in folds onto it.
  let widthAt: ((c: number) => number) | undefined;
  const coneOf = (() => {
    if (!o.pinFront?.length) return undefined;
    const outlines = torso.map((t) => ({ pts: t.pc.outline.taggedPoints(12).pts, waistY: t.waistY }));
    const spanAt = (pts: P[], y: number) => {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
        const x = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
      return hi > lo ? hi - lo : 0;
    };
    // (Below a piece's own hem, as settled cloth can fall a few cm past where it is cut, the piece keeps its hem's width:
    // a long flared coat's last rows were given no width there, so its hem was left 4 cm inside the rows above it.)
    // (Read where the piece is still as wide as its hem, not at its lowest corner: hemWidth.ts.)
    const hemOf = outlines.map((o) => fullHemLevel(o.pts, (y) => spanAt(o.pts, y)));
    widthAt = (c: number) => 2 * outlines.reduce((t, o, i) => t + spanAt(o.pts, Math.min(c + o.waistY, hemOf[i])), 0);
    const cache = new Map<number, number>();
    return (c: number) => {
      if (c <= 0) return 1;
      const k = Math.round(c);
      if (!cache.has(k)) {
        const W = 2 * outlines.reduce((t, o) => t + spanAt(o.pts, k + o.waistY), 0);
        let G = 0;
        for (let i = 0; i < 72; i++) G += ((sp.bodyR((i / 72) * TAU - Math.PI, k) + thick + 1.5) * TAU) / 72;
        cache.set(k, Math.max(1, (W * (knob('__cone') ?? 0.9)) / G));
      }
      return cache.get(k)!;
    };
  })();
  // (Where the back's shoulder meets the neck: the arc round from the centre the front's neck point is sewn to.)
  const neckArc = (() => {
    const b = torso.find((t) => t.back);
    if (!b) return 6.5;
    const { pts, tags } = b.pc.outline.taggedPoints(4);
    const xs = pts.filter((_, i) => tags[i] === 'shoulder' || tags[(i - 1 + tags.length) % tags.length] === 'shoulder').map((q) => Math.abs(q.x));
    return xs.length ? Math.min(...xs) : 6.5;
  })();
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
  const seams: SimInput['seams'] = [];
  const down = (q: P) => q.y;
  if (extra.trousers) legs = trouserPanels(sp, B, seams, extra.trousers, o.thick ?? 0.35);
  const out = (q: P) => q.x;
  sew(seams, B.chain(front, 'shoulder', out), B.chain(back, 'shoulder', out));
  // (A piece cut whole, a one-shoulder's front and back, has a side seam each side: the wearer's left sewn to the left
  // and the right to the right, not all four runs strung into one chain.)
  if ([...front, ...back].some((p) => p.pc.meta.whole))
    for (const sign of [1, -1]) {
      const onSide = (q: P) => q.x * sign > 0;
      sew(seams, B.chain(front, 'side', down, onSide), B.chain(back, 'side', down, onSide));
    }
  else sew(seams, B.chain(front, 'side', down), B.chain(back, 'side', down));
  // Panel seams within the front and within the back (princess lines): each pair of panels sharing the tag.
  for (const group of [front, back]) {
    const withP = group.filter((p) => p.mesh.runs.princess);
    for (let i = 0; i + 1 < withP.length; i += 2) sew(seams, B.chain([withP[i]], 'princess', down), B.chain([withP[i + 1]], 'princess', down));
  }
  for (const p of [...front, ...back]) for (const [a, b] of dartLegs(p)) sew(seams, a, b);

  // What hangs from the waist (a skirt, a peplum): placed down from its waist edge, sewn to the bodice's waist if there is one.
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
        pc.meta.pleatFolds ? 1.2 : ((pc.meta.gatherShown as number | undefined) ?? 1) > 2 || (fineGathers && ((pc.meta.gatherShown as number | undefined) ?? 1) > 1.05 && !pc.meta.tier) ? (knob('__gh') ?? GATHER_MESH) : 1.6,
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

  // Collars: each stands up from the neck (or from its stand), and turns down at its roll line if it has one.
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

  // A cape's front and back pieces seamed together down the shoulder, from the neck to the hem. (Left open, the two
  // pieces' neck corners pulled apart over the shoulder's top and stretched the neck seam there 8x.)
  const capes = B.panels.filter((p) => p.role === 'collar' && p.pc.meta.cape);
  if (capes.length === 2 && !knob('__capeOpen')) sew(seams, B.chain([capes[0]], 'shoulder', capeRadius(capes[0].pc)), B.chain([capes[1]], 'shoulder', capeRadius(capes[1].pc)));

  let capRatio = 1;
  // A lantern's round down the arm, as it was laid (lanternPlace): it holds it there, see roundOf.
  const lanternRound = { ids: [] as number[], R: [] as number[] };
  let cuffPanel: Panel | undefined;
  let cuffRuffleP: Panel | undefined;
  let cuffTurnP: Panel | undefined;
  // Sleeves round the arm, sewn into the armhole.
  if (extra.sleeve?.length && !knob("__noSl")) {
    // A raglan: the sleeve in two halves, front and back, each with its shoulder piece on it. The halves lie either
    // side of the seam down the top of the arm, as cut; the shoulder pieces lie on the body's shoulders, turned back
    // to where they were cut from the bodice.
    const rag = extra.sleeve.length === 2 && extra.sleeve.every((pc) => pc.meta.raglan) && !knob('__noRaglan');
    const top = rag ? extra.sleeve.find((pc) => pc.meta.raglan === 'front')! : extra.sleeve.find((pc) => pc.meta.tailored !== 'under')!;
    const under = rag ? extra.sleeve.find((pc) => pc.meta.raglan === 'back') : extra.sleeve.find((pc) => pc.meta.tailored === 'under');
    const runTop = (pc: Piece, tag: string) => {
      const { pts, tags } = pc.outline.taggedPoints(12);
      const on = pts.filter((_, i) => tags[i] === tag || tags[i - 1] === tag);
      return on.reduce((a, b) => (b.y < a.y ? b : a), on[0]);
    };
    let period: number;
    if (under && !rag) period = runTop(top, 'front-seam').x - runTop(under, 'front-seam').x;
    else {
      const xs = (rag ? extra.sleeve : [top]).flatMap((pc) => pc.outline.points().map((q) => q.x));
      period = Math.max(...xs) - Math.min(...xs);
    }
    // (A raglan's crown is cut away: the seam down the top of the arm ends at the middle of the hem, in its place.)
    const capTop = rag
      ? (() => {
          const on = extra.sleeve.flatMap((pc) => {
            const { pts, tags } = pc.outline.taggedPoints(12);
            return pts.filter((_, i) => tags[i] === 'overarm' || tags[i - 1] === 'overarm');
          });
          return { x: on.reduce((a, b) => (b.y > a.y ? b : a), on[0]).x, y: 0 };
        })()
      : top.outline.points().reduce((a, b) => (b.y < a.y ? b : a));
    const uOf = (pc: Piece, q: P) => (pc === under && !rag ? q.x + period : q.x);
    const spOf = (pc: Piece) => {
      const { pts, tags } = pc.outline.taggedPoints(12);
      const i = tags.findIndex((t, k) => t === 'overarm' && tags[(k - 1 + tags.length) % tags.length] !== 'overarm');
      return pts[Math.max(0, i)];
    };
    // A raglan's shoulder piece: inside the outline it was turned on with; each such point turned back to where it
    // was on the bodice and placed as the bodice places it.
    const yokeOf = (pc: Piece) => {
      const ring = (pc.meta.raglanYoke as P[] | undefined) ?? [];
      const turn = pc.meta.raglanTurn as { notch: P; at: P; a: number; flip: boolean } | undefined;
      if (!rag || ring.length < 3 || !turn) return undefined;
      // (Its own edge points count as on it: the raglan line and the neck are the outline itself.)
      const inside = (q: P) => {
        let w = false;
        let near = Infinity;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [u, v] = [ring[i], ring[j]];
          if (u.y > q.y !== v.y > q.y && q.x < ((v.x - u.x) * (q.y - u.y)) / (v.y - u.y) + u.x) w = !w;
          const L2 = (v.x - u.x) ** 2 + (v.y - u.y) ** 2 || 1e-9;
          const t = Math.max(0, Math.min(1, ((q.x - u.x) * (v.x - u.x) + (q.y - u.y) * (v.y - u.y)) / L2));
          near = Math.min(near, Math.hypot(q.x - u.x - (v.x - u.x) * t, q.y - u.y - (v.y - u.y) * t));
        }
        return w || near < 0.6;
      };
      const back = pc.meta.raglan === 'back';
      const t = torso.find((t) => t.back === back) ?? torso[0];
      const place = (q: P): V3 => {
        const dx = q.x - turn.notch.x;
        const dy = q.y - turn.notch.y;
        const [c, sn] = [Math.cos(-turn.a), Math.sin(-turn.a)];
        const bx = dx * c - dy * sn + turn.at.x;
        const by = dx * sn + dy * c + turn.at.y;
        const x = Math.abs(turn.flip ? -bx : bx);
        const cc = by - t.waistY;
        const s = knob('__noCone') ? 1 : coneOf?.(cc) ?? 1;
        const at = ringAt(sp, x / s, Math.max(cc, tipC + 2), back, 1.5);
        return [at[0] * s, cc, at[2] * s];
      };
      // The edge where the shoulder piece meets the sleeve, from the shoulder point round to the raglan notch (the
      // armhole it was cut at): the sleeve's cloth next to it hangs from it, down the arm, and only further down lies
      // round the arm as a set-in sleeve does. (Placed round the arm right up to the piece, its top sat 8 cm above
      // the piece's edge on the body, and the cloth between dragged the piece off its raglan seam.)
      const sp0 = spOf(pc);
      const nearIdx = (q: P) => ring.reduce((b, r, i) => (Math.hypot(r.x - q.x, r.y - q.y) < Math.hypot(ring[b].x - q.x, ring[b].y - q.y) ? i : b), 0);
      const i0 = nearIdx(sp0);
      const i1 = nearIdx(turn.notch);
      const edge = i0 <= i1 ? ring.slice(i0, i1 + 1) : [...ring.slice(i0), ...ring.slice(0, i1 + 1)];
      const nearEdge = (q: P): { at: P; d: number } => {
        let best = { at: edge[0], d: Infinity };
        for (let k = 0; k + 1 < edge.length; k++) {
          const [u, v] = [edge[k], edge[k + 1]];
          const L2 = (v.x - u.x) ** 2 + (v.y - u.y) ** 2 || 1e-9;
          const t = Math.max(0, Math.min(1, ((q.x - u.x) * (v.x - u.x) + (q.y - u.y) * (v.y - u.y)) / L2));
          const at = { x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t };
          const d = Math.hypot(q.x - at.x, q.y - at.y);
          if (d < best.d) best = { at, d };
        }
        return best;
      };
      return { inside, place, nearEdge };
    };
    const { a, b, r0 } = sp.arm;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(...d);
    const dn = d.map((v) => v / L);
    // Out from the arm (the wearer's left) and forward, square to it.
    const outv = [1 - dn[0] * dn[0], -dn[0] * dn[1], -dn[0] * dn[2]];
    const ol = Math.hypot(...outv);
    const ov = outv.map((v) => v / ol);
    const fv = [dn[1] * ov[2] - dn[2] * ov[1], dn[2] * ov[0] - dn[0] * ov[2], dn[0] * ov[1] - dn[1] * ov[0]];
    if (fv[2] < 0) fv.forEach((_, i) => (fv[i] = -fv[i]));
    const capH = (top.meta.capHeight as number) ?? 15;
    const panels: Panel[] = [];
    // (A raglan's sleeve hangs from where its shoulder pieces meet it, at the armhole: placed round the arm from the
    // crown's height, as a set-in sleeve is, its top sat 5 or 6 cm above the pieces on the body and dragged them off
    // the raglan seam. Dropped so the raglan notch round the arm meets the notch on the body.)
    const ragDrop = (() => {
      if (!rag) return 0;
      const ds = extra.sleeve.flatMap((pc) => {
        const yk = yokeOf(pc);
        const turn = pc.meta.raglanTurn as { notch: P } | undefined;
        if (!yk || !turn) return [];
        // (By the shoulder point, where the seam down the arm starts: it starts at the shoulder's tip, not above it.)
        const ref = knob('__ragByNotch') ? turn.notch : spOf(pc);
        const X = yk.place(ref);
        const u = (X[0] - a[0]) * dn[0] + (X[1] - a[1]) * dn[1] + (X[2] - a[2]) * dn[2];
        return [u - (ref.y - capH * 0.6)];
      });
      return ds.length ? ds.reduce((t, v) => t + v, 0) / ds.length : 0;
    })();
    // A lantern's bottom hangs from its top, the two laid round the arm to meet at their seam.
    const low = rag ? undefined : extra.sleeve.find((pc) => pc.meta.lantern === 'bottom');
    const lantern = low && !knob('__noFlutter') ? lanternPlace(top, low, capH, r0) : undefined;
    const flutter = flutterPlace(top, under, rag, capH, r0);
    for (const pc of [top, ...(under ? [under] : []), ...(low ? [low] : [])]) {
      const yk = yokeOf(pc);
      const fan = lantern ? (pc === low ? lantern.bottom : lantern.top) : flutter;
      const p = B.add(
        pc,
        'sleeve',
        (q) => {
          if (yk?.inside(q)) return yk.place(q);
          if (fan) {
            const { th, along, rr } = fan(q);
            return [0, 1, 2].map((k) => a[k] + dn[k] * along + rr * (Math.cos(th) * ov[k] + Math.sin(th) * fv[k])) as V3;
          }
          const th = (TAU * (uOf(pc, q) - capTop.x)) / period;
          const along = q.y - capH * 0.6 + ragDrop;
          const rr = r0 + 1.5;
          const round = [0, 1, 2].map((k) => a[k] + dn[k] * along + rr * (Math.cos(th) * ov[k] + Math.sin(th) * fv[k])) as V3;
          if (!yk) return round;
          const D = knob('__ragHang') ?? 8;
          const ne = yk.nearEdge(q);
          if (ne.d >= D) return round;
          const E = yk.place(ne.at);
          const t = (ne.d / D) * (ne.d / D) * (3 - 2 * (ne.d / D));
          return [0, 1, 2].map((k) => (E[k] + dn[k] * ne.d) * (1 - t) + round[k] * t) as V3;
        },
        thick,
      );
      if (yk) p.yoke = p.mesh.pts.map((q) => yk.inside(q));
      // (Only its top: held round as well, the bottom's underseams came out ragged on the Mini Shirt Dress, release walk
      // Dec 8. Sewn to the held top, it hangs from it in a curve of its own.)
      if (lantern && fan && pc !== low) holdLantern(lanternRound, p.mesh.pts, p.base, fan, capH);
      panels.push(p);
    }
    if (rag && under) {
      sew(seams, B.chain([panels[0]], 'overarm', down), B.chain([panels[1]], 'overarm', down));
      sew(seams, B.chain([panels[0]], 'underarm', down), B.chain([panels[1]], 'underarm', down));
      // The raglan lines: each half's to the bodice's, from the neck down to the armhole. And the shoulder seam, now
      // between the two shoulder pieces: from the neck out to the shoulder point, where the seam down the arm starts.
      // (On the sleeve piece the line lies whichever way its shoulder piece was turned: from its neck end, the end
      // away from the raglan notch.)
      const fromNeckEnd = (pc: Piece) => {
        const n = (pc.meta.raglanTurn as { notch: P }).notch;
        return (q: P) => -Math.hypot(q.x - n.x, q.y - n.y);
      };
      sew(seams, B.chain([panels[0]], 'raglan', fromNeckEnd(top)), B.chain(front.filter((p) => p.role === 'front'), 'raglan', down));
      sew(seams, B.chain([panels[1]], 'raglan', fromNeckEnd(under)), B.chain(back.filter((p) => p.role === 'back'), 'raglan', down));
      const fromSp = (pc: Piece) => {
        const sp0 = spOf(pc);
        return (q: P) => -Math.hypot(q.x - sp0.x, q.y - sp0.y);
      };
      sew(seams, B.chain([panels[0]], 'shoulder', fromSp(top)), B.chain([panels[1]], 'shoulder', fromSp(under)));
    } else if (under) {
      sew(seams, B.chain([panels[0]], 'front-seam', down), B.chain([panels[1]], 'front-seam', down));
      sew(seams, B.chain([panels[0]], 'back-seam', down), B.chain([panels[1]], 'back-seam', down));
    } else {
      // (A lantern's two pieces down each underseam in turn, the top's above the bottom's.)
      sew(seams, B.chain(panels, 'sleeve-front', down), B.chain(panels, 'sleeve-back', down));
      if (low) sew(seams, B.chain([panels[0]], 'lantern', (q) => q.x), B.chain([panels[1]], 'lantern', (q) => q.x));
    }
    // (A raglan's halves keep only the lower cap, each sewn to its own side's armhole below the raglan line.)
    if (rag && under) {
      sew(seams, B.chain([panels[0]], 'armhole', down), B.chain(front.filter((p) => p.role === 'front'), 'armhole', down));
      sew(seams, B.chain([panels[1]], 'armhole', down), B.chain(back.filter((p) => p.role === 'back'), 'armhole', down));
    } else {
    // The cap, round from its top: forward to the underarm, and back.
    const cap: { id: number; th: number; q: P }[] = [];
    for (const p of panels) {
      for (const r of p.mesh.runs.armhole ?? []) {
        for (const i of r) {
          const q = p.mesh.pts[i];
          const th = ((((TAU * (uOf(p.pc, q) - capTop.x)) / period) % TAU) + TAU) % TAU;
          cap.push({ id: i + p.base, th, q: { x: uOf(p.pc, q), y: q.y } });
        }
      }
    }
    // (Round the arm, by angle; the two underarm ends of the cap, at the same angle, are one point of the seam.)
    cap.sort((x, y) => x.th - y.th || x.q.x - y.q.x);
    // Along the cap edge, as it runs round the arm: measured by the angle round and the height, not across the flat
    // piece, where the step from one underarm end to the other was counted as the sleeve's whole width. That made the
    // cap read two or three times as long as the armhole, so a third of the cloth below it was drawn in as "ease", and
    // (the two ends falling in either order) the back half of the cap was sewn into the top of the back armhole, which
    // dragged a dress's underarm up its own armhole (All round quality, 2026-11-03).
    const capS: number[] = [0];
    for (let i = 1; i < cap.length; i++) capS.push(capS[i - 1] + Math.hypot(((cap[i].th - cap[i - 1].th) * period) / TAU, cap[i].q.y - cap[i - 1].q.y));
    const fArm = B.chain(front.filter((p) => p.role === 'front'), 'armhole', down);
    const bArm = B.chain(back.filter((p) => p.role === 'back'), 'armhole', down);
    const Lf = fArm.s[fArm.s.length - 1];
    const Lb = bArm.s[bArm.s.length - 1];
    // (The loop closes from the last point back round to the first, at the cap's top.)
    const last = cap[cap.length - 1];
    const total = cap.length > 1 ? capS[capS.length - 1] + Math.hypot(((TAU - last.th + cap[0].th) * period) / TAU, cap[0].q.y - last.q.y) : 0;
    const split = (total * Lf) / (Lf + Lb);
    const capF: Chain = { ids: [], s: [] };
    const capB: Chain = { ids: [], s: [] };
    cap.forEach((c, i) => {
      if (capS[i] <= split) {
        capF.ids.push(c.id);
        capF.s.push(capS[i]);
      }
      if (capS[i] >= split) {
        capB.ids.unshift(c.id);
        capB.s.unshift(total - capS[i]);
      }
    });
    sew(seams, capF, fArm);
    sew(seams, capB, bArm);
    capRatio = Math.min(1, (Lf + Lb) / total);
    }
    // A shirt cuff: its band, folded in half along its length, round the wrist below the sleeve's hem, the hem
    // gathered onto both its edges.
    if (extra.cuffBand) {
      const band = extra.cuffBand;
      const bp = band.outline.points();
      const W = Math.max(...bp.map((q) => q.x)) - Math.min(...bp.map((q) => q.x));
      const Lb2 = Math.max(...bp.map((q) => q.y)) - Math.min(...bp.map((q) => q.y));
      const hemAlong = Math.max(...top.outline.points().map((q) => q.y)) - capH * 0.6;
      // (A tie cuff: its band is the middle of the strip, between the ties.)
      const { round: bandRound, tie: bandTie, wrap: bandWrap } = bandGeom(band, Lb2);
      const rc = bandRound / TAU + 0.3;
      const bandP = B.add(
        band,
        'sleeve',
        (q) => {
          const v = Math.min(q.x, W - q.x);
          const th = (TAU * Math.min(bandWrap, Math.max(0, q.y - bandTie))) / bandWrap;
          const rr = rc + (q.x > W / 2 ? 0.25 : 0);
          // (Kept clear of the sleeve while it settles: the cuff is laid on after.)
          return [0, 1, 2].map((k) => a[k] + dn[k] * (hemAlong + v + 60) + rr * (Math.cos(th) * ov[k] + Math.sin(th) * fv[k])) as V3;
        },
        thick,
      );
      bandP.folded = true;
      cuffPanel = bandP;
    }
    // A sleeve ruffle: one strip gathered onto the sleeve's hem, laid round it after the sleeve has hung.
    if (extra.cuffRuffle) {
      const hemAlong = Math.max(...top.outline.points().map((q) => q.y));
      cuffRuffleP = B.add(extra.cuffRuffle, 'sleeve', (q) => [0, 1, 2].map((k) => a[k] + dn[k] * (hemAlong + q.x + 80) + 8 * (Math.cos((TAU * q.y) / 40) * ov[k] + Math.sin((TAU * q.y) / 40) * fv[k])) as V3, thick, [], knob('__rufMesh') ?? 0.8);
    }
    // A turned-back cuff: kept clear of the sleeve while it settles, and laid over its hem after (turnbackCuff.ts).
    if (extra.cuffTurn) {
      const hemAlong = Math.max(...top.outline.points().map((q) => q.y));
      const cp = extra.cuffTurn.outline.points();
      const L = Math.max(...cp.map((q) => q.y)) || 1;
      const Wc = Math.max(...cp.map((q) => q.x));
      // (Meshed with a row of points along its fold, so the fold is a clean edge: across the mesh's triangles it read
      // as a ragged one.)
      cuffTurnP = B.add(extra.cuffTurn, 'sleeve', (q) => [0, 1, 2].map((k) => a[k] + dn[k] * (hemAlong + q.x + 80) + 8 * (Math.cos((TAU * q.y) / L) * ov[k] + Math.sin((TAU * q.y) / L) * fv[k])) as V3, thick, [[pt(Wc / 2, -1), pt(Wc / 2, L + 1)]], 1);
      cuffTurnP.folded = true;
    }
  }

  // All the points, edges and bends.
  // (Every other piece's darts, sleeves' elbow darts among them, once all the pieces are in.)
  for (const p of B.panels) if (p.role !== 'front' && p.role !== 'back') for (const [a, b] of dartLegs(p)) sew(seams, a, b);
  const n = B.n;
  const pos = new Float64Array(n * 3);
  const thickA = new Float64Array(n);
  const sideA = new Uint8Array(n);
  const armA = new Uint8Array(n);
  const bendW: number[] = [];
  const centre: number[] = [];
  const centreX = new Map<number, number>();
  // (The cut-on-fold and centre-seam lines alone: not a buttoned front's overlap, which only rests near the centre.)
  const foldLine: number[] = [];
  const edges: number[] = [];
  const rest: number[] = [];
  /** Each edge's hold where it is less than full (a woven skirt's bias), by edge. */
  const edgeW = new Map<number, number>();
  const bends: number[] = [];
  const chain: [number, number, number, number][] = [];
  const hold: [number, number, number][] = [];
  // (Except round the bust: there the cloth eases over the curve, a few per cent, as a dart's shaping lets it.)
  const apexOf = new Map<Panel, P[]>();
  const nearApex = (p: Panel, x: number, y: number) => {
    if (p.role !== 'front') return false;
    if (!apexOf.has(p)) apexOf.set(p, dartsOf(p.pc).map((d) => d.tip));
    const R = knob('__bustFree') ?? 9;
    return apexOf.get(p)!.some((t) => Math.hypot(t.x - x, t.y - y) < R);
  };
  const bendRest: number[] = [];
  for (const p of B.panels) {
    const { pts, tris } = p.mesh;
    p.start.forEach((v, i) => {
      pos.set(v, (p.base + i) * 3);
      thickA[p.base + i] = p.thick[i];
      // (A raglan's shoulder piece is body cloth, not arm cloth.)
      const onArm = p.role === 'sleeve' && !p.yoke?.[i];
      sideA[p.base + i] = onArm || pts[i].x < (knob('__sideX') ?? 0.5) ? 0 : 1;
      armA[p.base + i] = onArm ? 1 : 0;
    });
    // An open polo's slit falls open in a V under its collar: down the slit, the front's centre is held out from the
    // centre plane, by most at the neck and by nothing at the slit's foot.
    const slit = p.role === 'front' && !knob('__noSlitOpen') ? (p.pc.meta.slitCm as number | undefined) : undefined;
    const slitTop = slit ? Math.min(...pts.filter((q) => q.x < 0.5).map((q) => q.y)) : 0;
    for (const tag of ['fold', 'centre', 'crotch']) for (const r of p.mesh.runs[tag] ?? []) for (const i of r) if (p.role !== 'collar') {
      centre.push(i + p.base);
      const t = slit ? (pts[i].y - slitTop) / slit : 1;
      if (t < 1) centreX.set(centre.length - 1, (knob('__slitOpen') ?? 2.2) * (1 - Math.max(0, t)));
      else foldLine.push(i + p.base);
    }
    // A vent: its underlap is cut past the centre back and laps under the other side, so the centre line itself is
    // what stays on the centre plane down the vent, not the underlap's edge.
    if (p.mesh.runs.vent && !knob('__oldVent')) {
      const top = Math.min(...p.mesh.runs.vent.flat().map((i) => pts[i].y));
      pts.forEach((q, i) => {
        if (q.y >= top && Math.abs(q.x) < 0.6) centre.push(i + p.base);
      });
    } else for (const r of p.mesh.runs.vent ?? []) for (const i of r) centre.push(i + p.base);
    if (p.role === 'collar') {
      // (A band's fold and its zipped centre edge both meet their mirror: one at the front, one at the back.)
      // (Not an open polo's front ends: they part with the slit they are sewn to.)
      for (const r of [...(p.mesh.runs.fold ?? []), ...(p.pc.meta.polo ? [] : p.mesh.runs.centre ?? [])]) for (const i of r) centre.push(i + p.base);
      // The collar's centre back edge (x = 0 as drafted) lies on the centre plane, closed against its mirror.
      // (Not a hood's: its x = 0 edge is its face edge, out at the pouch's side; its centre seam is tagged.)
      const x0 = Math.min(...pts.map((q) => q.x));
      if (!p.pc.meta.hood)
        pts.forEach((q, i) => {
          if (q.x - x0 < 0.05) centre.push(i + p.base);
        });
    }
    if (p.role === 'front' && o.partBelow && p.mesh.runs.opening) {
      const { y: y0, cm, to } = o.partBelow;
      pts.forEach((q, i) => {
        if (Math.abs(q.x) < 0.6 && !p.turned[i] && q.y > y0) {
          centre.push(i + p.base);
          centreX.set(centre.length - 1, (cm * Math.min(1, (q.y - y0) / Math.max(1, to - y0))) as number);
        }
      });
    }
    if ((p.role === 'front' || p.role === 'peplum-front') && o.closedFront && p.mesh.runs.opening) {
      pts.forEach((q, i) => {
        if (Math.abs(q.x) < 0.6 && !p.turned[i] && (o.openBelowY === undefined || q.y < o.openBelowY) && (o.openAboveY === undefined || q.y > o.openAboveY)) centre.push(i + p.base);
      });
    }
    if (p.role === 'front' && o.pinFront) {
      pts.forEach((q, i) => {
        if (Math.abs(q.x) < 0.9 && o.pinFront!.some((f) => Math.abs(q.y - f.y) < f.span) && !p.turned[i]) centre.push(i + p.base);
      });
    }
    // A wrap front's own half, cut a little past the centre (ownHalf): the centre line itself stays on the centre
    // plane, and the strip past it laps over the other front, as a buttoned front's extension does.
    // (Where the wrap front meets the waist, sewn into a dress's waist seam or tied, the strip past the centre is held
    // there too: left free, a deeper bust dart, at least 3.8 cm from Rodica's review of Nov 9, rumpled its end into a
    // sawtooth.)
    if (p.role === 'front' && p.mesh.runs.wrap) {
      const waist = new Set((p.mesh.runs.waist ?? []).flat());
      pts.forEach((q, i) => {
        if ((Math.abs(q.x) < 0.6 || (q.x < 0 && waist.has(i))) && !p.turned[i]) centre.push(i + p.base);
      });
    }
    const edgeSet = new Map<string, number[]>();
    for (const [a, b, c] of tris) {
      for (const [u, v, w] of [
        [a, b, c],
        [b, c, a],
        [c, a, b],
      ]) {
        const k = u < v ? `${u},${v}` : `${v},${u}`;
        const list = edgeSet.get(k);
        if (list) list.push(w);
        else edgeSet.set(k, [w]);
      }
    }
    // A woven skirt's cloth gives on the bias and holds on its grain (Cat's B, 2026-11-07): each edge holds its cut
    // length less the further it runs from the grain, least at 45 degrees. (A skirt's cloth only, where the fall pulls:
    // see skirtBend.)
    // (A circle's piece gives half as much: its grain swings round it, and at the full give its back folded into a fin
    // in a silk or satin half circle at the knee.)
    // (A piece cut on the bias, a slip, gives up to 0.3: along its length the cloth is all bias, and pulled down it
    // narrows round the hip and thigh, as a bias slip clings. Fabric behaviour round 2; at 0.6 a silk slip gown's back
    // folded through itself once the skirt was kept from passing through itself, release M.)
    // (A bias slip dress, cut in one from the shoulder: its cloth gives from under the bust down, see biasBelow.)
    const biasBelow = o.fallOn === 'skirt' && !p.role.startsWith('peplum') ? (p.pc.meta.biasBelow as number | undefined) : undefined;
    const biasOf = o.bias && (o.fallOn === 'all' || (o.fallOn === 'skirt' && (p.role.startsWith('peplum') || biasBelow !== undefined))) && !knob('__noBias') ? knob('__bias') ?? (p.pc.meta.bias ? Math.min(0.3, o.bias * 3) : p.pc.meta.waistRadius ? o.bias * (knob('__circleBias') ?? 0.5) : o.bias) : 0;
    const holdHere = !!extra.trousers && !!o.fall && o.fall > 1 && o.fallOn === 'all' && !knob('__noHold');
    const gr = p.pc.grain ? [p.pc.grain[1].x - p.pc.grain[0].x, p.pc.grain[1].y - p.pc.grain[0].y] : [0, 1];
    const grL = Math.hypot(gr[0], gr[1]) || 1;
    for (const [k, opp] of edgeSet) {
      const [u, v] = k.split(',').map(Number);
      edges.push(u + p.base, v + p.base);
      rest.push(Math.hypot(pts[u].x - pts[v].x, pts[u].y - pts[v].y));
      if (biasOf && (biasBelow === undefined || (pts[u].y + pts[v].y) / 2 > biasBelow)) {
        const c = ((pts[v].x - pts[u].x) * gr[0] + (pts[v].y - pts[u].y) * gr[1]) / grL / (rest[rest.length - 1] || 1);
        // (A bias slip dress gives round the hip and thigh, where it clings, and less and less towards its hem: given
        // all the way down, its hem's spare width folded into one sharp crease instead of swinging.)
        const fade = biasBelow === undefined ? 1 : Math.max(0, Math.min(1, 1 - ((pts[u].y + pts[v].y) / 2 - biasBelow - (knob('__biasFadeFrom') ?? 50)) / (knob('__biasFadeOver') ?? 25)));
        edgeW.set(edges.length / 2 - 1, 1 - biasOf * fade * 4 * c * c * (1 - c * c));
      }
      // (Down a trouser leg that falls harder than the light pull: held to its cut length too, so its weight drops it
      // straight off the hip rather than stretching it 3 times its cut, Fabric behaviour round 4. Not a skirt: held so,
      // a silk circle skirt and a satin tier folded into fins.)
      if (holdHere && Math.abs(pts[u].y - pts[v].y) > (knob('__holdDy') ?? 0.85) * rest[rest.length - 1]) hold.push(pos[(u + p.base) * 3 + 1] < pos[(v + p.base) * 3 + 1] ? [u + p.base, v + p.base, rest[rest.length - 1]] : [v + p.base, u + p.base, rest[rest.length - 1]]);
      // (Running down the cloth, on a bodice: held to near its cut length in the sim, top first.)
      if ((p.role === 'front' || p.role === 'back') && !p.turned[u] && !p.turned[v] && Math.abs(pts[u].y - pts[v].y) > 0.5 * rest[rest.length - 1] && !nearApex(p, (pts[u].x + pts[v].x) / 2, (pts[u].y + pts[v].y) / 2))
        chain.push(pts[u].y < pts[v].y ? [u + p.base, v + p.base, rest[rest.length - 1], pts[u].y] : [v + p.base, u + p.base, rest[rest.length - 1], pts[v].y]);
      if (opp.length === 2 && p.turned[opp[0]] === p.turned[opp[1]]) {
        bends.push(opp[0] + p.base, opp[1] + p.base);
        bendRest.push(Math.hypot(pts[opp[0]].x - pts[opp[1]].x, pts[opp[0]].y - pts[opp[1]].y));
        // Below its last button a coat front is faced: the facing stiffens its edge, so the corners hang flat, not curl.
        const faced = p.role === 'front' && !!o.pinFront?.length && [opp[0], opp[1]].every((j) => pts[j].x < 7 && pts[j].y > Math.max(...o.pinFront!.map((f) => f.y)) + 4);
        // (A full sleeve's gathered bulk holds its cloth in rounded folds whatever the fibre: left as soft as a silk is, the
        // sim crumpled a full bishop into 56 sharp pleats down the arm, where in cotton it hung round, 2026-11-06. Its
        // bends are stiffened to a cotton's.)
        const fullSleeve = p.role === 'sleeve' && !!p.pc.meta.full;
        // (The rest of the garment, a bodice and its sleeves, takes the square root of the cloth's own stiffness against
        // its fibre's: a silk or a denim top shows its cloth, and none folded into fins that didn't before, Fabric
        // behaviour round 2. All of it, as a skirt does, and tops folded into fins.)
        const hungHere = o.fallOn === 'all' || (o.fallOn === 'skirt' && p.role.startsWith('peplum'));
        const pours = o.skirtBend !== undefined && !(o.skirtBend < 1 && fullCircle(extra.skirt)) && hungHere ? o.skirtBend : !hungHere && o.skirtBend !== undefined ? o.skirtBend ** (knob('__topBendPow') ?? 0.5) : 1;
        const w = p.role === 'collar' || p.turned[opp[0]] ? 4 : faced ? FACED(o) : o.crisp && /peplum/i.test(p.pc.name) ? o.crisp : fullSleeve ? Math.max(1, 0.06 / (o.bendK ?? 0.05)) : pours;
        // (A stiff jacket's cloth is firm already: its collar's and facings' extra stiffness is held to what the sim can
        // take in one pass, or a bend pulled past its rest more than its own length over overshoots and the cloth flies
        // apart, 2026-11-07; and its body to its own stiffness, whatever its cloth's fall, or a double-breasted front's
        // wide overlap stretched.)
        bendW.push(o.stiff ? Math.min(w, (w === pours ? o.stiffMax ?? stiffBendNow() : STIFF_BEND_MAX) / (o.bendK ?? 0.05)) : w);
      }
    }
  }
  // A sleeve cap is longer than its armhole by its ease, which a tailor shrinks away with steam before setting it in:
  // the cloth along the cap is drawn in by that much, fading out a few cm into the sleeve, so it sets smooth.
  // (Half of it: shrunk away entirely, the cap's edge draws in tighter than the armhole it is sewn to and a slit of the
  // seam opens; a little left, the head still rounds over the shoulder rather than standing up in a peak.)
  const capEase = knob('__capEase') ?? 0.5;
  if (capRatio < 1 && capEase !== 0 && !o.flatCrown) {
    for (const p of B.panels) {
      if (p.role !== 'sleeve') continue;
      const cap = (p.mesh.runs.armhole ?? []).flat().map((i) => p.mesh.pts[i]);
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
  // A fitted sleeve's cap, cut for an arm lifted a little, gives on the bias over the top of the arm as it hangs at
  // the side: the cloth down the cap lengthens by that give, so the sleeve's underarm reaches the armhole and the
  // bodice under it isn't drawn up to meet it.
  const capGive = knob('__capGive') ?? 0;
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
  // A long sleeve hangs from a cap that sits higher in the sim than on an arm (the sim can't let its underarm drop below
  // the bodice's): the drop the cap can't take is given to the upper arm just below it, so the cuff reaches the wrist
  // without the cap peaking over the shoulder.
  const armGive = knob('__armGive') ?? 2.4;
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
  // Nothing over the shoulders (a skirt, a strapless or cami bodice): its top edge is held at the height it is worn,
  // as a waistband or boning holds it on the body.
  const hangOf = () => {
    const tp = B.panels.filter((p) => p.role === 'front' || p.role === 'back');
    if (tp.some((p) => p.mesh.runs.shoulder)) {
      // A sleeve hangs from its armhole, and the armhole is a sewn, stayed seam: it keeps its depth under the sleeve's
      // weight (a short top's gave 2 to 3 cm, the hem dipping at the sides with it, once the cap was sewn in at its true
      // length, All round quality 2026-11-03). Each armhole point is held from dropping below where it is cut to sit.
      const stayArm = B.panels.some((p) => p.role === 'sleeve' && !p.hidden) && !knob('__noArmholeStay');
      // A cropped top's seam under the bust is held too (cropHold.ts).
      const crop = extra.cropped && !knob('__noCropHold') ? cropHold(tp) : undefined;
      if (!stayArm && !crop) return undefined;
      const ids: number[] = crop?.ids ?? [];
      const c: number[] = crop?.c ?? [];
      const slack = knob('__armholeSlack') ?? 0.5;
      if (stayArm) {
        // (Not its top few cm at the shoulder, which the shoulder seam itself holds: stayed there too, the tip floated
        // above the shoulder.)
        for (const p of tp) {
          const run = [...new Set((p.mesh.runs.armhole ?? []).flat())];
          const top = Math.min(...run.map((i) => p.mesh.pts[i].y));
          for (const i of run) if (p.mesh.pts[i].y - top > (knob('__stayFrom') ?? 4)) {
            ids.push(i + p.base);
            c.push(p.start[i][1] + slack);
          }
        }
      }
      return ids.length ? { ids: Int32Array.from(ids), c: Float64Array.from(c) } : undefined;
    }
    const held = tp.length ? tp : B.panels.filter((p) => p.role === 'peplum-front' || p.role === 'peplum-back');
    const tag = tp.length ? 'neck' : 'waist';
    // (A high-waisted skirt hangs from its top edge, above the waist.)
    const ids = held.flatMap((p) => (p.mesh.runs[tag] ?? (tag === 'waist' ? p.mesh.runs.top : undefined) ?? []).flat().map((i) => i + p.base));
    const c = ids.map((i) => pos[i * 3 + 1]);
    // (A pleated skirt's side seam, down to the hip where its pleats are stitched: held at its own level too. Closed up
    // for the sim, the narrow strip between the last fold and the seam otherwise lets the seam slide down the hip,
    // the cloth beside it folding under, which draws as a hole at the side.)
    if (!tp.length)
      for (const p of held) {
        const folds = p.pc.meta.pleatFolds as PleatFold[] | undefined;
        if (!folds?.length) continue;
        const slack = 0.5;
        for (const i of new Set((p.mesh.runs.side ?? []).flat())) {
          if (p.mesh.pts[i].y > folds[0].hip.y) continue;
          ids.push(i + p.base);
          c.push(pos[(i + p.base) * 3 + 1] + slack);
        }
      }
    return { ids: Int32Array.from(ids), c: Float64Array.from(c) };
  };
  // A sleeve keeps its tube round the arm: the radius at each height is its own girth there (top and under sleeve
  // together), less the cloth's give, so a wide coat sleeve stands round as wool does rather than folding flat.
  // A bishop sleeve's own hold round the arm and blouse above its band (bishopRound.ts).
  const bishopHere = bishopRound(!!extra.bishop, B.panels.some((p) => p.role === 'sleeve' && !!(p.pc.meta.gatheredCrown || p.pc.meta.full || p.pc.meta.knit)));
  const roundOf = () => {
    const sl = B.panels.filter((p) => p.role === 'sleeve' && p !== cuffPanel);
    if (!sl.length || knob("__noRound")) return undefined;
    // (Not a flutter: it is cut as a fan, so a row across the flat piece is no girth of it, and held to the fan's
    // width it stood off the arm as a stiff cone. It falls in the flutes it is laid in, see flutterPlace.)
    // (A lantern is the exception: cut to stand out round the arm, it is held to the round it was laid at, swelling to
    // its seam and narrowing again. Left free it hung down the arm as a plain tube.)
    if (lanternRound.ids.length) return { ids: Int32Array.from(lanternRound.ids), R: Float64Array.from(lanternRound.R.map((r) => r * (knob('__lanternR') ?? 0.95))), k: knob('__rk') ?? 0.15 };
    if (sl.some((p) => fanned(p.pc)) && !knob('__noFlutter')) return undefined;
    const capH = (sl[0].pc.meta.capHeight as number) ?? 15;
    const widthAt = (y: number) =>
      sl.reduce((sum, p) => {
        const xs = p.mesh.pts.filter((q) => Math.abs(q.y - y) < 1.2).map((q) => q.x);
        return sum + (xs.length ? Math.max(...xs) - Math.min(...xs) : 0);
      }, 0);
    const ids: number[] = [];
    const R: number[] = [];
    // Gathered into a cuff, the sleeve's fullness falls in folds just above it rather than standing out round the arm
    // as a tube: over the last stretch above the cuff the tube draws in to a little more than the cuff.
    // (A cuff band is cut its round long, down the pattern.)
    const cuffR = cuffPanel ? bandGeom(cuffPanel.pc, Math.max(...cuffPanel.mesh.pts.map((q) => q.y)) - Math.min(...cuffPanel.mesh.pts.map((q) => q.y))).round / TAU : 0;
    const zone = knob('__cuffZone') ?? 18;
    for (const p of sl) {
      const yHem = Math.max(...p.mesh.pts.map((q) => q.y));
      p.mesh.pts.forEach((q, i) => {
        if (q.y < capH + 2) return;
        ids.push(p.base + i);
        // (Soft cloth, a silk, doesn't stand round: its fullness falls in folds close round the arm. Not a full sleeve's:
        // its gathered bulk stands it round whatever the fibre, and laid close a full silk bishop crumpled into 15 to 29
        // sharp folds down the arm, 2026-11-06. Nor a puff's: its crown is gathered to stand out, and drawn in to the
        // silk's tube a short puff in silk or viscose tore at the sleeve and failed the drawing check, 2026-11-07. Nor a knit
        // tee's: jersey holds its round, and drawn in a relaxed silk tee's sleeve bunched at its hem, 2026-11-07. Drawn in to 0.72 of
        // its round, an elbow cap sleeve went jagged and a three-quarter one folded into fins in silk; 0.85 still lets it
        // fall close, 2026-11-07.)
        // (A bishop's own hold stands in for the silk's rather than adding to it: together, 0.68, it would sit below the
        // 0.75 that creased it.)
        let r = (widthAt(q.y) / TAU) * 0.92 * (bishopHere ? bishopHere.r : (o.bendK ?? 0.05) < 0.04 && !p.pc.meta.full && !p.pc.meta.gatheredCrown && !p.pc.meta.knit ? knob('__silkR') ?? 0.85 : 1);
        if (cuffR && !knob('__noCuffDraw')) {
          const t = Math.min(1, Math.max(0, (yHem - q.y) / zone));
          const s2 = t * t * (3 - 2 * t);
          const lo = cuffR * (knob('__cuffEase') ?? 1.15);
          if (r > lo) r = lo + (r - lo) * s2;
        }
        R.push(r);
      });
    }
    return { ids: Int32Array.from(ids), R: Float64Array.from(R), k: knob("__rk") ?? 0.15 };
  };
  // Turned cloth (a lapel, a collar's fall) lies on the cloth it was turned over: each point rests on the point of
  // the same piece that it covers when folded at the roll line, one cloth's thickness out, as pressing sets it.
  const lieOnOf = () => {
    const lapels = (knob("__lieLapel") ?? o.lieLapel);
    if (!knob("__lie") && !lapels) return undefined;
    const I: number[] = [];
    const J: number[] = [];
    const G: number[] = [];
    for (const p of B.panels) {
      // Only a collar's fall for now: a lapel resting this way drags a long plunge front down (not yet understood).
      if (!p.folds?.length || (p.role !== 'collar' && !lapels)) continue;
      // (On a front, only onto the body of the front: not the button extension, which lies over the other side.)
      const flat = p.mesh.pts.map((q, i) => ({ q, i })).filter(({ q, i }) => !p.turned[i] && (p.role === 'collar' || q.x > 1));
      p.mesh.pts.forEach((q, i) => {
        if (!p.turned[i]) return;
        const r = reflect(q, p.folds![0][0], p.folds![0][1]);
        let best = -1;
        let bd = 1.2;
        for (const f of flat) {
          const d = Math.hypot(f.q.x - r.x, f.q.y - r.y);
          if (d < bd) {
            bd = d;
            best = f.i;
          }
        }
        if (best < 0) return;
        I.push(p.base + i);
        J.push(p.base + best);
        G.push(p.thick[best] - (o.thick ?? 0.35) + (o.thick ?? 0.35) * 1.5);
      });
    }
    return I.length ? { i: Int32Array.from(I), j: Int32Array.from(J), gap: Float64Array.from(G) } : undefined;
  };
  // (Each shoulder point's distance out, as cut on the front: the back's shoulder, eased onto it, by its share along.)
  const strapHold = (): Float64Array => {
    // (In step with `shoulder` below: a raglan's shoulder pieces too, each point by where it was placed, since its
    // own x is the sleeve piece's.)
    const tp = B.panels.filter((p) => p.role === 'front' || p.role === 'back' || (p.yoke && !knob('__noYokeSh')));
    const fr = tp.filter((p) => p.role === 'front').flatMap((p) => (p.mesh.runs.shoulder ?? []).flat().map((i) => p.mesh.pts[i].x));
    const f0 = Math.min(...fr);
    const f1 = Math.max(...fr);
    // (A shoulder cut in two pieces, a princess seam's: each point by its share along the whole seam, front pieces
    // and back pieces each strung in one chain. Taken piece by piece, the side front's inner end was held no further
    // out than the neck point, and dragged the seam's join 4 cm in to the neck: the shoulder crumpled into tabs,
    // weekly eye check 2026-11-25.)
    const along = new Map<number, number>();
    const span = (ps: Panel[]) => ps.reduce((t, p) => {
      const xs = (p.mesh.runs.shoulder ?? []).flat().map((i) => p.mesh.pts[i].x);
      return t + (xs.length ? Math.max(...xs) - Math.min(...xs) : 0);
    }, 0);
    if (!knob('__shByPiece')) for (const role of ['front', 'back']) {
      const ps = tp.filter((p) => p.role === role && !p.yoke && p.mesh.runs.shoulder?.length);
      if (ps.length < 2) continue;
      const ch = B.chain(ps, 'shoulder', (q) => q.x);
      const L = ch.s[ch.s.length - 1] || 1;
      const w = role === 'front' ? span(ps) : span(tp.filter((p) => p.role === 'front' && !p.yoke));
      ch.ids.forEach((g, n) => along.set(g, f0 + (ch.s[n] / L) * w));
    }
    return Float64Array.from(
      tp.flatMap((p) => {
        if ((p.mesh.runs.shoulder ?? []).flat().every((i) => along.has(i + p.base))) return (p.mesh.runs.shoulder ?? []).flat().map((i) => along.get(i + p.base)! + (knob('__strapSlack') ?? 0.5));
        const xs = (p.mesh.runs.shoulder ?? []).flat().map((i) => (p.yoke ? Math.abs(p.start[i][0]) : p.mesh.pts[i].x));
        const a = Math.min(...xs);
        const b = Math.max(...xs);
        return xs.map((x) => (fr.length ? f0 + ((x - a) / (b - a || 1)) * (f1 - f0) : x) + (knob('__strapSlack') ?? 0.5));
      }),
    );
  };
  const sleeved = B.panels.some((p) => p.role === 'sleeve' && !p.hidden);
  const shortTop =
    !extra.skirt?.length && !extra.trousers && !extra.tiers?.length && !!torso.length &&
    torso.every((t) => Math.max(...t.pc.outline.taggedPoints(12).pts.map((q) => q.y)) <= t.waistY + (knob("__shortBelow") ?? 8));
  // (Cut with full shoulders, a shell's, rather than straps: the shoulder seam's cut length, as widensForm reads it.
  // From 7 cm, not 9, since 2026-11-03: a square neck's 8.8 cm shoulder, left to settle as a strap, slid behind the
  // side and stood its corners up as wings; held as a full shoulder it lies on the shoulder.)
  // (The whole front shoulder, over every front piece: a princess seam to the shoulder splits it in two, each part
  // under 7 cm, and the top was left to settle as a strap top; its seam slid 4 cm behind the side, the neck rode up
  // and the shoulder tips stood up as tabs, weekly eye check 2026-11-25.)
  const fullShoulders =
    B.panels
      .filter((p) => p.role === 'front')
      .reduce((t, p) => {
        const sh = (p.mesh.runs.shoulder ?? []).flat().map((i) => p.mesh.pts[i]);
        return t + (sh.length > 1 && !knob('__shOnePiece') ? Math.hypot(sh[0].x - sh[sh.length - 1].x, sh[0].y - sh[sh.length - 1].y) : 0);
      }, 0) >= (knob('__fullSh') ?? 7) ||
    (!!knob('__shOnePiece') &&
      B.panels.some((p) => {
        if (p.role !== 'front') return false;
        const sh = (p.mesh.runs.shoulder ?? []).flat().map((i) => p.mesh.pts[i]);
        return sh.length > 1 && Math.hypot(sh[0].x - sh[sh.length - 1].x, sh[0].y - sh[sh.length - 1].y) >= (knob('__fullSh') ?? 7);
      }));
  // (A sleeveless front cut down to a plunge, hung from straps: left to settle, a top's straps slid 8 cm behind the
  // shoulder and took the whole V edge round to the side of the body, where the stay-tape pass then had to drag it
  // 10 cm back to the front and tore the cloth beside it 5x, All round quality 2026-11-04. Its straps are held on the
  // shoulder's top as a sleeved seam is, as the plunge dress's already were under its skirt's weight.)
  const deepFront = B.panels.some((p) => {
    if (p.role !== 'front' || p.hidden) return false;
    const neck = (p.mesh.runs.neck ?? []).flat();
    if (!neck.length) return false;
    const ny = neck.map((i) => p.mesh.pts[i].y);
    const deep = Math.max(...ny);
    return deep - Math.min(...ny) >= (knob('__stayDeep') ?? 15) && Math.abs(p.mesh.pts[neck[ny.indexOf(deep)]].x) <= 2;
  });
  const deepTop = deepFront && !sleeved && !extra.skirt?.length;
  const input: SimInput = {
    pos,
    edges: Int32Array.from(edges),
    rest: Float64Array.from(rest),
    bends: Int32Array.from(bends),
    bendRest: Float64Array.from(bendRest),
    seams,
    centre: Int32Array.from(centre),
    ...(centreX.size ? { centreX: Float64Array.from(centre.map((_, k) => centreX.get(k) ?? 0)) } : {}),
    thick: thickA,
    side: sideA,
    onArm: armA,
    pressed: Uint8Array.from(B.panels.flatMap((p) => p.turned.map((t) => (t ? 1 : 0)))),
    chain: (() => {
      const c = [...chain].sort((m, n) => m[3] - n[3]);
      // (Hard under a long skirt's weight, which would otherwise draw the bodice down, less over a full bust:
      // heavyHold.ts; a top that carries only itself is held gently, or the hold ratchets it up over the bust.)
      const k = o.heavySkirt ? heavyChainK(sp) : knob('__lightK') ?? 0.3;
      return { up: Int32Array.from(c.map((q) => q[0])), lo: Int32Array.from(c.map((q) => q[1])), rest: Float64Array.from(c.map((q) => q[2])), k };
    })(),
    // (Settled from the top: each held by the one above it, sorted by where the upper point starts.)
    ...(hold.length ? { hold: (() => {
      const h = [...hold].sort((m, n) => pos[m[0] * 3 + 1] - pos[n[0] * 3 + 1]);
      return { up: Int32Array.from(h.map((q) => q[0])), lo: Int32Array.from(h.map((q) => q[1])), rest: Float64Array.from(h.map((q) => q[2])) };
    })() } : {}),
    lieOn: lieOnOf(),
    bendW: Float64Array.from(bendW),
    ...(edgeW.size ? { edgeW: Float64Array.from({ length: edges.length / 2 }, (_, e) => edgeW.get(e) ?? 1) } : {}),
    bendK: o.bendK ?? 0.05,
    pad: o.pad,
    // A top that ends at the waist, nothing hung below it, hangs by more than the light pull: too light to draw its
    // spare length down off the chest, it folded that length into a ledge across the front at the underarm.
    // (Not a plunge top: with no cloth under its neck but the V's edge, the extra pull dragged that edge 4 cm out and
    // down the chest, All round quality 2026-11-04.)
    // Trousers hang by the heavier pull too: under the light one the crotch of a short leg (shorts, a knee length, a
    // tapered knee with pleats) stayed caught at the front and back of the body instead of drawing in between the
    // legs, and tore the cloth just below it (All round quality, 2026-11-07: 51 of 51 test trousers pass with it).
    ...(extra.trousers && !knob('__noTrouserG') ? { gK: 3 } : {}),
    ...(shortTop && !knob('__noShortG') && !deepFront ? { gK: 3, gFromY: (() => {
      // (From a little below the shoulder seams down: above that, the neck and shoulders hang by the light pull, or the
      // back of the neck drew down off the front's at the shoulder seam and showed its inside in a notch. Only in toward
      // the neck: out at the armholes, held lighter than the sleeves, the seam there tore.)
      const sh = B.panels.filter((p) => p.role === 'front' || p.role === 'back' || p.yoke).flatMap((p) => (p.mesh.runs.shoulder ?? []).flat().map((i) => pos[(i + p.base) * 3 + 1]));
      return (sh.length ? Math.max(...sh) : 0) + (knob('__gBelowSh') ?? 8);
    })(), gFromX: knob('__gNeckX') ?? 6 } : {}),
    hang: (() => {
      const h = hangOf();
      // (A cowl's fold: hung as the U it is set in, each point held from dropping below it. Left to the pull alone, the
      // fold sagged to the V its length allows, a point at the centre front, All round quality 2026-11-04.)
      const cw = B.panels.filter((p) => p.pc.meta.cowl && !p.hidden);
      if (!cw.length || knob('__noCowlHang')) return h;
      const ids = cw.flatMap((p) => [...new Set((p.mesh.runs.neck ?? []).flat())].map((i) => i + p.base));
      const c = ids.map((i) => pos[i * 3 + 1] + (knob('__cowlSlack') ?? 0.3));
      return { ids: Int32Array.from([...(h?.ids ?? []), ...ids]), c: Float64Array.from([...(h?.c ?? []), ...c]) };
    })(),
    round: roundOf(),
    ...(!sleeved && !knob('__armRest') ? { armFree: true } : {}),
    legs,
    // (A raglan's shoulder seam is on its shoulder pieces: held on the shoulder the same, the sleeve hangs from it.)
    shoulder: Int32Array.from(B.panels.filter((p) => p.role === 'front' || p.role === 'back' || (p.yoke && !knob('__noYokeSh'))).flatMap((p) => (p.mesh.runs.shoulder ?? []).flat().map((i) => i + p.base))),
    // Sleeveless, each shoulder point is held no further out than it is cut (a set-in strap stays over the shoulder).
    // The shoulder seam is sewn along the top of the shoulder, as cut: the cloth hangs from it there and can't slide out
    // along the shoulder or round to the front or back under a heavy skirt's weight.
    ...(!knob('__noStrapHold') ? { shoulderX: strapHold() } : {}),
    // (A sleeveless top cut with straps, nothing hung from it, is left to settle its seam where the shoulder carries
    // it: held forward, it dragged the neck point out and down and left a crew neck sitting low.)
    // (A sleeveless dress, or a sleeveless top with a peplum, cut with full shoulders hangs its skirt from them: the seam is held where
    // a top without one settles it, a little behind the side, and left to sit up on the neck's base. Held forward and
    // pinned down onto the shoulder's top, the back neck rode up the neck like a stand collar.)
    // (A sleeveless top cut with full shoulders is held the same way, since 2026-11-03: left to settle, its seam slid
    // 6 to 7 cm behind the side, and the front armhole's top ran forward from there level over the arm's top as a
    // square shelf. Held a little behind the side it sits on the shoulder as the dress's does; held nearer the side,
    // the crew neck dropped at the front.)
    ...(!knob('__noHoldZ') && (sleeved || extra.skirt?.length || o.pinFront?.length || extra.trousers || fullShoulders || (deepFront && !knob('__noDeepHold')) || knob('__holdZ') !== undefined)
      ? !sleeved && fullShoulders && !o.pinFront?.length && !extra.trousers && !knob('__oldHoldZ')
        ? // (A sleeveless top with a peplum is held 1.5 cm behind the side, not the 3 cm back that suits a dress: held
          // back under a peplum's light weight, its shoulders sank inside the form's and the form showed through both
          // shoulder tops; held half a centimetre forward as a plain sleeveless top is, a big peplum's weight drew the
          // back 2.3 cm inside the form and stretched a big flared one's back 3 times, All round 2026-11-06. A dress's
          // skirt is heavy and keeps the -3.)
          { shoulderZ: knob('__holdZ') ?? (extra.skirt?.length && !o.heavySkirt ? -1.5 : -3), shoulderZFree: true }
        : // (A short top's sleeved shoulder seam is held only from the neck to 4 cm short of the shoulder's tip: held out
          // to the tip, the sleeve pulled the side of a waist-length top up into the armhole and tore the underarm.)
          // (A plunge top's straps: held a little behind the side, as a full shoulder is, and left to settle their height;
          // pinned down to the shoulder's top at their cut distance out, they lay level past the shoulder as tabs. Not
          // the full 3 cm behind: that stretched the top's front and put the dress's inside the form. A plunge dress's
          // straps are not left to settle at all: its skirt's weight already holds them, and settled 1.5 cm back the
          // bias slip gown's front went 2 cm inside the form.)
          // (A waistcoat, a jacket cut without sleeves, is held just behind the side, a little as a sleeveless top is:
          // held half a centimetre forward, a long boxy shoulder's tips poked up as points and a soft collar's neck seam
          // was stretched twice its length, Look 02 vest 2026-11-08. Held further back, its front stretched.)
          { shoulderZ: knob('__holdZ') ?? (deepTop ? knob('__deepZ') ?? -1.5 : !sleeved && o.pinFront?.length ? -0.5 : sleeved && o.sleevedHoldZ !== undefined && !o.pinFront?.length && !extra.trousers ? o.sleevedHoldZ : 0.5), ...(sleeved && shortTop ? { shoulderZIn: 4 } : {}), ...(deepTop ? { shoulderZFree: true } : {}) }
      : {}),
  };
  // A flared peplum (or a hem's flounce) cut on the fold: the cloth beside the fold bends on round it rather than folding back flat
  // against its other half (which left a knife-edge keel down the centre front).
  if (!knob('__noMirror')) {
    const ids: number[] = [];
    const mr: number[] = [];
    for (const p of B.panels) {
      if (p.hidden || !(/^Peplum/.test(p.pc.name) || (/peplum/.test(p.role) && /ruffle|flounce/i.test(p.pc.name))) || !p.mesh.runs.fold?.length || p.mesh.runs.opening?.length) continue;
      p.mesh.pts.forEach((q, i) => {
        if (q.x > 0.05 && q.x < 3 && !p.turned[i]) {
          ids.push(p.base + i);
          mr.push(2 * q.x);
        }
      });
    }
    if (ids.length) input.mirror = { ids: Int32Array.from(ids), rest: Float64Array.from(mr), k: knob('__mk') ?? 0.5 };
  }
  // A skirt's cloth is kept from passing through itself (sim.ts `self`).
  if (!knob('__noSelf')) {
    const ids: number[] = [];
    const u: number[] = [];
    const v: number[] = [];
    const piece: number[] = [];
    const sewnAt = new Set<number>();
    for (const { i, j, k } of seams) sewnAt.add(i).add(j).add(k);
    let flare = 0;
    let anyGathered = false;
    B.panels.forEach((p, n) => {
      // (Not a pleated skirt's, whose pressed folds lie on each other, nor a balloon's, gathered onto its underskirt.)
      if (p.hidden || !/^Skirt/.test(p.pc.name) || !/peplum/.test(p.role) || p.mesh.runs.pleat?.length || p.pc.meta.pleatFolds || p.mesh.runs.balloon?.length) return;
      // (Only a skirt that flares out from its waist, a circle's or a trumpet's: its hem a quarter as long again as its waist
      // or more; or a gathered one, whose fullness is in its waist. A straighter skirt's cloth hangs apart on its own. At
      // half as long again, trumpet and gathered skirts were left out and folded through themselves, 2026-11-07.)
      const runLen = (tag: string) => (p.mesh.runs[tag] ?? []).reduce((sum, r) => sum + r.slice(1).reduce((a, m, k) => a + Math.hypot(p.mesh.pts[m].x - p.mesh.pts[r[k]].x, p.mesh.pts[m].y - p.mesh.pts[r[k]].y), 0), 0);
      const gathered = ((p.pc.meta.gathered as number | undefined) ?? 1) > 1.05 && !knob('__noSelfGather');
      // (Under a waist seam dropped onto the hip, a higher bar: skirtApart.ts.)
      if (!gathered && runLen('hem') < (knob('__selfFlare') ?? ((extra.drop ?? 0) > 1 ? droppedFlareCut(o.bendK ?? 0.05) : 1.25)) * runLen('waist')) return;
      // (Only a panel cut with its own waist: one sewn to a yoke has none, and read as a huge flare, 2026-11-08.)
      if (runLen('waist') > 5) flare = Math.max(flare, runLen('hem') / runLen('waist'));
      anyGathered ||= gathered;
      p.mesh.pts.forEach((q, i) => {
        ids.push(p.base + i);
        u.push(q.x);
        v.push(q.y);
        piece.push(n);
      });
    });
    if (ids.length) input.self = { ids: Int32Array.from(ids), u: Float64Array.from(u), v: Float64Array.from(v), piece: Int32Array.from(piece), sewn: Uint8Array.from(ids, (g) => (sewnAt.has(g) ? 1 : 0)), d: selfGap(flare), ...(anyGathered ? { every: GATHER_SELF_EVERY } : {}) };
  }
  // Trousers settle in fewer steps: laid on their legs they are near where they hang, and left to run the full count the
  // cloth below the crotch kept drifting into folds and opened the inside leg (All round quality, 2026-11-07: of 51
  // trousers in three cloths, 35 passed at 260 steps and 44 at 60 to 100).
  // The cloth's own behaviour (clothCard.ts): a fluid or heavy cloth falls harder into its folds; a knit gives along
  // its length.
  // (Only a skirt's cloth, or a dress's skirt (at most 1.4 times: a silk cowl's bodice folded into fins under more), and
  // never a yoke: pulled harder, the cloth a skirt hangs from (a bodice, a
  // yoke) stretched to 4 to 10 times its cut, and a big peplum or a cowl folded into fins, Fabric behaviour 2026-11-07.
  // A skirt with a yoke keeps the light pull: its yoke carries the whole skirt.)
  if (o.fall && o.fall > 1 && o.fallOn && !knob('__noFall')) {
    const hung = B.panels.filter((p) => (o.fallOn === 'all' || p.role.startsWith('peplum') || p.pc.meta.biasBelow !== undefined) && !p.hidden);
    // (Nor a full circle: see fullCircle.)
    if (hung.length && !fullCircle(extra.skirt) && !B.panels.some((p) => /yoke/i.test(p.pc.name))) {
      const sc = new Float32Array(pos.length / 3).fill(1);
      const fall = knob('__fall') ?? (o.fallOn === 'skirt' ? Math.min(o.fall, knob('__dressFall') ?? 1.4) : extra.trousers ? Math.min(3, o.fall * (knob('__trouserFallX') ?? 5 / 3)) : o.fall);
      // (A bias-cut piece in a fluid cloth hangs twice as hard, up to 3: its weight is what draws it in to cling. In a
      // cotton, pulled harder, the slip's back was drawn 2.5 times its cut.)
      for (const p of hung) {
        // (A bias slip dress hangs so from under the bust down; above it, its straps carry it as any bodice's do.)
        const from = o.fallOn === 'skirt' && !p.role.startsWith('peplum') ? (p.pc.meta.biasBelow as number | undefined) : undefined;
        for (let i = 0; i < p.mesh.pts.length; i++) if (from === undefined || p.mesh.pts[i].y > from) sc[p.base + i] = p.pc.meta.bias ? Math.min(3, fall * (from === undefined ? 2 : knob('__biasDressFall') ?? 1)) : fall;
      }
      input.gScale = sc;
    }
  }
  if (o.stretch) input.edgeK = 1 - o.stretch;
  // A soft cloth starts in gentle waves round its hang, deepening to the hem, so it settles into the soft folds a silk
  // falls in: laid smooth, the sim hung it smoother (Cat's "seed folds", Fabric behaviour round 5). By where each point
  // lies, so the points of a seam move together. (Not a full circle: it is laid in its own flutes. Not under a tier or ruffle: their seams pulled apart. Nor a bias slip, laid in its own folds. Not trousers: seeded,
  // a silk leg settled back to the same smooth tube; that waits on the sim itself.)
  const seedAmp = knob('__seedAmp') ?? 2;
  if (o.skirtBend !== undefined && o.skirtBend < 1 && o.fallOn && !extra.trousers && seedAmp > 0 && !fullCircle(extra.skirt) && !B.panels.some((p) => /tier|ruffle/i.test(p.pc.name)) && !knob('__noSeed')) {
    const hung = B.panels.filter((p) => (o.fallOn === 'all' || p.role.startsWith('peplum')) && !p.hidden && !p.pc.meta.bias);
    const lam = knob('__seedLam') ?? 9;
    const top = sp.cOf(0.82);
    let bot = top + 1;
    for (const p of hung) for (let i = 0; i < p.mesh.pts.length; i++) bot = Math.max(bot, pos[(p.base + i) * 3 + 1]);
    const soft = Math.min(1, (1 - o.skirtBend) / 0.4);
    for (const p of hung)
      for (let i = 0; i < p.mesh.pts.length; i++) {
        const I = (p.base + i) * 3;
        const t = Math.min(1, Math.max(0, (pos[I + 1] - top) / (bot - top)));
        if (!t) continue;
        const dx = pos[I];
        const dz = pos[I + 2];
        const r = Math.hypot(dx, dz) || 1;
        const a = Math.atan2(dx, dz) * r;
        const k = 1 + (seedAmp * soft * t * Math.sin((a / lam) * TAU)) / r;
        pos[I] = dx * k;
        pos[I + 2] = dz * k;
      }
  }
  const res = simulate(sp, input, extra.trousers ? (knob('__trouserSteps') ?? 100) : undefined);
  holdPoppedCollars({ poppedPanels, res });
  // (Each point carried by the move of the nearest point of the seam it hangs from, so the whole piece keeps its set shape.)
  // A shirt worn open: its collar is laid on the neckline as it settled, the seam that turned back with the fronts
  // and lies down the chest. (Sewn to that turn, the stiff stand buckles in the cloth here: it is laid instead.)
  // Its neck edge on the neckline at the same share of the way along; the stand rising from it, round the neck at the
  // back and lying flat out from the opening where the neckline has turned; the collar on the stand's top edge.
  const open = (p: Panel, key: (q: P) => number, run: string, along: (f: number) => V3 | undefined) => {
    const ids = [...new Set((p.mesh.runs[run] ?? []).flat())];
    if (ids.length < 2) return;
    const k0 = Math.min(...ids.map((j) => key(p.mesh.pts[j])));
    const k1 = Math.max(...ids.map((j) => key(p.mesh.pts[j])));
    for (const j of ids) {
      const X = along((key(p.mesh.pts[j]) - k0) / (k1 - k0 || 1));
      if (X) for (let k = 0; k < 3; k++) res[(p.base + j) * 3 + k] = X[k];
    }
  };
  const alongChain = (c0: Chain) => (f: number): V3 | undefined => {
    if (c0.ids.length < 2) return undefined;
    // (By its length as it lies, not as it is cut, so a stretch of neckline drawn long doesn't draw the collar long.)
    const s3: number[] = [0];
    for (let k = 1; k < c0.ids.length; k++) {
      const [a, b] = [c0.ids[k - 1] * 3, c0.ids[k] * 3];
      s3.push(s3[k - 1] + Math.hypot(res[b] - res[a], res[b + 1] - res[a + 1], res[b + 2] - res[a + 2]));
    }
    const c = knob('__cutAlong') ? c0 : { ids: c0.ids, s: s3 };
    const L = c.s[c.s.length - 1] || 1;
    const t0 = f * L;
    let k = 1;
    while (k < c.s.length - 1 && c.s[k] < t0) k++;
    const d = c.s[k] - c.s[k - 1];
    const t = d > 1e-9 ? Math.max(0, Math.min(1, (t0 - c.s[k - 1]) / d)) : 0;
    return [0, 1, 2].map((q) => res[c.ids[k - 1] * 3 + q] * (1 - t) + res[c.ids[k] * 3 + q] * t) as V3;
  };
  const panelChain = (p: Panel, run: string, key: (q: P) => number): Chain => {
    const ids = [...new Set((p.mesh.runs[run] ?? []).flat())].sort((a, b) => key(p.mesh.pts[a]) - key(p.mesh.pts[b]));
    return { ids: ids.map((j) => j + p.base), s: ids.map((j) => key(p.mesh.pts[j])) };
  };
  // Which way a collar laid on an open neckline rises from its seam, all along it: straight up round the back of the
  // neck, and, where the seam has dropped down the chest with the turned-back fronts, along the chest away from it.
  // Taken at even steps down the seam, kept turning the same way from each step to the next (no flip where the seam
  // turns back on itself at the roll), and eased smooth.
  // Which way the shirt's cloth lies from each point of its neckline (into the shirt), as it settled.
  const awayPts: { X: V3; D: V3 }[] = [];
  if (o.rollFront) {
    const nbr = new Map<number, Set<number>>();
    for (const p of B.panels)
      if (p.role === 'front' || p.role === 'back')
        for (const t of p.mesh.tris)
          for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
            (nbr.get(p.base + u) ?? nbr.set(p.base + u, new Set()).get(p.base + u)!).add(p.base + v);
            (nbr.get(p.base + v) ?? nbr.set(p.base + v, new Set()).get(p.base + v)!).add(p.base + u);
          }
    for (const sp0 of stiffPanels)
      for (const g of sp0.target?.ids ?? []) {
        const ns = [...(nbr.get(g) ?? [])].filter((n) => !sp0.target!.ids.includes(n));
        if (!ns.length) continue;
        const X = [0, 1, 2].map((k) => res[g * 3 + k]) as V3;
        const D = [0, 1, 2].map((k) => ns.reduce((t, n) => t + res[n * 3 + k], 0) / ns.length - X[k]) as V3;
        const l = Math.hypot(...D) || 1;
        awayPts.push({ X, D: D.map((v) => v / l) as V3 });
      }
  }
  const awayAt = (X: V3): V3 | undefined => {
    let best: V3 | undefined;
    let bd = Infinity;
    for (const a of awayPts) {
      const d = Math.hypot(a.X[0] - X[0], a.X[1] - X[1], a.X[2] - X[2]);
      if (d < bd) {
        bd = d;
        best = a.D;
      }
    }
    return best;
  };
  const frameOf = (posAt: (s: number) => V3, s0: number, s1: number) => {
    const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
    const S = Array.from({ length: n + 1 }, (_, k) => s0 + ((s1 - s0) * k) / n);
    const X = S.map(posAt);
    const top = Math.min(...X.map((x) => x[1]));
    const W = X.map((x) => Math.max(0, Math.min(1, (x[1] - top - (knob('__lie0') ?? 3)) / (knob('__lie1') ?? 6))));
    // (Across the seam, along the body: kept pointing the same way from each step to the next.)
    let prevL: V3 | undefined;
    const Ls = X.map((x, k) => {
      const st = knob('__frameT') ?? 3;
      const a = X[Math.max(0, k - st)];
      const b = X[Math.min(n, k + st)];
      const T0: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const tl = Math.hypot(...T0) || 1;
      const T = T0.map((v) => v / tl) as V3;
      const rho = Math.hypot(x[0], x[2]) || 1;
      const N: V3 = [x[0] / rho, 0, x[2] / rho];
      let L: V3 = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]];
      if (prevL ? L[0] * prevL[0] + L[1] * prevL[1] + L[2] * prevL[2] < 0 : L[1] > 0) L = L.map((v) => -v) as V3;
      prevL = L;
      return L;
    });
    // (Lying, it lies away from the cloth of the shirt beside its seam, out over the shoulder, not back into the
    // opening: which way that is, taken over the whole of it that lies, so it doesn't flip from one step to the next.)
    let vote = 0;
    X.forEach((x, k) => {
      const into = awayAt(x);
      if (into && W[k] > (knob('__awayW') ?? 0.2)) vote += W[k] * Math.sign(Ls[k][0] * into[0] + Ls[k][1] * into[1] + Ls[k][2] * into[2]);
    });
    const sg = vote > 0 && !knob('__noAway') ? -1 : 1;
    const U = X.map((_, k) => {
      const w = W[k];
      const u: V3 = [sg * Ls[k][0] * w, -(1 - w) + sg * Ls[k][1] * w, sg * Ls[k][2] * w];
      const ul = Math.hypot(...u) || 1;
      return u.map((v) => v / ul) as V3;
    });
    for (let it = 0; it < (knob('__frameSm') ?? 80); it++)
      for (let k = 1; k < n; k++) {
        const m = [0, 1, 2].map((d) => (U[k - 1][d] + 2 * U[k][d] + U[k + 1][d]) / 4);
        const ml = Math.hypot(...m) || 1;
        U[k] = m.map((v) => v / ml) as V3;
      }
    return (s: number): { U: V3; w: number } => {
      const f = Math.max(0, Math.min(n, ((s - s0) / (s1 - s0 || 1)) * n));
      const k = Math.min(n - 1, Math.floor(f));
      const t = f - k;
      const u = [0, 1, 2].map((d) => U[k][d] * (1 - t) + U[k + 1][d] * t);
      const ul = Math.hypot(...u) || 1;
      return { U: u.map((v) => v / ul) as V3, w: W[k] * (1 - t) + W[k + 1] * t };
    };
  };
  // (Laid out by rule, a band turning from standing to lying is drawn longer along its outer edge than it is cut: its
  // cloth is eased back to its cut lengths, the seam it is sewn by held.)
  const toRelax: [Panel, number[], (() => void)?][] = [];
  // (The way the stand turns, all along it, for the collar on it to turn with.)
  const standFr = new Map<Panel, { fr: (s: number) => { U: V3; w: number }; k0: number; k1: number }>();
  // (How far each laid point lies rather than stands, and how far off the shirt it lies when it does.)
  const lieOf = new Map<number, [number, number]>();
  const relax = (p: Panel, held: number[]) => {
    const fixed = new Set(held);
    const E: [number, number, number][] = [];
    const seen = new Set<string>();
    for (const t of p.mesh.tris)
      for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = u < v ? `${u},${v}` : `${v},${u}`;
        if (seen.has(k)) continue;
        seen.add(k);
        E.push([u, v, Math.hypot(p.mesh.pts[u].x - p.mesh.pts[v].x, p.mesh.pts[u].y - p.mesh.pts[v].y)]);
      }
    for (let it = 0; it < (knob('__relaxIt') ?? 300); it++)
      for (const [u, v, L] of E) {
        const U = (p.base + u) * 3;
        const V = (p.base + v) * 3;
        const d = [res[V] - res[U], res[V + 1] - res[U + 1], res[V + 2] - res[U + 2]];
        const l = Math.hypot(d[0], d[1], d[2]) || 1e-9;
        const over = l - L * (knob('__relaxTo') ?? 1.5);
        if (over <= 0) continue;
        const fu = fixed.has(u) ? 0 : fixed.has(v) ? 1 : 0.5;
        const fv = fixed.has(v) ? 0 : fixed.has(u) ? 1 : 0.5;
        for (let k = 0; k < 3; k++) {
          res[U + k] += (d[k] / l) * over * fu;
          res[V + k] -= (d[k] / l) * over * fv;
        }
      }
  };
  // (The shirt's outer surface, as settled: how far out from the body's axis it is at each angle round and height.)
  let topAt: (a: number, rho: number) => number | undefined = () => undefined;
  const shellOf = () => {
    const NA = 180;
    const binOf = (a: number, y: number) => Math.round(((a + Math.PI) / TAU) * NA) * 10000 + Math.round(y * 2);
    const shell = new Map<number, number>();
    const tops = new Map<number, number>();
    for (const p of B.panels) {
      if ((p.role !== 'front' && p.role !== 'back') || p.hidden) continue;
      p.mesh.pts.forEach((_, i) => {
        const I = (p.base + i) * 3;
        const k = binOf(Math.atan2(res[I], res[I + 2]), res[I + 1]);
        shell.set(k, Math.max(shell.get(k) ?? 0, Math.hypot(res[I], res[I + 2]) + (p.turned[i] ? p.thick[i] : 0)));
        const t = binOf(Math.atan2(res[I], res[I + 2]), Math.hypot(res[I], res[I + 2]));
        tops.set(t, Math.min(tops.get(t) ?? Infinity, res[I + 1] - (p.turned[i] ? p.thick[i] : 0)));
      });
    }
    // (And, over the shoulders, where it runs out more than down: how high it is at each angle and distance out.)
    topAt = (a: number, rho: number): number | undefined => {
      let best: number | undefined;
      for (let da = -2; da <= 2; da++)
        for (let dr = -2; dr <= 2; dr++) {
          const v = tops.get(binOf(a + (da * TAU) / NA, rho + dr / 2));
          if (v !== undefined) best = Math.min(best ?? Infinity, v);
        }
      return best;
    };
    return (a: number, y: number): number | undefined => {
      let best: number | undefined;
      for (let da = -2; da <= 2; da++)
        for (let dy = -2; dy <= 2; dy++) {
          const v = shell.get(binOf(a + (da * TAU) / NA, y + dy / 2));
          if (v !== undefined) best = Math.max(best ?? 0, v);
        }
      return best;
    };
  };
  const seamOf = new Map<number, { j: number; k: number; t: number }>();
  if (stiffPanels.some((x) => x.carry)) for (const sm of seams) if (!seamOf.has(sm.i)) seamOf.set(sm.i, sm);
  for (const { p, by, roll, key, target, on, carry, hang } of stiffPanels) {
    const anchor = (p.mesh.runs[by] ?? []).flat();
    if (!anchor.length) continue;
    if (o.rollFront && !knob('__noOpenCol')) {
      // (Where the turned-back neckline curls up again at the centre front, the collar runs on straight past its
      // lowest point instead, so it ends lying along the lapel rather than hooked back up.)
      const onNeck = target
        ? () => {
            const s3: number[] = [0];
            for (let k = 1; k < target.ids.length; k++) {
              const [u, v] = [target.ids[k - 1] * 3, target.ids[k] * 3];
              s3.push(s3[k - 1] + Math.hypot(res[v] - res[u], res[v + 1] - res[u + 1], res[v + 2] - res[u + 2]));
            }
            const L = s3[s3.length - 1] || 1;
            const lowest = target.ids.reduce((b, g, n) => (res[g * 3 + 1] > res[target.ids[b] * 3 + 1] ? n : b), 0);
            const base = alongChain(target);
            const fl = s3[lowest] / L;
            const pre = base(Math.max(0, fl - 1.5 / L))!;
            const at0 = base(fl)!;
            const dl = Math.hypot(at0[0] - pre[0], at0[1] - pre[1], at0[2] - pre[2]) || 1;
            open(p, key, by, (f) => (f <= fl || knob('__hook') ? base(f) : (at0.map((v, k) => v + ((at0[k] - pre[k]) / dl) * (f - fl) * L) as V3)));
          }
        : undefined;
      if (onNeck) onNeck();
      if (!onNeck && on) open(p, key, by, alongChain(panelChain(on.panel, 'stand', on.key)));
      if (!roll) {
        // (The stand: each point up from the neck seam point below it by its height above the neck edge.)
        const seam = panelChain(p, by, key);
        const ks = seam.s;
        const posAt = (s: number): V3 => {
          let k = 1;
          while (k < ks.length - 1 && ks[k] < s) k++;
          const d = ks[k] - ks[k - 1];
          const t = d > 1e-9 ? (s - ks[k - 1]) / d : 0;
          return [0, 1, 2].map((q) => res[seam.ids[k - 1] * 3 + q] * (1 - t) + res[seam.ids[k] * 3 + q] * t) as V3;
        };
        const nk = seam.ids.map((g) => p.mesh.pts[g - p.base]);
        const fr = frameOf(posAt, ks[0], ks[ks.length - 1]);
        standFr.set(p, { fr, k0: ks[0], k1: ks[ks.length - 1] });
        p.mesh.pts.forEach((q, i) => {
          if (anchor.includes(i) || (carry && !carry(q))) return;
          const s0 = key(q);
          const X = posAt(s0);
          let h = Infinity;
          for (const n of nk) h = Math.min(h, Math.hypot(n.x - q.x, n.y - q.y));
          const { U, w } = fr(s0);
          const rho = Math.hypot(X[0], X[2]) || 1;
          const N: V3 = [X[0] / rho, 0, X[2] / rho];
          const I = (p.base + i) * 3;
          // (Round the back, where it stands as it does buttoned, it keeps the shape it settled in, carried by its seam.)
          let j = anchor[0];
          let bd = Infinity;
          for (const a of anchor) {
            const dd = Math.hypot(p.mesh.pts[a].x - q.x, p.mesh.pts[a].y - q.y);
            if (dd < bd) {
              bd = dd;
              j = a;
            }
          }
          const J = (p.base + j) * 3;
          // (A flat collar keeps the shape it was laid out in over the shoulders, carried by its seam: stood up from the
          // seam like a stand, it was a band round the neck.)
          const v = carry ? 0 : knob('__standBlend') === 0 ? 1 : w;
          for (let k = 0; k < 3; k++) res[I + k] = (X[k] + U[k] * h + N[k] * (0.1 + 0.3 * w)) * v + (p.start[i][k] + (res[J + k] - p.start[j][k])) * (1 - v);
          if (w > 0) lieOf.set(p.base + i, [w, 0.1]);
        });
        if (!knob('__noRelax') && !carry) toRelax.push([p, anchor, onNeck]);
        continue;
      }
    }
    if (roll && !knob('__oldFall')) {
      // A collar with a fall: built on the line it is sewn by, as settled. Up from it to the fold (the collar's inner
      // layer standing round the neck), then the fall turned down from the fold, out and down over the stand onto the
      // shoulders: a stiff, interfaced piece, each point at its cut distance from the fold.
      const ring = [...new Set(anchor)].map((j) => ({ s: key(p.mesh.pts[j]), d: distLine(p.mesh.pts[j], roll), X: [0, 1, 2].map((k) => res[(p.base + j) * 3 + k]) as V3 })).sort((a, b) => a.s - b.s);
      // (Its height round the neck eased smooth, so the fold runs as one clean line: mirrored at the centre back.)
      for (let it = 0; it < (o.rollFront ? knob('__ringItOpen') ?? 0 : knob('__ringIt') ?? 8); it++) {
        const y = ring.map((r) => r.X[1]);
        const dd = ring.map((r) => r.d);
        for (let k = 0; k + 1 < ring.length; k++) {
          const lo = k === 0 ? 1 : k - 1;
          ring[k].X[1] = (y[lo] + 2 * y[k] + y[k + 1]) / 4;
          ring[k].d = (dd[lo] + 2 * dd[k] + dd[k + 1]) / 4;
        }
      }
      const at = (s: number): { X: V3; d: number } => {
        if (s <= ring[0].s) return ring[0];
        for (let k = 1; k < ring.length; k++)
          if (s <= ring[k].s) {
            const t = (s - ring[k - 1].s) / (ring[k].s - ring[k - 1].s || 1);
            return { X: [0, 1, 2].map((d) => ring[k - 1].X[d] * (1 - t) + ring[k].X[d] * t) as V3, d: ring[k - 1].d * (1 - t) + ring[k].d * t };
          }
        // (Past the end of the seam, the collar's point: carried on in the direction the seam was running.)
        const a = ring[ring.length - 2];
        const b = ring[ring.length - 1];
        const t = (s - b.s) / (b.s - a.s || 1);
        return { X: [0, 1, 2].map((d) => b.X[d] + (b.X[d] - a.X[d]) * t) as V3, d: b.d };
      };
      const phi = (knob('__fallAng') ?? 50) * (Math.PI / 180);
      // (The fold follows the curve of the seam, a set distance from it, not the straight line between its ends: the
      // fall is as deep at the centre back as either side of it, so its edge doesn't dip to a point there.)
      const seam = [...new Set(anchor)].map((j) => p.mesh.pts[j]).sort((u, v) => key(u) - key(v));
      const gap = Math.max(0.1, ring.reduce((t, r) => t + r.d, 0) / ring.length);
      const near = (q: P): { foot: P; dist: number } => {
        let best = { foot: seam[0], dist: Infinity };
        for (let k = 0; k + 1 < seam.length; k++) {
          const [u, v] = [seam[k], seam[k + 1]];
          const L2 = (v.x - u.x) ** 2 + (v.y - u.y) ** 2 || 1e-9;
          const t = Math.max(0, Math.min(1, ((q.x - u.x) * (v.x - u.x) + (q.y - u.y) * (v.y - u.y)) / L2));
          const f = { x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t };
          const dist = Math.hypot(q.x - f.x, q.y - f.y);
          if (dist < best.dist) best = { foot: f, dist };
        }
        return best;
      };
      const curved = !knob('__straightRoll') && seam.length > 2;
      // A shirt worn open: where its neck seam has turned back with the fronts and lies down the chest, the collar
      // lies open with it rather than standing round the neck: its stand flat on the chest, away from the opening,
      // and its fall pressed nearly flat over that. (How far each part of the seam has dropped below the back neck
      // says how far it has turned.)
      const sf = on ? standFr.get(on.panel) : undefined;
      const r0 = ring[0].s;
      const r1 = ring[ring.length - 1].s;
      const lieFr = !o.rollFront ? undefined : sf && !knob('__ownFrame') ? (s: number) => sf.fr(sf.k0 + ((s - r0) / (r1 - r0 || 1)) * (sf.k1 - sf.k0)) : frameOf((s) => at(s).X, r0, r1);
      const lieAt = (s: number): { U: V3; w: number } => (lieFr ? lieFr(s) : { U: [0, -1, 0], w: 0 });
      const poloShell = p.pc.meta.polo && !o.rollFront && !knob('__noPoloLie') ? shellOf() : undefined;
      const poloFall: { s: number; I: number; T: number; h: number; back: boolean; need: (ph: number) => boolean; put: (ph: number) => void }[] = [];
      const clearOf = (I: number, T: number) => {
        const a = Math.atan2(res[I], res[I + 2]);
        const rho = Math.hypot(res[I], res[I + 2]);
        const R = poloShell!(a, res[I + 1]);
        if (R === undefined || rho >= R + T) return true;
        const top = topAt(a, rho);
        return top !== undefined && res[I + 1] <= top - T;
      };
      p.mesh.pts.forEach((q, i) => {
        const r = p.turned[i] ? reflect(q, roll[0], roll[1]) : q;
        const nq = curved ? near(q) : undefined;
        const foot = nq ? nq.foot : { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 };
        const s0 = key(p.turned[i] || nq ? foot : q);
        const base0 = at(s0);
        // (An open polo's roll line slants, from a stand's height at the centre back down to the neck edge at the
        // front: its fold is as far from the seam as that, place by place, not the one mean depth.)
        const gp = poloShell ? base0.d : gap;
        const base = nq ? { X: base0.X, d: gp } : base0;
        const rho = Math.hypot(base.X[0], base.X[2]) || 1e-9;
        const out = [base.X[0] / rho, 0, base.X[2] / rho];
        const I = (p.base + i) * 3;
        const lie = lieAt(s0);
        if (lie.w > 0) {
          const U = lie.U;
          const ph = phi * (1 - lie.w) + (knob('__lieAng') ?? 5) * (Math.PI / 180) * lie.w;
          const lift = 0.1 + lie.w * 0.3;
          if (!p.turned[i]) {
            const up = nq ? Math.min(gp, nq.dist) : Math.max(0, base.d - distLine(q, roll));
            for (let k = 0; k < 3; k++) res[I + k] = base.X[k] + out[k] * lift + U[k] * up;
            lieOf.set(p.base + i, [lie.w, knob("__lieIn") ?? 0.35]);
          } else {
            const h = nq ? Math.max(0, nq.dist - gp) : Math.hypot(q.x - r.x, q.y - r.y) / 2;
            const T = (Math.min(p.thick[i], 0.6) * 2 + 0.15) * (1 - lie.w) + (knob("__lieT") ?? 0.5) * lie.w;
            for (let k = 0; k < 3; k++) res[I + k] = base.X[k] + U[k] * (base.d - h * Math.cos(ph)) + out[k] * (lift + T + h * Math.sin(ph));
            lieOf.set(p.base + i, [lie.w, knob("__lieOut") ?? 0.7]);
          }
          return;
        }
        if (!p.turned[i]) {
          // (Inner layer: up from the seam by as far as it is cut from it, toward the fold.)
          const up = nq ? Math.min(gp, nq.dist) : Math.max(0, base.d - distLine(q, roll));
          res[I] = base.X[0] + out[0] * 0.1;
          res[I + 1] = base.X[1] - up;
          res[I + 2] = base.X[2] + out[2] * 0.1;
        } else {
          const h = nq ? Math.max(0, nq.dist - gp) : Math.hypot(q.x - r.x, q.y - r.y) / 2;
          const top = base.X[1] - base.d;
          // (Turned over its own inner layer, no further out than two layers' thickness: an open polo's fall held out by
          // the turned layer's whole made-up thickness stood a step off the fold at the side of the neck.)
          const T = (o.rollFront ? Math.min(p.thick[i], 0.6) : poloShell ? Math.min(p.thick[i], knob('__poloT') ?? 0.2) : p.thick[i]) * 2 + 0.15;
          const put = (ph: number) => {
            res[I] = base.X[0] + out[0] * (T + h * Math.sin(ph));
            res[I + 1] = top + h * Math.cos(ph);
            res[I + 2] = base.X[2] + out[2] * (T + h * Math.sin(ph));
          };
          // (An open polo's fall, with no stand under it, turns down onto the shoulders and chest: each point as
          // near straight down from the fold as the shirt under it lets it lie, not out on one cone from the neck,
          // which stood its front points off the chest.)
          put(phi);
          if (poloShell) poloFall.push({ s: s0, I, T, h, back: base.X[2] < (knob('__poloBackZ') ?? 0), need: (ph) => (put(ph), clearOf(I, T)), put });
        }
      });
      // (An open polo's fall, with no stand under it, turns down onto the shoulders and chest: at each place round the
      // neck, as near straight down from the fold as the shirt under it lets the whole depth of the fall lie, eased
      // smooth round the neck; not out on one cone from the neck, which stood its front points off the chest.)
      if (poloShell && poloFall.length) {
        const lo0 = (knob('__poloMin') ?? 5) * (Math.PI / 180);
        const NB = 48;
        const s0 = Math.min(...poloFall.map((f) => f.s));
        const s1 = Math.max(...poloFall.map((f) => f.s));
        const binS = (v: number) => Math.min(NB - 1, Math.max(0, Math.floor(((v - s0) / (s1 - s0 || 1)) * NB)));
        const want = new Array<number>(NB).fill(-1);
        // (By the fall's outer part: next to the fold it barely moves whichever way it turns, and the shirt's own
        // neckline rising there would stand the whole fall out level.)
        for (const f of poloFall) {
          if (f.h < (knob('__poloH') ?? 1.5)) continue;
          let lo = lo0;
          let hi = Math.PI / 2;
          if (f.need(lo)) hi = lo;
          else if (f.need(hi))
            for (let it = 0; it < 14; it++) {
              const mid = (lo + hi) / 2;
              if (f.need(mid)) hi = mid;
              else lo = mid;
            }
          const b = binS(f.s);
          want[b] = Math.max(want[b], hi);
        }
        for (let b = 0; b < NB; b++) if (want[b] < 0) want[b] = b ? want[b - 1] : phi;
        // (Behind, over the back of the shoulders, no flatter than this: laid out level there, its edge stood off them.)
        const cap = (knob('__poloMax') ?? 30) * (Math.PI / 180);
        const behind = new Array<boolean>(NB).fill(false);
        for (const f of poloFall) if (f.back) behind[binS(f.s)] = true;
        for (let b = 0; b < NB; b++) if (behind[b]) want[b] = Math.min(want[b], cap);
        for (let it = 0; it < (knob('__poloSm') ?? 6); it++) {
          const w0 = [...want];
          for (let b = 0; b < NB; b++) want[b] = Math.max(w0[b], (w0[Math.max(0, b - 1)] + 2 * w0[b] + w0[Math.min(NB - 1, b + 1)]) / 4);
        }
        for (const f of poloFall) f.put(want[binS(f.s)]);
        // (Where that leaves it standing off the shirt, over the shoulders or behind, it is laid down on it.)
        if (!knob('__noPoloDown'))
          for (const f of poloFall) {
            const I = f.I;
            const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
            const a = Math.atan2(res[I], res[I + 2]);
            // (Over the shoulders, down onto their top; behind, in onto the back.)
            const top = topAt(a, rho);
            if (top !== undefined && res[I + 1] < top - f.T - 0.3) {
              res[I + 1] = top - f.T;
              continue;
            }
            const R = poloShell(a, res[I + 1]);
            if (R === undefined || res[I + 2] > 0 || rho <= R + f.T + 0.2) continue;
            const k = (R + f.T) / rho;
            res[I] *= k;
            res[I + 2] *= k;
          }
        // (Laid down that far, its outer edge round more than it is cut there: eased back in to its cut lengths.)
        if (!knob('__noPoloRelax')) toRelax.push([p, anchor]);
      }
      if (o.rollFront && !knob('__noRelax')) toRelax.push([p, anchor, on ? () => open(p, key, by, alongChain(panelChain(on.panel, 'stand', on.key))) : undefined]);
      continue;
    }
    const moved = new Map<number, V3>();
    const settled = new Map<number, V3>();
    const arcOf = new Map<number, number>();
    for (const j of anchor) {
      const J = (p.base + j) * 3;
      let at: V3 = [res[J], res[J + 1], res[J + 2]];
      // (A strip cut longer than its seam, gathered or on the bias, buckles along it as it settles, its centre back
      // shoved out behind: carried instead from where its seam edge is sewn, on the neckline as it settled.)
      const sm = carry ? seamOf.get(p.base + j) : undefined;
      if (sm) at = [0, 1, 2].map((k) => res[sm.j * 3 + k] * (1 - sm.t) + res[sm.k * 3 + k] * sm.t) as V3;
      moved.set(j, [at[0] - p.start[j][0], at[1] - p.start[j][1], at[2] - p.start[j][2]]);
      settled.set(j, at);
    }
    const anchors = [...new Set(anchor)];
    p.mesh.pts.forEach((q, i) => {
      let j = anchor[0];
      let bd = Infinity;
      for (const n of anchor) {
        const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y);
        if (d < bd) {
          bd = d;
          j = n;
        }
      }
      let D = moved.get(j)!;
      // (A gathered or bias strip's seam edge settles in a zigzag along its seam: a point carried by the one nearest
      // seam point took that point's own jog, and the strip tore between neighbours. Carried by the seam's movement
      // averaged over the few centimetres of it nearest, it moves as one piece. A shirt's stand the same: under a
      // sleeved shirt's weight its neck seam settles a little unevenly over the shoulder, and the top of the stand,
      // carried point by point, was drawn out to twice its cut there, the Leopard Shirt Dress on the bug hunt, Nov 12.)
      if (carry || !knob('__oldStandCarry')) {
        const sg = knob('__carrySigma') ?? 2;
        const acc: V3 = [0, 0, 0];
        let wt = 0;
        for (const n of anchors) {
          const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y) - bd;
          const w = Math.exp(-((d / sg) * (d / sg)));
          const m = moved.get(n)!;
          for (let k = 0; k < 3; k++) acc[k] += m[k] * w;
          wt += w;
        }
        if (wt > 0) D = acc.map((v) => v / wt) as V3;
      }
      const I = (p.base + i) * 3;
      for (let k = 0; k < 3; k++) res[I + k] = p.start[i][k] + D[k];
      // (A hood is hung afresh from where its neck seam settled: carried straight down with it, it was inside the
      // shoulders, and the push back out tore it.)
      if (hang) {
        let arc = 0;
        let wt = 0;
        let cs = 0;
        const seat: V3 = [0, 0, 0];
        // (The level the pouch hangs from: where the seam's centre back end, the nape, settled.)
        const nape = settled.get(anchors.reduce((b, n) => (key(p.mesh.pts[n]) < key(p.mesh.pts[b]) ? n : b), anchors[0]))![1];
        for (const n of anchors) {
          const d = Math.hypot(p.mesh.pts[n].x - q.x, p.mesh.pts[n].y - q.y) - bd;
          if (d > 6) continue;
          const w = Math.exp(-((d / 2) * (d / 2)));
          const at = settled.get(n)!;
          arc += (arcOf.get(n) ?? arcOf.set(n, arcFromBack(sp, Math.atan2(at[0], at[2]), at[1]) / halfRing(sp, at[1])).get(n)!) * w;
          cs += at[1] * w;
          for (let k = 0; k < 3; k++) seat[k] += at[k] * w;
          wt += w;
        }
        if (wt > 0) {
          const v = hang(q, nape, arc / wt, cs / wt);
          // (Its first few centimetres up from the seam run from where the seam itself settled, which can stand off
          // the body more than the hung cloth does.)
          const tt = Math.min(1, bd / (knob('__hoodSeamBlend') ?? 18));
          for (let k = 0; k < 3; k++) res[I + k] = (seat[k] / wt) * (1 - tt) + v[k] * tt;
        }
      }
    });
  }
  // Close what is left of each seam for drawing, so no slit of light shows along it.
  // (A bodice sewn to a gathered skirt can settle with its waist several cm off the skirt's, the gathers standing it
  // out and up. Closed by its edge alone, the bodice's last row of cloth was drawn up to twice its cut, torn along the
  // waist; its move is carried up into the bodice instead, fading out over a few cm.)
  const ownerOf = (i: number) => B.panels.find((p) => i >= p.base && i < p.base + p.mesh.pts.length);
  const gatheredOf = (p?: Panel) => !!p && !p.hidden && /peplum/.test(p.role) && (((p.pc.meta.gathered as number | undefined) ?? 1) > 1.05 || ((p.pc.meta.gatherShown as number | undefined) ?? 1) > 1.05);
  const carried = new Map<Panel, number[]>();
  if (!knob('__noCloseCarry')) for (const { i, j } of seams) {
    const pi = ownerOf(i);
    if (pi && /bodice/i.test(pi.pc.name) && gatheredOf(ownerOf(j))) carried.set(pi, [...(carried.get(pi) ?? []), i]);
  }
  const before = carried.size ? Float64Array.from(res) : undefined;
  for (let pass = 0; pass < 12; pass++) {
    for (const { i, j, k, t } of seams) {
      for (let d = 0; d < 3; d++) {
        const target = res[j * 3 + d] * (1 - t) + res[k * 3 + d] * t;
        res[i * 3 + d] += (target - res[i * 3 + d]) * 0.5;
      }
    }
  }
  if (before) for (const [p, edge] of carried) {
    const R = knob('__carryR') ?? 6;
    const on = new Set(edge);
    for (let a = 0; a < p.mesh.pts.length; a++) {
      const I = p.base + a;
      if (on.has(I) || seamOf.has(I)) continue;
      const q = p.mesh.pts[a];
      let wSum = 0;
      const dv = [0, 0, 0];
      for (const e of edge) {
        const r = p.mesh.pts[e - p.base];
        const w = Math.max(0, 1 - Math.hypot(r.x - q.x, r.y - q.y) / R);
        if (w <= 0) continue;
        const w2 = w * w;
        wSum += w2;
        for (let d = 0; d < 3; d++) dv[d] += (res[e * 3 + d] - before[e * 3 + d]) * w2;
      }
      if (!wSum) continue;
      let near = 0;
      for (const e of edge) { const r = p.mesh.pts[e - p.base]; near = Math.max(near, 1 - Math.hypot(r.x - q.x, r.y - q.y) / R); }
      for (let d = 0; d < 3; d++) res[I * 3 + d] += (dv[d] / wSum) * near;
    }
  }
  // Smooth the cloth's finest ripples for drawing (a few cm of mesh noise reads as crumple on a shiny cloth); its
  // edges and seams stay where they settled.
  // Taubin's two-step smoothing: in, then back out, so the cloth loses its ripples but not its size.
  const passes = knob("__smooth") ?? 16;
  const sewn = new Uint8Array(B.n);
  for (const { i, j, k } of seams) sewn[i] = sewn[j] = sewn[k] = 1;
  easeOverArmStumps({ B, passes, sewn, res, sp, legs });
  // Free edges (a lapel, a front opening, a collar's edge, a hem) drawn as smooth lines: each point eased toward its
  // neighbours along the edge, the ends held.
  const FREE = ['lapel', 'opening', 'opening-hem', 'collar', 'hem', 'gorge'];
  // (An end on the centre plane meets its own mirror there: eased with it, up and down and in and out, so the edge
  // runs straight across the centre instead of coming to a point.)
  const onCentre = new Set(centre);
  smoothFreeEdges({ B, FREE, res, sewn, onCentre });
  fillDarts({ B, sewn, res });
  creaseRollLines({ B, o, sewn, res });
  // A jacket or coat flared below the waist: wool holds its flare out from the hip in soft flutes, where the sim's
  // coarse cloth crumples it close in. The cloth the sim couldn't show out (the pattern's width round each level less
  // the girth it settled at) is laid back on: part as a step out, the rest as flutes, growing from the waist down.
  // (A long coat too: it was left to hang its flare in the sim itself, which tucked the fullness of a flared coat's hem
  // into creases beside the side seams, 13 fins, All round quality 2026-11-04.)
  const hemC = Math.max(0, ...B.panels.filter((p) => p.role === 'front' || p.role === 'back').flatMap((p) => p.mesh.pts.map((_, i) => res[(p.base + i) * 3 + 1])));
  holdCoatFlare({ widthAt, o, hemC, B, res });
  pleatsOwnLength({ B, res });
  // Pressed pleats: below where they are stitched down (the hip), each fold edge stands a little proud of the cloth
  // it covers, a knife pleat stepping down to the next fold, a box pleat out to both of its folds. `shade` darkens
  // the cloth in under each fold and, below zero, lights the pressed edge itself (which is what shows on dark cloth).
  let shade: Float32Array | undefined;
  for (const p of B.panels) {
    const folds = p.pc.meta.pleatFolds as PleatFold[] | undefined;
    if (!folds || knob('__noPleatFolds')) continue;
    shade ??= new Float32Array(res.length / 3);
    const box = p.pc.meta.pleatKind === 'box';
    const hipY = folds[0].hip.y;
    // Each pressed fold hangs as a straight line: the points the mesh has down it are evened out along it, so the
    // fold doesn't wander from side to side with the mesh's stagger.
    for (const [a, b] of creasesOf(p.pc)) {
      // (On the line, which leans out toward the hem where the pleats open out below the hip.)
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const off = (q: P) => Math.abs((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) / L;
      const col = p.mesh.pts
        .map((q, i) => [q, i] as const)
        .filter(([q]) => off(q) < 0.05 && q.y > hipY - 4)
        .sort((u, v) => u[0].y - v[0].y)
        .map(([, i]) => (p.base + i) * 3);
      for (let pass = 0; pass < 6; pass++) {
        const was = col.map((I) => [res[I], res[I + 1], res[I + 2]]);
        for (let j = 1; j < col.length - 1; j++) for (let e = 0; e < 3; e += 2) res[col[j] + e] = (was[j - 1][e] + 2 * was[j][e] + was[j + 1][e]) / 4;
      }
    }
    const inverted = p.pc.meta.pleatKind === 'inverted';
    const outlinePts = p.pc.outline.taggedPoints(12).pts;
    p.mesh.pts.forEach((q, i) => {
      if (q.y < hipY - 4) return;
      const xs = folds.map((f) => foldAt(f, q.y));
      const I = (p.base + i) * 3;
      if (inverted) {
        // In the V below the stitching the underlay shows, a cloth's thickness in and in the shadow of the fold edges.
        // (Deepest at the centre and out to nothing at the fold edge, a continuous profile: a flat step in at the
        // edge drew the edge as a sawtooth, since the mesh's points on either side of the crease share it.)
        const w = xs[1];
        if (q.y <= hipY || q.x > w + 0.03 || w < 0.1) return;
        const t = Math.min(1, q.x / w);
        const ramp = Math.min(1, (q.y - hipY) / 6);
        shade![p.base + i] = 0.8 * ramp * (1 - 0.6 * t);
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        res[I] *= (rho - 0.5 * ramp * (1 - t)) / rho;
        res[I + 2] *= (rho - 0.5 * ramp * (1 - t)) / rho;
        return;
      }
      if (box && !knob('__oldBox')) {
        // (Eased off toward the side seam, which the front and back are sewn along: a V set back on one side of it and
        // not the other opened the seam, on a small body whose last pleat comes close to it.)
        const b = boxPoint(folds, q, (y) => spanOf(outlinePts, y)[1]);
        shade![p.base + i] = b.shade;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        res[I] *= (rho + b.off) / rho;
        res[I + 2] *= (rho + b.off) / rho;
        return;
      }
      const s = xs[1] - xs[0];
      // (A point on a fold, to within the mesh's rounding, is on its edge, not under it.)
      let k = xs.findIndex((x) => x > q.x + 0.03) - 1;
      if (k === -2) k = xs.length - 1;
      const from = k < 0 ? xs[0] - s : xs[k];
      const t = Math.min(1, Math.max(0, (q.x - from) / s));
      // (Half the step it once stood out: pressed knife pleats lie nearly flush, the fold a crisp line, not a ledge.)
      const A = 0.5 * (1.3 + 0.7 * Math.min(1, (q.y - hipY) / 40)) * Math.min(1, (q.y - hipY + 4) / 8);
      const off = A * (box ? Math.abs(1 - 2 * t) : 1 - t);
      // In under the next fold's edge (a box pleat's: in its middle, where its two folds meet) the cloth is in shadow.
      const deep = box ? 1 - Math.abs(1 - 2 * t) : t;
      const ramp = Math.min(1, (q.y - hipY + 4) / 8);
      // (A knife pleat's shadow is a dark strip right under the fold edge; the face before it turns away a little.)
      shade![p.base + i] = box
        ? 0.8 * ramp * Math.pow(Math.max(0, (deep - 0.35) / 0.65), 1.2)
        : ramp * (s * (1 - t) < SHADOW_CORE + 0.02 ? 0.85 : s * t < 0.02 ? -0.7 : 0.25 * t * t);
      const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
      res[I] *= (rho + off) / rho;
      res[I + 2] *= (rho + off) / rho;
    });
    // (The shadow evened over the mesh's own uneven points, so it reads as a band down the pleat, not specks.)
    const nb: number[][] = p.mesh.pts.map(() => []);
    for (const [a, b, c] of p.mesh.tris) {
      nb[a].push(b, c);
      nb[b].push(a, c);
      nb[c].push(a, b);
    }
    for (let pass = 0; pass < (box && knob('__oldBox') ? 1 : 0); pass++) {
      const nx = p.mesh.pts.map((_, i) => (shade![p.base + i] * 2 + nb[i].reduce((a, j) => a + shade![p.base + j], 0) / (nb[i].length || 1)) / 3);
      nx.forEach((v, i) => (shade![p.base + i] = v));
    }
  }
  levelWaistAndHem({ B, res });
  // Gathered cloth: its fullness lies in soft folds round the skirt. The sim settles where the cloth hangs; the folds
  // its mesh is too coarse to form are laid on for drawing, as many as the cloth's width holds, each seam on a fold's
  // turn so the pieces still meet.
  const foldA = knob("__foldA") ?? 1;
  // (Past the hip the fullness carries on holding a long skirt out, half as fast, so it hangs as a bell to its hem
  // rather than turning back in above it.)
  const FLARE_ON = knob('__fl2') ?? 0.5;
  const soft = (o.bendK ?? 0.05) < 0.04;
  dropYokeTier({ B, foldA, soft, FLARE_ON, res, sp });
  flareHem({ sp, B, res });
  evenTwoPieceFlare({ sp, B, res, o });
  levelGathers({ sp, B, res });
  biasSlip({ sp, B, res });
  layFlounce({ B, res });
  // A gathered band (a tier, a ruffled hem) hangs from the edge it is gathered to. The passes above move that edge (a
  // flared skirt's hem drawn out to its cut width, a tier's own folds laid on) and not the band, which was left hanging
  // 4 to 8 cm inside the hem above it, the seam torn. Each band is carried whole to meet its seam again, its top band
  // first, between the two seam points either side of each point so it keeps its own folds (All round quality
  // 2026-11-04).
  /** The panel's edge `tag` set back on the edge it is sewn to (by the seams' own targets), the rest of the panel
   *  carried with it: whole when `reach` is 0, else only the cloth within `reach` cm (up the piece) of the edge, easing
   *  out. Between the two seam points either side of each point, so the panel keeps its own folds. */
  // Every point on a side seam, found once: seatOn holds them where they are sewn.
  let sideSet: Set<number> | undefined;
  const onSide = () => (sideSet ??= new Set(B.panels.flatMap((x) => (x.mesh.runs.side ?? []).flat().map((i) => x.base + i))));
  const seatOn = (p: Panel, tag: string, reach = 0, smoothAbove = true) => {
    const edge = new Set((p.mesh.runs[tag] ?? []).flat().map((i) => p.base + i));
    const mine = (g: number) => g >= p.base && g < p.base + p.mesh.pts.length;
    // The edge it gathers onto is first smoothed along its length, in the order of its own piece's edge: the gathered
    // cloth, sewn to it point by point, had drawn it into a 1 cm zigzag and bunched its points out of order round the
    // body, where the gathering thread sews a straight line.
    const above = new Set<number>();
    for (const { i, j, k } of seams) if (edge.has(i) && !mine(j)) above.add(j).add(k);
    const xOf = (g: number) => {
      const q = B.panels.find((x) => g >= x.base && g < x.base + x.mesh.pts.length)!;
      return q.mesh.pts[g - q.base].x;
    };
    const ring = [...above].sort((u, v) => xOf(u) - xOf(v));
    for (let pass = 0; pass < (smoothAbove ? knob('__seamSmooth') ?? 3 : 0); pass++) {
      const was = ring.map((g) => [res[g * 3], res[g * 3 + 1], res[g * 3 + 2]]);
      for (let n = 1; n < ring.length - 1; n++) {
        // (Points on a side seam stay put, sewn to the other piece as they are: smoothed along with the rest, a balloon
        // peplum's ring (its underskirt's hem, and the side-seam points of the outer's other half that the hem corner
        // is sewn to) drew the side seams 1.6 to 2.3 cm open, 2026-11-06. Every option on its own still passes.)
        if (onSide().has(ring[n])) continue;
        const g = ring[n] * 3;
        for (let d = 0; d < 3; d++) res[g + d] = was[n][d] * 0.5 + (was[n - 1][d] + was[n + 1][d]) * 0.25;
      }
    }
    const shift = new Map<number, V3>();
    for (const { i, j, k, t } of seams) {
      if (!edge.has(i) || mine(j)) continue;
      const I = i * 3;
      const J = j * 3;
      const K = k * 3;
      shift.set(i, [res[J] * (1 - t) + res[K] * t - res[I], res[J + 1] * (1 - t) + res[K + 1] * t - res[I + 1], res[J + 2] * (1 - t) + res[K + 2] * t - res[I + 2]]);
    }
    if (!shift.size) return;
    const tops = [...shift.keys()].map((g) => ({ g, x: p.mesh.pts[g - p.base].x, y: p.mesh.pts[g - p.base].y })).sort((u, v) => u.x - v.x);
    // (The shifts eased along the edge, so neighbouring columns of the panel move alike: moved point by point to a
    // zigzagging seam, the band creased into fins down each step.)
    for (let pass = 0; pass < 2; pass++) {
      const was = tops.map((t) => shift.get(t.g)!);
      for (let n = 1; n < tops.length - 1; n++) shift.set(tops[n].g, [0, 1, 2].map((d) => was[n][d] * 0.5 + (was[n - 1][d] + was[n + 1][d]) * 0.25) as V3);
    }
    p.mesh.pts.forEach((q, i) => {
      let k = 0;
      while (k < tops.length - 1 && tops[k + 1].x < q.x) k++;
      const a = tops[k];
      const b = tops[Math.min(tops.length - 1, k + 1)];
      const f = b.x > a.x ? Math.min(1, Math.max(0, (q.x - a.x) / (b.x - a.x))) : 0;
      const w = reach ? Math.max(0, 1 - Math.abs(q.y - (a.y + (b.y - a.y) * f)) / reach) : 1;
      if (w <= 0) return;
      const sa = shift.get(a.g)!;
      const sb = shift.get(b.g)!;
      const I = (p.base + i) * 3;
      res[I] += (sa[0] + (sb[0] - sa[0]) * f) * w;
      res[I + 1] += (sa[1] + (sb[1] - sa[1]) * f) * w;
      res[I + 2] += (sa[2] + (sb[2] - sa[2]) * f) * w;
    });
  };
  seatBands({ res, B, seatOn });
  closeTailoredNeckline({ torso, B, res, sp });
  drawJacketNeckIn({ o, B, res, sp, thick });
  // A point inside the body put back out onto it the shortest way: out, or (on the top of the shoulders) up.
  const ontoBody = (v: V3, off: number): V3 => {
    const a = Math.atan2(v[0], v[2]);
    const rho = Math.hypot(v[0], v[2]) || 1e-9;
    const lo = sp.bodyR(a, v[1]) + off;
    if (rho >= lo) return v;
    for (let up = 0.2; up < Math.min(3, lo - rho); up += 0.2) if (sp.bodyR(a, v[1] - up) + off <= rho) return [v[0], v[1] - up, v[2]];
    return [(v[0] * lo) / rho, v[1], (v[2] * lo) / rho];
  };
  layJacketNeckline({ o, B, res, ontoBody, thick, relax });
  // A panel's settled surface at a point of its pattern: inside one of its triangles, or past its edge carried on
  // smoothly by the plane that best fits its nearest points. (Only the parts not turned back, unless asked.)
  const surfaceAt = (p: Panel, r: P, withTurned: boolean): V3 | undefined => {
    const pts = p.mesh.pts;
    const ok = (j: number) => withTurned || !p.turned[j];
    for (const [a, b, c] of p.mesh.tris) {
      if (!ok(a) || !ok(b) || !ok(c)) continue;
      const A = pts[a], Bp = pts[b], C = pts[c];
      const det = (Bp.y - C.y) * (A.x - C.x) + (C.x - Bp.x) * (A.y - C.y);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((Bp.y - C.y) * (r.x - C.x) + (C.x - Bp.x) * (r.y - C.y)) / det;
      const v = ((C.y - A.y) * (r.x - C.x) + (A.x - C.x) * (r.y - C.y)) / det;
      const w = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const I = (p.base + a) * 3, J = (p.base + b) * 3, K = (p.base + c) * 3;
      return [0, 1, 2].map((d) => res[I + d] * u + res[J + d] * v + res[K + d] * w) as V3;
    }
    const near = pts
      .map((q, j) => [j, Math.hypot(q.x - r.x, q.y - r.y)] as const)
      .filter(([j]) => ok(j))
      .sort((m1, m2) => m1[1] - m2[1])
      .slice(0, 24);
    if (near.length < 3) return undefined;
    const R0 = near[near.length - 1][1] || 1;
    // Weighted least squares for X = c0 + c1·dx + c2·dy, each coordinate; c0 is the plane at r itself.
    const M = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const Y = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const [j, dist] of near) {
      const w = Math.exp(-((dist / R0) ** 2) * 2);
      const f = [1, pts[j].x - r.x, pts[j].y - r.y];
      const I = (p.base + j) * 3;
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) M[a * 3 + b] += w * f[a] * f[b];
        for (let d = 0; d < 3; d++) Y[d][a] += w * f[a] * res[I + d];
      }
    }
    const det3 = (m: number[]) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
    const D = det3(M);
    if (Math.abs(D) < 1e-9) return undefined;
    return [0, 1, 2].map((d) => det3([Y[d][0], M[1], M[2], Y[d][1], M[4], M[5], Y[d][2], M[7], M[8]]) / D) as V3;
  };
  // A pressed lapel lies flat on the front it is turned over: each turned point is laid on the point of the front it
  // covers when folded at the roll line (found in the front's own settled mesh), a cloth's thickness out. Done after
  // the sim, so the lapel can't drag the front about as it would held there during it.
  // A tailored front is interfaced: above the waist it lies smooth over the chest, not crumpled. Its own wrinkles are
  // eased out (each point drawn toward its neighbours' mean, seams held) and kept clear of the body, before the lapel
  // is pressed onto it.
  // (A shirt's front, buttoned but not canvassed, keeps the shape it settled in: smoothed, its collar is drawn in with it.)
  const lapelled = B.panels.some((p) => p.role === 'front' && p.turned.some(Boolean));
  const fsIt = knob('__fsIt') ?? (lapelled ? 30 : 0);
  smoothCanvassedFront({ o, fsIt, edges, seams, centre, B, res, sp, thick });
  // A shirt's placket is interfaced too: the band along its buttoned edge is eased smooth down its length (seams and
  // the centre held), not the rest of the front, so the collar isn't drawn in with it.
  const plBand = knob('__plBand') ?? 4;
  smoothPlacket({ o, lapelled, plBand, edges, seams, B, res, sp, thick });
  // A buttoned front's extension lies over the other front: each point of it on the cloth of the other front it
  // covers (its mirror, as far the other side of the centre line as it is cut past it), a cloth's thickness out. Settled
  // on its own, it curled forward off the other front by a cm and more or was drawn in under the centre line, and the
  // front edge between the break and the top button bowed in or stood out: Cat saw it as a zigzag between a
  // double-breasted front's buttons, Nov 8. (Below the break, coming in over 2 cm there.)
  // (A jacket or coat's only: on a shirt worn open with one button done up, its turned neck counted as a lapel and the
  // front laid over the other stretched it at the button.)
  if (o.pinFront?.length && o.layExtension && !knob('__noFairFront')) fairFrontCentre(B.panels, res);
  layExtension({ o, B, surfaceAt, res });
  pressLapels({ o, B, surfaceAt, res });
  followLapelCollarEnds({ o, B, seams, res });
  // A buttoned jacket's roll line is taped and its lapels pressed (rollLine.ts), before its collar is laid on.
  if (o.pinFront?.length && !o.rollFront && !knob('__noBridle')) tapeRollLines(B.panels, res, sp);
  // Stiff cloth stands away from the body below the underarm (structured.ts): after the roll line is taped, which
  // otherwise carries the front edge back out below the break, where the two mirrored edges then crossed round the top
  // button in an eye shape (Cat, 2026-11-07).
  if ((o.stiff && !knob('__noStiff')) || knob('__stiff')) {
    standStiff(B.panels, res, seams, undefined, !!o.boxCut);
  }
  // A jacket's or coat's collar fall is pressed down onto the back it turns over (its stand alone can't hold it
  // there in the sim), so no gap opens between the collar and the back neck.
  const collarOnly = !knob("__lay") && !!o.pinFront?.length && !o.rollFront;
  turnTailoredCollarFall({ collarOnly, B, res, seams, surfaceAt, sp, thick, relax, ontoBody, o });
  // A stiff jacket's collar, or a low-rolled one, is pressed flat and crisp (structured.ts).
  if (collarOnly && (o.stiff || B.panels.some((p) => p.role === 'collar' && p.pc.meta.pressed)) && !knob('__noPressCollar')) pressCollar(B.panels, res, relax, !!o.stiff);
  // A shirt collar on a stand: the sim leaves its fall standing up round the neck like a second band. Worn, the fall
  // turns at its roll line and lies down over the stand, its points out onto the chest: each turned point goes from
  // the roll line it folds at down the outside of whatever is under it (the stand, then the shirt), by as far as it is
  // cut past the roll, a cloth's thickness out.
  const shirtFalls = (extra.collars ?? []).filter((c) => c.onStand && c.roll).map((c) => c.pc);
  turnShirtCollarFalls({ shirtFalls, collarOnly, B, res, sp, thick });
  easeCentreBack({ B, res });
  hangFromStraps({ B, extra, res, sp, thick });
  fallAsCurtain({ o, edges, seams, centre, sp, res, B });
  tapePlungeEdge({ B, sp, res });
  sewWholeBodiceWaist({ B, res });
  // (The centre line stays on the centre plane, whatever the passes above moved: a hair off it and the two halves part
  // in a slit down the front.)
  for (const i of foldLine) res[i * 3] = 0;
  smoothFold({ centre, seams, B, res });
  // A skirt's side seams, from the waist down: the cloth runs on round the seam as one smooth curve, not out to a ridge along
  // it (the two pieces settle as separate halves and meet at an angle, which shows as a fin down the side). Within a
  // few cm of the seam each point is eased to the distance out of the cloth round it, across the seam as well as
  // along its own piece; its direction round the body is kept, so the hem's length and the seam's place don't move.
  // (A sleeveless top's side seams the same, from a little below the underarm: with no sleeve to hold it, the coarse
  // sim leaves the seam wavering in and out down the side.)
  // (Over the hip too, across a wider band: left from the hip down only, the seam stood out as a step over the hip.)
  const sideGroups = [
    ...[
      // (Over the hip a wider band, more times over, fading out by the hip's foot; below it, where a fluid skirt falls in
      // folds, a narrow one, so the folds by the seam aren't pressed flat into fins.)
      { from: knob('__hipFrom') ?? 0, to: knob('__hipTo') ?? 22, band: knob('__hipBand') ?? 5, its: knob('__hipIt') ?? 30 },
      { from: knob('__sideFrom') ?? 16, band: knob('__sideBand') ?? 3, its: knob('__sideIt') ?? 8 },
    ].map((g) => ({ ps: B.panels.filter((p) => !p.hidden && /peplum/.test(p.role) && p.mesh.runs.side?.length && !(p.pc.meta as { pleatFolds?: unknown } | undefined)?.pleatFolds), ...g })),
    ...(!B.panels.some((p) => p.role === 'sleeve' && !p.hidden) && !extra.skirt?.length && !extra.trousers && !o.pinFront?.length && !knob('__noTopSide')
      ? [{ ps: B.panels.filter((p) => !p.hidden && (p.role === 'front' || p.role === 'back') && p.mesh.runs.side?.length), from: knob('__topSideFrom') ?? 4, to: undefined, band: knob('__sideBand') ?? 3, its: knob('__sideIt') ?? 8 }]
      : []),
  ];
  if (!knob('__noSideSmooth'))
  for (const { ps: skirtP, from, to, band, its } of sideGroups as { ps: Panel[]; from: number; to?: number; band: number; its: number }[]) {
    if (skirtP.length) {
      const nb = new Map<number, Set<number>>();
      const link = (u: number, v: number) => {
        (nb.get(u) ?? nb.set(u, new Set()).get(u)!).add(v);
        (nb.get(v) ?? nb.set(v, new Set()).get(v)!).add(u);
      };
      const own = new Set<number>();
      for (const p of skirtP) {
        for (let i = 0; i < p.mesh.pts.length; i++) own.add(p.base + i);
        for (const [a, b, c] of p.mesh.tris) for (const [u, v] of [[a, b], [b, c], [c, a]]) link(p.base + u, p.base + v);
      }
      for (const { i, j, k } of seams) if (own.has(i) && own.has(j) && own.has(k)) {
        link(i, j);
        link(i, k);
      }
      const sideIds = skirtP.flatMap((p) => (p.mesh.runs.side ?? []).flat().map((i) => p.base + i));
      const W = band;
      const c0 = Math.min(...sideIds.map((g) => res[g * 3 + 1]));
      const top = c0 + from;
      const near = new Map<number, number>();
      for (const g of own) {
        if (res[g * 3 + 1] < top) continue;
        const fade = to === undefined ? 1 : Math.min(1, Math.max(0, (c0 + to - res[g * 3 + 1]) / 6));
        if (!fade) continue;
        let bd = Infinity;
        for (const s of sideIds) bd = Math.min(bd, Math.hypot(res[g * 3] - res[s * 3], res[g * 3 + 1] - res[s * 3 + 1], res[g * 3 + 2] - res[s * 3 + 2]));
        if (bd < W) near.set(g, (1 - bd / W) * fade);
      }
      const hem = new Set(skirtP.flatMap((p) => (p.mesh.runs.hem ?? []).flat().map((i) => p.base + i)));
      for (let it = 0; it < its; it++) {
        const next = new Map<number, number>();
        for (const [g, w] of near) {
          const ns = [...(nb.get(g) ?? [])].filter((h) => !hem.has(g) || hem.has(h));
          if (ns.length < 2) continue;
          let r = 0;
          for (const h of ns) r += Math.hypot(res[h * 3], res[h * 3 + 2]);
          const r0 = Math.hypot(res[g * 3], res[g * 3 + 2]) || 1e-9;
          next.set(g, r0 + (r / ns.length - r0) * 0.5 * Math.min(1, w * 2));
        }
        for (const [g, r] of next) {
          const r0 = Math.hypot(res[g * 3], res[g * 3 + 2]) || 1e-9;
          res[g * 3] *= r / r0;
          res[g * 3 + 2] *= r / r0;
        }
      }
    }
  }
  if (o.shapedHem && !knob('__noHemCorners')) closeHemCorners(B.panels, seams, res);
  // A side slit parts a little as she stands: its edges a little apart, more toward the hem, each turned round the
  // body away from the other (the front edge forward, the back edge back), the cloth within a few cm turning with it.
  // They hang straight: turned, not flared out.
  let posMirror: Float64Array | undefined;
  if (slitEdges.length && extra.slitCm && !knob('__noSlitPart')) {
    posMirror = Float64Array.from(res);
    const part = knob('__slitPart') ?? 4;
    const band = knob('__slitBand') ?? 6;
    for (const { p, ids, toHem, sign } of slitEdges) {
      if (!ids.length) continue;
      const turn = new Map<number, number>();
      p.mesh.pts.forEach((q, i) => {
        let best = Infinity;
        let at = 0;
        for (const g of ids) {
          const e = p.mesh.pts[g - p.base];
          const dd = Math.hypot(e.x - q.x, e.y - q.y);
          if (dd < best) {
            best = dd;
            at = g;
          }
        }
        if (best >= band) return;
        const t = Math.max(0, 1 - (toHem.get(at) ?? 0) / extra.slitCm!);
        const w = 1 - best / band;
        turn.set(p.base + i, (part / 2) * t ** (knob('__slitPow') ?? 1.2) * w * w * (3 - 2 * w));
      });
      for (const [g, gap] of turn) {
        const I = g * 3;
        const rho = Math.hypot(res[I], res[I + 2]) || 1e-9;
        const a = Math.atan2(res[I], res[I + 2]) + (sign * gap) / rho;
        res[I] = Math.sin(a) * rho;
        res[I + 2] = Math.cos(a) * rho;
      }
    }
  }
  // (Last, nothing a pass above moved is left inside the body: a jacket's shoulders held out on the form. The form is
  // drawn with its height carried on straight above the neck point, where its table flattens; so is this.)
  const cTopD = sp.cOf(-1.45) + 2;
  const slopeD = (sp.yOf(cTopD + 4) - sp.yOf(cTopD)) / 4;
  const drawnY = (c: number) => (c < cTopD ? sp.yOf(cTopD) + (c - cTopD) * slopeD : sp.yOf(c));
  clampToBody({ o, extra, B, drawnY, res, sp, thick, ontoBody });
  // A balloon hem: the outer skirt swells out below the hip and turns in to the underskirt's hem.
  const outerB = B.panels.filter((p) => /peplum/.test(p.role) && p.mesh.runs.balloon && !/underskirt/i.test(p.pc.name));
  const underB = B.panels.filter((p) => /underskirt/i.test(p.pc.name));
  balloonHem({ outerB, underB, seams, res, seatOn });
  easeSleeveCap({ extra, o, sp, B, cuffPanel, res });
  standPuffCrown({ extra, sp, B, res });
  gatherBishopHem({ cuffPanel, sp, B, res });
  if (cuffRuffleP) laySleeveRuffle(sp, B, res, cuffRuffleP, cuffPanel);
  if (cuffTurnP) layTurnbackCuff(sp.arm, res, B.panels.filter((p) => p !== cuffTurnP && !p.hidden && p.role === 'sleeve' && p.mesh.runs.hem?.length).map((p) => ({ base: p.base, pts: p.mesh.pts, hem: p.mesh.runs.hem!.flat() })), { base: cuffTurnP.base, pts: cuffTurnP.mesh.pts });
  // (A full bishop sewn into a cuff takes the second pass below too: the sim folded its fullness down the inner arm in
  // 56 sharp pleats, where the plain bishop's hem gathered onto its band had the pass to lay them smooth, 2026-11-06.)
  const fullCuffed = !!extra.cuffBand && B.panels.some((p) => p.role === 'sleeve' && !!p.pc.meta.full);
  layCuffs({ extra, fullCuffed, sp, B, bishopHere, res, cuffPanel });
  closeBodiceSeams({ extra, B, seams, res });
  // (A bodice's sleeve met to its armhole at the end: the sleeve passes above leave its cap up to a cm off the armhole
  // at the underarm and the shoulder, and the gap showed as a dark hole beside the bust from the side, the film's
  // snakeskin dress, Nov 8. Each point of the sleeve's armhole edge is laid on the nearest point of the bodice's
  // armhole, and its move carried into the sleeve, fading out over a few cm.)
  const bodArm = B.panels.filter((p) => !p.hidden && /bodice/i.test(p.pc.name) && p.mesh.runs.armhole?.length);
  closeArmholes({ bodArm, res, B });
  const lines: Draped['lines'] = [];
  drawNewSeams({ B, lines });
  // (A collar laid open is eased to its cut lengths last, after the passes above have moved what it is laid on.)
  const settle = () => {
    for (const [p, held, reanchor] of toRelax) {
      // (A collar on a stand that has just eased: its seam edge put back on the stand's top edge first.)
      if (reanchor) {
        const before = held.map((j) => [0, 1, 2].map((k) => res[(p.base + j) * 3 + k]));
        reanchor();
        // (The rest of it moved with its seam edge: each point by the move of the nearest point of that edge.)
        const moved = held.map((j, n) => [0, 1, 2].map((k) => res[(p.base + j) * 3 + k] - before[n][k]));
        const hs = new Set(held);
        p.mesh.pts.forEach((q, i) => {
          if (hs.has(i)) return;
          let b = 0;
          let bd = Infinity;
          held.forEach((j, n) => {
            const dd = Math.hypot(p.mesh.pts[j].x - q.x, p.mesh.pts[j].y - q.y);
            if (dd < bd) {
              bd = dd;
              b = n;
            }
          });
          for (let k = 0; k < 3; k++) res[(p.base + i) * 3 + k] += moved[b][k];
        });
      }
      relax(p, held);
    }
  };
  settle();
  lieStandOnShirt({ toRelax, lieOf, B, res, settle });
  smoothOpenCollars({ toRelax, res, settle });
  closePoloBack({ B, o, res });
  layPoloEdge({ o, B, res });
  layButtonStand({ o, B, surfaceAt, res });
  // A skirt gathered onto a yoke hangs from the yoke's hem: its top drawn back onto the seam it is sewn to, the cloth
  // below coming with it over a hand's width (each pass above moved one side of that seam alone, and left it open).
  const gwD = knob('__gatherWeld') ?? 10;
  hangFromYoke({ gwD, B, seams, res });
  if (extra.trousers) layLegRuffle(B, res);
  // Buttons on the centre front, where the cloth lies there.
  const buttons: Draped['buttons'] = [];
  const f0 = front.find((p) => p.role === 'front');
  placeButtons({ o, f0, buttons, res });
  setKnob("__seams", seams);
  snapGatheredSideSeams({ B, seams, res });
  let sewnSet: Set<number> | undefined;
  const sewnIds = () => (sewnSet ??= new Set(seams.flatMap(({ i, j, k }) => [i, j, k])));
  smoothGatheredCentres({ B, sewnIds, res, extra });
  // Gathered tiers: their fullness laid on as even folds now the smoothing is done (tierGathers.ts).
  if ((extra.tiers?.length ?? 0) > 1 && !knob('__oldTiers') && !knob('__noTierGathers')) layTierGathers(B.panels, res, (a, c) => sp.bodyR(a, c));
  // (A balloon peplum's outer is gathered at the waist, so the side and centre smoothing above ease it like any gathered
  // peplum, and took its hem up to 6 cm off the underskirt's hem it is sewn to, 2026-11-06: set back on it.)
  for (const p of outerB) if (underB.length) seatOn(p, 'balloon', 8);
  if (outerB.length && underB.length && !knob('__noBalloonClose')) closeBalloonHem(res, seams, outerB, underB);
  // (A dress's waist seam drawn in to its cut length first: waistFit.ts.)
  if (extra.skirt?.length) fitWaist(sp, B.panels, res);
  relaxBodice({ extra, B, sewn, relax });
  // (A dress's bodice edge at its waist seam stood a few mm out from the skirt sewn under it, and the gap under its
  // edge drew as dark slivers along the seam: the edge laid down onto the skirt.)
  // (Not under a gathered skirt: its waist edge stands in and out round the body with the gathers, by several cm, and
  // the bodice laid onto it was pulled in and out and down with them, torn along its edge; the gathers cover the seam.)
  const gatheredSkirt = B.panels.some((p) => !p.hidden && /peplum/.test(p.role) && (((p.pc.meta.gathered as number | undefined) ?? 1) > 1.05 || ((p.pc.meta.gatherShown as number | undefined) ?? 1) > 1.05));
  layBodiceWaist({ extra, gatheredSkirt, B, res });
  // A neck ruffle is carried to meet its seam again: the passes above move the neckline it is gathered onto (a V or
  // scoop drawn down to its cut depth) and not the ruffle, which was left standing round the neck 2 to 10 cm above a
  // low front neck (All round quality, 2026-11-07). (The neckline itself is left as it is.)
  if (!knob('__noRufSeat')) for (const p of B.panels) if (p.role === 'collar' && typeof p.pc.meta.ruffle === 'number' && !p.pc.meta.bow) seatOn(p, 'neck', 0, false);
  if (!knob('__noCapeSeat')) for (const at of posMirror ? [res, posMirror] : [res]) seatCapeNeck(B.panels, seams, at);
  for (const at of posMirror ? [res, posMirror] : [res]) seatSleeves(B.panels, seams, at);
  return { panels: B.panels, pos: res, lines, buttons, seams, ...(shade ? { shade } : {}), ...(posMirror ? { posMirror } : {}) };
}

const isTorso = (pc: Piece) => !pc.kind && !/skirt|peplum|yoke|sleeve/i.test(pc.name);
const isUnder = (pc: Piece) => !pc.kind && /underskirt/i.test(pc.name);
const isSkirt = (pc: Piece) => !pc.kind && /skirt|peplum|yoke/i.test(pc.name) && !/underskirt/i.test(pc.name);

export function drapeBodice(sp: Space, d: BodiceDraft, sleeve?: SleeveDraft, o: DrapeOptions = {}, extra: { skirt?: Piece[]; drop?: number; pieces?: Piece[]; tiers?: TierBand[]; under?: Piece[]; slitCm?: number } = {}): Draped {
  // (A yoke is sewn back onto its piece first: left as its own piece it has no place on the body and hung loose by
  // the knees, the house shirt's back yoke, 2026-11-10.)
  const pieces = yokesJoined(extra.pieces ?? d.pieces).map((pc) =>
    (pc.meta as { wrap?: boolean }).wrap ? ownHalf(pc)
    : pc.meta.whole && pc.meta.bias && isTorso(pc) && !/back/i.test(pc.name) && !knob('__noCowl') ? cowlFront(pc, d.front.apex.y)
    : pc.meta.whole && isTorso(pc) && /back/i.test(pc.name) && !knob('__noBackTurn') ? mirrorPiece(pc)
    : pc,
  );
  const torso = pieces.filter(isTorso).map((pc) => ({ pc, back: /back/i.test(pc.name), waistY: /back/i.test(pc.name) ? d.back.waistCentre.y : d.front.waistCentre.y, folds: o.rollFront && !/back|side/i.test(pc.name) ? [o.rollFront] : undefined }));
  const skirt = extra.skirt ?? pieces.filter(isSkirt);
  // A balloon peplum's underskirt hangs inside its outer, as a balloon hem's does under its skirt.
  const under = extra.under ?? pieces.filter(isUnder);
  // (A high-low peplum's hem is cut unlevel on purpose: not a hem that rode up at the sides, to be let down again.
  // The A-line evening let it down and drew the back peplum's side to 5 times its cut, All round quality 2026-11-04.)
  if ((d as { peplum?: { backCm?: number } }).peplum?.backCm && !o.shapedHem) o = { ...o, shapedHem: true };
  const buttons = d.closure === 'front_buttons' && d.buttons ? { y: d.buttons.at.filter((y) => (o.openBelowY === undefined || y < o.openBelowY) && (o.openAboveY === undefined || y > o.openAboveY)), r: d.buttons.sizeCm / 2, waistY: d.front.waistCentre.y } : undefined;
  // (A cropped top's peplum hangs from its edge under the bust, as a dress's skirt hangs from an empire seam.)
  return drape(sp, torso, { skirt: skirt.length ? skirt : undefined, drop: extra.drop ?? (d.raiseCm ? -d.raiseCm : undefined), cropped: !!d.raiseCm, tiers: extra.tiers, under: under.length ? under : undefined, ...(extra.slitCm ? { slitCm: extra.slitCm } : {}), puff: sleeve?.gathers?.crown, cuff: sleeve?.gathers?.hem ? (((pc) => (pc?.meta.roundCm ?? pc?.meta.lengthCm) as number | undefined)(sleeve.pieces.find((pc) => /band|cuff/i.test(pc.name)))) : undefined, cuffBand: sleeve?.pieces.find((pc) => pc.name === 'Cuff' || (pc.name === 'Tie cuff' && !knob('__noTieCuff'))), cuffRuffle: knob('__noCuffRuffle') ? undefined : sleeve?.pieces.find((pc) => pc.name === 'Sleeve ruffle'), cuffTurn: sleeve?.pieces.find((pc) => pc.name === 'Turned-back cuff'), bishop: !!sleeve && isBishop(sleeve), sleeve: sleeve?.pieces.filter(isShell), collars: collarsOf(pieces) }, { buttons, closedFront: true, curtain: d.finishedWaist >= d.finishedBust - 2 && !extra.skirt?.length, ...o });
}

export function drapeDress(sp: Space, d: DressDraft, sleeve?: SleeveDraft, o: DrapeOptions = {}): Draped {
  const slit = (d.skirt as { slit?: { at: string; cm: number } } | undefined)?.slit;
  const slitCm = o.openSlit && slit?.at === 'side' ? slit.cm : undefined;
  const sk = d.skirt as { asym?: unknown; hem?: unknown } | undefined;
  // (A bias slip dress is sewn from its halves, as drafted: its printed pieces are the same halves traced whole.)
  const out = drapeBodice(sp, d.bodice, sleeve, { heavySkirt: true, ...(sk?.asym || sk?.hem ? { shapedHem: true } : {}), ...o }, { pieces: d.noSeam === 'bias' ? d.bodice.pieces : d.pieces, skirt: hungSkirt(madeUpSkirt(d.pieces, d.skirt).filter(isSkirt), d.skirt?.volume as never, { hip: d.skirt?.finishedHip, hem: d.skirt?.hemCm }), drop: d.seamDrop ?? 0, tiers: d.skirt?.volume?.tiers?.bands, under: d.pieces.filter(isUnder), ...(slitCm ? { slitCm } : {}) });
  if (d.noSeam) levelHemSpikes(out);
  if (d.noSeam === 'bias') fairBiasSkirt(out);
  else if (!(sk?.asym || sk?.hem) && !knob('__noLevelSkirt')) levelSkirtHem(out);
  return out;
}

/** A shift or sheath's hem: the cloth settles with a single point hanging a cm or two below its neighbours at the
 *  centre fold and at the foot of the side seam, a notch in an otherwise level hem (the blush shift, 2026-11-04). Each
 *  such point is brought up level with its neighbours along the hem, and the cloth just above it eased with it. */
export function levelHemSpikes(out: Draped): void {
  const EASE = 8;
  const arrs = [out.pos, ...(out.posMirror ? [out.posMirror] : [])];
  const panels = out.panels.filter((p) => !p.hidden && (p.role === 'front' || p.role === 'back') && p.mesh.runs.hem?.length);
  for (const p of panels) {
    const pts = p.mesh.pts;
    const fix = new Map<number, number>();
    for (const run of p.mesh.runs.hem ?? []) {
      if (run.length < 3) continue;
      const y0 = run.map((i) => out.pos[(p.base + i) * 3 + 1]);
      const y = [...y0];
      for (let pass = 0; pass < 3; pass++)
        run.forEach((_, k) => {
          const nb = k === 0 ? y[1] : k === run.length - 1 ? y[k - 1] : Math.max(y[k - 1], y[k + 1]);
          y[k] = Math.min(y[k], nb + 0.3);
        });
      run.forEach((i, k) => {
        if (y0[k] - y[k] > 0.2) fix.set(i, y0[k] - y[k]);
      });
    }
    if (!fix.size) continue;
    const onHem = new Set((p.mesh.runs.hem ?? []).flat());
    pts.forEach((q, i) => {
      if (onHem.has(i)) {
        const l = fix.get(i);
        if (l) for (const a of arrs) a[(p.base + i) * 3 + 1] -= l;
        return;
      }
      let lift = 0;
      for (const [h, l] of fix) {
        const w = Math.max(0, 1 - Math.hypot(q.x - pts[h].x, q.y - pts[h].y) / EASE);
        lift = Math.max(lift, l * w * w);
      }
      if (lift > 0) for (const a of arrs) a[(p.base + i) * 3 + 1] -= lift;
    });
  }
  // And the hem is cut level and hangs level: the front's bust dart takes up what the bust needs, so the hem does not
  // ride up at the centre front as the settled cloth, its bust a little fuller than the draft's, has it. Each hem point
  // is brought to the hem's level, the cloth above eased with it.
  const LEVEL_EASE = 20;
  const hemY = panels.flatMap((p) => (p.mesh.runs.hem ?? []).flat().map((i) => out.pos[(p.base + i) * 3 + 1])).sort((a, b) => a - b);
  if (!hemY.length) return;
  const level = hemY[Math.floor(hemY.length / 2)];
  for (const p of panels) {
    const pts = p.mesh.pts;
    const hem = (p.mesh.runs.hem ?? []).flat();
    const off = new Map(hem.map((i) => [i, out.pos[(p.base + i) * 3 + 1] - level]));
    const hemTop = Math.min(...hem.map((i) => pts[i].y));
    pts.forEach((q, i) => {
      let best = -1;
      let bd = Infinity;
      for (const h of hem) {
        const d = Math.abs(q.x - pts[h].x);
        if (d < bd) {
          bd = d;
          best = h;
        }
      }
      if (best < 0) return;
      const up = Math.max(0, hemTop - q.y);
      const w = Math.max(0, 1 - up / LEVEL_EASE);
      const dy = (off.get(best) ?? 0) * w * w;
      if (dy) for (const a of arrs) a[(p.base + i) * 3 + 1] -= dy;
    });
  }
}

export function drapeTrousers(sp: Space, d: TrousersDraft, o: DrapeOptions = {}): Draped {
  const out = drape(sp, [], { trousers: d }, o);
  trouserDetails(out, d);
  return out;
}

export function drapeSkirt(sp: Space, d: SkirtDraft, o: DrapeOptions = {}): Draped {
  // (A low-rise skirt hangs from its own waistband, that far below the waist.)
  const drop = (d as { lowRise?: number }).lowRise;
  const slit = (d as { slit?: { at: string; cm: number } }).slit;
  const slitCm = o.openSlit && slit?.at === 'side' ? slit.cm : undefined;
  const sk = d as { asym?: unknown; hem?: unknown };
  const out = drape(sp, [], { skirt: wholeSkirt(hungSkirt(madeUpSkirt(d.pieces, d).filter(isSkirt), d.volume as never, { hip: d.finishedHip, hem: d.hemCm }), sk.asym as never), tiers: d.volume?.tiers?.bands, under: d.pieces.filter(isUnder), ...(drop ? { drop } : {}), ...(slitCm ? { slitCm } : {}) }, { closedFront: true, ...(sk.asym || sk.hem ? { shapedHem: true } : {}), ...o });
  if (!(sk.asym || sk.hem) && !knob('__noLevelSkirt')) levelSkirtHem(out);
  return out;
}

export function drapeOuter(sp: Space, d: OuterDraft, o: DrapeOptions = {}): Draped {
  const base = d.base as unknown as { front: { waistCentre: P }; back: { waistCentre: P } };
  // (A front and back cut across by a chest seam drape whole, as sewn, the seam drawn across them.)
  const cs = d.chestSeam;
  const shell = cs ? [...cs.whole, ...d.pieces.filter((pc) => isShell(pc) && !pc.meta.chestPart)] : d.pieces.filter(isShell);
  const roll = d.lapel?.roll as [P, P] | undefined;
  const seamAt = (pc: Piece) => (cs ? (pc === cs.whole[0] ? cs.front : pc === cs.whole[1] ? cs.back : undefined) : undefined);
  const torso = shell
    .filter((pc) => !/sleeve/i.test(pc.name))
    .map((pc) => {
      const Y = seamAt(pc);
      return {
        pc,
        back: /back/i.test(pc.name),
        waistY: /back/i.test(pc.name) ? base.back.waistCentre.y : base.front.waistCentre.y,
        folds: roll && /front/i.test(pc.name) && !/side/i.test(pc.name) ? [roll] : undefined,
        ...(Y !== undefined ? { creases: [[{ x: -100, y: Y }, { x: 100, y: Y }]] as [P, P][] } : {}),
      };
    });
  const out = drape(
    sp,
    torso,
    // A popped collar is not rolled down: it stands up round the neck from its stand.
    { sleeve: shell.filter((pc) => /sleeve/i.test(pc.name)), collars: collarsOf(d.pieces).map((c) => ((d as { popped?: boolean }).popped ? { ...c, roll: undefined } : c)) },
    // A lapel that breaks high (a coat or jacket buttoned over the chest) is pressed onto the front; a plunging one,
    // breaking near the waist, is left to hang (pressing drags its long front down).
    { pad: d.pads, stiff: !!o.crisp || !!o.stiffBend, boxCut: d.base.waistDarts.front + d.base.waistDarts.back < 0.5, stiffMax: d.hood ? HOOD_BEND : stiffBendNow(), lieLapel: !!d.lapel && base.front.waistCentre.y - d.lapel.breakPt.y > 10, layExtension: true, ...o, buttons: { y: d.buttons.at, r: d.buttons.sizeCm / 2, waistY: base.front.waistCentre.y, ...(d.buttons.columns.length > 1 ? { x: d.buttons.columns } : {}), ...(d.buttons.show ? { show: { y: d.buttons.show.y, x: d.buttons.show.columns } } : {}) }, ...(o.crisp ? { boxy: false, bendK: d.hood ? HOOD_BEND : stiffBendNow(), thick: Math.min(o.thick ?? STIFF_THICK, STIFF_THICK) } : o.stiffBend ? { bendK: Math.min(d.hood ? HOOD_BEND : stiffBendNow(), o.stiffBend), thick: Math.min(o.thick ?? STIFF_THICK, STIFF_THICK) } : {}), pinFront: knob("__pinAll") ? [{ y: 52, span: 12 }] : knob('__oldPins') || d.hood ? d.buttons.at.map((y) => ({ y, span: 2 })) : frontPins(d.buttons.at, shell) },
  );
  // (A sleeveless jacket's shoulder past the form's falls over the arm: vestShoulder.ts.)
  if (d.sleeveless && !knob('__noVestDroop')) droopShoulders(out, sp);
  if (cs)
    for (const pnl of out.panels) {
      const Y = seamAt(pnl.pc);
      if (Y === undefined) continue;
      const ids = pnl.mesh.pts.map((q, i) => ({ q, i })).filter(({ q, i }) => Math.abs(q.y - Y) < 0.05 && !pnl.turned[i]).sort((a, b) => a.q.x - b.q.x).map(({ i }) => i + pnl.base);
      if (ids.length > 1) out.lines.push({ kind: 'yoke', ids });
    }
  return out;
}

