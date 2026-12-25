// A top in sheer cloth (silk organza, chiffon) finished so the inside is as clean as the outside, since through a sheer
// every seam, dart and zip tape shows (SS27 Look 04, the Ice Peplum Top, Nov 11: it was sewn with overlocked seams, a
// 50 cm invisible zip and a bought bias binding, all of which read as dark lines through ice organza). Seams are French,
// the armholes and the peplum join are bound in the same cloth, and the neck is bound in it too. A look can also close
// the back with a row of small buttons and rouleau loops in place of the zip (backLoops).
import type { SewStep, SewingGuide } from './instructions';
import type { BodiceDraft } from './bodice';
import { KEYHOLE } from './backNeck';
import { Path, p, taggedLength } from './geometry';
import type { Piece } from './piece';

/** The space between the buttons down a looped back, in cm: close enough that the edges never gape between them. */
export const LOOP_GAP = 2.5;

/** How many buttons and loops close a back opening `cm` long, the first 1 cm below the neck. */
const loopCount = (cm: number): number => Math.max(3, Math.floor((cm - 1) / LOOP_GAP) + 1);

/** What of a top's draft says how long its back opening is. */
type LoopedBack = Pick<BodiceDraft, 'zipCm' | 'back' | 'pieces'>;

/** A loop as cut. Folded in half it has to cross the folded back edge and still go round the button: at 3 cm it sat
 *  level with the allowance and reached nothing (three peplum testers, Dec 4 to 6). */
const LOOP_CM = 4.5;
/** The one strip the loops are cut from: a loop's length each, and 10 cm to turn it through. */
const loopCm = (d: LoopedBack): number => Math.ceil(loopsFor(d) * LOOP_CM + 10);

/** How many buttons and loops close this back. The last loop sits at least 1 cm above the foot of the opening: counted
 *  from the zip's length alone, a back that opens right down to a peplum seam was given a loop to sew 1.5 cm past its
 *  lower edge (the Ice Peplum at a 105 cm hip: 20 loops for a 47 cm back; tester pattern review, Nov 13). */
export function loopsFor(d: LoopedBack): number {
  // A keyhole takes the top of the back: the buttons start below it, so its length is not theirs to fill.
  const keyhole = d.pieces.some((pc) => pc.meta.backNeck === 'keyhole') ? KEYHOLE.length : 0;
  const opening = d.back.zipEnd.y - d.back.neckCentre.y - keyhole;
  return loopCount(Math.min(d.zipCm, opening - 1));
}

/** How a French seam is sewn. Every distance is one the sewist can measure where she is working, from the cut edges
 *  or from the fold: "outside the stitching line" left testers asking which of 1.5, 0.9 and 0.6 cm was the allowance
 *  and which way the fold faces (fit forms, Nov 29 and Dec 1). The two rows add up to the allowance; the first never
 *  comes closer to the edge than a machine can sew. */
/** How far from the cut edges a French seam's first row is sewn, in cm. */
const frenchFirst = (seam: string) => Math.max(0.4, Math.round((parseFloat(seam) - 0.6) * 10) / 10);
const FRENCH = (seam: string, toward = 'the back') =>
  `With the pieces wrong sides together, sew ${frenchFirst(seam)} cm from the cut edges. Trim the allowance to 0.3 cm from that stitching and press it to one side. Fold the pieces right sides together along the stitching, so it sits right on the fold, and press. Sew 0.6 cm from the fold, shutting the raw edges in: the finished seam is a narrow ridge on the inside. Press it toward ${toward}`;

/** A shoulder, side or sleeve seam step, sewn as a French seam: the pinning and fitting words stay; the sewing and
 *  pressing are the French seam's. */
export function asFrenchSeam(st: SewStep, seam: string): SewStep {
  const kept = st.text
    .replace(/,? right sides together/g, '')
    .replace(/ Sew (the underarm seam )?[\d.]+ cm from the edge[^.]*\./g, '')
    .replace(/ and press (it|the seams?) open[^.]*\./, '.');
  return { ...st, text: `${kept} ${st.title === 'Sew the sleeve seams' ? 'Sew each underarm seam as a French seam' : 'Sew them as French seams'}. ${FRENCH(seam, st.title === 'Sew the sleeve seams' ? 'the back of the sleeve' : 'the back')}.` };
}

/** A narrow binding cut from the sheer itself, for the edges a French seam cannot go round. */
const SELF_BIND =
  'Cut 2.5 cm bias strips from the same sheer. Trim the seam to 0.6 cm, lay a strip over it right sides together, sew 0.5 cm from the edge, wrap the strip round the raw edges and slip-stitch its fold down by hand over the stitching';

// A tester asked how the neck ruffle stays up (fit form, Dec 6): no step said to turn it up after binding.
const RUFFLE_UP = ' Turn the ruffle up, away from the top, so the bound seam lies down inside the neck, and press the seam only, not the gathers: the ruffle is two layers thick and closely gathered, which helps it stand.';

/** The sewing guide for a top in sheer cloth: French seams, self-bound edges, and a stiffened big peplum. */
export function withSheerTop(g: SewingGuide, d: Pick<BodiceDraft, 'peplum' | 'zipCm'> & { backLoops?: boolean }, seam: string, neck: string): SewingGuide {
  // How far a snip may go into a princess seam's edge and still be cut off when the first row is trimmed to 0.3 cm: a
  // deeper snip stays inside the French seam and frays there on a sheer (pretend tester FQ walk, Dec 9).
  const snip = Math.round((frenchFirst(seam) - 0.3) * 10) / 10;
  const ruffled = g.steps.some((st) => st.title === 'Attach the ruffle');
  const steps: SewStep[] = [];
  for (const st of g.steps) {
    switch (st.title) {
      case 'Neaten the edges':
        // Nothing is overlocked in a sheer: each seam encloses its own edges as it is sewn.
        steps.push({ title: 'Sew French seams', text: `Every seam shows through a sheer, so none is overlocked: each one is sewn as a French seam, which leaves a neat 0.6 cm fold inside, its raw edges shut in. ${FRENCH(seam)}. Test one on scraps first, with a fine needle and a short stitch.` });
        break;
      case 'Sew the princess seams':
        steps.push({
          ...st,
          text: `Sew each side front to its centre front, and each side back to its centre back, as French seams, matching the notches above and below the bust. ${FRENCH(seam, 'the side')}, over a tailor's ham or a tightly rolled towel at the bust so it keeps its shape. On the first row of stitching the centre front curves in where the side front curves out: ease it on rather than stretch it.${snip >= 0.4 ? ` If the edge will not lie along the curve, snip into it, no deeper than ${snip} cm: trimming then cuts the snips away, so none are left to fray inside the seam.` : ''}`,
        });
        break;
      case 'Sew the shoulders':
      case 'Sew the side seams':
      case 'Sew the sleeve seams':
        steps.push(asFrenchSeam(st, seam));
        break;
      case 'Sew the bust and waist darts':
        steps.push({ ...st, text: `${st.text} Then trim each dart to 0.3 cm from its stitching and overcast the edges together by hand, so only a fine line shows through.` });
        break;
      case 'Bind the neckline':
        // Sewn on the neck's own stitching line and then trimmed: sewn 0.5 cm from an untrimmed edge, the seam sat 0.5 cm
        // outside the drafted neckline, a smaller, higher neck than the one the fit test checks (DW walk, Nov 21).
        // A top that pulls on has no back edges for the strip's ends to finish at: its step already says all the way round.
        steps.push({
          ...st,
          text: `Cut 2.5 cm bias strips from the same sheer. Pin a strip to the neckline right sides together, ${
            st.text.includes('all the way round')
              ? `starting at a shoulder seam, all the way round, and sew it ${neck} from the edge. Trim the seam to 0.5 cm. Where the ends meet, fold the top end under and lap it 1 cm over the other, then wrap`
              : `1 cm extra at each end, and sew it ${neck} from the edge. Trim the seam to 0.5 cm, fold the spare ends in level with the back edges, wrap`
          } the strip round the raw edges and slip-stitch its fold down by hand over the stitching.${ruffled ? RUFFLE_UP : ''} Bought binding is heavier and darker than the sheer and would show as a band.`,
        });
        break;
      case 'Finish the armhole seams':
        steps.push({ ...st, text: `${SELF_BIND} round each armhole, starting at the underarm. Let the seam turn toward the sleeve.` });
        break;
      case 'Make the peplum': {
        const big = d.peplum?.size === 'big' && d.peplum.kind === 'flared';
        const sides = st.text.replace(/,? right sides together, ([\d.]+ cm) from the edge, matching the notches, and press the seams open\./, `, matching the notches, as French seams. ${FRENCH(seam)}.`);
        steps.push({
          ...st,
          text: big
            ? sides.replace(/ Hem it narrowly:[^]*$/, ` Hem it with 2.5 cm horsehair braid, so the big peplum stands out from the body as drawn instead of collapsing: lay the braid on the right side along the hem, its edge 0.5 cm from the raw edge, and stitch close to the edge. Turn the braid to the inside, so 0.5 cm of the sheer rolls over it, and slip-stitch the braid's top edge to the seams only. Turn the open edges in twice by 0.5 cm and stitch.`)
            : sides,
        });
        break;
      }
      case 'Attach the peplum':
        steps.push({ ...st, text: st.text.replace(/, overlock or zigzag the edges together,/, `, then bind the seam: ${SELF_BIND.charAt(0).toLowerCase()}${SELF_BIND.slice(1)},`) });
        break;
      default:
        steps.push(st);
    }
  }
  const braid = d.peplum?.size === 'big' && d.peplum.kind === 'flared' ? [`${Math.ceil(d.peplum.hemCm / 10 + 1) / 10} m of 2.5 cm horsehair braid, for the peplum hem`] : [];
  return { ...g, notions: [...g.notions.filter((n) => !/bias binding/i.test(n)), ...braid], steps };
}

/** A back closed with small covered buttons and rouleau loops in place of the zip, edge to edge down the opening. */
export function withBackLoops(g: SewingGuide, d: LoopedBack, seam: string): SewingGuide {
  const n = loopsFor(d);
  // The bodice's back edges fold on the centre back line (half the allowance, twice), so the peplum's open edges do too.
  // Said as halves, not as a length: 0.75 cm read as 1/4 in each time in the inch booklet, using up only 1/2 in of a
  // 5/8 in allowance, so the edges overlapped (pretend tester DX walk, Nov 22).
  const peplumEdges = `Turn the open edges in twice, half the ${seam} allowance each time, and stitch, so they finish on the centre back line as the bodice's edges do.`;
  const steps = g.steps.flatMap((st): SewStep[] => {
    if (st.title === 'Put in the zip')
      return [
        {
          title: 'Make the rouleau loops',
          text: `Cut a 2.5 cm bias strip of the same cloth, ${loopCm(d)} cm long. Fold it in half lengthwise, right sides together, and sew 0.3 cm from the fold, widening the stitching into a small funnel at one end so the tube is easier to turn. Trim close, then turn it through with a loop turner. Cut it into ${n} loops, each ${LOOP_CM} cm long.`,
        },
        {
          title: 'Close the back with buttons and loops',
          // The loops are sewn to the allowance after its first turn, pointing in, so the second turn flips them out past
          // the fold with their ends shut inside. Basted to the right side and turned under twice, as this step once
          // said, they ended up buried inside the edge (three peplum testers, Dec 4 to 6).
          text: `Work on the wrong side of the right back (as you wear it). Press the first half of the ${seam} allowance to the wrong side, all down the centre back edge. On that pressed edge, mark ${n} points ${LOOP_GAP} cm apart, the first 1 cm below the neck edge. Fold each loop in half and lay it at a mark, its two ends side by side and ${parseFloat(seam) / 2 <= 0.8 ? 'level with the pressed fold' : '0.75 cm from the raw edge, which now lies on the centre back line'}, and the loop pointing toward the side seam. Stitch down the middle of the pressed edge, through the loop ends and the allowance only. Turn the pressed edge under again, so the fold falls on the centre back line: the loops flip out past the fold with their ends shut inside. Slip-stitch the inner fold down. Check that one loop goes over a button before you go on. Turn the left back's allowance under twice the same way, half of it each time, and slip-stitch it. On the right side of the left back, sew a 1 cm covered button opposite each loop, 0.3 cm in from the fold, so the two edges meet with no gap.`,
        },
      ];
    if (st.title === 'Finish') return [{ ...st, text: st.text.replace(/Sew a hook and eye at the top of the zip, inside the [a-z ]+\. ?/, '') }];
    // (Each kind of peplum words its open edges its own way: flared and gathered, the big one on horsehair, the balloon.)
    const text = st.title === 'Make the peplum' ? st.text.replace(/Turn the open edges in twice by 0\.5 cm and stitch\.|Hem the open edges the same way\.|Neaten those open edges: press each under 0\.5 cm twice and stitch close to the fold\./, peplumEdges) : st.text;
    return [text.includes('zip') || text !== st.text ? { ...st, text: text.replace(/the zip seam lines/g, 'the centre back lines').replace(/at the zip\b/g, 'at the centre back').replace(/below the zip/g, 'below the buttons') } : st];
  });
  const notions = [...g.notions.filter((x) => !/invisible zip|hook and eye/i.test(x)), `${n} covered buttons, 1 cm across`, 'A loop turner'];
  return { ...g, notions, steps };
}

/** Bias strips are cut no longer than this and joined: a longer one laid at 45 degrees takes a great square of cloth. */
const STRIP_MAX = 50;
/** Each join of two strips takes this much of their length: the two square ends cross at a right angle and are sewn
 *  corner to corner, which uses up one strip width. (It was 1.5, and a joined strip came out up to 1 cm short.) */
const STRIP_JOIN = 2.5;
/** The strips' cut width: the binding and the rouleau are both cut 2.5 cm wide. */
const STRIP_WIDE = 2.5;

/** How a strip `cm` long is cut: in how many lengths, and how long each. */
function stripCut(cm: number, joined = true): { count: number; each: number } {
  const count = joined ? Math.max(1, Math.ceil(cm / STRIP_MAX)) : 1;
  return { count, each: Math.ceil((cm + (count - 1) * STRIP_JOIN) / count) };
}

/** A strip `cm` long, as a piece for the cutting layout only: a 2.5 cm band with its grain at 45 degrees to its length,
 *  so the layout lays it on the true bias. A rouleau is never joined: a seam in it sticks in the loop turner. */
function stripPieces(cm: number, joined = true): Piece[] {
  const { count, each } = stripCut(cm, joined);
  const outline = new Path(p(0, 0)).line(p(each, 0)).line(p(each, STRIP_WIDE)).line(p(0, STRIP_WIDE)).line(p(0, 0));
  outline.closed = true;
  const strip: Piece = {
    name: 'Bias strip',
    outline,
    lines: [],
    grain: [p(each / 2 - 1, 0.25), p(each / 2 + 1, 2.25)],
    notches: [],
    labels: [],
    cut: 'Cut 1',
    seamAllowance: 0,
    allowances: {},
    meta: { bias: true },
  };
  return Array.from({ length: count }, () => strip);
}

type StripBinds = { neck: boolean; armholes: boolean; peplum: boolean };
type StripDraft = Pick<BodiceDraft, 'neck' | 'armhole' | 'peplum' | 'zipCm' | 'back' | 'pieces' | 'backLoops'>;
/** What each run of bias strip is for, how many of it the top needs, and its length before it is cut into lengths. */
type StripRun = { use: 'loops' | 'neck' | 'armholes' | 'peplum'; runs: number; cm: number };

function stripRuns(d: StripDraft, binds: StripBinds): StripRun[] {
  return [
    ...(d.backLoops ? [{ use: 'loops' as const, runs: 1, cm: loopCm(d) }] : []),
    ...(binds.neck ? [{ use: 'neck' as const, runs: 1, cm: d.neck + 2 }] : []),
    ...(binds.armholes ? [{ use: 'armholes' as const, runs: 2, cm: d.armhole + 2 }] : []),
    ...(binds.peplum && d.peplum ? [{ use: 'peplum' as const, runs: 1, cm: d.pieces.filter((pc) => /^Peplum/.test(pc.name)).reduce((t, pc) => t + 2 * taggedLength(pc.outline, 'waist'), 0) + 2 }] : []),
  ];
}

/** The bias strips a top cuts from its own cloth, for its cutting layout and fabric amount. The steps tell the maker to
 *  cut them, and the fabric said 1.9 m without them: a fit tester bought her sheer by that number and came up short for
 *  the Ice Peplum's strips (fit form, Dec 5). A sheer top binds its neck, its armhole seams and its peplum seam in the
 *  sheer (withSheerTop); a back closed with loops turns them from one strip (withBackLoops). Lengths are the seams'
 *  own, 2 cm over each for the ends. */
export function selfBiasStrips(d: StripDraft, binds: StripBinds): Piece[] {
  // (The loops' strip is laid last, as it always was: the layout places pieces in the order given.)
  const runs = stripRuns(d, binds);
  return [...runs.filter((r) => r.use !== 'loops'), ...runs.filter((r) => r.use === 'loops')].flatMap((r) => Array.from({ length: r.runs }, () => stripPieces(r.cm, r.use !== 'loops')).flat());
}

const STRIP_FOR: Record<StripRun['use'], string> = { loops: 'the rouleau loops', neck: 'the neck', armholes: 'the armholes', peplum: 'the peplum seam' };
/** The step that uses each run, and the words in it that told the maker to cut the strip there and then. */
const STRIP_STEP: Record<StripRun['use'], [string, RegExp]> = {
  loops: ['Make the rouleau loops', /^Cut a 2\.5 cm bias strip of the same cloth, ([\d.]+ cm) long\./],
  neck: ['Bind the neckline', /^Cut 2\.5 cm bias strips from the same sheer\. Pin a strip/],
  armholes: ['Finish the armhole seams', /^Cut 2\.5 cm bias strips from the same sheer\./],
  peplum: ['Attach the peplum', /then bind the seam: cut 2\.5 cm bias strips from the same sheer\./],
};
const JOIN_HOW = 'lay two ends right sides together at a right angle, sew across the corner from edge to edge, trim to 0.5 cm and press the little seam open';
const some = (k: number, one: string) => `${k} ${one}${k > 1 ? 's' : ''}`;

/**
 * The same strips in the steps: listed once, with their lengths, where everything else is cut, and taken up by name in
 * the steps that use them. The layout showed strips with no sizes, and four steps each said "cut 2.5 cm bias strips"
 * with no length, so testers could not tell how many to cut or whether they already had (cold tester walks, Dec 23).
 * Nothing said how two lengths become one strip either.
 */
export function withStripList(g: SewingGuide, d: StripDraft, binds: StripBinds): SewingGuide {
  // Only the strips a step here takes up: a drop-shoulder sleeve has no armhole seam to bind, and a wrap top's front
  // edges are bound in bought binding, so neither is told to cut a strip that nothing then uses.
  const runs = stripRuns(d, binds).filter((r) => g.steps.some((st) => st.title === STRIP_STEP[r.use][0] && STRIP_STEP[r.use][1].test(st.text)));
  if (!runs.length || !g.steps.some((st) => st.title === 'Cut out')) return g;
  const cut = (r: StripRun) => stripCut(r.cm, r.use !== 'loops');
  const list = runs.map((r) => {
    const { count, each } = cut(r);
    const joined = count > 1 ? (r.runs > 1 ? ` (${count} joined for each)` : ' (joined into one)') : r.runs > 1 ? ' (one each)' : '';
    return `${some(count * r.runs, 'strip')} ${each} cm long for ${STRIP_FOR[r.use]}${joined}`;
  });
  let told = false;
  // How the lengths of one run are made into one strip: in full the first time, by reference after.
  const join = (use: StripRun['use']) => {
    const r = runs.find((x) => x.use === use);
    if (!r || cut(r).count < 2) return '';
    const how = told ? ', the same way as before' : `: ${JOIN_HOW}`;
    told = true;
    return r.runs > 1 ? ` Join them into ${r.runs} strips, ${cut(r).count} lengths in each${how}.` : ` Join them into one strip${how}.`;
  };
  const has = (use: StripRun['use']) => runs.some((r) => r.use === use);
  const steps = g.steps.map((st): SewStep => {
    if (st.title === 'Cut out') return { ...st, text: `${st.text} Cut the bias strips as well, where the cutting layout shows them: each is ${STRIP_WIDE} cm wide, with its length at 45 degrees to the selvedge. You need ${list.join(', ')}.` };
    if (st.title === 'Make the rouleau loops' && has('loops')) return { ...st, text: st.text.replace(STRIP_STEP.loops[1], 'Take the $1 bias strip you cut at the start.') };
    if (st.title === 'Bind the neckline' && has('neck')) return { ...st, text: st.text.replace(STRIP_STEP.neck[1], () => `Take the neck's bias strip${cut(runs.find((r) => r.use === 'neck')!).count > 1 ? 's' : ''}, cut at the start.${join('neck')} Pin the strip`) };
    if (st.title === 'Finish the armhole seams' && has('armholes')) return { ...st, text: st.text.replace(STRIP_STEP.armholes[1], () => `Take the armholes' bias strips, cut at the start.${join('armholes')}`) };
    if (st.title === 'Attach the peplum' && has('peplum')) return { ...st, text: st.text.replace(STRIP_STEP.peplum[1], () => `then bind the seam. Take the peplum seam's bias strip${cut(runs.find((r) => r.use === 'peplum')!).count > 1 ? 's' : ''}, cut at the start.${join('peplum')}`) };
    return st;
  });
  return { ...g, steps };
}
