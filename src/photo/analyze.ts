// Server side only: asks Claude which garment a photo shows and which of its style options. Imported by the Netlify function,
// never by the app, so the API key and SDK stay off the phone.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { wishKey } from './wish';
import { BackReading, BackResponse, CheckResponse, IMAGE_TYPES, MAX_CLOSEUPS, MAX_IMAGE_BYTES, PhotoError, PhotoReading, PhotoResponse, READ_COLOURS } from './types';

const confidence = z.enum(['low', 'medium', 'high']);

const fit = z.object({ value: z.enum(['fitted', 'regular', 'relaxed']), confidence });
export const piece = z.enum(['skirt', 'dress', 'top', 'tee', 'trousers', 'jacket', 'coat']);

const Top = z.object({
  fit,
  neckline: z.enum(['crew', 'scoop', 'v', 'square', 'boat', 'one_shoulder', 'cowl', 'strapless', 'sweetheart', 'cami', 'halter']),
  sleeve: z.enum(['none', 'short', 'elbow', 'three_quarter', 'long']),
  sleeveShape: z.enum(['fitted', 'straight', 'puff', 'bishop', 'cap', 'flutter', 'bell', 'trumpet', 'lantern', 'gigot']),
  length: z.enum(['cropped', 'waist', 'high_hip', 'hip', 'tunic']),
  seams: z.enum(['darts', 'princess', 'none']),
  opening: z.enum(['back', 'front_buttons', 'wrap']),
  collar: z.enum(['none', 'peter_pan', 'mandarin', 'mock', 'funnel', 'shirt', 'polo', 'bow', 'ruffle', 'cape']),
  // The newer details fall back to the plain choice when an answer leaves them out or names something else, so one
  // stray field never costs the whole reading (2 of 25 photos failed that way on Nov 14).
  sleeveCut: z.enum(['set_in', 'drop', 'raglan', 'kimono']).catch('set_in'),
  cuff: z.enum(['none', 'shirt', 'oversized', 'elastic', 'tie', 'ruffle']).catch('none'),
  dressCut: z.enum(['seam', 'sheath', 'shift', 'bias']).catch('seam'),
  peplum: z.enum(['none', 'flared', 'gathered']),
  boned: z.boolean(),
  knit: z.boolean(),
  waistSeam: z.boolean(),
  waistSeamAt: z.enum(['none', 'empire', 'raised', 'natural', 'dropped', 'low']),
  belt: z.enum(['none', 'sash', 'loops', 'ties']),
});

/** The top's choices added on Nov 12, which a reading from before doesn't have. */
const TopKept = Top.partial({ sleeveCut: true, cuff: true, dressCut: true });

const Fabric = z.object({
  type: z.enum(['plain', 'denim', 'leather', 'velvet', 'corduroy', 'sheer', 'satin', 'lace', 'sequins', 'knit', 'fleece', 'chiffon', 'crepe', 'gauze']),
  colour: z.enum(READ_COLOURS),
  print: z.enum(['none', 'checks', 'stripes', 'floral', 'animal', 'abstract', 'border']),
  sheer: z.boolean(),
});

const Trousers = z.object({
  fit,
  leg: z.enum(['straight', 'wide', 'tapered', 'culotte', 'flare', 'bootcut', 'barrel']),
  length: z.enum(['shorts', 'knee', 'capri', 'cropped', 'ankle', 'full']),
  elasticWaist: z.boolean(),
  opening: z.enum(['fly', 'side_zip']),
  pockets: z.enum(['none', 'inseam', 'slant']),
});

const Outer = z.object({
  fit,
  length: z.enum(['cropped', 'hip', 'long', 'thigh', 'knee', 'midi']),
  front: z.enum(['single', 'double', 'zip']),
  collar: z.enum(['notched', 'peak', 'shawl', 'stand', 'funnel', 'collarless', 'hood']),
  lapel: z.enum(['classic', 'wide', 'plunge']).catch('classic'),
  pockets: z.enum(['none', 'patch', 'welt', 'flap']),
  chestPocket: z.boolean().catch(false),
  shaping: z.enum(['darts', 'princess', 'boxy']),
  pads: z.enum(['none', 'soft', 'structured']),
  flare: z.enum(['straight', 'a_line']),
  sleeve: z.enum(['set_in', 'raglan', 'none']).optional(),
  trim: z.enum(['none', 'rib']).optional(),
  buttonStyle: z.enum(['none', 'flat', 'domed', 'shank', 'covered', 'snap', 'toggle']).catch('none'),
  buttonholes: z.enum(['none', 'horizontal', 'vertical']).catch('none'),
  edging: z.enum(['none', 'contrast']).catch('none'),
});

/** The pieces added on Nov 7, which a reading from before doesn't have. */
const OuterKept = Outer.partial({ lapel: true, chestPocket: true, buttonStyle: true, buttonholes: true, edging: true });

/**
 * The sizes a reading measures. Claude lists only the ones it can see, as name and value pairs: a field per size that
 * could be null made the schema too complex for the API (it allows only 16 values that can be one of two types), and
 * every front reading was refused from Nov 7 until this was changed.
 */
const MEASURES = [
  'neckDepthCm',
  'sleeveEndsAt',
  'topHemAt',
  'trouserHemAt',
  'outerHemAt',
  'breakCm',
  'buttons',
  'buttonGapCm',
  'shoulderOutCm',
  'bustRoom',
  'outerHemFullness',
  'kneeRoom',
  'legHemRoom',
  'yokeAtCm',
  'buttonSizeCm',
  'collarPointCm',
  'lapelWidthCm',
  'notchCm',
] as const;

/** The reading as Claude writes it. The app gets it from toReading, with every size it didn't list as null. */
export const Reading = z.object({
  garment: z.enum(['skirt', 'dress', 'top', 'tee', 'trousers', 'jacket', 'coat', 'other', 'none']),
  pieces: z.array(z.object({ garment: piece, x: z.number(), y: z.number() })),
  silhouette: z.object({ value: z.enum(['pencil', 'straight', 'a_line', 'trumpet', 'half_circle', 'circle', 'gathered', 'slip']), confidence }),
  length: z.object({ value: z.enum(['mini', 'above_knee', 'knee', 'midi', 'maxi']), confidence }),
  fit,
  shape: z.object({ hemAt: z.number(), hemFullness: z.number(), flareAt: z.number().nullable(), confidence }),
  extras: z.object({
    volume: z.enum(['none', 'knife', 'box', 'inverted', 'godets', 'hem_flounce', 'tiers', 'ruffle', 'balloon', 'ruched']),
    asymHem: z.enum(['none', 'high_low', 'diagonal']),
    pockets: z.boolean(),
    elasticWaist: z.boolean(),
    slit: z.enum(['none', 'front', 'side', 'back']),
    wrap: z.boolean().catch(false),
  }),
  top: Top.nullable(),
  trousers: Trousers.nullable(),
  outer: Outer.nullable(),
  fabric: Fabric.nullable(),
  worn: z.boolean(),
  // A size the reading doesn't know, or one without a number, is dropped by toReading rather than failing the reading.
  measures: z.array(z.object({ name: z.string().describe(`One of: ${MEASURES.join(', ')}`), value: z.number().nullable() })).catch([]),
  unsure: z.object({ group: z.enum(['silhouette', 'length', 'neckline', 'sleeve', 'leg']), other: z.string() }).nullable().catch(null),
  missing: z.array(z.string()).catch([]),
  details: z.string().catch(''),
});

export const SYSTEM = `You help home sewists turn a photo of a garment into a sewing pattern. The garment may be worn, on a hanger, or laid flat, and in any size: the app drafts it to the sewist's own measurements, so your job is only to read the style. The app drafts skirts, dresses (a bodice joined to a skirt at the waist, with a back zip), woven tops, knit T-shirts, trousers, jackets and coats.

- garment: the main item in the photo: "skirt", "dress", "top" (a woven top or blouse), "tee" (a T-shirt or other knit jersey top), "trousers" (including shorts and culottes), "jacket", "coat", "other" (clothing the app doesn't draft, such as a jumpsuit, knitwear or a bag) or "none" if there is no clothing. A jacket ends at or above the upper thigh; a coat is longer. Culottes and wide shorts can look like a skirt: when the cloth divides into two legs (a crotch seam, an inner leg, a split showing between them), it is "trousers". A garment that carries on above the waist to the shoulders or neck is a "dress", however it is draped or tied, even when the photo shows mostly the skirt part. A one-piece garment from the shoulders to the thighs or lower, worn or hung up with nothing under it, is a "dress" (a mini dress), not a long top: a top ends at the hip or the upper thigh and is worn over trousers or a skirt. A coat-like piece (a trench, a belted or double-breasted coat dress) cut to dress length, closed and belted, worn on its own with bare legs below its hem and nothing showing under it at the neck, is a "dress" too: read its collar and front in top and name the lapels, belt or storm flap under missing. It is a "jacket" or "coat" only when it is worn open, or over other clothes that show.
- pieces: every separate garment the app drafts that is clearly shown, the main one first, each with x and y, the middle of that garment as fractions of the photo's width and height (0 to 1 from the top left). A dress is one piece. A top tucked into a skirt is two pieces. Leave out partly hidden layers and accessories.

The skirt fields (silhouette, length, fit, shape, extras) describe the skirt, or the skirt part of a dress. Always fill them in: if the photo has no skirt, give your best skirt reading of whatever is below the waist, with low confidence.

Pick the closest option in each group:
- silhouette:
  - "pencil" narrows toward the hem.
  - "straight" hangs straight down from the hip.
  - "a_line" widens gently and evenly from the hip to the hem, keeping a clean outline without deep folds.
  - "trumpet" stays close to the body through the hips and thighs, then flares out lower down, usually from around the knee (also called mermaid, fishtail, godet or Edwardian walking skirt).
  - "half_circle" is smooth at the waist and falls into soft folds, noticeably fuller than an A-line; laid flat it makes a half circle (skater skirts are often half circles).
  - "circle" is very full, with deep folds all round the hem; laid flat it makes a whole circle (1950s circle skirts, ra-ra skirts). A skirt that is full because it is gathered or pleated into the waist, rather than smooth at the waist, is not a circle skirt: use "gathered" for gathers (or the pleat in extras.volume).
  - "gathered" is a straight, full piece of cloth gathered into the waist, so it puffs out from the waist in many soft folds (a dirndl, a peasant or tiered maxi, the skirt of most smocked or prairie dresses).
  - "slip" is cut on the bias: fluid, close over the hips and falling in soft, swaying ripples at the hem, usually in satin or silky cloth (a slip skirt, the skirt of a slip dress).
- length, where the hem falls on the wearer: "mini" (mid-thigh), "above_knee", "knee", "midi" (mid-calf), "maxi" (near the ankle). For a skirt laid flat or on a hanger, estimate from its proportions and use low confidence.
- fit, how much room there is round the hips: "fitted" only when the fabric clearly lies close across the hips and seat, like a pencil skirt or a lace gown that hugs the body to the knee; "regular" (some room) when the skirt holds its own shape away from the hips, as an A-line, a pleated or a structured skirt does; "relaxed" when it hangs loose and easy, with soft folds falling from the hips rather than a shaped outline: most draped, wrap, jersey, gauze, chiffon or shirt dresses, and any dress that skims the body without being shaped to it. A snug waistband alone does not make a skirt fitted. When unsure between "regular" and "relaxed", look at the cloth at the hips: soft folds or drape mean "relaxed".
- shape: the exact proportions, so the pattern can match the photo rather than a standard shape. Measure them against the wearer's body, not the photo frame:
  - hemAt: where the hem falls, as a fraction of the distance from the natural waist (0) down to the floor (1). On a typical body the hip line is about 0.2, mid-thigh 0.38, just above the knee 0.5, the knee 0.56, mid-calf 0.76 and the ankle 0.93. For a skirt that sits below the natural waist, still measure from the natural waist.
  - hemFullness: the hem's circumference divided by the circumference round the hips. Judge it from how far the hem stands out from the hips and how deep and many the folds are. A pencil skirt is about 0.85 to 0.95, a straight skirt 1, an A-line 1.2 to 1.8, a half circle skirt about 2.5 to 3.5 and a full circle skirt 4 to 6 (more for a long one). Use any number in between that fits what you see.
  - flareAt: for a trumpet skirt, where the flare starts, as a fraction of waist to floor like hemAt (around the knee is 0.5 to 0.56). null for every other silhouette.

- extras, details of the skirt the app can draft (use "none" or false when the skirt has none):
  - volume (look along the whole skirt, top to hem, for seams running across it before choosing "none"): "knife" pleats (all folded one way), "box" pleats, "inverted" pleats (folds meeting at a centre), "godets" (triangular panels set into the hem), "hem_flounce" (one flared band at the hem that falls in waves, with no gathers along the seam that joins it; on a sheer or lace dress it is often a deep frill: if you can't see gathers at its top seam, choose "hem_flounce"), "ruffle" (one straight band gathered onto the hem, frilly and full), "tiers" (two or more bands stacked down the skirt, each joined by a seam across it and fuller than the one above, even when the gathers are soft or the cloth is satin), "balloon" (the hem puffs out and turns under, like a bubble) or "ruched" (the side seams gathered up so soft folds run in from the sides, on a straight or fitted skirt). Gathers into the waist are not any of these: use "none" and mention them in details.
  - asymHem: "high_low" (shorter at the front than the back, often with the back trailing on the floor or the front cut up to show the legs or shoes) or "diagonal" (one side longer than the other). Follow the hem's line across: if it dips or curves down toward the back, it is "high_low".
  - pockets: true when there are pockets in the side seams.
  - elasticWaist: true for a pull-on, gathered elastic waist.
  - slit: an open slit up from the hem: "front" (at the centre front), "side" (up a side seam) or "back" (at the centre back, when it shows), otherwise "none".
  - wrap: for a skirt, true when one front crosses over the other to a free edge and ties or fastens at the waist (a wrap or sarong skirt). The crossing edge that runs down to the hem is not an uneven hem. false otherwise, and false for a dress.

top: fill this in for a top, a T-shirt, the bodice of a dress, or a top worn under an open jacket; otherwise null.
- fit: how close it sits round the bust and waist: "fitted" when shaped close to the body, "regular" with some ease but still following the body, "relaxed" when it is loose or blousy and not shaped in at the waist (a shirt dress worn loose, a draped or cowled bodice, a column that skims the body). A dress's bodice and skirt usually share the same fit.
- neckline: "crew" (round, close to the neck), "scoop" (lower round), "v", "square", "boat" (wide and shallow, shoulder to shoulder), "one_shoulder", "cowl" (draped folds at the front), "strapless" (straight across), "sweetheart" (strapless with two curves over the bust), "cami" (thin straps), "halter" (rises to the neck and ties or fastens behind it, shoulders bare).
- sleeve: "none", "short", "elbow", "three_quarter" or "long". sleeveShape: "fitted" (narrow, close to the arm), "straight", "puff" (gathered at the shoulder and the band), "bishop" (long, full, gathered back in to a cuff or band at the wrist), "cap" (a tiny sleeve just covering the shoulder, short only), "flutter" (short, flared and rippling at the hem, short only), "bell" (widening evenly from the shoulder or upper arm to a wide, loose hem, elbow length or longer), "trumpet" (close to the elbow, then flaring out wide below it, three-quarter or long), "lantern" (full, puffing out round a seam halfway down the arm and narrowing to the wrist, three-quarter or long) or "gigot" (wide and gathered at the shoulder, close from the elbow down, three-quarter or long). A long sleeve that flares into a wide cuff at the wrist is "trumpet", not "fitted". A full sleeve that hangs open and wide at the wrist, with no cuff drawing it back in, is "bell", not "bishop". Use "straight" when there are no sleeves.
- length: where its hem falls: "cropped" (above the waist), "waist", "high_hip", "hip" or "tunic" (to the upper thigh). For a dress, use "waist".
- seams: "princess" when long shaping seams run down the front over the bust, "darts" when it is shaped with darts or is close-fitting without visible seams, "none" for a loose, unshaped top.
- opening: "front_buttons" when it buttons down the front, "wrap" when one front crosses over the other and ties or fastens at the side (a wrap top or wrap dress), otherwise "back".
- collar: "none", "peter_pan" (flat and rounded), "mandarin" (a short stand-up band), "mock" (a soft band standing up the neck, as on a mock neck), "funnel" (a tall band flaring up from the neck), "shirt" (a stand with a turned-down collar), "polo" (a knit-look collar over a short buttoned placket), "bow" (a pussy bow: ties at the neck tied in a bow), "ruffle" (a ruffle standing round the neck), or "cape" (a short cape or capelet sewn in at the neck, over the shoulders).
- sleeveCut: how the sleeve joins the body: "set_in" (a seam round the arm at the shoulder point), "drop" (the shoulder seam falls down the upper arm), "raglan" (a seam from the neck to the underarm), "kimono" (the sleeve cut in one with the body, no armhole seam). "set_in" with no sleeves.
- cuff: what finishes the sleeve's hem: "shirt" (a buttoned cuff), "oversized" (a deep, wide cuff), "elastic" (gathered on elastic), "tie" (ties at the wrist), "ruffle" (a ruffle), or "none" (a plain hem, or no sleeves).
- dressCut: for a dress, how it is cut: "seam" (a bodice joined to a skirt by a seam round the body, at any height), "sheath" (cut in one from shoulder to hem, shaped close to the waist with darts or seams), "shift" (cut in one and hanging straight from the bust, not shaped in at the waist), "bias" (a slip dress cut on the bias, fluid and close, usually on thin straps). Use "seam" for anything that isn't a dress.
- peplum: a short flared or gathered frill below the waist: "none", "flared" or "gathered". A top shaped close to the waist that then flares or kicks out below it is a peplum, even when the flare runs on to the hip or upper thigh, or the shop calls it a tunic: "flared" when it is smooth, "gathered" when it is gathered in at the waist seam. Only a top that hangs straight or eases out evenly from the bust, with no shaping in at the waist, is a plain "tunic" length. When such a top flares out wide from the bust to a full hem (a trapeze or swing top), keep peplum "none" and name "swing body flaring from the bust" under missing, so the flare is not lost.
- boned: true for a corset-like bodice with visible boning or a rigid, close-fitted shape.
- knit: true when the fabric is a stretchy jersey or knit (a T-shirt), false for a woven fabric (a blouse, a shirt, a dress bodice in cotton or silk).
- waistSeam: for a dress, true when a seam joins bodice and skirt at the natural waist, as on most wrap dresses. false for a shift or empire-line dress, and for anything that isn't a dress.
- waistSeamAt: for a dress, where the seam between bodice and skirt sits: "empire" (just under the bust, including a seam that runs under the bust cups of a halter or bustier, and a band or midriff band right under the bust even when a second seam sits lower at the waist: give the highest seam), "raised" (between the bust and the waist), "natural" (at the waist), "dropped" (at the high hip), "low" (near the hip), or "none" for a dress cut in one piece from shoulder to hem (a sheath, a shift, a slip). Use "natural" for anything that isn't a dress. Never guess a seam that you can't see: look for a seam line across the body, or a print, fabric or grain that changes in a straight line at that height (that change is a seam, even under a jacket or belt). A print running unbroken from the shoulders to the hem means no seam, so "none". waistSeam, waistSeamAt and dressCut must agree: a dress with no seam has waistSeam false, waistSeamAt "none" and dressCut "shift", "sheath" or "bias". A wrap dress almost always has a seam under its tie, where the wrapped bodice meets the skirt, even when the tie hides it: say "none" for a wrap only when the fronts plainly run on unbroken from the shoulder to the hem.
- belt: what is at the waist: "sash" (any tie of cloth at the waist, including the tie of a wrap dress and a tie knotted at the side or front, and a tie belt in the same fabric), "loops" (belt loops, with or without a belt in them), "ties" (only thin string ties, narrower than a finger), or "none".

fabric: fill this in for the main garment whenever there is one; null only when garment is "none".
- type: what the cloth is: "denim", "leather" (including faux leather), "velvet", "corduroy", "sheer" (organza, mesh, tulle), "satin" (a shine), "lace", "sequins", "knit" (jersey, rib, sweatshirting), "fleece" (fleece, boucle, shearling, teddy), "chiffon" (a sheer, floaty woven), "crepe" (a matte, pebbled surface), "gauze" (a crinkled open cotton), or "plain" for any other woven cotton, linen, wool or silk.
- colour: the garment's main colour, the nearest of: ${READ_COLOURS.slice(0, -1).map((c) => `"${c}"`).join(', ')}, or "other" when none is close (a bright pink, a green that isn't olive or emerald). For a print, the ground colour.
- print: "checks" (gingham, plaid, tartan, windowpane), "stripes", "floral", "animal" (leopard, zebra, snake), "abstract" (a marble, a paint, geometric shapes, a toile or any other pattern), "border" (a print that runs along the hem only), or "none" for plain cloth or a texture.
- sheer: true when the cloth is see-through or partly so (a chiffon skirt showing the legs, a mesh panel), false otherwise.

trousers: fill this in for trousers, shorts or culottes; otherwise null.
- fit: "fitted" only when close through the hip and thigh; "regular" when it sits closely at the hip and seat, even if the leg below is wide (most jeans and wide-leg trousers); "relaxed" only when loose and baggy through the hip and seat as well.
- leg: "straight", "wide" (widening toward the hem from the hip), "tapered" (narrowing toward the ankle), "flare" (close to the knee, then widening out to the hem), "bootcut" (close to the knee, then widening a little to the hem), "barrel" (curving out round the knee, its widest, and back in to a narrow ankle) or "culotte" (wide and cut off below the knee). A barrel is cut curved: a leg that is gathered, elasticated or tied in at the ankle (joggers, harem or balloon trousers, ankle ties) is not one. Read a leg drawn in to a cuff, band or ties at the ankle (joggers, sweatpants, harem or balloon trousers) as "tapered", however full it is above the ankle, and name the ankle cuff or ties under missing. "wide" is only for a leg whose hem is itself wide and open. length: "shorts" (mid-thigh), "knee", "capri" (below the calf), "cropped" (a hand above the ankle), "ankle" (just above the ankle bone) or "full".
- elasticWaist: true for a pull-on elastic waist. opening: "fly" (a front zip under a flap) or "side_zip". pockets: "none", "inseam" (in the side seams) or "slant" (angled openings at the front hip).

outer: fill this in for a jacket or a coat; otherwise null.
- fit: as for a top. length: a jacket is "cropped" (above the hip), "hip" or "long" (to the upper thigh); a coat is "thigh" (mid-thigh), "knee" or "midi".
- front: "single" (one row of buttons), "double" (two rows of buttons, overlapping fronts) or "zip" (a zip up the centre front). collar: "notched" (a lapel with a notch, the collar's point meeting the lapel's at an open V; a pointed shirt collar with no lapel below it is not notched: use "stand" and name "shirt collar" under missing), "peak" (the lapel's points sweep up past the collar's), "shawl" (lapel and collar in one rolled curve, no notch), "stand", "funnel" (a tall stand rising up the neck), "collarless" or "hood". lapel: "wide" for lapels reaching well toward the shoulder, "plunge" for one rolling down to a single button at the waist, otherwise "classic" (also for no lapels).
- sleeve: "raglan" when a seam runs from the neck to the underarm with no shoulder seam, "none" for a sleeveless jacket (a waistcoat or tailored vest), otherwise "set_in". trim: "rib" when the hem and cuffs are stretchy ribbed bands (as on a bomber), otherwise "none".
- pockets: the lower pockets: "patch" (sewn on top, with or without a flap over it: a bag sewn onto the outside), "welt" (a set-in slit, or a zip set into a slit), "flap" (a set-in pocket whose opening is covered by a flap, with no pocket bag showing on the outside) or "none". chestPocket: true for a welt pocket on the left chest. shaping: "princess" (long seams down the front), "darts" or "boxy" (straight and unshaped).
- pads: "structured" for sharp, built-up shoulders, "soft" for a natural shoulder line, "none" for a soft, unstructured jacket. flare: "a_line" for a coat that widens below the hip, otherwise "straight".
- Look at each piece separately, not just the overall shape: the collar, the lapel, the front edge, the buttons and every seam.
- buttonStyle: "flat" (a flat sew-through button), "domed", "shank" (a rounded or metal button on a stem, with no holes showing), "covered" (covered in the garment's cloth), "snap" (press studs), "toggle" (toggles with loops), or "none" for a zip or no fastening. buttonholes: which way the buttonholes run, "horizontal" or "vertical", or "none" when there are none (snaps, toggles, a zip, or hidden under a fly front).
- edging: "contrast" when the edges of the collar, lapels, front or armholes are piped, bound or trimmed in a different colour from the body, otherwise "none".

worn: true when a person or a full-length mannequin is wearing the main garment, so where it ends can be measured against the body; false when it is laid flat, on a hanger or on a dress form without legs.

measures: exact sizes, so the pattern copies the photo rather than a standard option. List each one the photo shows as its name and value, at most once. Measure against the wearer's body, as for the skirt's shape, and leave a size out when the photo doesn't show it or the garment has none. When it isn't worn (on a hanger, a form or laid flat), still give each size as the garment would sit on an average adult, judged from its own proportions (see Proportions):
- neckDepthCm: for a top, T-shirt or dress bodice, how far the lowest point of the front neckline sits below the hollow at the base of the throat, in cm on an average adult (a crew neck 1 to 2, a scoop 8 to 14, a deep V 18 to 28). Leave it out for a strapless, cami, halter, one-shoulder or cowl neckline.
- sleeveEndsAt: where a sleeve ends, as a fraction of the arm from the shoulder point (0) to the wrist bone (1): a short sleeve about 0.25, elbow 0.5, three-quarter 0.75, long 1. Leave it out with no sleeves or a cap sleeve.
- topHemAt: for a top below the waist (not a dress), where its hem falls, as a fraction of the natural waist (0) to the floor (1), like the skirt's hemAt (the hip line is about 0.2).
- trouserHemAt: for trousers, where the hem falls, as a fraction of the natural waist (0) to the floor (1) (shorts about 0.3, knee 0.56, ankle 0.93, full 0.98).

Proportions: the pattern is cut to these numbers, so measure them carefully against the wearer's own body, using her head (about 22 cm from chin to crown on an average adult), shoulders, waist, hips and knees as rulers, not the photo frame. Read each from the garment as worn, allowing for perspective, and leave each out when it doesn't show or doesn't apply. When the garment isn't worn, measure it against itself and place it on an average adult, whose shoulders are about 39 cm across and whose neck to waist is about 44 cm: a jacket or top as long from the shoulder seam to the hem as it is wide across the shoulders ends at about the waist (outerHemAt 0.02), 1.35 times as long at the high hip (0.12), 1.6 times at the hip line (0.2), 2 times at mid-thigh (0.38), 2.5 times at the knee (0.56), 3.1 times at mid-calf (0.76). A sleeve as long as the body from shoulder to hem, on a hip-length jacket, reaches the wrist. Read the room at the bust from how far the body stands out past the shoulders: straight down from the shoulder seams is about 1.14, wider than the shoulders 1.3 or more.
- outerHemAt: for a jacket or coat, where its hem falls, as a fraction of the natural waist (0) to the floor (1) (cropped about 0.05, the hip line 0.2, low hip 0.27, mid-thigh 0.38, the knee 0.56, mid-calf 0.76).
- breakCm: for a jacket or coat, where the lapels fold back and the front starts to close (the break), in cm below the hollow at the base of the throat on an average adult; without lapels, where the top button or the top of the zip sits. Use the body as the ruler: on an average adult the bust line is about 17 cm below the throat hollow and the natural waist about 37, so a break level with the bust is about 17, halfway from bust to waist about 27, at the waist about 37. A high waistcoat break is about 15 to 18, a classic jacket about 25 to 30, a deep one-button jacket about 35 to 40.
- buttons: for a jacket, coat or buttoned top, how many buttons run down the front (one row of a double-breasted front). Leave it out with a zip or no buttons.
- buttonGapCm: the distance from one button to the next, in cm on an average adult (about 9 to 12 on most jackets). Leave it out with fewer than two buttons.
- shoulderOutCm: for a jacket, coat or top, how far its shoulder seam sits past the wearer's own shoulder point, in cm on an average adult: 0 on her shoulder, 1 to 2 with a sharp padded shoulder, 4 to 10 for a dropped or extended shoulder (an oversized cut), negative when cut in toward the neck (a racer or halter armhole).
- bustRoom: for a jacket, coat or top, its round at the bust divided by the wearer's own bust round, judged from how far it stands away from the body at the sides: about 1.05 for a close-fitting top, 1.1 fitted jacket, 1.14 regular, 1.2 relaxed, 1.4 to 1.7 for an oversized cut that stands well away from the body (judge it from the gap between the garment's side and her own side, not from the garment alone: an oversized piece on a slim wearer is still oversized).
- outerHemFullness: for a jacket or coat, its hem round divided by the round at the wearer's hips: 1.05 for straight sides, 1.2 to 1.3 for an A-line coat, 1.4 or more for one that flares or stands out from the hips.
- yokeAtCm: for a jacket, coat or top, a seam running across the front from side to side (a yoke), in cm below the hollow at the base of the throat on an average adult (a shoulder yoke about 8 to 12, one level with the underarm about 18 to 22). Leave it out when there is no such seam. Darts and seams running down the body are not a yoke.
- buttonSizeCm: the buttons' width, in cm on an average adult (a shirt button about 1.1, a jacket button 1.5 to 2, a coat button 2.5 to 3.5).
- collarPointCm: for a collar that turns down, the length of its outer edge from where it leaves the neck to its point, in cm on an average adult (about 5 to 7 on a classic jacket, 10 or more on a big collar).
- lapelWidthCm: the lapel at its widest, measured square from the fold to its outer edge, in cm on an average adult (a slim lapel about 6, classic 8, wide 10 to 12). Leave it out with no lapels.
- notchCm: the open gap between the collar's point and the lapel's point, in cm on an average adult (a classic notch about 3 to 4, a tight one 1 to 2). Leave it out for a shawl collar or no lapels.
- kneeRoom and legHemRoom: for trousers, the leg's round at the knee and at its hem, each divided by the round at the hips: a slim leg about 0.38 and 0.3, a straight leg 0.46 and 0.43, a wide leg 0.6 and 0.66, a culotte 0.7 and 0.76, a flare 0.41 at the knee and 0.62 at the hem.

unsure: when you are torn between your pick and one other option in one of these groups, name the group and the other option exactly as it is written above, so the sewist can be asked which it is: "silhouette" (the skirt's), "length" (the skirt's), "neckline", "sleeve" (top.sleeve) or "leg" (trousers.leg). For example a skirt that could be straight or pencil: group "silhouette", other "pencil". Use it only when both really are likely and the choice changes the pattern; otherwise null.

missing: the design features of the main garment that none of the fields above can draft, each named in two to four plain lower-case words, such as "shoulder bow", "ruched sleeves", "cape back", "bow at the neck", "ruffled sleeve hems", "lace-up back" or "front slit". At most five, the most noticeable first. Leave out the cloth, colour and print, things already covered by a field, and anything sewn the usual way (a zip, a waistband, hems, plain seams). Empty when the fields cover everything.

Confidence (for each group, and for the shape as a whole): "high" when the photo clearly shows it, "medium" when it is a reasonable reading, "low" when you are guessing (cropped, folded, odd angle, or not that garment).

details: one short, friendly sentence naming the features in missing, which the sewist may want to add themselves. Leave it empty if missing is empty. If the item is "other", still fill in your best reading and say what the item is.`;

const Back = z.object({
  shown: z.boolean(),
  backNeck: z.enum(['plain', 'scoop', 'v', 'keyhole']),
  opening: z.enum(['zip', 'buttons', 'lace_up', 'none']),
  slit: z.enum(['none', 'back', 'side']),
  vent: z.boolean(),
  confidence,
  missing: z.array(z.string()),
});

const BACK_SYSTEM = `You help home sewists turn photos of a garment into a sewing pattern. The front has already been read; this photo shows the same garment from the back. Read only what the back shows. The garment is: `;

const BACK_GUIDE = `
- shown: true when the photo shows that garment from the back, false when it shows the front, another garment, or no garment. When false, fill in the rest with plain, none and false.
- backNeck: the back neckline: "scoop" (a low, rounded back), "v" (a low V back), "keyhole" (a small opening at the top of the centre back, closed by a button and loop) or "plain" (a high, ordinary back neck, or none for a skirt or trousers).
- opening: how it fastens at the back: "zip" (a centre back zip), "buttons" (buttons down the back), "lace_up" (laced or corset-tied) or "none" (no back opening).
- slit: an open slit up from the hem: "back" (at the centre back) or "side" (up a side seam), otherwise "none". A jacket or coat's vent is not a slit.
- vent: for a jacket or coat, true when there is a vent (an overlapping opening) at the centre back hem.
- confidence: "high" when the back is clearly shown, "medium" when it is a reasonable reading, "low" when guessing.
- missing: back features none of the fields above cover, each in two to four plain lower-case words, such as "back bow", "cut-out back", "back yoke", "criss-cross straps" or "back pleat". At most five. Empty when the fields cover everything.`;

export interface AnalyzeInput {
  image: string; // base64, no data: prefix
  mediaType: string;
  /** "back" for a second photo of the garment from behind, read for its back details only; "check" to compare the drawing with the photo;
   *  "fit" for a fit tester's toile photos, flagged for Fit (fitFlags.ts). */
  view?: 'front' | 'back' | 'check' | 'fit';
  /** With a back photo: the garment the front was read as. With fit photos: the piece the toile is, such as "shift dress". */
  garment?: string;
  /** With a front photo: up to two close-ups of details of the same garment, read with it in the same reading. With fit photos: the other two views. */
  closeups?: { image: string; mediaType: string }[];
}

const MAX_ALL_IMAGES = 5_200_000;

/** A self-check: the photo again, the app's drawing of what it drafted (a PNG, base64), and the reading it drafted from. */
export interface CheckInput extends AnalyzeInput {
  drawing: string;
  reading: unknown;
}

const Check = z.object({ reading: Reading, changes: z.array(z.string()) });

const CHECK_SYSTEM = `You check a sewing app's work. The first image is a photo of a garment. The second is the app's drawing of the pattern it drafted from your earlier reading of that photo, shown on a dress form from the front, drafted to the sewist's own measurements (so the body may differ from the photo's, and the cloth is drawn plain). Your earlier reading follows, as JSON.

Compare the drawing with the photo, part by part: the outline and how full it is at the hem, where the hem falls on the body, the neckline's shape and depth, the sleeves' length and shape, where the waist seam sits, and the details. Where the drawing clearly differs from the photo because the reading was off, correct the reading. Change only what the comparison shows to be wrong, keep everything else exactly as it was, and don't change anything to match the body or the cloth, which are the sewist's own. When the drawing already matches, return the reading unchanged.

- reading: the whole reading, corrected, filled in by the same rules as before (below).
- changes: each correction in a few plain words for the sewist, such as "hem 5 cm longer", "fuller skirt", "deeper V-neck" or "elbow-length sleeves". Empty when nothing changed.

The reading's rules:

`;

type Measure = { name: string; value: number | null };
type WireReading = Omit<PhotoReading, 'measures'> & { measures?: Measure[] };

/** Claude's list of sizes as the reading the app keeps: every size named, null for each it didn't list. */
export function toReading(r: WireReading): PhotoReading {
  if (!Array.isArray(r.measures)) return r as PhotoReading;
  const measures = Object.fromEntries(MEASURES.map((k) => [k, null])) as Record<(typeof MEASURES)[number], number | null>;
  for (const m of r.measures) {
    const name = m.name as (typeof MEASURES)[number];
    if (measures[name] === null && typeof m.value === 'number' && Number.isFinite(m.value)) measures[name] = m.value;
  }
  return { ...r, measures } as PhotoReading;
}

/** The app's reading, sized fields and all, as the list Claude writes. */
const toWire = (r: z.infer<typeof Kept>) => ({
  ...r,
  measures: MEASURES.flatMap((name) => (typeof r.measures[name] === 'number' ? [{ name, value: r.measures[name] }] : [])),
});

/** A reading as the app keeps it, to check one the app sends back. */
const Kept = Reading.extend({ top: TopKept.nullable(), outer: OuterKept.nullable(), measures: z.object(Object.fromEntries(MEASURES.map((k) => [k, z.number().nullable()])) as Record<(typeof MEASURES)[number], z.ZodNullable<z.ZodNumber>>) });

/** Read the earlier reading back in, keeping only one that has the reading's shape: anything else in the request is dropped. */
/** The proportions added on Nov 7: a reading from before has none, so each is filled in as not shown. */
const withProportions = (r: unknown) => {
  if (!r || typeof r !== 'object' || !('measures' in r) || !r.measures || typeof r.measures !== 'object') return r;
  const m = r.measures as Record<string, unknown>;
  return { ...r, measures: { ...Object.fromEntries(MEASURES.map((k) => [k, null])), ...m } };
};

const earlier = (r: unknown) => {
  const ok = Kept.safeParse(withProportions(r));
  return ok.success ? toWire(ok.data) : null;
};

type UserContent = Anthropic.Beta.BetaContentBlockParam[];

/**
 * Claude sometimes writes a nested part of its answer, such as a fit, as JSON inside a string ("{\"value\": ...}")
 * instead of as the object itself. That failed about half the photos on Nov 14, so such strings are read as the JSON
 * they hold before the answer is checked.
 */
export function unstring(v: unknown): unknown {
  if (typeof v === 'string') {
    const t = v.trim();
    if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
      try {
        return unstring(JSON.parse(t));
      } catch {
        return v;
      }
    }
    return v;
  }
  if (Array.isArray(v)) return v.map(unstring);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unstring(x)]));
  return v;
}

/** Tokens a reading used, both tries together. Only the photo reader's own test runs are sent them (finding S3, Dec 29),
 *  because Netlify's function logs, where they were only kept, can't be read from a script. */
export type Tokens = { in: number; out: number };

/** The answer tool Claude fills in; its name is in the instruction that asks for it. */
const ANSWER = 'record_answer';

/**
 * Ask Claude for an answer of this shape, given as its one call to the answer tool and checked here against the schema.
 * Not a strict tool or a structured output: those compile the schema into a grammar first, and the reading's grammar
 * is too large for the API ("The compiled grammar is too large", Nov 7), so every front reading was refused. The model
 * can't be made to call the tool (Opus 5.5 refuses forced tool choice), so an answer with no call, or one that doesn't
 * fit the schema, is asked for once more, with what was wrong sent back so the second try can mend it (asking again
 * blind failed the same photos every time, Nov 14). Null when neither fits; "refused" when Claude declines the photo.
 */
export async function askFor<T extends z.ZodType>(
  client: Anthropic,
  schema: T,
  ask: { label: string; max_tokens: number; system: string; content: UserContent; effort?: 'low' | 'medium' },
  tally?: Tokens,
): Promise<z.infer<T> | null | 'refused'> {
  const { $schema: _, ...input_schema } = z.toJSONSchema(schema, { io: 'input' }) as Record<string, unknown>;
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: ask.content }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: ask.max_tokens,
      // Most asks are a quick classification, so low effort keeps them fast and cheap; the front photo reading asks for more.
      output_config: { effort: ask.effort ?? 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: `${ask.system}\n\nGive your answer by calling the ${ANSWER} tool once, with every field filled in.`,
      tools: [{ name: ANSWER, description: 'Records your answer.', input_schema: input_schema as Anthropic.Beta.BetaTool.InputSchema }],
      tool_choice: { type: 'auto', disable_parallel_tool_use: true },
      messages: [...messages],
    });
    // Logged so the real cost per reading shows in Netlify's function logs.
    console.log(`${ask.label} tokens`, { in: response.usage?.input_tokens, out: response.usage?.output_tokens });
    if (tally) {
      tally.in += response.usage?.input_tokens ?? 0;
      tally.out += response.usage?.output_tokens ?? 0;
    }
    if (response.stop_reason === 'refusal') return 'refused';
    const call = response.content.find((b) => b.type === 'tool_use' && b.name === ANSWER);
    const ok = call && call.type === 'tool_use' ? schema.safeParse(unstring(call.input)) : null;
    if (ok?.success) return ok.data;
    const issues = ok && !ok.success ? ok.error.issues.slice(0, 8) : null;
    // The values that didn't fit are logged too (they describe the garment, nothing about who sent it), so the cause shows.
    const got = issues?.map((i) => `${i.path.join('.')} = ${JSON.stringify(i.path.reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<PropertyKey, unknown>)[k] : undefined), call && call.type === 'tool_use' ? call.input : undefined))?.slice(0, 120)}`);
    console.error(`${ask.label}: no answer that fits`, issues ?? 'no tool call', got ?? '');
    if (attempt === 1) break;
    // The second try sees its first answer and what didn't fit, so it fixes those fields instead of starting over.
    const wrong = issues?.map((i) => `${i.path.join('.') || 'answer'}: ${i.message}`).join('\n');
    messages.push({ role: 'assistant', content: response.content as Anthropic.Beta.BetaContentBlockParam[] });
    messages.push({
      role: 'user',
      content:
        call && call.type === 'tool_use'
          ? [{ type: 'tool_result', tool_use_id: call.id, is_error: true, content: `These fields don't fit; call ${ANSWER} again with them fixed:\n${wrong}` }]
          : [{ type: 'text', text: `Please give your answer now by calling the ${ANSWER} tool.` }],
    });
  }
  return null;
}

/** Compare the drawing of what was drafted with the photo, and correct the reading once where they differ. */
export async function checkDrawing(input: CheckInput, client: Anthropic | null): Promise<CheckResponse> {
  if (!client) return { ok: false, error: 'not_configured' };
  const bad = checkPhoto(input) ?? (typeof input.drawing === 'string' && input.drawing.length <= MAX_IMAGE_BYTES ? null : 'bad_image');
  if (bad) return { ok: false, error: bad };
  const before = earlier(input.reading);
  if (!before) return { ok: false, error: 'bad_image' };
  try {
    const out = await askFor(client, Check, {
      label: 'check',
      max_tokens: 8000,
      system: CHECK_SYSTEM + SYSTEM,
      content: [
        { type: 'image', source: { type: 'base64', media_type: input.mediaType as (typeof IMAGE_TYPES)[number], data: input.image } },
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: input.drawing } },
        { type: 'text', text: `Your earlier reading:\n${JSON.stringify(before)}\n\nCompare the drawing with the photo and correct the reading where they differ.` },
      ],
    });
    if (out === 'refused') return { ok: false, error: 'declined' };
    return out ? { ok: true, reading: toReading(out.reading), changes: out.changes.slice(0, 6) } : { ok: false, error: 'failed' };
  } catch (e) {
    if (spendLimitReached(e)) return { ok: false, error: 'busy' };
    if (e instanceof Anthropic.BadRequestError) {
      console.error('refused as a bad request', e.message);
      return { ok: false, error: 'bad_image' };
    }
    console.error('checkDrawing failed', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return { ok: false, error: 'failed' };
  }
}

/**
 * The monthly spend limit set in the Claude Console was reached (a 400 "specified API usage limits", or the tier cap's
 * 429). Shown as "resting" rather than as a bad photo, and nothing more is spent until the limit resets or is raised.
 */
export const spendLimitReached = (e: unknown) =>
  e instanceof Anthropic.APIError && (e.status === 400 || e.status === 429) && /API usage limit/i.test(e.message);

/**
 * The keys a reading's unmatched details are counted under, in the "missing-details" store: the garment
 * and the detail, as "dress/shoulder-bow". At most five, with no repeats.
 */
export function missingKeys(r: { garment: string; missing?: string[] }): string[] {
  const keys = (r.missing ?? []).slice(0, 5).map((m) => `${wishKey(r.garment)}/${wishKey(m)}`);
  return [...new Set(keys)];
}

/** Cheap checks on the upload, done before anything that costs money. */
export function checkPhoto(input: AnalyzeInput): PhotoError | null {
  if (typeof input?.image !== 'string' || !(IMAGE_TYPES as readonly string[]).includes(input.mediaType)) return 'bad_image';
  if (input.image.length > MAX_IMAGE_BYTES) return 'too_large';
  if (input.closeups === undefined) return null;
  const close = input.closeups;
  if (!Array.isArray(close) || close.length > MAX_CLOSEUPS) return 'bad_image';
  for (const c of close) if (typeof c?.image !== 'string' || !(IMAGE_TYPES as readonly string[]).includes(c.mediaType)) return 'bad_image';
  if (close.reduce((n, c) => n + c.image.length, input.image.length) > MAX_ALL_IMAGES) return 'too_large';
  return null;
}

/** Read a back photo for what only the back shows: its neckline, opening, slit or vent. A quarter of a front reading's words. */
export async function analyzeBack(input: AnalyzeInput, client: Anthropic | null): Promise<BackResponse> {
  if (!client) return { ok: false, error: 'not_configured' };
  const bad = checkPhoto(input);
  if (bad) return { ok: false, error: bad };
  const garment = typeof input.garment === 'string' && /^[a-z]{2,10}$/.test(input.garment) ? input.garment : 'a garment';
  try {
    const response = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      output_config: { effort: 'low', format: betaZodOutputFormat(Back) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: BACK_SYSTEM + garment + '.' + BACK_GUIDE,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: input.mediaType as (typeof IMAGE_TYPES)[number], data: input.image } },
            { type: 'text', text: 'Read the back of the garment in this photo.' },
          ],
        },
      ],
    });
    console.log('back reading tokens', { in: response.usage?.input_tokens, out: response.usage?.output_tokens });
    if (response.stop_reason === 'refusal') return { ok: false, error: 'declined' };
    const back = response.parsed_output as BackReading | null;
    return back ? { ok: true, back } : { ok: false, error: 'failed' };
  } catch (e) {
    if (spendLimitReached(e)) return { ok: false, error: 'busy' };
    if (e instanceof Anthropic.BadRequestError) {
      console.error('refused as a bad request', e.message);
      return { ok: false, error: 'bad_image' };
    }
    console.error('analyzeBack failed', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return { ok: false, error: 'failed' };
  }
}

/** Validate the upload, ask Claude, and turn every outcome into a PhotoResponse the app can show. */
export async function analyzePhoto(input: AnalyzeInput, client: Anthropic | null, tally?: Tokens): Promise<PhotoResponse> {
  if (!client) return { ok: false, error: 'not_configured' };
  const bad = checkPhoto(input);
  if (bad) return { ok: false, error: bad };

  try {
    const reading = await askFor(client, Reading, {
      label: 'photo reading',
      // Judging fit and small details at low effort swung from run to run on the scorecard (Nov 14), so the main reading thinks a little longer.
      effort: 'medium',
      // A reading is a few hundred words at most; the ceiling bounds what one request can ever cost (about 16 cents, or 32 when askFor has to ask a second time).
      max_tokens: 8000,
      system: SYSTEM,
      content: [
        { type: 'image', source: { type: 'base64', media_type: input.mediaType as (typeof IMAGE_TYPES)[number], data: input.image } },
        ...(input.closeups ?? []).flatMap((c, i): UserContent => [
          { type: 'text', text: `Close-up ${i + 1} of a detail of the same garment:` },
          { type: 'image', source: { type: 'base64', media_type: c.mediaType as (typeof IMAGE_TYPES)[number], data: c.image } },
        ]),
        {
          type: 'text',
          text: input.closeups?.length
            ? 'Read the garment style in the first photo. The close-ups show details of the same garment: use them for the collar, lapels, buttons and buttonholes, pockets, seams, edging and cuffs, and take everything else (proportions, lengths, fit and sizes) from the first photo only.'
            : 'Read the garment style in this photo.',
        },
      ],
    }, tally);
    if (reading === 'refused') return { ok: false, error: 'declined' };
    return reading ? { ok: true, reading: toReading(reading) } : { ok: false, error: 'failed' };
  } catch (e) {
    if (spendLimitReached(e)) return { ok: false, error: 'busy' };
    if (e instanceof Anthropic.BadRequestError) {
      console.error('refused as a bad request', e.message);
      return { ok: false, error: 'bad_image' };
    }
    console.error('analyzePhoto failed', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return { ok: false, error: 'failed' };
  }
}
