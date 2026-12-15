// Pattern quality checks, the way a pattern cutter walks a pattern before it is cut: seams that join
// are the same length, curves blend across seams, centre lines are square and dart legs are trued.
import { P, len, sub, taggedLength, unit } from './geometry';
import { dartsOf } from './marks';
import { Piece } from './piece';
import { pocketChecks, withParts } from './pockets';

export interface Check {
  group: 'Seams' | 'Corners' | 'Darts' | 'Lines';
  label: string;
  detail: string;
  ok: boolean;
}

/** Seams walked to within 1 mm, corners to within a degree (two where curves meet across a seam). */
const SEAM_TOLERANCE = 0.1;
const SQUARE_TOLERANCE = 1;
const BLEND_TOLERANCE = 2;

const cm = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} cm`;
const deg = (v: number) => `${Math.round(v * 10) / 10}°`;

interface Corner {
  a: string;
  b: string;
  angle: number; // interior angle in degrees
  /** Where it is, so the two sides of a piece cut whole can be told apart. */
  at?: P;
}

/** Interior angle at every point where one edge tag gives way to another. */
function corners(pc: Piece): Corner[] {
  let { pts, tags } = pc.outline.taggedPoints(256);
  if (len(sub(pts[0], pts[pts.length - 1])) < 1e-6) pts = pts.slice(0, -1);
  // Drop zero-length edges so every direction is well defined.
  const P2: P[] = [];
  const T2: string[] = [];
  pts.forEach((q, i) => {
    const next = pts[(i + 1) % pts.length];
    if (len(sub(next, q)) > 1e-6) {
      P2.push(q);
      T2.push(tags[i] ?? tags[tags.length - 1]);
    }
  });
  const n = P2.length;
  const turn = (i: number) => {
    const d1 = sub(P2[i], P2[(i - 1 + n) % n]);
    const d2 = sub(P2[(i + 1) % n], P2[i]);
    return Math.atan2(d1.x * d2.y - d1.y * d2.x, d1.x * d2.x + d1.y * d2.y);
  };
  let total = 0;
  for (let i = 0; i < n; i++) total += turn(i);
  const sgn = Math.sign(total) || 1;
  const out: Corner[] = [];
  for (let i = 0; i < n; i++) {
    const a = T2[(i - 1 + n) % n];
    const b = T2[i];
    if (a !== b) out.push({ a, b, angle: 180 - (sgn * turn(i) * 180) / Math.PI, at: P2[i] });
  }
  return out;
}

const NAMES: Record<string, string> = {
  waist: 'waist',
  hem: 'hem',
  side: 'side seam',
  shoulder: 'shoulder',
  neck: 'neckline',
  armhole: 'armhole',
  crotch: 'crotch seam',
  flounce: 'flounce seam',
  tier: 'tier seam',
  yoke: 'yoke seam',
  empire: 'empire seam',
  'sleeve-hem': 'sleeve hem',
  overarm: 'overarm seam',
  underarm: 'underarm seam',
};
/** Seams that run on into each other round the body (a kimono's shoulder into its overarm, its
 * underarm into the side), so the corner between them isn't one that blends across the seam. */
const RUNS_ON: Record<string, string> = { shoulder: 'overarm', overarm: 'shoulder', side: 'underarm', underarm: 'side' };

const isFront = (pc: Piece) => /front/i.test(pc.name);
/** The garment a piece belongs to, from its first word: Bodice, Skirt. A top's pieces print as "Top ..." (topWords.ts),
 *  and are its bodice here, sewn to a peplum as the bodice's are. */
const garmentOf = (pc: Piece) => pc.name.split(' ')[0].replace(/^Top$/, 'Bodice');
/** A balloon peplum's underskirt: cut plain to the bodice's own waist and sewn into the same seam under the gathered
 * outer, so it is left out of the seam sums (counted in, it doubled the peplum's waist). */
/** What the checks call the part above: "top" on a top, whose pieces say so, else "bodice". */
const partWord = (pieces: Piece[]) => (pieces.some((pc) => /^Top /.test(pc.name)) ? 'top' : 'bodice');
const isUnderskirt = (pc: Piece) => /underskirt/i.test(pc.name);
/** A seam's length on one side of the body, with any part cut from the piece and sewn back (a slant
 * pocket's facing). A piece cut whole (single layer, both halves in one: see drape.ts and the bias
 * skirt) has each seam twice, unless meta.seams says it has it once (a one-shoulder's one shoulder). */
const halfLength = (pc: Piece, tag: string, all: Piece[] = []) =>
  withParts(all, pc, tag) / (pc.meta.whole ? ((pc.meta.seams as Record<string, number> | undefined)?.[tag] ?? 2) : 1);
/** A seam's length over a set of pieces, on one side of the body. */
const sumIn = (all: Piece[]) => (pcs: Piece[], tag: string) => pcs.reduce((t, pc) => t + halfLength(pc, tag, all), 0);
const sum = sumIn([]);
const bothWhole = (a: Piece, b: Piece) => !!a.meta.whole && !!b.meta.whole;
/** A whole piece's edges carrying `tag` on the wearer's left and right: right side up, the wearer's left
 * is x > 0 on a front and x < 0 on a back. A seam broken by a dart still counts as one. */
function bySide(pc: Piece, tag: string): { left: number; right: number } {
  const { pts, tags } = pc.outline.taggedPoints(48);
  const k = isFront(pc) ? 1 : -1;
  const out = { left: 0, right: 0 };
  tags.forEach((t, i) => {
    if (t === tag && pts[i + 1]) out[(pts[i].x + pts[i + 1].x) * k > 0 ? 'left' : 'right'] += len(sub(pts[i + 1], pts[i]));
  });
  return out;
}
const isBack = (pc: Piece) => /back/i.test(pc.name);

/** Front and back pieces paired by the word before "front" or "back": the bodice's, the skirt's. A
 * yoke pairs with the other yoke, or with the piece it sews to when only one side has a yoke. */
export function pairs(all: Piece[]): { group: string; front: Piece; back: Piece }[] {
  // A piece the maker cut off with Draw a line (engine/pieceEdit.ts) is sewn to its own piece, not front to back.
  const pieces = all.filter((pc) => !pc.meta.newPiece);
  const groupOf = (pc: Piece) => pc.name.replace(/\s*(front|back)\b.*$/i, '') + (pc.meta.yoke ? ' yoke' : '');
  const out: { group: string; front: Piece; back: Piece }[] = [];
  for (const front of pieces.filter(isFront)) {
    const back = pieces.find((pc) => isBack(pc) && groupOf(pc) === groupOf(front));
    if (back) out.push({ group: groupOf(front), front, back });
  }
  for (const yoke of pieces.filter((pc) => pc.meta.yoke && !out.some((g) => g.front === pc || g.back === pc))) {
    const base = groupOf(yoke).replace(/ yoke$/, '');
    const other = pieces.find((pc) => !pc.meta.yoke && (isFront(yoke) ? isBack(pc) : isFront(pc)) && groupOf(pc) === base);
    if (other) out.push({ group: groupOf(yoke), front: isFront(yoke) ? yoke : other, back: isFront(yoke) ? other : yoke });
  }
  return out;
}

/** Run every check that applies to a set of pieces. Front and back pieces are paired by name; a
 * dress's bodice and skirt are each walked as a pair, and their waist seams against each other. */
export function checkPattern(pieces: Piece[], opts: { finishedWaist?: number; bands?: Piece[] } = {}): Check[] {
  const checks: Check[] = [];
  const front = pieces.find(isFront);
  const back = pieces.find(isBack);
  const all = pairs(pieces);
  const named = all.length > 1;
  const sum = sumIn(pieces);
  const partsOf = (pc: Piece) => pieces.filter((x) => x.meta.partOf === pc.name);

  for (const { group, front, back } of all) {
    const which = (label: string) => (named ? `${group}${/ (centre|side)$/i.test(group) ? ' panel' : ''} ${label[0].toLowerCase()}${label.slice(1)}` : label);
    // Seams that sew together.
    for (const seam of ['side', 'shoulder', 'inseam', 'overarm', 'underarm']) {
      const f = halfLength(front, seam, pieces);
      const b = halfLength(back, seam, pieces);
      if (!f || !b) continue;
      if (seam === 'shoulder') {
        // The back shoulder is drafted 1 cm longer and eased in over the shoulder blade (half of it
        // into each panel when a princess line splits the shoulder).
        const ease = b - f;
        const want = (back.meta.shoulderEase as number | undefined) ?? 1;
        checks.push({
          group: 'Seams',
          label: which('Shoulder seams'),
          // A panel's share, when right, is named as half the whole ease: in inches each panel's 0.5 cm read as 1/4 in, so the two
          // added up to 1/2 in where the step says 3/8 in (pretend tester EJ walk, Nov 27).
          detail: `front ${cm(f)}, back ${cm(b)}: ${want > 0 && want < 1 && Math.abs(ease - want) <= SEAM_TOLERANCE ? `its half of the back's ${cm(want * 2)} of shoulder ease` : `${cm(ease)} of back shoulder ease`}, as drafted`,
          ok: Math.abs(ease - want) <= SEAM_TOLERANCE,
        });
      } else if (bothWhole(front, back)) {
        // Cut whole, the two sides can differ (a diagonal hem, a one-shoulder): each side seam is walked
        // on its own, the wearer's left on the front against the wearer's left on the back.
        const fs = bySide(front, seam);
        const bs = bySide(back, seam);
        for (const [side, a, b2] of [['Left', fs.left, bs.left], ['Right', fs.right, bs.right]] as const)
          checks.push({
            group: 'Seams',
            label: which(`${side} side seams`),
            detail: `front ${cm(a)}, back ${cm(b2)}, ${Math.abs(a - b2) < 0.05 ? 'identical' : `${cm(Math.abs(a - b2))} apart`}`,
            ok: Math.abs(a - b2) <= SEAM_TOLERANCE,
          });
      } else {
        checks.push({
          group: 'Seams',
          label: which(seam === 'inseam' ? 'Inside leg seams' : seam === 'overarm' ? 'Overarm seams' : seam === 'underarm' ? 'Underarm seams' : 'Side seams'),
          detail: `front ${cm(f)}, back ${cm(b)}, ${Math.abs(f - b) < 0.05 ? 'identical' : `${cm(Math.abs(f - b))} apart`}`,
          ok: Math.abs(f - b) <= SEAM_TOLERANCE,
        });
      }
      // Curves meeting across the seam must blend: the two corners add up to a straight line. On pieces
      // cut whole, each corner meets the one on the same side of the body.
      const whole = bothWhole(front, back);
      const fc = [front, ...partsOf(front)].flatMap(corners).filter((c) => (c.a === seam || c.b === seam) && c.a !== 'dart' && c.b !== 'dart');
      for (const c of fc) {
        const other = c.a === seam ? c.b : c.a;
        if (RUNS_ON[seam] === other) continue;
        const bc = corners(back).find((k) => ((k.a === seam && k.b === other) || (k.b === seam && k.a === other)) && (!whole || Math.sign(k.at!.x) === -Math.sign(c.at!.x)));
        if (!bc || !NAMES[other]) continue;
        const sum = c.angle + bc.angle;
        const sideWord = whole ? `${c.at!.x > 0 ? 'left' : 'right'} ` : '';
        checks.push({
          group: 'Corners',
          label: which(`${cap(NAMES[other])} blends across the ${sideWord}${seam === 'inseam' ? 'inside leg' : NAMES[seam]}`),
          detail: `front ${deg(c.angle)} + back ${deg(bc.angle)} = ${deg(sum)}`,
          ok: Math.abs(sum - 180) <= BLEND_TOLERANCE,
        });
      }
    }
  }

  // The waist seam round the body, each garment's pieces together (two panels or one piece a side).
  const garments = [...new Set(all.map((g) => garmentOf(g.front)))];
  if (opts.finishedWaist)
    for (const g of garments) {
      const fronts = pieces.filter((pc) => isFront(pc) && garmentOf(pc) === g && !isUnderskirt(pc));
      const backs = pieces.filter((pc) => isBack(pc) && garmentOf(pc) === g && !isUnderskirt(pc));
      // A gathered piece (a peplum) is cut longer and gathered to the seam.
      // Front and back can be cut to different ratios, so each side is divided by its own.
      const ratio = (side: Piece[]) => (side[0]?.meta.gathered as number | undefined) ?? 1;
      const gather = Math.max(ratio(fronts), ratio(backs));
      const f = sum(fronts, 'waist') / ratio(fronts);
      // A lowered peplum sews to the bodice's hem below the waist, checked against that seam further down.
      if (!(f > 0) || fronts[0]?.meta.sewnTo === 'hem') continue;
      // Two of each piece (a pair, or a piece cut on the fold that is half the front).
      const seam = 2 * (f + sum(backs, 'waist') / ratio(backs));
      checks.push({
        group: 'Seams',
        label: garments.length > 1 || all.length > 1 ? `${g} waist seam to finished waist` : 'Waist seam to finished waist',
        // "With darts closed" only where there are darts: the Black Pleated Skirt has none (DQ walk, Nov 20).
        detail: `${cm(seam)}${gather > 1 ? ` once gathered (cut ${Math.round(gather * 100) / 100} times as long)` : [...fronts, ...backs].some((pc) => dartsOf(pc).length) ? ' with darts closed' : ''}, finished ${cm(opts.finishedWaist)}`,
        // Up to 1.5 cm eases into a waistband or a matching seam without showing.
        ok: Math.abs(seam - opts.finishedWaist) <= 1.5,
      });
      // The waistband sews along the whole waist seam. What runs on past the opening (a fly's underlap, a button band's
      // two extensions, a wrap's tie end) is set aside first: a tester measured the barrel's band 2 cm long when it was
      // the underlap (D23, Dec 9). Checked on every person's pattern at Print since Dec 15.
      const band = garments.length === 1 ? opts.bands?.find((pc) => !pc.meta.casing && typeof pc.meta.lengthCm === 'number') : undefined;
      if (band) {
        const past = (band.meta.extensionCm as number | undefined) ?? 0;
        const sewn = (band.meta.lengthCm as number) - past;
        checks.push({
          group: 'Seams',
          label: 'Waistband to waist seam',
          detail: `band ${cm(sewn)}${past ? ` and ${cm(past)} past the opening` : ''}, waist seam ${cm(seam)}${gather > 1 ? ' once gathered' : ''}`,
          ok: Math.abs(sewn - seam) <= 1.5,
        });
      }
    }

  // Trousers: the crotch seam, front curve and back, against the person's crotch length with ease.
  for (const { front, back } of all) {
    const target = front.meta.crotchTarget as number | undefined;
    if (!target) continue;
    const c = taggedLength(front.outline, 'crotch') + taggedLength(back.outline, 'crotch');
    checks.push({
      group: 'Seams',
      label: 'Crotch seam to your crotch length',
      detail: `front ${cm(taggedLength(front.outline, 'crotch'))} + back ${cm(taggedLength(back.outline, 'crotch'))} = ${cm(c)}, drafted to ${cm(target)} with ease, within 0.5 cm`,
      // Its own allowance said: rounded to the eighth in inches, 25-5/8 against 25-1/2 read as a fault under the list's
      // "within 1/16 in" for seams that sew together (FO walk, Dec 8).
      ok: Math.abs(c - target) <= 0.5,
    });
  }

  // Princess seams: each centre panel against its side panel.
  for (const c of pieces.filter((pc) => /centre (front|back)/i.test(pc.name) && taggedLength(pc.outline, 'princess') > 0)) {
    const sidePc = pieces.find((pc) => pc.name === c.name.replace(/centre/i, 'side'));
    if (!sidePc) continue;
    const a = taggedLength(c.outline, 'princess');
    const b = taggedLength(sidePc.outline, 'princess');
    // The side's ease over the bust, marked by its notch below the bust (see shaping.ts panels): the rest must match.
    // Under an eighth of an inch it's "a touch": in inches it read "the side 0 in longer" (pretend tester, Nov 18).
    const ease = (sidePc.meta.princessEase as number | undefined) ?? 0;
    checks.push({
      group: 'Seams',
      label: `${cap(c.name.replace(/^(Bodice|Top) centre /i, ''))} princess seams`,
      detail: `centre ${cm(a)}, side ${cm(b)}, ${ease ? `the side ${ease < 0.16 ? 'a touch' : cm(ease)} longer, eased in over the bust between the notches` : Math.abs(a - b) < 0.05 ? 'identical' : `${cm(Math.abs(a - b))} apart`}`,
      ok: Math.abs(b - a - ease) <= SEAM_TOLERANCE,
    });
  }

  // A yoke or an empire seam: the piece above against the piece below, darts closed.
  for (const [tag, word] of [['yoke', 'yoke seam'], ['empire', 'empire seam']] as const)
    for (const side of ['front', 'back'] as const) {
      const on = pieces.filter((pc) => (side === 'front' ? isFront(pc) : isBack(pc)) && taggedLength(pc.outline, tag) > 0);
      if (on.length !== 2) continue;
      // A box pleat under a shirt's yoke is folded out of the seam: the back is cut that much longer along it. Gathers
      // under a shoulder panel are drawn up the same way.
      const [a, b] = on.map((pc) => taggedLength(pc.outline, tag) - (tag === 'yoke' ? ((pc.meta.boxPleat as number | undefined) ?? 0) + ((pc.meta.gatherTake as number | undefined) ?? 0) : 0));
      checks.push({
        group: 'Seams',
        label: `${cap(side)} ${word}`,
        detail: `${on[0].name.replace(/^(Bodice|Top) /, '').toLowerCase()} ${cm(a)}, ${on[1].name.replace(/^(Bodice|Top) /, '').toLowerCase()} ${cm(b)}${tag === 'yoke' ? (on.some((pc) => pc.meta.boxPleat) ? ', box pleat folded' : on.some((pc) => pc.meta.gatherTake) ? ', gathers drawn up' : '') : ', darts closed'}, ${Math.abs(a - b) < 0.05 ? 'identical' : `${cm(Math.abs(a - b))} apart`}`,
        ok: Math.abs(a - b) <= SEAM_TOLERANCE,
      });
    }

  // A dress: the bodice's waist sewn to the skirt's, front to front and back to back.
  const ofSide = (g: string, side: 'front' | 'back') => pieces.filter((pc) => garmentOf(pc) === g && !isUnderskirt(pc) && (side === 'front' ? isFront(pc) : isBack(pc)));
  const bodice = garments.includes('Bodice') && garments.includes('Skirt');
  if (bodice)
    for (const side of ['front', 'back'] as const) {
      const b = sum(ofSide('Bodice', side), 'waist');
      // A gathered skirt is cut longer and gathered to the seam.
      const sk = ofSide('Skirt', side);
      const k = sum(sk, 'waist') / ((sk[0]?.meta.gathered as number | undefined) ?? 1);
      checks.push({
        group: 'Seams',
        label: `Waist seam, bodice ${side} to skirt ${side}`,
        detail: `bodice ${cm(b)}, skirt ${cm(k)}, darts closed, ${Math.abs(b - k) < 0.05 ? 'identical' : `${cm(Math.abs(b - k))} apart`}`,
        ok: Math.abs(b - k) <= SEAM_TOLERANCE,
      });
      // The waist darts meet across the seam: the skirt's dart nearest the centre under the bodice's.
      // A princess line meets the skirt dart the same way.
      const waistDart = (pcs: Piece[]) =>
        pcs
          .flatMap((pc) => [
            ...dartsOf(pc)
              // Opening down onto the waist (not a dart from a yoke seam above).
              .filter((d) => Math.abs(d.far.x - d.near.x) > Math.abs(d.far.y - d.near.y) && d.near.y > d.tip.y)
              // A whole piece has the dart on both sides of the centre.
              .map((d) => Math.abs((d.near.x + d.far.x) / 2)),
            ...(typeof pc.meta.waistSeamAt === 'number' ? [pc.meta.waistSeamAt] : []),
          ])
          .sort((x, y) => x - y)[0];
      const bd = waistDart(ofSide('Bodice', side));
      const kd = waistDart(ofSide('Skirt', side));
      if (bd !== undefined && kd !== undefined)
        checks.push({
          group: 'Darts',
          label: `${cap(side)} darts meet at the waist seam`,
          detail: `bodice ${cm(bd)}, skirt ${cm(kd)} from the centre`,
          ok: Math.abs(bd - kd) <= 0.5,
        });
    }

  // A peplum: its waist edge sewn to the bodice's, front to front and back to back (gathered to it); a
  // lowered one to the bodice's hem.
  if (garments.includes('Bodice') && garments.includes('Peplum'))
    for (const side of ['front', 'back'] as const) {
      const pp = ofSide('Peplum', side);
      const lowered = pp[0]?.meta.sewnTo === 'hem';
      const b = sum(ofSide('Bodice', side), lowered ? 'hem' : 'waist');
      const gather = (pp[0]?.meta.gathered as number | undefined) ?? 1;
      const k = sum(pp, 'waist') / gather;
      checks.push({
        group: 'Seams',
        label: `${lowered ? 'Peplum seam' : 'Waist seam'}, ${partWord(pieces)} ${side} to peplum ${side}`,
        detail: `${partWord(pieces)} ${cm(b)}, peplum ${cm(k)}${gather > 1 ? ' once gathered' : ''}, ${Math.abs(b - k) < 0.05 ? 'identical' : `${cm(Math.abs(b - k))} apart`}`,
        ok: Math.abs(b - k) <= SEAM_TOLERANCE,
      });
    }

  // A collar's neck edge against the neckline it sews to (half of it, centre back to centre front, or
  // on to the edge of a button extension), and a shirt collar against its stand.
  const neckline = pieces.filter((pc) => !pc.kind && (isFront(pc) || isBack(pc)));
  for (const c of pieces.filter((pc) => pc.kind === 'collar' && taggedLength(pc.outline, 'neck') > 0)) {
    // A ruffle is gathered into the neckline. Its check says so, with its length as cut: given only gathered up, and
    // called a collar, it read as a ruffle cut the neckline's length, against step 11's "twice as long" (DW walk, Nov 21).
    const ruffle = (c.meta.ruffle as number | undefined) ?? 1;
    const a = taggedLength(c.outline, 'neck') / ruffle;
    const b = sum(neckline, 'neck') + (c.meta.collarTo === 'extension' ? sum(neckline.filter(isFront), 'opening-neck') : 0);
    const edge = ruffle > 1 ? `ruffle ${cm(a * ruffle)}, gathered to ${cm(a)}` : `collar ${cm(a)}`;
    checks.push({
      group: 'Seams',
      label: `${c.name} to neckline`,
      detail: `${edge}, neckline ${cm(b)} (half), ${Math.abs(a - b) < 0.05 ? 'identical' : `${cm(Math.abs(a - b))} apart`}${ruffle > 1 ? ' once gathered' : ''}`,
      ok: Math.abs(a - b) <= SEAM_TOLERANCE,
    });
  }
  // A cape's front and back neck edges together against the half neckline they are sewn into.
  const cape = pieces.filter((pc) => pc.kind === 'collar' && pc.meta.cape !== undefined);
  if (cape.length) {
    const a = cape.reduce((t, pc) => t + taggedLength(pc.outline, 'cape-neck'), 0);
    const b = sum(neckline, 'neck');
    checks.push({
      group: 'Seams',
      label: 'Cape to neckline',
      detail: `cape ${cm(a)}, neckline ${cm(b)} (half), ${Math.abs(a - b) < 0.05 ? 'identical' : `${cm(Math.abs(a - b))} apart`}`,
      ok: Math.abs(a - b) <= SEAM_TOLERANCE,
    });
  }
  const stand = pieces.find((pc) => pc.name === 'Collar stand');
  const fall = pieces.find((pc) => pc.name === 'Collar' && pc.kind === 'collar');
  if (stand && fall && taggedLength(fall.outline, 'stand') > 0) {
    const a = taggedLength(fall.outline, 'stand');
    const b = taggedLength(stand.outline, 'stand');
    checks.push({
      group: 'Seams',
      label: 'Collar to stand',
      detail: `collar ${cm(a)}, stand ${cm(b)} to the centre front, ${Math.abs(a - b) < 0.05 ? 'identical' : `${cm(Math.abs(a - b))} apart`}`,
      ok: Math.abs(a - b) <= SEAM_TOLERANCE,
    });
  }

  // A pleated skirt split to fit the fabric: each panel seam, hidden in a pleat, against its partner.
  for (const a of pieces.filter((pc) => typeof pc.meta.panelSeam === 'string' && taggedLength(pc.outline, 'panel') > 0 && !/ side /i.test(pc.name))) {
    const b = pieces.find((pc) => pc.name === a.meta.panelSeam);
    if (!b) continue;
    const x = taggedLength(a.outline, 'panel');
    const y = taggedLength(b.outline, 'panel');
    checks.push({
      group: 'Seams',
      label: `${a.name} panel seam`,
      detail: `${cm(x)} and ${cm(y)}, ${Math.abs(x - y) < 0.05 ? 'identical' : `${cm(Math.abs(x - y))} apart`}`,
      ok: Math.abs(x - y) <= SEAM_TOLERANCE,
    });
  }

  // A hem flounce: its seam edge against the skirt's lower edge, front to front and back to back.
  if (garments.includes('Flounce'))
    for (const side of ['front', 'back'] as const) {
      const k = sum(ofSide('Skirt', side), 'flounce');
      const f = sum(ofSide('Flounce', side), 'flounce');
      checks.push({
        group: 'Seams',
        label: `Flounce ${side} to skirt ${side}`,
        detail: `skirt ${cm(k)}, flounce ${cm(f)}, ${Math.abs(k - f) < 0.05 ? 'identical' : `${cm(Math.abs(k - f))} apart`}`,
        ok: Math.abs(k - f) <= SEAM_TOLERANCE,
      });
    }

  // Godets: both edges of each against every slash and seam it is set into.
  for (const g of pieces.filter((pc) => pc.meta.godet)) {
    const { pts, tags } = g.outline.taggedPoints(2);
    const edges = tags.flatMap((t, i) => (t === 'godet' ? [len(sub(pts[i + 1], pts[i]))] : []));
    const slashes = pieces.flatMap((pc) => ((pc.meta.slashes as [P, P][] | undefined) ?? []).map(([a, b]) => len(sub(a, b))));
    if (!edges.length || !slashes.length) continue;
    const all = [...edges, ...slashes];
    const spread = Math.max(...all) - Math.min(...all);
    checks.push({
      group: 'Seams',
      label: 'Godets to their slashes',
      detail: `godet edges ${edges.map(cm).join(' and ')}, ${slashes.length} slashes and seams ${cm(Math.min(...slashes))} to ${cm(Math.max(...slashes))}`,
      ok: spread <= SEAM_TOLERANCE,
    });
  }
  for (const c of pocketChecks(pieces)) checks.push({ group: 'Seams', ...c });

  for (const c of raglanChecks(pieces)) checks.push(c);
  const sleeve = pieces.find((pc) => /^sleeve$/i.test(pc.name));
  if (sleeve && front && back) checks.push(...sleeveChecks(sleeve, pieces.filter(isFront), pieces.filter(isBack)));

  // Centre lines are square to the edges that cross them, so the piece mirrors without a point or dip. Where two
  // pieces meet the same centre line (a vest's back yoke and back both cross it at the yoke seam), each check names
  // its piece: the vest's seam check listed "Yoke seam square at centre back" twice, with nothing to tell them apart
  // (DP walk, Nov 20).
  const cornerAt = checks.length;
  const cornerPiece = new Map<Check, string>();
  for (const pc of pieces) {
    const where = (pc.meta.foldAt as string | undefined) ?? (isFront(pc) ? 'centre front' : 'centre back');
    for (const c of corners(pc)) {
      const centres = ['fold', 'centre', 'crotch'];
      const centre = centres.includes(c.a) ? c.b : centres.includes(c.b) ? c.a : '';
      if (!centre || !NAMES[centre] || ((pc.meta.pointedAtCentre as string[] | undefined) ?? []).includes(centre)) continue;
      const check: Check = { group: 'Corners', label: `${cap(NAMES[centre])} square at ${where}`, detail: deg(c.angle), ok: Math.abs(c.angle - 90) <= SQUARE_TOLERANCE };
      cornerPiece.set(check, pc.name);
      checks.push(check);
    }
    // A whole piece has no centre edge: its edges must run straight across the centre line instead,
    // as two halves cut on the fold would once opened out.
    if (pc.meta.whole) checks.push(...acrossCentre(pc));
    dartsOf(pc).forEach((d, i, all) => {
      const l1 = len(sub(d.near, d.tip));
      const l2 = len(sub(d.far, d.tip));
      checks.push({
        group: 'Darts',
        label: `${pc.name}${all.length > 1 ? ` dart ${i + 1}` : ' dart'} legs trued`,
        detail: `${cm(l1)} and ${cm(l2)}`,
        ok: Math.abs(l1 - l2) <= SEAM_TOLERANCE / 2,
      });
    });
  }
  const squares = checks.slice(cornerAt).filter((c) => cornerPiece.has(c));
  for (const c of squares) if (squares.some((o) => o !== c && o.label === c.label)) c.label = `${c.label} (${cornerPiece.get(c)!.toLowerCase()})`;
  return checks;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Where a whole piece's edges cross its centre line (x = 0): the angle through it, 180 if straight. */
function acrossCentre(pc: Piece): Check[] {
  let { pts, tags } = pc.outline.taggedPoints(256);
  if (len(sub(pts[0], pts[pts.length - 1])) < 1e-6) pts = pts.slice(0, -1);
  const n = pts.length;
  const out: Check[] = [];
  const where = isFront(pc) ? 'centre front' : 'centre back';
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n];
    const q = pts[i];
    const b = pts[(i + 1) % n];
    const tag = tags[i] ?? tags[tags.length - 1];
    // A vertex on the centre line, between edges of one kind (a waist, a hem, a facing's edge).
    if (Math.abs(q.x) > 1e-6 || tag !== tags[(i - 1 + n) % n] || !(a.x * b.x < 0)) continue;
    // A V neckline comes to a point at the centre on purpose.
    if (((pc.meta.pointedAtCentre as string[] | undefined) ?? []).includes(tag)) continue;
    const u = unit(sub(q, a));
    const v = unit(sub(b, q));
    const angle = 180 - (Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y)) * 180) / Math.PI;
    out.push({
      group: 'Corners',
      label: `${cap(NAMES[tag] ?? (tag === 'facing' ? 'facing edge' : tag))} runs straight across the ${where}`,
      detail: deg(angle),
      ok: Math.abs(angle - 180) <= SQUARE_TOLERANCE * 2,
    });
  }
  return out;
}

/** A raglan sleeve's halves against the bodice: each raglan seam the same length on both, and the
 * crown below it eased a little into the armhole left on the bodice. */
function raglanChecks(pieces: Piece[]): Check[] {
  const out: Check[] = [];
  for (const side of ['front', 'back'] as const) {
    const sleeve = pieces.find((pc) => pc.meta.raglan === side);
    const body = pieces.find((pc) => !pc.meta.raglan && (side === 'front' ? isFront(pc) : isBack(pc)) && taggedLength(pc.outline, 'raglan') > 0);
    if (!sleeve || !body) continue;
    const a = taggedLength(body.outline, 'raglan');
    const b = taggedLength(sleeve.outline, 'raglan');
    out.push({ group: 'Seams', label: `${cap(side)} raglan seams`, detail: `${partWord(pieces)} ${cm(a)}, sleeve ${cm(b)}, ${Math.abs(a - b) < 0.05 ? 'identical' : `${cm(Math.abs(a - b))} apart`}`, ok: Math.abs(a - b) <= SEAM_TOLERANCE });
    const ease = taggedLength(sleeve.outline, 'armhole') - taggedLength(body.outline, 'armhole');
    out.push({ group: 'Seams', label: `${cap(side)} raglan underarm ease`, detail: `${cm(ease)} eased into the armhole below the raglan line`, ok: ease >= -SEAM_TOLERANCE && ease <= 1 });
  }
  return out;
}

/** A set-in sleeve's crown ease as sewn: each half of the crown, from the crown point to the underarm, against the
 *  armhole of the pieces it sews into. */
function crownEase(sleeve: Piece, fronts: Piece[], backs: Piece[]): { front: number; back: number } {
  const { pts, tags } = sleeve.outline.taggedPoints(96);
  let crownF = 0;
  let crownB = 0;
  let seenSeam = false;
  tags.forEach((t, i) => {
    if (t !== 'armhole') {
      seenSeam = true;
      return;
    }
    const d = len(sub(pts[i + 1], pts[i]));
    if (seenSeam) crownB += d;
    else crownF += d;
  });
  return { front: crownF - sum(fronts, 'armhole'), back: crownB - sum(backs, 'armhole') };
}

/** The crown ease of a pattern's set-in sleeve against its bodice as cut, as the seam check reads it. The sleeve is
 *  drafted to the block's armhole, and princess seams can redraw the armhole's foot a little, so the pattern's note and
 *  the steps quote this one: the Ice Peplum's said 1.3 and 1.6 cm on the pattern, 1.5 and 1.7 in the seam check and
 *  2.9 in all in the steps (DW walk, Nov 21). Undefined without a set-in sleeve and a front and back. */
export function sewnCrownEase(pieces: Piece[]): { front: number; back: number } | undefined {
  const sleeve = pieces.find((pc) => /^sleeve$/i.test(pc.name));
  const fronts = pieces.filter(isFront);
  const backs = pieces.filter(isBack);
  if (!sleeve || !fronts.length || !backs.length) return undefined;
  const e = crownEase(sleeve, fronts, backs);
  return { front: Math.round(e.front * 10) / 10, back: Math.round(e.back * 10) / 10 };
}

/** Most crown ease a set-in sleeve can take without puckering, in cm per half. */
const MAX_CROWN_EASE = 3.5;

/**
 * A set-in sleeve against the bodice: its underarm seam walked, its crown against the armhole it
 * sews into (eased in, never shorter), and the underarm and hem curves blending once the sleeve is
 * sewn into a tube.
 */
function sleeveChecks(sleeve: Piece, fronts: Piece[], backs: Piece[]): Check[] {
  const out: Check[] = [];
  const f = taggedLength(sleeve.outline, 'sleeve-front');
  const b = taggedLength(sleeve.outline, 'sleeve-back');
  out.push({
    group: 'Seams',
    label: 'Sleeve seam',
    detail: `front ${cm(f)}, back ${cm(b)}${sleeve.lines.length ? ' with the elbow dart closed' : ''}, ${Math.abs(f - b) < 0.05 ? 'identical' : `${cm(Math.abs(f - b))} apart`}`,
    ok: Math.abs(f - b) <= SEAM_TOLERANCE,
  });
  const { front: easeF, back: easeB } = crownEase(sleeve, fronts, backs);
  const gathered = !!sleeve.meta.gatheredCrown;
  out.push({
    group: 'Seams',
    label: gathered ? 'Sleeve crown gathers' : 'Sleeve crown ease',
    detail: `front ${cm(easeF)}, back ${cm(easeB)} ${gathered ? 'gathered' : 'eased'} into the armhole`,
    ok: easeF >= 0 && easeB >= 0 && (gathered || (easeF <= MAX_CROWN_EASE && easeB <= MAX_CROWN_EASE)),
  });
  const cs = corners(sleeve);
  for (const [edge, name] of [
    ['armhole', 'Sleeve underarm'],
    ['hem', 'Sleeve hem'],
  ] as const) {
    const cf = cs.find((c) => (c.a === edge && c.b === 'sleeve-front') || (c.b === edge && c.a === 'sleeve-front'));
    const cb = cs.find((c) => (c.a === edge && c.b === 'sleeve-back') || (c.b === edge && c.a === 'sleeve-back'));
    if (!cf || !cb) continue;
    const sum = cf.angle + cb.angle;
    out.push({
      group: 'Corners',
      label: `${name} blends across the sleeve seam`,
      detail: `${deg(cf.angle)} + ${deg(cb.angle)} = ${deg(sum)}`,
      ok: Math.abs(sum - 180) <= BLEND_TOLERANCE,
    });
  }
  return out;
}

/** A row of the finished measurements table (the tech pack's SpecRow has the same shape). */
export interface FinishedRow {
  label: string;
  body?: number;
  ease?: number;
  finished: number | string;
}
