// Plain-language sewing steps for the drafted skirt and bodice, shown in the app and added to the end of the PDF.
// Keep to plain ASCII punctuation: the PDF uses a standard font without curly quotes.
import { gigotNet, isGigot, withGigotSupport } from './gigotGuide';
import { DART_POINT, INVISIBLE_ZIP_LAY, INVISIBLE_ZIP_LAY_WAIST, SEAM_BELOW_ZIP, boundAllRound } from './stepWords';
import { longBandInterfacing, curvedBandOf } from './finishing';
import { buttonFrontSteps, yokeSteps } from './skirtFront';
import { taggedLength } from './geometry';
import { shirredSteps } from './shirred';
import { isBandCollar } from './collar';
import { BackNeck, withBackNeck } from './backNeck';
import { isCircle } from './skirt';
import type { Elastic, Length, Silhouette, SkirtDraft } from './skirt';
import type { BodiceDraft, BodiceLength } from './bodice';
import { DRAWSTRING } from './bodice';
import type { SleeveDraft } from './sleeve';
import { cuffCutWords, cuffNotions, cuffStep, placketStep } from './cuffs';
import type { DressDraft } from './dress';
import { SEAM_WIDTHS, SeamWidths } from './allowances';
import type { Piece } from './piece';
import type { DiagramId } from './diagrams';
import { placeWords, styleBodiceSteps } from './styleSteps';
import { VolumeStyle, needsNoSlit, volumeSteps } from './skirtVolume';
import { rucheNotion, rucheSteps } from './ruche';
import { drapeBodiceSteps, drapeDressSteps } from './drapeSteps';
import { mirrorWords } from './drape';
import { bonedDressSteps, strapCut, topSteps } from './corsetGuide';
import { wrapDressSteps, wrapSkirtSteps, wrapSteps } from './wrapGuide';
import { isShaped } from './hem';
import { SLIP_LEVEL } from './slip';
import { wholeGuide } from './wholeGuide';
import { skirtWaistSteps } from './skirtWaistGuide';
import { slitHem, slitLining, slitStop, toHem, walkingSlit } from './slit';
import { PRINT_FIRST } from './printFirst';

// Widest strip that fits across 140 cm fabric, leaving room for the selvedges.
export const BAND_ACROSS_MAX = 135;

export interface SewStep {
  title: string;
  text: string;
  /** A small drawing of the technique. */
  diagram?: DiagramId;
}

export interface SewingGuide {
  /** The maker's own fabric, line by line, when they have recorded it. */
  fabric?: string[];
  notions: string[];
  steps: SewStep[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const n1 = (v: number) => `${v} cm`;

/** How the garment is finished, chosen on the print screen. */
export interface SkirtFinish {
  seams?: SeamWidths;
  /** Lining fabric needed, in metres, when the skirt is lined. */
  liningM?: number;
  /** Fabric width in cm, when it isn't 140. */
  width?: number;
  /** Hem allowance on a straight or A-line skirt, when it isn't the draft's own. */
  hem?: number;
}

export type BodiceEdges = 'binding' | 'facings' | 'lined';

interface BodiceFinish {
  seams?: SeamWidths;
  edges?: BodiceEdges;
  liningM?: number;
  /** Coutil interlining for a boned bodice, in metres. */
  coutilM?: number;
  /** Fabric width in cm, when it isn't 140. */
  width?: number;
  /** Set-in sleeves, when the bodice has them: the armholes are then sewn to the sleeves, not finished. */
  sleeve?: SleeveDraft;
}

/** A pencil skirt, or a straight one below the knee, needs a walking slit at the centre back, unless
 * pleats, godets, a flounce or tiers give the room to walk. */
export function hasSlit(style: { silhouette: string; length: string } & Partial<Pick<VolumeStyle, 'pleats' | 'godets' | 'flounce'>>): boolean {
  if (needsNoSlit(style as VolumeStyle)) return false;
  return walkingSlit(style);
}

/** A trumpet cut in six panels (skirtTrumpet.ts): its side panels are cut as pairs and sewn to the centre panels first. */
const panelledSkirt = (pieces: Piece[]) => pieces.some((pc) => pc.meta.goreSeam);
const PANEL_CUT = ' Cut the skirt side front and the skirt side back twice each, on both layers, so you get a pair of each.';
const panelSeamStep = (seam: string): SewStep => ({
  title: 'Sew the panel seams',
  text: `Pin each side panel to its centre panel, right sides together, matching the waist, the hip notches (one at the front, two at the back) and the notch where the flare starts. Sew ${seam} from the edge from the waist to the hem, easing the two curves together below the flare notch without stretching them. Press the seams open over a ham, and zigzag or overlock the edges.`,
});

/** For a body that differs side to side: trim that side's pieces to their own line once cut. */
function oneSide(pc: Piece, also: string): string {
  if (!pc.alternate) return '';
  const side = /right/i.test(pc.alternate.label) ? 'right' : 'left';
  return ` Then trim the pieces for your ${side} side (as you wear it) ${also ? `${also} ` : ''}along the line marked ${pc.alternate.label}, and chalk an R or L on the wrong side of each so the two sides don't get swapped.`;
}

export function sewingGuide(draft: SkirtDraft, style: { silhouette: Silhouette; length: Length } & Partial<VolumeStyle>, fabricM: number, finish: SkirtFinish = {}): SewingGuide {
  // The hem depth is the draft's own hem allowance, which varies with the shape (narrower on a curve).
  const hemDepth = draft.pieces.find((pc) => pc.allowances?.hem !== undefined)?.allowances.hem ?? finish.hem ?? 4;
  // Cut whole, with the zip in the left side seam: the slip, or a hem that differs side to side.
  if (draft.opening === 'left_side' && draft.halves) return wholeGuide(draft, fabricM, finish);
  const { front, back } = draft.dartsPerSide;
  const sw = finish.seams ?? SEAM_WIDTHS.home;
  const seam = n1(sw.seam);
  const waist = n1(sw.waist);
  const lined = finish.liningM !== undefined;
  const dartCount = 2 * front + 2 * back;
  // A shape matched from a photo can come out as part of a circle whatever its silhouette chip says.
  const circle = isCircle(style.silhouette) || !!draft.circleShare;
  // A wrap skirt's fronts each reach across the body, so they have no centre front seam either.
  // A button front opens at the centre front instead.
  const frontSeam = !draft.pieces[0].fold && !draft.pieces[0].meta.wrap && !draft.buttons;
  // A front too wide for the fold (big circle skirts) is cut as a pair with a centre front seam, and
  // the back is then too wide for folded fabric as well.
  // A front cut as a pair for its slit is no wider than one on the fold.
  const wide = frontSeam && !draft.pieces[0].meta.slitSeam;
  const slit = draft.slit;
  // A pull-on elastic waist: no zip, and the back on the fold when it fits.
  const elastic = draft.elastic;
  // A low rise's band is cut curved, as a band and its facing: it isn't folded and has no HOOK and EYE marks (the Look 02
  // skirt's steps still folded a straight band, Nov 11).
  const curved = curvedBandOf(draft);
  const backSeam = !draft.pieces[1].fold;
  const pockets = !!draft.pocket;
  const panelled = panelledSkirt(draft.pieces);
  // The lining is the same skirt without its pleats, godets or flounce, 2.5 cm shorter: it has darts
  // where the plain skirt does (none on a circle), and the same centre seams.
  const liningDarts = !circle && (dartCount > 0 || !!draft.yoke || !!draft.volume?.pleats || !!draft.volume?.inverted);
  const liningSeams = (also: string) => `Sew the lining ${panelled ? 'panel seams, ' : ''}${frontSeam ? 'centre front seam, ' : ''}side seams${also}, ${seam} from the edge.`;

  const steps: SewStep[] = [
    {
      title: 'Print and check the size',
      text: PRINT_FIRST + ' Cut each page along the solid line marked CUT on its left and top edges, lay it over the page before it, its cut edge on the line there, so the half diamonds make whole ones, and tape, matching the row letters and column numbers.',
    },
    {
      title: 'Cut out',
      text: (wide
        ? `These pieces are too wide to cut from folded fabric, so open it out to a single layer. Cut each piece twice, turning the pattern over for the second one so you get a pair. Keep each grain arrow parallel to the selvedge. Cut along the solid outer line and snip the small notches.${dartCount ? ' Chalk-mark the dart lines.' : ''}${circle ? ' To save fabric, turn every other piece upside down so the curves nest together.' : ''}`
        : `Fold the fabric in half with the selvedges together. ${frontSeam ? (backSeam ? 'Place the skirt front and the skirt back on both layers so you get a pair of each.' : 'Place the skirt back on the fold, and the skirt front on both layers so you get a pair.') : backSeam ? 'Place the skirt front on the fold, and the skirt back on both layers so you get a pair.' : 'Place the skirt front and the skirt back on the fold.'} Keep each grain arrow parallel to the selvedge. Cut along the solid outer line, snip the small notches${dartCount ? ', and chalk-mark the dart lines' : ''}.${panelled ? PANEL_CUT : ''}`) +
        (pockets ? ` ${POCKET_CUT}` : '') +
        frontPocketCut(draft) +
        oneSide(draft.pieces[0], lined ? 'and the lining' : ''),
    },
    {
      title: 'Cut the waistband',
      text: elastic
        ? "Cut the waistband from its pattern piece with the grain arrow along the selvedge. It is a casing for the elastic, as long as the skirt's waist so the skirt pulls on over your hips, and it has no interfacing so it can gather. Snip the notches for the side seams and the centre front on both long edges."
        : curved
          ? // "Twice" on folded fabric read as four pieces (DU tester walk, Nov 21): it is two in all.
            'You need two curved waistbands, one for the band and one for its facing: on folded fabric that is one cut through both layers. Keep the grain arrow along the selvedge so it won\'t stretch. Snip the notches for the centre front and the side seams on both long edges.'
          : 'Cut the waistband from its pattern piece with the grain arrow along the selvedge, so it won\'t stretch. Snip the notches for the centre front and the side seams on both long edges, and at each end of the fold line.',
    },
    ...(lined
      ? [
          {
            title: 'Cut the lining',
            text: `Cut the lining ${panelled ? 'front, side front, back and side back' : 'front and back'} from the lining fabric the same way as the skirt. The lining pieces are 2.5 cm shorter, so the lining never shows below the hem.`,
          },
        ]
      : []),
    ...(elastic
      ? []
      : [
          {
            title: 'Interface the waistband',
            text: curved
              ? 'Fuse lightweight interfacing to the wrong side of the outer band, so the curve cannot stretch. The facing is left soft.'
              : 'Fuse lightweight interfacing to the wrong side of the waistband, on the half marked HOOK and EYE (from the edge that joins the skirt to the fold line). This half will be the outside.',
          },
        ]),
    {
      title: 'Neaten the edges',
      diagram: 'overlock' as const,
      text: `Zigzag or overlock the side${frontSeam ? ' and centre front and centre back' : backSeam ? ' and centre back' : ''} edges of the skirt pieces, so they will not fray inside.`,
    },
    ...(dartCount
      ? [
          {
            title: `Sew the ${plural(dartCount, 'dart', 'darts')}`,
            text: 'Fold each dart with right sides together so the two dart lines meet. Stitch from the waist to the point, running off the fold, and knot the threads. Press front darts toward the centre front and back darts toward the centre back.',
          },
        ]
      : []),
    ...(panelled ? [panelSeamStep(seam)] : []),
    ...(frontSeam
      ? [
          {
            title: 'Sew the centre front',
            text: `Pin the two front pieces right sides together along the straight centre edge. Sew ${seam} from the edge, from the waist ${toHem(slit, 'front')}, and press the seam open.${slitStop(slit, 'front')}`,
          },
        ]
      : []),
    ...(pockets ? [pocketBagsStep('skirt piece')] : []),
    ...frontPocketSteps(draft, seam, 'front'),
    ...(elastic
      ? backSeam
        ? [
            {
              title: 'Sew the centre back',
              text: `Pin the two back pieces right sides together along the centre back and sew ${seam} from the edge, from the waist ${toHem(slit, 'back')}. Press the seam open.${slitStop(slit, 'back')}`,
            },
          ]
        : []
      : [
          {
            title: 'Put in the zip',
            text: `The ${draft.zipCm} cm invisible zip goes into the centre back edges, the top of its teeth ${waist} below the waist edge, down to the ZIP ENDS notch.${INVISIBLE_ZIP_LAY}${SEAM_BELOW_ZIP}`,
          },
          {
            title: 'Close the centre back',
            text: `Sew the rest of the centre back seam, from the bottom of the zip ${toHem(slit, 'back')}, ${seam} from the edge. Press the seam open.${slitStop(slit, 'back')}`,
          },
        ]),
    {
      title: 'Sew the side seams',
      text: pockets
        ? `Pin the front to the back at the sides, right sides together, matching the hip notches and the pocket bags edge to edge. ${pocketSeamWords(seam)}${slitStop(slit, 'side')} Try the skirt on now: this is the easiest moment to take it in or let it out at the sides.`
        : `Pin the front to the back at the sides, right sides together, matching the hip notches. Sew ${seam} from the edge and press the seams open.${slitStop(slit, 'side')} Try the skirt on now: this is the easiest moment to take it in or let it out at the sides.`,
    },
    ...(lined
      ? [
          {
            title: 'Make the lining',
            text: `${liningDarts ? 'Sew the lining darts as tucks: stitch each one only 3 cm down from the waist, so the lining has room to move. ' : ''}${
              elastic ? liningSeams(backSeam ? ' and centre back seam' : '') : liningSeams(' and the centre back seam from the ZIP ENDS notch down')
            } Press up 1 cm at the hem, then 1 cm more, and stitch.${slitLining(slit)}`,
          },
          {
            title: 'Put the lining in',
            text: `Slip the lining inside the skirt, wrong sides together, matching the side seams.${elastic ? '' : " Turn the lining's centre back edges under beside the zip and slip-stitch them to the zip tape, clear of the teeth."} Baste the waist edges together ${n1(Math.max(0.5, sw.waist - 0.5))} from the edge, and treat them as one from here on.`,
          },
        ]
      : []),
    ...(elastic
      ? casingSteps(elastic, seam, waist, 'skirt', backSeam ? 'the centre back seam' : 'the middle of the back')
      : [
          {
            title: 'Attach the waistband',
            text: curved
              ? `Pin the outer band's longer, lower edge to the skirt waist, right sides together. Match the centre front notch to the centre front, the side notches to the side seams, and let each end extend ${seam} past the zip. Sew ${waist} from the edge, clip the skirt's allowance where it curves, and press the seam up into the band.`
              : `Pin the interfaced long edge of the waistband to the skirt waist, right sides together. Match the centre front notch to the centre front, the side notches to the side seams, and let each end extend ${seam} past the zip. Sew ${waist} from the edge and press the seam up into the band.`,
          },
          {
            title: 'Finish the waistband',
            text: curved
              ? `Pin the facing to the outer band along their shorter, top edges, right sides together, and sew ${seam} from the edge, then across each end ${seam} in. Trim, clip the curve and the corners, and turn it right side out. Understitch the facing to the seam allowance so it rolls to the inside, and press over a ham to keep the curve. Press under ${seam} on the facing's lower edge, then hand-stitch it over the seam inside.`
              : `Fold the band along its fold line, right sides together, and sew across each end ${seam} in from the raw end, from the fold down to the waist seam, so each end finishes level with its edge of the opening. Trim the corners and turn it right side out. Press under ${seam} on the loose edge, then hand-stitch it over the seam inside, or stitch in the ditch from the outside: sew in the groove of the waist seam, catching the loose edge underneath.`,
          },
        ]),
    {
      title: 'Hem',
      text: (draft.bias
        ? `Hang the skirt up for a day before hemming: cut on the bias, it drops as it hangs, unevenly and often by 2 cm or more. The hem allowance has ${n1(SLIP_LEVEL)} spare for this. Try it on, have someone mark the hem with pins measured up from the floor${draft.asym ? ', following the high-low line of the pattern' : ''}, and trim 1 cm below the marks. Finish with a narrow rolled hem: press up 0.5 cm, then 0.5 cm more, and stitch close to the fold.`
        : circle
        ? 'Hang the skirt up for a day before hemming: the parts cut across the grain drop and stretch. Try it on, have someone mark an even hem with pins measured up from the floor, and trim to the marks. Press up 0.5 cm, then 1 cm more, easing the curve with steam, and stitch.'
        : isShaped(draft.hem)
          ? `The hem ${draft.asym ? 'curves from short at the front to long at the back' : 'is shaped'}, so keep it narrow. Press up 0.5 cm, then 1 cm more, easing the curve with steam, and stitch by hand or machine.`
        : style.silhouette === 'trumpet'
          ? `The hem is curved and full, so keep it narrow.${panelled ? ' Trim the panel seam allowances inside the hem to half their width so the hem lies flat.' : ''} Press up 0.5 cm, then 1.5 cm more, easing in the fullness with steam, and stitch by hand or machine.`
          : style.silhouette === 'a_line'
            ? `Press up 1 cm, then ${hemDepth - 1} cm more. The hem is curved, so ease in the extra fullness with steam as you press. Stitch by hand or machine.`
            : `Press up 1 cm, then ${hemDepth - 1} cm more, and stitch by hand or machine.`) + slitHem(slit),
    },
    {
      title: 'Finish',
      text: elastic
        ? `${ELASTIC_FINISH} Give the skirt a final press.`
        : curved
          ? 'Sew a hook and eye inside the band\'s ends, just clear of the zip, so the ends meet edge to edge. Give the skirt a final press.'
          : 'Sew the hook and eye to the waistband ends at the HOOK and EYE marks. Give the skirt a final press.',
    },
  ];

  // A wrap skirt: no zip, a free front edge, and ties (wrapGuide.ts). A yoke or a button front (skirtFront.ts).
  return skirtFrontSteps(wrapSkirtSteps(skirtWaistSteps({
    notions: [
      `${fabricM.toFixed(1)} m of woven fabric, ${finish.width ?? 140} cm wide`,
      ...(lined ? [`${finish.liningM!.toFixed(1)} m of lining, ${finish.width ?? 140} cm wide`] : []),
      ...(elastic ? elasticNotions(elastic) : [`${draft.zipCm} cm invisible zip`, 'Hook and eye', `0.3 m lightweight fusible interfacing${curved ? longBandInterfacing(draft.finishedWaist) : ''}`]),
      ...(draft.ruche ? [rucheNotion(draft.ruche)] : []),
      'Matching thread',
    ],
    // Pleats, godets, a flounce or tiers, sewn in at the right moment; a gathered skirt's gathers.
    steps: rucheSteps(gatherSteps(volumeSteps(steps, draft, { seam, waist, hem: hemDepth }), draft, elastic ? 'casing' : 'band'), draft.ruche),
  }, draft, { seam, waist }), draft), draft, { seam, waist, backSeam });
}

/** A yoke or a button front, sewn in. */
function skirtFrontSteps(g: SewingGuide, draft: SkirtDraft, o: { seam: string; waist: string; backSeam: boolean }): SewingGuide {
  if (draft.yoke) return yokeSteps(g, o.seam);
  if (draft.buttons) return buttonFrontSteps(g, draft.buttons, o);
  return g;
}

/** Gathering a skirt's waist, sewn the way a pattern cutter would. */
function gatherStep(g: NonNullable<SkirtDraft['gathers']>, into: string, zipped: boolean): SewStep {
  return {
    title: 'Gather the waist',
    text: `Sew two rows of long machine stitches along the waist of each piece, one just inside the seam line and one 0.5 cm further out, stopping ${zipped ? 'at the zip and ' : ''}at each seam. Leave long thread ends. The waist is ${n1(g.round)} round as cut and gathers into ${n1(g.into)} of ${into}, ${Math.round((g.round / g.into) * 10) / 10} times as much: pull up the bobbin threads from both ends until each quarter fits its quarter of ${into}, matching the notches, and spread the gathers evenly. Gathers are easiest to control in sections, so pin often.`,
  };
}

/** A gathered skirt: the waist gathered after the side seams and before the band or casing goes on. */
function gatherSteps(steps: SewStep[], draft: SkirtDraft, kind: 'band' | 'casing'): SewStep[] {
  const g = draft.gathers;
  if (!g) return steps;
  const at = steps.findIndex((st) => st.title === 'Attach the waistband' || st.title === 'Make the waistband loop');
  const out = steps.map((st) =>
    st.title === 'Attach the waistband'
      ? {
          ...st,
          text: st.text
            .replace('The band is the same length as the waist, so nothing needs easing. ', 'Pull up the gathers to fit the band, spread them evenly between the notches, and pin often. ')
            .replace(', and let each end extend', ', pull up the gathers to fit and spread them evenly, and let each end extend'),
        }
      : st,
  );
  out.splice(at < 0 ? out.length - 2 : at, 0, gatherStep(g, kind === 'casing' ? 'the casing' : 'the waistband', kind === 'band' && draft.zipCm > 0));
  return out;
}

/** Cutting a skirt's patch or slant pockets (In testing), added to the cutting step. */
function frontPocketCut(d: SkirtDraft): string {
  if (d.frontPocket?.kind === 'patch') return ' Cut the two patch pockets, and chalk the pocket placement on the right side of each skirt front.';
  if (d.frontPocket?.kind === 'slant') return ' Cut the pocket facings (a pair) from the fabric, and the pocket linings (a pair) from the fabric or a lightweight cotton for less bulk.';
  return '';
}

/** Making a skirt's patch or slant pockets on the fronts, before the side seams (In testing). */
function frontPocketSteps(d: SkirtDraft, seam: string, piece: string): SewStep[] {
  if (d.frontPocket?.kind === 'patch')
    return [
      {
        title: 'Make the patch pockets',
        text: `Fold the top of each pocket to the outside along the fold line and stitch the sides 1 cm in. Turn it right side out and press. Press the curved edges under 1 cm, easing the corners with a gathering stitch. Pin each pocket on its POCKET marks on the skirt ${piece} and topstitch close to the edge, with a small triangle of stitching at each top corner for strength.`,
      },
    ];
  if (d.frontPocket?.kind === 'slant')
    return [
      {
        title: 'Make the slant pockets',
        diagram: 'understitch',
        text: `Pin a pocket lining to the skirt ${piece} along each slanted POCKET OPENING edge, right sides together. Sew ${seam} from the edge, trim the seam to 0.5 cm, then press the lining away from the ${piece} and understitch it to the seam allowance close to the seam. Turn the lining to the inside, press the opening edge so the lining rolls just out of sight, and topstitch 0.7 cm from the edge if you like. Lay a pocket facing under each lining, the facing's right side against the lining, matching the curved bag edges, and sew the bag edges together 1 cm in. Zigzag or overlock them together. Then lay the ${piece} flat: the facing fills in the corner cut away for the pocket. Match the facing's notch to the foot of the opening, and baste the facing to the ${piece} along the waist and down the side edge, inside the seam allowance. From here the ${piece} is one piece again.`,
      },
    ];
  return [];
}

/** Cutting the pocket bags, added to the cutting step. */
export const POCKET_CUT =
  'Cut the four pocket bags (two pairs) from the fabric, or from a lightweight cotton in a matching colour for less bulk, and snip their POCKET notches.';

/** Sewing an in-seam pocket's bags to the side edges, before the side seams are sewn. */
export function pocketBagsStep(piece: string, only?: string): SewStep {
  return {
    title: 'Sew on the pocket bags',
    text: `Pin a pocket bag to the side edge of each ${piece}${only ? ` ${only}` : ''}, right sides together, matching the POCKET notches. Sew 1 cm from the edge, just inside the seam line, so the join rolls out of sight. Press the bags out, away from the garment, with the seam allowances toward the bags, and understitch each bag close to the seam, through the bag and the allowances only, so it stays hidden inside the pocket.`,
  };
}

/** The side seam sewn round the pocket bags. */
export function pocketSeamWords(seam: string): string {
  return `Sew ${seam} from the edge from the waist down to the top POCKET notch, pivot and sew round the pocket bags 1 cm from their edge, pivot again at the lower POCKET notch and carry on down to the hem. Clip the back seam allowance just above and below the pocket so the seam presses open there, press the bags toward the front, and zigzag or overlock the bag edges together.`;
}

/** Elastic, to buy and cut. */
export function elasticNotions(e: Elastic): string[] {
  return [`${e.cutCm} cm of ${e.widthCm} cm wide elastic (your waist less 6 cm, plus 2 cm to overlap the ends${e.forHips ? ', a little longer so it stretches over your hips' : ''})`, 'A safety pin, to thread the elastic'];
}

export const ELASTIC_FINISH = 'Spread the gathers evenly round the waist, then stitch in the ditch of each side seam through the band and the elastic, so the elastic cannot twist.';

/** A pull-on waist: the casing joined into a loop, sewn on, and the elastic threaded through it. */
export function casingSteps(e: Elastic, seam: string, waist: string, garment: string, back: string): SewStep[] {
  return [
    {
      title: 'Make the waistband loop',
      text: `Fold the waistband in half crosswise, right sides together, and sew the short ends ${seam} from the edge. Leave a 3 cm gap in this seam on the half that will be inside, between its long edge and the fold line, to thread the elastic through. Press the seam open, then fold the band in half lengthwise along the fold line, wrong sides together, and press.`,
    },
    {
      title: 'Attach the waistband',
      text: `Pin both long raw edges of the band to the ${garment} waist, right sides together, with the band's seam at ${back}, its side notches at the side seams and its centre front notch at the centre front. The band is the same length as the waist, so nothing needs easing. Sew ${waist} from the edge through all the layers, zigzag or overlock the edges together and press them down into the ${garment}.`,
    },
    {
      title: 'Thread the elastic',
      text: `Cut ${e.cutCm} cm of ${e.widthCm} cm wide elastic: your waist less 6 cm, plus 2 cm to overlap the ends${e.forHips ? ', a little longer than that so it stretches over your hips' : ''}. Pin a safety pin to one end and feed it through the gap all the way round the casing, holding the other end so it does not slip in. Try it on and shorten the elastic if you would like it firmer. Overlap the ends 2 cm and zigzag them together firmly, let the elastic slip inside and slip-stitch the gap closed. Keep the iron off the elastic from now on: heat takes its stretch.`,
    },
  ];
}

/** Sewing steps for the bodice: centre back zip, the neck (and, sleeveless, the armholes) bias-bound, faced or
 * lined, and set-in sleeves when it has them. */
export function bodiceGuide(draft: BodiceDraft, style: { length: BodiceLength }, fabricM: number, bindingM: number, finish: BodiceFinish = {}): SewingGuide {
  return withSleeveCut(withPlungeTape(withZipThrough(bodiceSteps(draft, style, fabricM, bindingM, finish), draft), draft), finish.sleeve, finish.seams);
}

/**
 * A top too narrow at the waist to pull on over a zip that stops there (BodiceDraft.zipThrough) zips right through to
 * its hem: the zip goes in down to the hem edge, a longer one shortened there, and no centre back seam is left to close
 * below it, on the top or its lining.
 */
function withZipThrough(g: SewingGuide, draft: BodiceDraft): SewingGuide {
  if (!draft.zipThrough || draft.closure !== 'back_zip') return g;
  const edge = draft.peplum ? 'the bottom edge, where the peplum joins' : 'the hem edge';
  const steps = g.steps
    .filter((st) => st.title !== 'Close the centre back')
    .map((st) =>
      st.title === 'Put in the zip'
        ? {
            ...st,
            text:
              st.text.replace('down to the ZIP ENDS notch.', `all the way down to ${edge}: your waist is narrower than your bust, so the top opens right out to go on.`).replace(SEAM_BELOW_ZIP, '') +
              ` If the zip is longer than the opening, close it, stitch across its teeth several times 1 cm above ${draft.peplum ? 'the seam line' : 'where the hem will fold'}, and cut the rest off 2 cm below the stitching.`,
          }
        : st.title === 'Make the lining'
          ? { ...st, text: st.text.replace(', and its centre back seam below the ZIP ENDS notch,', ',') }
          : st.title === 'Hem' && !draft.peplum
            ? { ...st, text: `${st.text} Turn the ends of the hem in neatly beside the zip and slip-stitch them to its tape.` }
            : st.title === 'Finish'
              ? { ...st, text: st.text.replace('Sew a hook and eye at the top of the zip, inside the neckline.', `Sew a hook and eye at the top of the zip, inside the neckline${draft.peplum ? '' : ', and another at its foot, inside the hem'}.`) }
              : st,
    );
  return { ...g, steps };
}

/**
 * A plunge's edges stay-taped before the neckline is finished, so the bias of the V can't stretch and gape open over
 * the bust (fit rule 53). All round draws it taped; the sewist is told to tape it too (Nov 7 audit, Cat).
 */
/** How much shorter than the plunge's edge its stay tape is cut. */
const TAPE_TAKE = 0.03;

function withPlungeTape(g: SewingGuide, draft: BodiceDraft): SewingGuide {
  const front = draft.pieces.find((pc) => !pc.kind && /front/i.test(pc.name));
  if (!front?.meta.plungeTape) return g;
  const toWaist = !!front.meta.narrowPlunge;
  // The tape is cut TAPE_TAKE shorter than the V's edge: draped in CLO (Nov 10 2026), the gold slip's untaped V stretched
  // 12% on the body and stood open; held to 97% of its length it lay flat on the bust.
  // (With shoulder panels the V's edge is shared between the front and its panel, or is all on the panel.)
  const edge = draft.pieces.filter((pc) => !pc.kind && /^Bodice front( yoke)?$/.test(pc.name)).reduce((sum, pc) => sum + taggedLength(pc.outline, 'neck'), 0) || taggedLength(front.outline, 'neck');
  const tape = Math.round(edge * (1 - TAPE_TAKE) * 2) / 2;
  const ease = Math.round((edge - tape) * 10) / 10;
  const step = {
    title: 'Tape the plunge',
    text: `Before the neckline is finished, cut two strips of narrow stay tape ${n1(tape)} long, ${n1(ease)} shorter than each side of the plunge (${n1(Math.round(edge * 10) / 10)} on the seam line). On the wrong side, just inside the seam line, pin one along each side from the shoulder down to the point of the V, the ends matched, and ease the cloth onto it evenly${toWaist ? ', most of all over the bust' : ''}. Stitch it on without stretching the tape: it holds the bias edge a little shorter than it was cut, so the V lies close to the body instead of gaping open.`,
  };
  // Taped while the front is still flat: before the shoulders are joined, else before the neckline is finished.
  const shoulders = g.steps.findIndex((st) => /^Sew the (shoulders|overarm)/.test(st.title));
  const at = shoulders >= 0 ? shoulders : g.steps.findIndex((st) => /^(Bind|Face|Line) the (neckline|bodice)/.test(st.title));
  const steps = at < 0 ? [...g.steps, step] : [...g.steps.slice(0, at), step, ...g.steps.slice(at)];
  return { ...g, notions: [...g.notions.slice(0, -1), `${toWaist ? '1.2' : '0.8'} m of narrow stay tape, for the plunge`, ...g.notions.slice(-1)], steps };
}

/** A top that pulls on over the head (BodiceDraft.pullOn): no zip to put in, no centre back seam, the back cut on the fold. */
function pullOnSteps(g: SewingGuide, d: BodiceDraft): SewingGuide {
  if (!d.pullOn) return g;
  const steps: SewStep[] = [];
  for (const s of g.steps) {
    switch (s.title) {
      case 'Put in the zip':
      case 'Close the centre back':
      case 'Finish the lining at the zip':
        continue;
      case 'Cut out':
        steps.push({ ...s, text: s.text.replace('Place the bodice front on the fold, and the bodice back on both layers so you get a pair.', 'Place the bodice front and the bodice back on the fold: the top pulls on over your head, so the back has no seam and no zip.') });
        continue;
      case 'Neaten the edges':
        steps.push({ ...s, text: s.text.replace('shoulder, side and centre back edges', 'shoulder and side edges') });
        continue;
      case 'Face the neckline':
        steps.push({ ...s, text: s.text.replace(', with its centre back ends folded back over the zip tape', '') });
        continue;
      case 'Make the lining':
        steps.push({ ...s, text: s.text.replace(/,? and its centre back seam below the ZIP ENDS notch,/, ',') });
        continue;
      case 'Line the neck and armholes':
      case 'Line the neckline':
        steps.push({ ...s, text: s.text.replace(/, from one centre back seam line to the other/, ', all the way round') });
        continue;
      case 'Finish':
        steps.push({ ...s, text: s.text.replace(/Sew a hook and eye at the top of the zip, inside the neckline\. ?/, '') });
        continue;
      case 'Bind the neckline':
        // With no centre back opening the neckline is a closed ring: the binding goes all the way round from a shoulder seam.
        steps.push({ ...s, text: boundAllRound(s.text) });
        continue;
      default:
        steps.push(s);
    }
  }
  return { notions: g.notions.filter((n) => !/invisible zip|Hook and eye/.test(n)), steps };
}

/** A drawstring at the hem (BodiceDraft.hemTie): a narrow channel of silk binding sewn inside, just above the hem,
 * and a fine cord through it that comes out through two eyelets at the centre front. */
function drawstringSteps(g: SewingGuide, d: BodiceDraft): SewingGuide {
  if (!d.hemTie) return g;
  const hem = d.finishedHem ?? 0;
  const bindingM = Math.ceil((hem + 10) / 10) / 10;
  const cordM = d.hemTie.cordCm / 100;
  const channel: SewStep = {
    title: 'Sew the drawstring channel',
    text: `First work the two eyelets marked EYELET on the front, ${n1(DRAWSTRING.eyelet)} either side of the centre front: back each with a small square of the fabric or of silk organza, then work a 4 mm hand eyelet or a tiny buttonhole through both. On the inside, pin the silk binding along the DRAWSTRING CHANNEL line, its folded edges turned under, covering the eyelets, starting and ending at a side seam with each end turned under 1 cm so the ends just meet. Stitch close to both long edges: the channel is ${n1(DRAWSTRING.channel)} wide and sits ${n1(DRAWSTRING.above)} above the hem, so the hem edge hangs free below it. Thread the cord in through one eyelet with a bodkin or a small safety pin, all the way round and out through the other, and knot each end. Draw it in and tie it in a bow at the centre front to blouse the top, or leave it loose and the top hangs straight.`,
  };
  const at = g.steps.findIndex((s) => s.title === 'Hem');
  const steps = at < 0 ? [...g.steps, channel] : [...g.steps.slice(0, at + 1), channel, ...g.steps.slice(at + 1)];
  return { notions: [...g.notions.slice(0, -1), `${bindingM.toFixed(1)} m of 12 mm silk bias binding, for the drawstring channel`, `${cordM.toFixed(1)} m of fine silk cord, 2 to 3 mm, for the drawstring`, ...g.notions.slice(-1)], steps };
}

/** A trim over the shoulder panel seams and along the V (BodiceDraft.panelTrim): sewn on by hand once the neckline is
 * finished, so its ends can be tucked under at the shoulder and mitred at the points. */
function panelTrimSteps(g: SewingGuide, d: BodiceDraft): SewingGuide {
  if (!d.panelTrim) return g;
  const trim: SewStep = {
    title: 'Sew on the trim',
    text: 'Lay the trim along one edge of the V on the right side, from the shoulder seam down to the point, and pin. At the point fold it into a neat mitre and carry on up the other edge. Sew it on by hand with small stitches along both of its edges, catching the finished neckline only. Then lay a length over each panel seam, from the armhole edge to the other end of the seam, easing it round the curve where the seam turns. Tuck that end under the trim on the V, or mitre the two lengths together where the panels meet under the point of the V, and sew it on the same way. The end at the armhole is caught in the armhole seam or its binding.',
  };
  const at = g.steps.findIndex((s) => /^(Bind|Face|Line) the neck/.test(s.title));
  const steps = at < 0 ? [...g.steps.slice(0, -1), trim, ...g.steps.slice(-1)] : [...g.steps.slice(0, at + 1), trim, ...g.steps.slice(at + 1)];
  return { notions: [...g.notions.slice(0, -1), `${(d.panelTrim.cm / 100).toFixed(1)} m of narrow trim or beaded braid, about 6 mm wide, for the panel seams and the V`, ...g.notions.slice(-1)], steps };
}

function bodiceSteps(draft: BodiceDraft, _style: { length: BodiceLength }, fabricM: number, bindingM: number, finish: BodiceFinish = {}): SewingGuide {
  const below = draft.finishedHem !== undefined;
  const sw = finish.seams ?? SEAM_WIDTHS.home;
  const seam = n1(sw.seam);
  const curve = n1(sw.curve);
  const edges = finish.edges ?? 'binding';
  const bust = draft.bustDart > 0.3;
  // A full bust whose shaping is too wide for one side dart: the side dart is capped (SIDE_DART_MAX) and the
  // waist dart carries the rest, so the sewist knows the two darts are meant to be unequal.
  const pivoted = (draft.bustToWaist ?? 0) > 0.3;
  const waist = draft.waistDarts.front > 0.3 || draft.waistDarts.back > 0.3;
  const dartWords = bust && waist ? 'bust and waist darts' : bust ? 'bust darts' : 'waist darts';
  const sleeve = finish.sleeve;
  const sleeveCut = sleeveCutWords(sleeve);
  const facingCut = sleeve ? ' Cut the neck facings from the fabric, and again from fusible interfacing.' : ' Cut the four facing pieces from the fabric, and again from fusible interfacing.';

  const steps: SewStep[] = [
    {
      title: 'Print and check the size',
      text: PRINT_FIRST + ' Cut each page along the solid line marked CUT on its left and top edges, lay it over the page before it, its cut edge on the line there, so the half diamonds make whole ones, and tape, matching the row letters and column numbers.',
    },
    {
      title: 'Cut out',
      text: `Fold the fabric in half with the selvedges together. Place the bodice front on the fold, and the bodice back on both layers so you get a pair. Keep each grain arrow parallel to the selvedge. Cut along the solid outer line, snip the small notches${bust || waist ? ', and chalk-mark the dart lines and the bust point' : ''}.${
        edges === 'lined' ? ' Cut the front and back again from the lining the same way.' : edges === 'facings' ? facingCut : ''
      }${sleeveCut}${oneSide(draft.pieces[0], edges === 'lined' ? 'and the lining' : edges === 'facings' && !sleeve ? 'and the armhole facings to match' : '')}`,
    },
    ...(edges === 'facings'
      ? [
          {
            title: 'Interface the facings',
            text: `Fuse the interfacing to the wrong side of each facing. Join the front and back neck facings at the shoulders${sleeve ? '' : ', and the armhole facings at the shoulders and the sides'}, ${seam} from the edge. Press the seams open and overlock or zigzag the outer edges marked NEATEN THIS EDGE.`,
          },
        ]
      : []),
    {
      title: 'Neaten the edges',
      diagram: 'overlock' as const,
      text: `Zigzag or overlock the shoulder, side and centre back edges${sleeve ? ", and the sleeves' underarm seam edges" : ''}, so they will not fray inside.`,
    },
    ...(bust || waist
      ? [
          {
            title: `Sew the ${dartWords}`,
            text: [
              DART_POINT,
              bust ? `Fold each bust dart with right sides together so the dart lines meet, stitch from the side seam to the point, and press it down.${pivoted ? ` The side bust dart is ${draft.bustDart} cm wide; the rest of the bust shaping is carried in the waist dart, which is wider than usual.` : ''}` : '',
              waist && below
                ? `The ${draft.waistDarts.front > 0.3 ? 'waist darts' : 'two waist darts on the back'} are pointed at both ends. Fold each one along its centre, stitch from one point through the widest part at the waist to the other point, then clip into the fold at the waist so it lies flat. Press toward the centre.`
                : waist
                  ? 'Fold each waist dart the same way, stitch from the waist edge to the point, and press toward the centre.'
                  : '',
            ]
              .filter(Boolean)
              .join(' '),
          },
        ]
      : []),
    {
      title: 'Put in the zip',
      text: `The ${draft.zipCm} cm invisible zip goes into the centre back edges, the top of its teeth ${curve} below the neck edge, down to the ZIP ENDS notch.${INVISIBLE_ZIP_LAY}${SEAM_BELOW_ZIP}`,
    },
    {
      title: 'Close the centre back',
      text: `${below ? 'Sew the rest of the centre back seam, from the bottom of the zip to the hem, ' + seam + ' from the edge, and press it open.' : 'Sew the last few centimetres of the centre back seam below the zip, ' + seam + ' from the edge, and press it open.'}`,
    },
    ...(edges === 'lined' && !sleeve
      ? []
      : [
        {
          title: 'Sew the shoulders',
          text: `Pin the front to the back at the shoulders, right sides together. The back shoulder is 1 cm longer: ease it in so it fits without pleats. Sew ${seam} from the edge and press the seams open.`,
        },
        ]),
    {
      title: 'Sew the side seams',
      text: `Pin the front to the back at the sides, right sides together. Sew ${seam} from the edge and press the seams open. Try the bodice on now: this is the easiest moment to take it in or let it out at the sides.`,
    },
    ...(edges === 'binding'
      ? [
          {
            title: 'Bind the neckline',
            text: `Open out one fold of the bias binding and pin it to the neckline, right sides together, with the crease ${curve} from the edge and 1 cm extra at each end. Sew along the crease, trim the seam to 0.5 cm and clip the curves. Fold the ends in, then turn the binding to the inside, press it flat, and stitch it down close to its folded edge.`,
          },
          ...(sleeve
            ? []
            : [
                {
                  title: 'Bind the armholes',
                  text: 'Bind each armhole the same way, starting and ending at the side seam with the ends overlapped by 1 cm.',
                },
              ]),
        ]
      : edges === 'facings'
        ? [
            {
              title: 'Face the neckline',
              diagram: 'understitch' as const,
              text: `Pin the neck facing to the neckline, right sides together, matching the shoulder seams, with its centre back ends folded back over the zip tape. Sew ${curve} from the edge, trim the seam to 0.5 cm and clip the curves. Understitch the facing to the seam allowance close to the seam, so it rolls to the inside, then press it in and hand-tack it to the shoulder seams.`,
            },
            ...(sleeve
              ? []
              : [
                  {
                    title: 'Face the armholes',
                    text: `Pin each armhole facing into its armhole, right sides together, matching the shoulder and side seams and the notches. Sew ${curve} from the edge, trim, clip, understitch and press to the inside the same way. Tack the facing to the shoulder and side seams.`,
                  },
                ]),
          ]
        : sleeve
          ? [
              {
                title: 'Make the lining',
                text: `Sew the lining's darts, shoulders and side seams the same way as the bodice, and its centre back seam below the ZIP ENDS notch, ${seam} from the edge. Press the lining darts the opposite way to the bodice's, so they don't stack.`,
              },
              {
                title: 'Line the neckline',
                text: `Pin the lining to the bodice round the neckline, right sides together, matching the shoulder seams. Sew ${curve} from the edge, from one centre back seam line to the other. Trim to 0.5 cm, clip the curves, understitch the lining to the seam allowance, and turn it inside. Press so the lining rolls just inside the edge.`,
              },
              {
                title: 'Baste the lining to the armholes',
                text: `Smooth the lining into place, matching the shoulder and side seams, and baste it to the bodice round each armhole, inside the ${curve} seam allowance. From here the two layers are sewn into the sleeve as one.`,
              },
              {
                title: 'Finish the lining at the zip',
                text: 'Turn the lining centre back edges under and slip-stitch them to the zip tape, clear of the teeth.',
              },
            ]
          : [
            {
              title: 'Make the lining',
              text: `Sew the lining's darts and side seams the same way as the bodice, and its centre back seam below the ZIP ENDS notch, ${seam} from the edge. Leave the shoulders of both open for now. Press the lining darts the opposite way to the bodice's, so they don't stack.`,
            },
            {
              title: 'Line the neck and armholes',
              text: `Pin the lining to the bodice, right sides together. The shoulders are still open: stop each line of stitching 3 cm before the shoulder edge, so the shoulders can be sewn after. Sew the neckline ${curve} from the edge, from one centre back seam line to the other, then sew each armhole, front and back, the same distance from the edge. Trim to 0.5 cm and clip the curves. Understitch round the neck and each armhole: press the seam allowances toward the lining and stitch the lining to them, close to the seam, up to where your stitching stops. Turn right side out. Sew the outer shoulders right sides together, ${seam} from the edge, keeping the lining out of the way. The back shoulder is 1 cm longer than the front: pin both ends first, spread the extra evenly between them, and sew with the back underneath so it eases in with no tucks. Press the shoulder seams open. Then turn under the lining shoulders, so their folds meet over the shoulder seam, and turn under the last 3 cm of the neck and armhole edges on each side of them, the lining's edge to the inside and the outer edge to match it. Slip-stitch the lining shoulders together over the seam, and the open 3 cm of the neck and armhole edges closed, with small stitches along the folds. Press so the lining rolls just inside.`,
            },
            {
              title: 'Finish the lining at the zip',
              text: 'Turn the lining centre back edges under and slip-stitch them to the zip tape, clear of the teeth.',
            },
          ]),
    ...(sleeve ? withGigotSupport(sleeveSteps(sleeve, seam, curve, edges === 'lined'), sleeve) : []),
    {
      title: 'Hem',
      text: isShaped(draft.hem)
        ? 'The hem is shaped, so keep it narrow. Press up 0.5 cm, then 1 cm more, easing the curve with steam, and stitch by hand or machine.'
        : below
          ? 'Press up 1 cm, then 1.5 cm more, and stitch by hand or machine.'
          : 'Press up 0.5 cm, then 1 cm more, and stitch close to the fold.',
    },
    {
      title: 'Finish',
      text: 'Sew a hook and eye at the top of the zip, inside the neckline. Give the bodice a final press.',
    },
  ];

  const guide: SewingGuide = {
    notions: [
      `${fabricM.toFixed(1)} m of woven fabric, ${finish.width ?? 140} cm wide`,
      `${draft.zipCm} cm invisible zip`,
      ...(edges === 'binding' || (sleeve && edges === 'lined') ? [`${bindingM.toFixed(1)} m of 2 cm wide bias binding`] : []),
      ...(edges === 'facings' ? ['0.5 m lightweight fusible interfacing'] : []),
      ...(edges === 'lined' ? [`${(finish.liningM ?? fabricM).toFixed(1)} m of lining, ${finish.width ?? 140} cm wide`] : []),
      'Hook and eye',
      ...cuffNotions(sleeve?.cuff),
      ...(sleeve && isGigot(sleeve) ? [gigotNet(sleeve)] : []),
      'Matching thread',
    ],
    steps,
  };
  // The top neckline's steps (corsetGuide.ts), then a draped neckline's and a peplum's (drapeSteps.ts),
  // and a low or keyhole back's (backNeck.ts).
  return withBackNeck(
    mirroredGuide(draft, drapeBodiceSteps(
      panelTrimSteps(drawstringSteps(pullOnSteps(wrapSteps(shirredSteps(topSteps(styleBodiceSteps(guide, draft, { seam, curve, edges, sleeve: !!sleeve }), draft, { seam, curve, fabricM, liningM: finish.liningM, coutilM: finish.coutilM, width: finish.width }), draft, { seam }), draft, { curve }), draft), draft), draft),
      draft,
      { seam, curve, edges, sleeve: !!sleeve },
    )),
    backNeckOfDraft(draft),
  );
}

/** A one-shoulder cut for the right shoulder: every step with left and right, and the fabric's face, turned over. */
function mirroredGuide(d: BodiceDraft, g: SewingGuide): SewingGuide {
  if (d.drape?.side !== 'right') return g;
  return { ...g, steps: g.steps.map((st) => ({ ...st, text: mirrorWords(st.text) })) };
}

/**
 * A sleeve that isn't set in (see sleeveCut.ts). A dropped shoulder's flat head goes in without easing.
 * A raglan's halves are joined over the shoulder and down the arm, then sewn to the front and back along
 * the raglan lines, the underarm closed with the side seam. A kimono's shoulder seam runs on down the top
 * of the arm and its side seam round the underarm, which is clipped and reinforced. Either way the
 * sleeves are on before the neck is finished.
 */
function withSleeveCut(g: SewingGuide, sl: SleeveDraft | undefined, sw: SeamWidths = SEAM_WIDTHS.home): SewingGuide {
  if (!sl?.cut) return g;
  const seam = n1(sw.seam);
  const easier = / It is far easier now than once the sleeves are in\./;
  const drop = ['Ease the sleeve heads', ...(sl.cut === 'drop' ? [] : ['Sew the sleeve seams', 'Gather the sleeve heads', 'Set in the sleeves', 'Finish the armhole seams'])];
  let steps = g.steps.filter((st) => !drop.includes(st.title));
  if (sl.cut === 'drop') {
    steps = steps.map((st) =>
      st.title === 'Set in the sleeves'
        ? { ...st, text: st.text.replace(/the top notch to the shoulder seam/, 'the top notch to the shoulder seam, which sits a little way down the arm').replace(/Pin there first, then spread the ease evenly between the notches\./, 'Pin there first: the head is nearly flat, with only a few millimetres to ease in, so it needs no easing threads.') }
        : st,
    );
    return { ...g, steps };
  }
  const raglan = sl.cut === 'raglan';
  const sides = raglan
    ? "Pin each sleeve's underarm edges together, and the front to the back at the sides, right sides together, in one seam from the sleeve hem through the underarm to the hem, matching the raglan seams at the underarm"
    : 'Pin the front to the back along the underarms and the sides, right sides together, in one seam from the sleeve hem round the underarm curve to the hem';
  const placket = steps.find((st) => st.title === 'Bind the plackets');
  if (placket) steps = steps.filter((st) => st !== placket);
  steps = steps.flatMap((st): SewStep[] => {
    if (st.title === 'Neaten the edges')
      return [
        {
          ...st,
          text: st.text
            .replace(/the shoulder, side and centre back edges/, raglan ? 'the raglan, side and centre back edges' : 'the shoulder, side and centre back edges')
            .replace(/the shoulder and side edges of the bodice/, raglan ? 'the raglan and side edges of the bodice' : 'the shoulder and side edges of the bodice')
            .replace(/the sleeves' underarm seam edges/, raglan ? "the sleeves' raglan, overarm and underarm edges" : 'the overarm and underarm edges of the sleeves'),
        },
      ];
    if (st.title === 'Sew the shoulders')
      return raglan
        ? [
            ...(placket ? [placket] : []),
            {
              title: 'Sew the overarm seams',
              text: `Pin each raglan sleeve front to its back along the shoulder and on down the top of the arm, right sides together, matching the shoulder notches. The back shoulder is 1 cm longer: ease it in between the neck and the notch. Sew ${seam} from the edge, from the neck to the sleeve hem, and press the seam open over a ham so the shoulder keeps its curve.`,
            },
            {
              title: 'Sew the raglan seams',
              text: `Pin each sleeve's front raglan edge to the bodice front, right sides together, matching the single notches, the neck edges and the underarm corners, then its back raglan edge to the bodice back, matching the double notches. Sew ${seam} from the edge, clip the curve below the notches, and press the seams toward the sleeve.`,
            },
          ]
        : [
            {
              ...st,
              text: `Pin the front to the back along the shoulders and on down the top of each sleeve, right sides together, matching the shoulder notches. The back shoulder is 1 cm longer: ease it in between the neck and the notch. Sew ${seam} from the edge, from the neck to the sleeve hem, and press the seam open.`,
            },
          ];
    if (st.title === 'Sew the side seams') {
      const text = st.text.replace(/^Pin the front to the back at the sides, right sides together(, from the underarm to the hem)?/, sides);
      return [{ ...st, text: raglan ? text : `${text} Clip into the seam allowance round the underarm curve, almost to the stitching, and sew a strip of stay tape over the curve, as it takes the strain when you lift your arms.` }];
    }
    return [{ ...st, text: st.text.replace(easier, '') }];
  });
  return { ...g, notions: raglan ? g.notions : [...g.notions.slice(0, -1), '20 cm of narrow stay tape, for the underarms', ...g.notions.slice(-1)], steps };
}

/** Cutting the sleeves, added to the cutting step. */
function sleeveCutWords(sleeve: SleeveDraft | undefined): string {
  // A kimono sleeve is cut on with the bodice.
  if (!sleeve || sleeve.cut === 'kimono') return '';
  if (sleeve.cut === 'raglan')
    return ` Place the raglan sleeve front and back on both layers too, so you get a pair of each, and snip their notches: one on each front raglan edge, two on each back, and one where the shoulder meets the seam down the arm.${
      sleeve.cuff ? cuffCutWords(sleeve.cuff) : sleeve.pieces.length > 2 ? ' Cut the two sleeve bands.' : ''
    }`;
  if (sleeve.pieces.some((pc) => pc.meta.lantern))
    return ' Place the sleeve top and sleeve bottom on both layers too, so you get a pair of each, and snip their notches: one at the top of the crown, one on the front and two on the back of each top, and one in the middle of the lantern seam on both.';
  return ` Place the sleeve on both layers too, so you get a pair, and snip its notches: one at the top of the crown, one on the front, two on the back.${
    sleeve.cuff ? cuffCutWords(sleeve.cuff) : sleeve.pieces.length > 1 ? ' Cut the two sleeve bands.' : ''
  }${sleeve.vent && !sleeve.cuff ? ' Snip the vent notch on the back seam too.' : ''}${sleeve.elbowDart ? ' Chalk-mark the elbow dart.' : ''}`;
}

/**
 * Sewing steps for the dress: the bodice's and the skirt's own steps, put in the order a dress is
 * sewn. Darts first, then bodice and skirt joined at the waist while they are still flat, the zip
 * across the waist seam, and the side seams sewn in one from the underarm to the hem.
 */
export function dressGuide(draft: DressDraft, style: { silhouette: Silhouette; length: Length } & Partial<VolumeStyle>, fabricM: number, bindingM: number, finish: BodiceFinish = {}): SewingGuide {
  return withSleeveCut(withPlungeTape(withBackNeck(dressSteps(draft, style, fabricM, bindingM, finish), backNeckOfDraft(draft.bodice)), draft.bodice), finish.sleeve, finish.seams);
}

/** A bodice's back detail, from its back piece. */
const backNeckOfDraft = (d: BodiceDraft) => d.pieces.find((pc) => /back/i.test(pc.name) && pc.meta.backNeck)?.meta.backNeck as BackNeck | undefined;

function dressSteps(draft: DressDraft, style: { silhouette: Silhouette; length: Length } & Partial<VolumeStyle>, fabricM: number, bindingM: number, finish: BodiceFinish = {}): SewingGuide {
  const sw = finish.seams ?? SEAM_WIDTHS.home;
  const seam = n1(sw.seam);
  const waist = n1(sw.waist);
  const curve = n1(sw.curve);
  const edges = finish.edges ?? 'binding';
  if (draft.noSeam) return noSeamGuide(draft, fabricM, bindingM, finish);
  const dropped = (draft.seamDrop ?? 0) > 0;
  const top = bodiceSteps(draft.bodice, { length: dropped ? 'high_hip' : 'waist' }, fabricM, bindingM, finish);
  // The skirt's pleats, godets or flounce are sewn in with the dress's own steps, below.
  const skirt = sewingGuide({ ...draft.skirt, volume: undefined }, style, fabricM, { seams: sw, width: finish.width });
  const find = (g: SewingGuide, re: RegExp) => g.steps.filter((s) => re.test(s.title));
  const at = (title: string) => top.steps.findIndex((s) => s.title === title);
  const slit = draft.skirt.slit;
  // A skirt front cut as a pair for its slit is no wider than one on the fold.
  const frontSlit = slit?.at === 'front';
  const wide = !draft.skirt.pieces[0].fold && !frontSlit;
  const lined = edges === 'lined';
  const pockets = !!draft.skirt.pocket;
  // A band collar or a bow finishes the neck itself (with a back zip), so it has no neck facings.
  const ownNeck = draft.bodice.closure !== 'front_buttons' && (isBandCollar(draft.bodice.collar) || draft.bodice.collar === 'bow');
  const dartLines = draft.bodice.bustDart > 0.3 || draft.skirt.dartsPerSide.front + draft.skirt.dartsPerSide.back > 0;
  if (draft.bodice.top?.boned) return gatheredJoin(bonedDressSteps(draft, top, skirt, { seam, curve, fabricM, liningM: finish.liningM, coutilM: finish.coutilM, width: finish.width, waist, slit, wide }), draft);

  // The bodice's own finishing, from the neck to the sleeves: everything after its side seams.
  const finishing = top.steps.slice(at('Sew the side seams') + 1, at('Hem')).map((s) =>
    s.title === 'Make the lining'
      ? { ...s, text: s.text.replace(/, and its centre back seam below the ZIP ENDS notch,/, ',') }
      : s.title === 'Finish the lining at the zip'
        ? { ...s, text: `${s.text} Turn the lining's waist edge under and slip-stitch it over the waist seam inside.` }
        : s,
  );

  const steps: SewStep[] = [
    top.steps[0],
    {
      title: 'Cut out',
      text: `Fold the fabric in half with the selvedges together. ${placeWords(draft.bodice)}${wide ? '' : frontSlit ? ' Place the skirt front and the skirt back on both layers so you get a pair of each.' : ' Place the skirt front on the fold and the skirt back on both layers.'}${
        draft.skirt.bias
          ? ' The skirt is cut on the bias, from a single layer opened out flat on a big table: the front once, whole, and the back twice, turning the pattern over for the second. Lay each with its grain arrow parallel to the selvedge, so it sits at 45 degrees across the cloth. As soon as the skirt pieces are cut, staystitch their waist edges 1 cm in, so the bias waist cannot stretch before it is joined to the bodice.'
          : wide ? ' The skirt pieces are too wide for folded fabric: cut them from a single layer, turning the pattern over for the second of each so you get pairs.' : ''
      }${panelledSkirt(draft.skirt.pieces) && !wide && !draft.skirt.bias ? PANEL_CUT : ''} Keep each grain arrow parallel to the selvedge. Cut along the solid outer line, snip the small notches${dartLines ? ', and chalk-mark the dart lines and the bust point' : ''}.${pockets ? ` ${POCKET_CUT}` : ''}${frontPocketCut(draft.skirt)}${collarCut(draft.bodice)}${
        lined
          ? ' Cut the bodice pieces again from the lining.'
          : edges === 'facings'
            ? ownNeck
              ? finish.sleeve
                ? ''
                : ' Cut the two armhole facings from the fabric, and again from fusible interfacing.'
              : finish.sleeve
                ? ' Cut the neck facings from the fabric, and again from fusible interfacing.'
                : ' Cut the four facing pieces from the fabric, and again from fusible interfacing.'
            : ''
      }${sleeveCutWords(finish.sleeve)}${strapCut(draft.bodice)}${oneSide(draft.bodice.pieces[0], lined ? 'and the lining' : '')}`,
    },
    ...find(top, /^Interface the facings$/),
    {
      title: 'Neaten the edges',
      diagram: 'overlock',
      text: `Zigzag or overlock the shoulder and side edges of the bodice, the side edges of the skirt${frontSlit ? ' and its centre front edges' : ''}, and the centre back edges of both${finish.sleeve ? ", and the sleeves' underarm seam edges" : ''}, so they will not fray inside.`,
    },
    ...find(top, /^(Sew the (?!elbow )(.*darts?|princess seams|panel seams)|Join the (.*yokes?|midriff band))$/),
    ...find(skirt, /^Sew the .*darts?$/).map((s) => ({ ...s, title: 'Sew the skirt darts' })),
    ...find(skirt, /^Sew the panel seams$/).map((s) => ({ ...s, title: 'Sew the skirt panel seams' })),
    ...find(skirt, /^Sew the centre front$/).map((s) => ({ ...s, title: 'Sew the skirt centre front' })),
    ...find(skirt, /^Sew on the pocket bags$/),
    ...find(skirt, /^Make the (slant|patch) pockets$/),
    {
      title: 'Join the bodice to the skirt',
      text: `${
        dropped
          ? 'The waist seam is dropped to the high hip: the bodice runs on past your waist and the skirt starts lower. Pin the bodice front to the skirt front along this seam, right sides together, matching the centre front and the side edges.'
          : `Pin the bodice front to the skirt front at the waist, right sides together, matching the centre front, the side edges and the darts, so each bodice dart runs on into the skirt dart${panelledSkirt(draft.skirt.pieces) ? ' or panel seam' : ''} below it in one line.`
      } Pin each back half the same way. Sew ${waist} from the edge, press the seams up toward the bodice, and zigzag or overlock the two edges together.`,
    },
    {
      title: 'Put in the zip',
      text: `The ${draft.zipCm} cm invisible zip goes into the centre back edges, the top of its teeth ${curve} below the neck edge, across the waist seam and down to the ZIP ENDS notch on the skirt.${INVISIBLE_ZIP_LAY_WAIST}${SEAM_BELOW_ZIP}${OVER_HEAD(draft)}`,
    },
    {
      title: 'Close the centre back',
      text: `Sew the rest of the centre back seam, from the bottom of the zip ${toHem(slit, 'back')}, ${seam} from the edge. Press the seam open.${slitStop(slit, 'back')}`,
    },
    ...find(top, /^Sew the shoulders$/),
    {
      title: 'Sew the side seams',
      text: pockets
        ? `Pin the front to the back at the sides, right sides together, from the underarm to the hem, matching the waist seams, the hip notches and the pocket bags edge to edge. Sew ${seam} from the edge in one seam, from the underarm down to the top POCKET notch, then pivot and sew round the pocket bags 1 cm from their edge, pivot again at the lower POCKET notch and carry on to the hem. Clip the back seam allowance just above and below the pocket, press the seam open and the bags toward the front, and zigzag or overlock the bag edges together.${slitStop(slit, 'side')} Try the dress on now: this is the easiest moment to take it in or let it out at the sides.`
        : `Pin the front to the back at the sides, right sides together, from the underarm to the hem, matching the waist seams and the hip notches. Sew ${seam} from the edge in one seam and press it open.${slitStop(slit, 'side')} Try the dress on now: this is the easiest moment to take it in or let it out at the sides.`,
    },
    ...finishing,
    ...find(skirt, /^Hem$/),
    { title: 'Finish', text: `Sew a hook and eye at the top of the zip, inside the ${draft.bodice.top ? 'top edge' : 'neckline'}. Give the dress a final press.` },
  ];

  return pullOnDress(wrapDressSteps(shirtDress(gatheredJoin(mirroredGuide(draft.bodice, drapeDressSteps(
    {
      notions: [...top.notions.map((n) => (/invisible zip/.test(n) ? `${draft.zipCm} cm invisible zip` : n)), ...(draft.skirt.ruche ? [rucheNotion(draft.skirt.ruche)] : [])],
      steps: rucheSteps(volumeSteps(steps, draft.skirt, { seam, waist, hem: draft.skirt.pieces[0].allowances.hem ?? 4 }, 'dress'), draft.skirt.ruche, 'dress'),
    },
    top,
    draft,
    { seam, waist, curve, edges, slit, sleeve: !!finish.sleeve },
  )), draft), draft, top, { seam, waist }), draft, { seam, waist }), draft);
}

/** A dress that pulls on over the head (DressDraft.pullOn): no zip, and the bodice back and skirt back each cut on the fold. */
function pullOnDress(g: SewingGuide, draft: DressDraft): SewingGuide {
  if (!draft.pullOn) return g;
  const steps = g.steps.flatMap((st): SewStep[] => {
    switch (st.title) {
      case 'Put in the zip':
      case 'Close the centre back':
      case 'Finish the lining at the zip':
        return [];
      case 'Cut out':
        return [
          {
            ...st,
            text: st.text
              .replace(' Place the skirt front on the fold and the skirt back on both layers.', ' Place the skirt front and the skirt back on the fold.')
              .replace(' The skirt pieces are too wide for folded fabric: cut them from a single layer, turning the pattern over for the second of each so you get pairs.', ' The skirt pieces are too wide for fabric folded selvedge to selvedge: fold just enough of the width to take each one on its fold line.')
              .concat(' The dress goes on over your head, so neither back has a seam or a zip.'),
          },
        ];
      case 'Neaten the edges':
        return [{ ...st, text: st.text.replace(', the side edges of the skirt, and the centre back edges of both', ' and the side edges of the skirt').replace(', and the centre back edges of both', '') }];
      case 'Join the bodice to the skirt':
        return [{ ...st, text: st.text.replace('Pin each back half the same way.', 'Pin the back the same way, matching the centre backs.') }];
      case 'Bind the neckline':
        return [{ ...st, text: boundAllRound(st.text) }];
      case 'Finish':
        return [{ ...st, text: st.text.replace(/Sew a hook and eye at the top of the zip, inside the (neckline|top edge)\. ?/, '') }];
      default:
        return [st];
    }
  });
  // A lined dress's lining is finished at the waist inside, which the zip's lining step used to do.
  const lined = steps.some((st) => st.title === 'Make the lining');
  const hem = steps.findIndex((st) => st.title === 'Hem');
  if (lined && hem >= 0) steps.splice(hem, 0, { title: 'Finish the lining at the waist', text: "Turn the lining's waist edge under and slip-stitch it over the waist seam inside, all the way round." });
  return { ...g, notions: g.notions.filter((n) => !/zip|hook and eye/i.test(n)), steps };
}

/**
 * A sheath or a shift: the bodice's own steps, the block carried on to the hem, with a dress's words,
 * and a sheath's walking slit left open below its notch at the centre back.
 */
/** The zip opens to above the hips on this body, so the dress goes on over the head. */
const OVER_HEAD = (draft: DressDraft) => (draft.overHead ? ' The opening ends above your hips, so this dress goes on over your head with the zip open, not stepped into.' : '');

function noSeamGuide(draft: DressDraft, fabricM: number, bindingM: number, finish: BodiceFinish): SewingGuide {
  const g = bodiceSteps(draft.bodice, { length: 'hip' }, fabricM, bindingM, finish);
  const slit = draft.pieces.find((pc) => /back/i.test(pc.name) && !pc.kind)?.meta.slitCm as number | undefined;
  const dress = (t: string) => t.replace(/\bbodice\b/g, 'dress').replace(/\bBodice\b/g, 'Dress');
  // A lined sheath's lining stops at the slit too, its edges turned under clear of the slit's own.
  const lining = (t: string) => (slit ? t.replace(/below the ZIP ENDS notch,/, 'from the ZIP ENDS notch down to the SLIT ENDS notch,') : t);
  const steps = g.steps.map((st) =>
    st.title === 'Close the centre back' && slit
      ? {
          ...st,
          text: `Sew the rest of the centre back seam, from the bottom of the zip down to the SLIT ENDS notch, ${n1((finish.seams ?? SEAM_WIDTHS.home).seam)} from the edge, and backstitch firmly there. Below it the seam stays open as a ${slit} cm walking slit: press the seam open all the way down, the slit's edges turned under along the seam line, and topstitch round the slit 1 cm from its edges, across the top at the notch.`,
        }
      : { ...st, text: dress(st.title === 'Make the lining' ? lining(st.text) : st.text) + (st.title === 'Put in the zip' ? OVER_HEAD(draft) : '') },
  );
  if (draft.noSeam === 'bias') return biasDressGuide({ ...g, steps }, (finish.seams ?? SEAM_WIDTHS.home).seam, draft.hemOffFloor);
  const r = draft.skirt.ruche;
  return { ...g, notions: r ? [...g.notions, rucheNotion(r)] : g.notions, steps: rucheSteps(steps, r, 'dress') };
}

/**
 * A bias slip dress: a shift's steps with each piece cut whole on the bias, single layer, and no zip or centre back
 * seam. Its neckline and armholes are stayed before anything else, so the bias cannot stretch them (the CLO drapes of
 * Nov 10 2026: an unstayed bias neckline stood away from the body), and it hangs for a day before its hem is
 * levelled and rolled, as the slip skirt does.
 */
function biasDressGuide(g: SewingGuide, seamCm: number, hemOffFloor?: number): SewingGuide {
  const seam = n1(seamCm);
  const steps = g.steps.flatMap((st): SewStep[] => {
    switch (st.title) {
      case 'Put in the zip':
      case 'Close the centre back':
        return [];
      case 'Cut out':
        return [
          {
            ...st,
            text: 'Lay the fabric out flat in a single layer, right side up. The dress front and the dress back are each cut whole, once. Lay each piece with its grain arrow parallel to the selvedge: that puts the piece at 45 degrees across the cloth, on the true bias. Hold the pieces with weights, or pin inside the seam allowances only, and cut without lifting or pulling the cloth. Snip the small notches, and chalk-mark the dart lines and the bust point on both sides of the front.',
          },
          {
            title: 'Stay the neckline and armholes',
            text: 'Do this before you handle the pieces any further: bias edges stretch. Cut narrow stay tape (or strips of the selvedge) to the length of each neckline and armhole measured on the paper pattern, not on the cloth. Sew it to the wrong side just inside the seam line, easing the cloth back to the tape where it has grown.',
          },
        ];
      // The slip is cut in satin and its next steps sew plain seams pressed open, so it no longer offers French seams here
      // (Fit audit's steps check, Nov 27).
      case 'Neaten the edges':
        return [{ ...st, text: 'Zigzag or overlock the shoulder and side edges without stretching them, so they will not fray inside.' }];
      case 'Sew the shoulders':
        return [{ ...st, text: `Pin the front to the back at the shoulders, right sides together: the straps are the same width, front and back. Sew ${seam} from the edge and press the seams open.` }];
      case 'Sew the side seams':
        return [{ ...st, text: `Pin the front to the back at the sides, right sides together, matching the underarms and the hem without stretching either edge. Sew ${seam} from the edge with a narrow zigzag or a short straight stitch, pulling the seam very slightly as it feeds, so the stitching gives with the bias and does not pucker or snap. Press the seams open. Try the dress on now, over your head: this is the easiest moment to take it in or let it out at the sides.` }];
      case 'Hem':
        return [
          {
            ...st,
            text: `Hang the dress up for a day before hemming, on a hanger or a dress form: cut on the bias, it drops as it hangs, unevenly and often by 2 cm or more. The hem allowance has ${n1(SLIP_LEVEL)} spare for this. Try it on with the shoes you will wear and have someone mark the hem with pins measured up from the floor${hemOffFloor !== undefined ? `, ${n1(hemOffFloor)} above it all the way round: that is this dress's length, just above the ankle, however far the cloth has dropped` : ''}. Trim 0.8 cm below the marks. Finish with a fine baby hem, about 3 mm deep, which lies flat on the bias where a deeper hem ripples: stitch round 0.6 cm from the cut edge without stretching it, press the edge up along that stitching and stitch 2 mm from the fold. Trim the spare close to this row with small sharp scissors, turn the edge up once more and stitch over the last row. In a fine silk you can roll it by hand instead.`,
          },
        ];
      // It goes on over the head, so the neckline is a closed ring: its binding has no ends to fold in at a zip.
      case 'Bind the neckline':
        return [{ ...st, text: boundAllRound(st.text) }];
      case 'Finish':
        return [{ ...st, text: 'Give the dress a final press, moving the iron along the grain arrow\'s line, not down the length of the dress, so the bias is not pressed out of shape.' }];
      default:
        return [st];
    }
  });
  const notions = [...g.notions.filter((x) => !/zip|hook and eye/i.test(x)), 'Narrow stay tape, 6 mm wide, for the neckline and armholes'];
  return { ...g, notions, steps };
}

/**
 * A shirt dress: no zip, and the back cut whole on the fold. The bodice's and the skirt's front facings
 * join at the waist into one long facing, the buttonholes run on down the skirt, and the facing is
 * turned at the hem.
 */
function shirtDress(g: SewingGuide, draft: DressDraft, top: SewingGuide, o: { seam: string; waist: string }): SewingGuide {
  const below = draft.skirtButtons;
  const above = draft.bodice.buttons;
  if (!below || !above) return g;
  const count = above.count + below.count;
  const fromTop = (title: string) => top.steps.filter((st) => st.title === title);
  const steps = g.steps.flatMap((st): SewStep[] => {
    switch (st.title) {
      case 'Put in the zip':
      case 'Close the centre back':
      case 'Sew the skirt centre front':
        return [];
      case 'Cut out':
        return [
          {
            ...st,
            text: st.text
              .replace(/The skirt pieces are too wide for folded fabric:[^.]*\./, '')
              .replace(/ Place the skirt front on the fold and the skirt back on both layers\./, '')
              .replace(/(Place the bodice back on the fold, and the bodice front on both layers so you get a pair\.)/, 'Place the bodice back and the skirt back on the fold, and the bodice front and the skirt front on both layers so you get pairs.')
              .replace(/\s+/g, ' ')
              .concat(' Cut the skirt front facings as a pair, from the fabric and again from fusible interfacing.'),
          },
        ];
      case 'Interface the facings':
        return [
          { ...st, text: st.text.replace('Fuse the interfacing to the wrong side of the front facings', 'Fuse the interfacing to the wrong side of the front facings, the skirt front facings') },
          {
            title: 'Join the front facings at the waist',
            text: `Pin each skirt front facing to the foot of its bodice front facing, right sides together, the extension edges level. Sew ${o.waist} from the edge and press the seam open, so each front has one long facing from the neck to the hem.`,
          },
        ];
      case 'Neaten the edges':
        return [{ ...st, text: st.text.replace(', and the centre back edges of both', '').replace('the side edges of the skirt', 'the side edges of the skirt and the inner edges of the skirt front facings') }];
      case 'Join the bodice to the skirt':
        return [{ ...st, text: st.text.replace('matching the centre front,', 'matching the front edges,').replace('Pin each back half the same way.', 'Pin the back the same way, matching the centre backs.') }];
      case 'Attach the front facings':
        return [{ ...st, text: st.text.replace('from the hem to the neck seam line', 'from the hem to the neck seam line, matching the waist seams') }];
      case 'Finish the lining at the front':
        return [{ ...st, text: `${st.text} Turn the lining's waist edge under and slip-stitch it over the waist seam inside.` }];
      case 'Hem':
        return [
          {
            ...st,
            text: `At each front edge, fold the facing back over the dress, right sides together, and sew across it at the hem's depth. Trim, turn the facing back inside and push out the corner. Then hem the rest of the way round: ${st.text.charAt(0).toLowerCase()}${st.text.slice(1)}`,
          },
          ...fromTop('Make the buttonholes').map((b) => ({ ...b, text: b.text.replace(`Work ${above.count} buttonholes`, `Work ${count} buttonholes, ${above.count} on the bodice and ${below.count} on the skirt,`) })),
          ...fromTop('Sew on the buttons'),
        ];
      case 'Finish':
        return [{ ...st, text: 'Give the dress a final press, over a ham at the bust.' }];
      default:
        return [st];
    }
  });
  return {
    notions: g.notions.filter((n) => !/zip/.test(n)).map((n) => n.replace(/^(\d+) buttons/, (_, k: string) => `${Number(k) + below.count} buttons`)),
    steps,
  };
}

/** A gathered dress skirt: its waist gathered before it is joined to the bodice, the gathers taking
 * the place of the darts that would run on through the seam. */
function gatheredJoin(g: SewingGuide, draft: DressDraft): SewingGuide {
  const gathers = draft.skirt.gathers;
  if (!gathers) return g;
  const steps = g.steps.flatMap((st) =>
    st.title === 'Join the bodice to the skirt'
      ? [
          gatherStep(gathers, 'the bodice waist', false),
          {
            ...st,
            text: st.text
              .replace(/the side edges and the darts, so each bodice dart runs on into the skirt dart below it in one line/g, 'the side edges and the halfway notches, then pull up the gathers to fit and spread them evenly')
              .replace(/the side edges and the princess seams to the skirt darts, so each runs on in one line/g, 'the side edges and the halfway notches, then pull up the gathers to fit and spread them evenly')
              .replace(/Sew ([^ ]+ cm) from the edge/, 'Sew $1 from the edge with the gathers on top, so they stay even'),
          },
        ]
      : [st],
  );
  return { ...g, steps };
}

/** Cutting a dress's collar. */
const collarCut = (d: BodiceDraft) =>
  d.collar === 'peter_pan' ? ' Cut four collar pieces (two pairs), and interface two of them.' : isBandCollar(d.collar) ? ' Cut the collar twice on the fold, and interface one.' : d.collar === 'bow' ? ' Cut the two bow strips as a pair, single layer on the true bias.' : d.collar === 'ruffle' ? ' Cut the neck ruffle with its fold end on the fold.' : d.collar === 'cape' ? ' Cut the cape front and backs, one of them on the fold.' : '';

/** The steps for set-in sleeves, after the bodice is closed and its neck finished. */
function sleeveSteps(sl: SleeveDraft, seam: string, curve: string, lined: boolean): SewStep[] {
  // A kimono sleeve is sewn up with the shoulders and side seams: only its hem is left.
  if (sl.cut === 'kimono') return [{ title: 'Hem the sleeves', text: 'Press up 1 cm round each sleeve hem, then 1.5 cm more, and stitch by hand or machine.' }];
  const gatheredHead = sl.gathers?.crown ?? sl.gathers?.head;
  const puff = gatheredHead !== undefined;
  // A lantern's second piece is its bottom, not a band.
  const lantern = sl.pieces.some((pc) => pc.meta.lantern);
  const band = !sl.cuff && !lantern && sl.pieces.length > (sl.cut === 'raglan' ? 2 : 1);
  const cuff = sl.cuff;
  const hemAllowance = sl.pieces[0].allowances.hem ?? 2.5;
  return [
    ...(sl.elbowDart
      ? [
          {
            title: 'Sew the elbow darts',
            text: 'Fold each elbow dart right sides together so its lines meet, stitch from the back edge to the point, run off the fold and knot the threads. Press the dart down toward the wrist.',
          },
        ]
      : []),
    ...(cuff?.kind === 'shirt' ? [placketStep(cuff)] : []),
    ...(lantern
      ? [
          {
            title: 'Join the sleeve tops and bottoms',
            text: `Pin each sleeve top to its sleeve bottom along the lantern seam, right sides together, matching the middle notches and the underarm edges. Both edges curve outward, so pin often and ease them together as you go. Sew ${seam} from the edge, then cut small V notches into the allowances every few centimetres so the seam lies smooth. Press the allowances up toward the top and finish them together. This seam is what makes the sleeve stand out round the arm.`,
          },
        ]
      : []),
    {
      title: 'Sew the sleeve seams',
      // The sleeve's notches are all on its crown, none on the underarm seam (Fit audit's steps check, Nov 27).
      text: `Fold each sleeve right sides together, matching the underarm corners and the hem. Sew the underarm seam ${seam} from the edge${
        sl.vent
          ? `, from the underarm down to the ${cuff ? 'slit' : 'vent'} notch ${sl.vent.lengthCm} cm above the hem, and backstitch there: the seam stays open below it for the ${cuff ? "tie cuff's slit" : 'wrist vent'}. Press it`
          : ' and press it'
      } open over a sleeve board or a rolled towel, so the crease doesn't press through to the top of the sleeve.`,
    },
    cuff
      ? cuffStep(cuff, sl, seam)
      : band
      ? {
          title: 'Attach the sleeve bands',
          text: `Sew two rows of long gathering stitches round each sleeve hem, inside the seam allowance. Join each band's short ends into a ring, ${seam} from the edge${
            // The band closes round the wrist, so a hand has to go through it: worth a try before it is sewn on (Ice
            // Peplum fit audit, Nov 22).
            sl.pieces.some((pc) => pc.meta.overHand) ? `. Before you press it, slip the ring over your closed hand. It should pass easily. If it is tight, cut the band a little longer and join it again. Then press the seam open. Press the ring in half along its fold line, and press one long edge under ${seam}` : `, and press the seam open. Press the ring in half along its fold line, and press one long edge under ${seam}`
          }. Pin the unpressed edge of the band to the sleeve hem, right sides together, with its seam at the underarm and its notch at the middle of the sleeve, pull up the gathers to fit (the ${Math.round((sl.gathers!.hem + sl.hemCm) * 10) / 10} cm sleeve hem is drawn up to the ${sl.hemCm} cm band), and sew ${seam} from the edge. Fold the band to the inside along its pressed fold, so the pressed-under edge just covers the seam, and stitch it down over the seam.`,
        }
      : sl.pieces[0].meta.flutter || sl.pieces[0].meta.flared
        ? {
            title: sl.pieces[0].meta.flutter ? 'Hem the flutters' : 'Hem the sleeves',
            // A bell's or trumpet's long flared hem runs partly on the bias and drops once it hangs.
            text: (sl.pieces[0].meta.flared ? 'Hang each sleeve up by its crown overnight before you hem it: the flared hem runs partly on the bias and drops a little. Trim it level if it has. ' : '') + 'The hem is curved and flared, so it takes a narrow hem only. Staystitch 0.5 cm from the edge, press up along that line, then fold the raw edge in to meet the crease and press again, easing it round the curve. Stitch close to the inner fold. In a fine fabric a rolled hem on an overlocker is lovely here. It is far easier now than once the sleeves are in.',
          }
        : {
          title: 'Hem the sleeves',
          text: `${
            sl.vent
              ? `Finish the vent first: press the open seam allowances below the notch to the wrong side along the seam line, turn their raw edges under and stitch them down close to the fold, with a bar tack or a few stitches across the top of the vent so it doesn't tear. Then press up 1 cm`
              : 'Press up 1 cm'
          }, then ${Math.round((hemAllowance - 1) * 10) / 10} cm more, and stitch by hand or machine${sl.vent ? ', mitring the hem at the vent corners' : ''}. It is far easier now than once the sleeves are in.`,
        },
    puff
      ? {
          title: 'Gather the sleeve heads',
          text: `Sew two rows of long gathering stitches across each crown between the front and back notches, one just inside the seam line and one 0.5 cm further out. Leave long thread ends. The crown is ${gatheredHead} cm longer than the armhole: that is the ${sl.gathers?.head !== undefined ? 'soft fullness at the head' : sl.pieces.some((pc) => pc.meta.gigot) ? "gigot's standing head. Gather it so most of the fullness sits over the top of the shoulder, between the notches" : 'puff'}.`,
        }
      : {
          title: 'Ease the sleeve heads',
          text: `Sew two rows of long machine stitches round each crown between the front and back notches, one just inside the seam line and one 0.5 cm further out. The crown is longer than the armhole by its ease, ${sl.crownEase.front} cm at the front and ${sl.crownEase.back} cm at the back: draw the threads up just enough to cup it to the armhole's shape, with no gathers or tucks. Steam it over a ham and let it cool.`,
        },
    {
      title: 'Set in the sleeves',
      text: `Turn the bodice inside out and the sleeve right side out, and slip the sleeve into its armhole, right sides together. Match the underarm seam to the side seam, the top notch to the shoulder seam, the single notch to the front and the double notches to the back. Pin there first, then ${puff ? 'pull up the gathers to fit and spread them evenly over the top of the shoulder' : 'spread the ease evenly between the notches'}. Sew with the sleeve on top, ${curve} from the edge, all the way round, easing as you go so no tucks form.`,
    },
    {
      title: 'Finish the armhole seams',
      text: lined
        ? `Trim the armhole seam to 0.7 cm through all the layers. Bind it with bias binding, folded over the raw edges and stitched through, so the lining and the bodice are covered together. Let the seam turn toward the sleeve.`
        : `Trim the armhole seam to 0.7 cm under the arm, where it has to curve, and zigzag or overlock the two edges together all the way round. Let the seam turn toward the sleeve, pressing only the edge of the crown so the sleeve keeps its round head.`,
    },
  ];
}
