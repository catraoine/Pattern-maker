// Server side only: reads a fit tester's photos of their sewn toile on (front, side and back) and flags what a pattern
// cutter would look at first: the hem, drag lines, seams sitting off, cloth standing away or gaping, closures pulling,
// and too much or too little cloth (the list agreed with Fit: Launch pieces fit audit, Dec 25). It never changes a
// pattern and never answers a tester: the flags only put the photos in order, so Fit reads the ones with the most to
// see first (Cat picked this for round 2, Dec 25). Imported by the Netlify function, never by the app.
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { askFor, checkPhoto, spendLimitReached, type AnalyzeInput } from './analyze';
import { IMAGE_TYPES, type PhotoError } from './types';

/** Fit flag readings a day: round 2 is 15 testers sending front, side and back once or twice, read as one set each, so
 *  30 covers the whole round in a day (and stays under the 30 code checks a day the code check allows). The bill stays
 *  bounded at 30 sets a day. */
export const FIT_FLAG_CAPS = { visitor: 30, all: 30 };

const confidence = z.enum(['low', 'medium', 'high']);
/** "slight" is worth a look; "clear" is a fault a pattern cutter would fix. */
const strength = z.enum(['slight', 'clear']);
const view = z.enum(['front', 'side', 'back']);

const DRAG_AREAS = ['bust', 'armhole', 'upper_back', 'shoulder', 'waist', 'hip_seat', 'crotch_front', 'crotch_back', 'thigh', 'sleeve'] as const;
const GAPE_AREAS = ['neckline', 'armhole', 'back_neck', 'front_opening', 'back_waist', 'side_seam'] as const;
const CLOTH_AREAS = ['back_waist', 'front_waist', 'sleeve_head', 'bust', 'stomach', 'seat', 'hem', 'leg', 'sleeve'] as const;
const SEAMS = ['side_seam', 'shoulder_seam', 'waist_seam', 'waistband'] as const;
const STAND_AREAS = ['front_armhole', 'neck_ruffle', 'hem', 'dart_end', 'collar', 'peplum'] as const;

// The flag lists have no fallback: one item that doesn't fit would empty its whole list and drop a real flag, so the
// answer is sent back for askFor's second try instead, which mends that item.
export const FitFlags = z.object({
  photos: z.object({
    views: z.array(view),
    worn: z.boolean(),
    hemInFrame: z.boolean(),
    sideSeamsInFrame: z.boolean(),
    pose: z.enum(['square', 'arm_raised', 'twisted', 'leaning']),
    note: z.string().catch(''),
  }),
  hem: z.object({
    level: z.boolean(),
    higherAt: z.enum(['none', 'front', 'back', 'left', 'right']),
    flutes: z.boolean(),
    strength: z.enum(['none', 'slight', 'clear']),
    confidence,
  }),
  drags: z.array(z.object({ area: z.enum(DRAG_AREAS), kind: z.enum(['diagonal', 'horizontal']), pointsTo: z.string(), view, strength, confidence })),
  seams: z.array(z.object({ seam: z.enum(SEAMS), sits: z.string(), view, strength, confidence })),
  standsAway: z.array(z.object({ area: z.enum(STAND_AREAS), view, strength, confidence })),
  gaping: z.array(z.object({ area: z.enum(GAPE_AREAS), view, strength, confidence })),
  closure: z.array(z.object({ kind: z.enum(['buttons', 'fly', 'zip', 'wrap', 'pleats']), what: z.enum(['pulls_open', 'ripples']), view, strength, confidence })),
  tooMuch: z.array(z.object({ area: z.enum(CLOTH_AREAS), kind: z.enum(['length', 'width']), view, strength, confidence })),
  tooLittle: z.array(z.object({ area: z.enum(CLOTH_AREAS), what: z.enum(['strain', 'seam_pulled_flat', 'riding_up']), view, strength, confidence })),
  summary: z.string().catch(''),
});
export type FitFlagsReading = z.infer<typeof FitFlags>;

type FitFlagsResponse = { ok: true; flags: FitFlagsReading; score: number } | { ok: false; error: PhotoError };

const SYSTEM = `You help a pattern cutter check the fit of a sewing pattern. A fit tester has sewn a toile (a test version, often in calico or an old sheet) from the pattern and photographed themselves wearing it, usually from the front, the side and the back. Flag what a pattern cutter would look at first, so the photos with the most to see are read first. You are not judging the person's body, the fabric, the sewing or the photo's quality: only how the garment hangs on them.

Look at each photo in turn and only flag what you can see. A flag you are unsure of is "low" confidence, never left out and never made up. Wrinkles from the way someone stands (a bent knee, an arm raised, a hand on the hip, a twist toward the camera) or from creased, unpressed cloth are not fit faults: leave them out, or give them "low" confidence and say so in summary.

- photos: views, which views the photos show ("front", "side", "back"); worn, true when the toile is worn on a person; hemInFrame, true when the whole hem shows in at least one photo; sideSeamsInFrame, true when both side seams show between the photos; pose, how they stand: "square" (arms down, facing the camera), "arm_raised", "twisted" (hips or shoulders turned) or "leaning"; note, anything else that makes the photos hard to read (dark, a mirror at an angle, a jacket over it), or empty. A raised arm, a turned hip or a lean fakes a hem rise and drag lines: when pose isn't "square", give the flags it could cause "low" confidence.
- hem: level, true when the hem runs parallel to the floor all round. Otherwise higherAt says where it rises: "front" (it hitches up at the centre front, often over a fuller bust or tummy), "back" (it rises at the back, often over a fuller seat), "left" or "right" (the wearer's own left or right). flutes, true when the last few cm of the hem ripple or kick out. strength covers both. Judge the level against the floor, from the side view when there is one. A hem that is meant to be uneven (a high-low or wrap hem) is level when it follows its design. strength "none" when level and not fluting.
- drags: folds that pull across the garment because it is too tight or too short somewhere. area, where the fold is: "bust", "armhole", "upper_back", "shoulder", "waist", "hip_seat", "crotch_front", "crotch_back", "thigh" or "sleeve". kind, "diagonal" or "horizontal" (straining across). pointsTo, where the fold points, which names the cause, in one or two words: "bust", "underarm", "seat", "crotch", "shoulder", "stomach" or "hip". view, the photo it shows best in. At most six, the clearest first.
- seams: a seam that sits in the wrong place on the body. seam: "side_seam" (should hang plumb from the underarm to the hem: say if it swings forward, swings back or snakes), "shoulder_seam" (should sit on top of the shoulder and end at the shoulder point: say if it sits forward or back, or ends past or short of the point), "waist_seam" (a waist or peplum seam: say if it tilts, and roughly how far above or below the natural waist it sits) or "waistband" (trousers or a skirt: say if it dips at the front or the back). sits, a few plain words, such as "swings forward at the hem" or "about 3 cm below the waist". Only flag a seam that is off. At most four.
- standsAway: cloth standing off the body without a fold or an opening: "front_armhole" (standing off over the bust), "neck_ruffle", "hem" (kicking out), "dart_end" (a peak at the end of a dart), "collar" or "peplum". At most four.
- gaping: an edge at an opening that stands away from the body when it should lie flat: "neckline", "armhole", "back_neck", "front_opening" (a wrap or a front edge falling open), "back_waist" (a waistband standing off at the back) or "side_seam". At most four.
- closure: a fastening under strain: kind "buttons", "fly", "zip", "wrap" or "pleats" (pleats pulled open), and what: "pulls_open" (gaping between buttons, a fly or pleats spreading) or "ripples" (a zip waving). At most three.
- tooMuch: cloth with nowhere to go. area: "back_waist", "front_waist", "sleeve_head", "bust", "stomach", "seat", "hem", "leg" or "sleeve"; kind: "length" (folds pooling across the body, such as at the back waist of a sway back, or a hem breaking on the shoe; a front crotch hanging low is too much length at "stomach") or "width" (vertical folds hanging loose). At most four.
- tooLittle: cloth that is too tight without a clear drag line: the same areas, and what: "strain" (cloth stretched tight), "seam_pulled_flat" (a seam or dart pulled flat or showing its stitches), or "riding_up" (the garment climbing up the body, such as a hem riding up at the front). At most four.
- strength: "slight" when a pattern cutter would note it, "clear" when it plainly needs fixing.
- summary: one plain sentence for the pattern cutter naming the most important flag, or "Hangs cleanly" when there is nothing to flag.`;

/** How much a set of photos has to look at, so they can be read most first: a clear fault counts 2, a slight one 1. */
export function flagScore(f: FitFlagsReading): number {
  const w = (s: 'none' | 'slight' | 'clear', c: 'low' | 'medium' | 'high') => (c === 'low' || s === 'none' ? 0 : s === 'clear' ? 2 : 1);
  const hem = f.hem.level && !f.hem.flutes ? 0 : w(f.hem.strength, f.hem.confidence);
  return hem + [...f.drags, ...f.seams, ...f.standsAway, ...f.gaping, ...f.closure, ...f.tooMuch, ...f.tooLittle].reduce((n, x) => n + w(x.strength, x.confidence), 0);
}

/** What the toile is, from the request, in plain words for the reader: "shift dress". Anything else is left out. */
const pieceName = (g: unknown) => (typeof g === 'string' && /^[a-z][a-z ]{1,29}$/.test(g) ? g : null);

/** Read a tester's fit photos: the first in `image`, the other views in `closeups` (up to two), all in one reading. */
export async function readFitPhotos(input: AnalyzeInput, client: Anthropic | null): Promise<FitFlagsResponse> {
  if (!client) return { ok: false, error: 'not_configured' };
  const bad = checkPhoto(input);
  if (bad) return { ok: false, error: bad };
  const piece = pieceName(input.garment);
  const all = [{ image: input.image, mediaType: input.mediaType }, ...(input.closeups ?? [])];
  try {
    const flags = await askFor(client, FitFlags, {
      label: 'fit flags',
      // Telling a fit fold from a standing crease needs a careful look, so like the front reading it thinks a little longer.
      effort: 'medium',
      // The flags are a short list; the ceiling bounds what one reading can ever cost.
      max_tokens: 6000,
      system: SYSTEM,
      content: [
        ...all.flatMap((p, i) => [
          { type: 'text' as const, text: `Photo ${i + 1}:` },
          { type: 'image' as const, source: { type: 'base64' as const, media_type: p.mediaType as (typeof IMAGE_TYPES)[number], data: p.image } },
        ]),
        { type: 'text', text: `${piece ? `The toile is a ${piece}. ` : ''}Flag how it fits in these photos.` },
      ],
    });
    if (flags === 'refused') return { ok: false, error: 'declined' };
    return flags ? { ok: true, flags, score: flagScore(flags) } : { ok: false, error: 'failed' };
  } catch (e) {
    if (spendLimitReached(e)) return { ok: false, error: 'busy' };
    if (e instanceof Anthropic.BadRequestError) {
      console.error('refused as a bad request', e.message);
      return { ok: false, error: 'bad_image' };
    }
    console.error('readFitPhotos failed', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return { ok: false, error: 'failed' };
  }
}
