// Fabric guidance: which cloth suits each style, what to avoid, the fabric the maker actually bought,
// a check of that fabric against the style, ease for heavy cloth, and getting the fabric ready to cut.
// Woven fabrics only: every draft is for woven cloth, so stretch fabrics and knits are ruled out. The T-shirt is the
// one knit garment: its advice is in knits.ts, hooked in below.
// Keep to plain ASCII punctuation: these words go into the PDF and the tech pack.
import { rucheAllowed } from './ruche';
import { colourWords } from './houseColours';
import { skirtFitOf, type Fit, type Length, type NoSeam, type Silhouette, type SkirtFitting } from './skirt';
import type { TrimBand } from './trimBands';
import type { AsymHem } from './asymHem';
import type { BodiceDarts, BodiceFit, BodiceFitting, BodiceLength, Neckline } from './bodice';
import type { Leg } from './trousers';
import type { Structure } from './corset';
import type { Cloth } from './couture';
import type { SewingGuide } from './instructions';
import { frenchSaidOnce, splitLongSteps } from './splitSteps';
import { saidPlainly, toolsListed, wordsExplained } from './plainSteps';
import { VolumeStyle, volumeFabrics, volumeWarnings, volumeWords } from './skirtVolume';
import { LingerieFabricStyle, TeeFabricStyle, lingerieFabrics, teeFabrics, teeWarnings } from './knits';
import { BIG_PRINT, PrintKind, bigPrintCut, printCut, printLines, printOf } from './prints';
import { Checks, SPECIALS, Special, cutSingle, specialLines, specialWarnings } from './specialFabrics';
import { KNITS, type Knit } from './knitFabrics';
import { PRINT_FIRST } from './printFirst';
import { muslinLine } from './muslinNote';
import { isLowerBody, isOuterwear } from '../measurements';

export type Weight = 'light' | 'medium' | 'heavy';
export type Drape = 'crisp' | 'soft' | 'fluid';
/** Every garment the fabric advice covers. */
export type FabricGarment = 'skirt' | 'bodice' | 'dress' | 'trousers' | 'tee' | 'jacket' | 'coat' | 'lingerie';
export type Fibre = 'cotton' | 'linen' | 'wool' | 'silk' | 'viscose' | 'polyester' | 'blend';

/** The fabric the maker has bought, or means to buy. Every field is optional. */
export interface MyFabric {
  name?: string;
  colour?: string;
  fibre?: Fibre;
  weight?: Weight;
  drape?: Drape;
  /** A soft lustre in the drawings: a sateen, glossier than plain cotton and far quieter than satin (Cat, 2026-11-11).
   *  Only how the cloth is drawn; the pattern and the sewing advice are the fibre's. */
  sheen?: 'soft';
  /** A cloth that changes the cutting and sewing (denim, leather, velvet...). */
  special?: Special;
  /** A cloth that only hints at the body under it, a fine satin or a washed silk: the drawings lay it nearly solid,
   * where a sheer shows the form clearly (In testing, Cat 2026-11-11, SS27 Look 07). */
  seeThrough?: 'faint';
  /** The knit, for the T-shirt (knitFabrics.ts): jersey, rib, interlock... */
  knit?: Knit;
  /** Checks or stripes to match at the seams. */
  checks?: Checks;
  /** What is printed on it, from the print picker. Checks also set `checks`. */
  print?: PrintKind;
  /** Big motifs: the repeat in cm, from one motif to the same point on the next. */
  motif?: { repeat?: number };
  /** Adjust the ease for this fabric. On unless turned off. */
  matchEase?: boolean;
  /** The partner shop fabric it was picked from (shopFabrics.ts). */
  shop?: string;
  /** The maker's own photo of it, kept on this device only (fabricPhoto.ts): the tile's id in the photo store and how
   * wide one tile shows on the garment, in cm. The drawings show it over the fabric type picked. */
  photo?: { id: string; size: number };
  /** An embroidery or trim band on the garment, and where it goes (trimBands.ts). None unless one is placed. */
  band?: TrimBand;
}

export interface FabricPick {
  name: string;
  /** One weight, or a range from the first to the second. */
  weight: [Weight] | [Weight, Weight];
  drape: Drape;
  why: string;
}

export interface FabricAdvice {
  /** Who the advice is for, such as "a midi A-line". */
  style: string;
  picks: FabricPick[];
  avoid: string;
  /** A note on the length or neckline, when it changes the choice. */
  note?: string;
  lining: FabricPick;
}

export const WEIGHTS: { id: Weight; label: string; examples: string }[] = [
  { id: 'light', label: 'Light', examples: 'Lawn, voile, silk crepe de chine' },
  { id: 'medium', label: 'Medium', examples: 'Poplin, linen, wool crepe' },
  { id: 'heavy', label: 'Heavy', examples: 'Twill, gabardine, tweed' },
];

export const DRAPES: { id: Drape; label: string; about: string }[] = [
  { id: 'crisp', label: 'Crisp', about: 'Stands away from you. Pencil, A-line, fitted.' },
  { id: 'soft', label: 'Soft', about: 'Bends gently. Most styles.' },
  { id: 'fluid', label: 'Fluid', about: 'Pours and clings. Circle skirts.' },
];

interface FibreInfo {
  label: string;
  /** The couture route's cloth, for seam finishes and pressing. */
  cloth: Cloth;
  prewash: string;
  press: string;
}

export const FIBRES: Record<Fibre, FibreInfo> = {
  cotton: {
    label: 'Cotton',
    cloth: 'cotton',
    prewash: 'Wash and dry it warm, the way you will wash the finished piece. Cotton can shrink 3 to 5 percent.',
    press: 'Cotton setting (about 200 C) with steam.',
  },
  linen: {
    label: 'Linen',
    cloth: 'linen',
    prewash: 'Wash and dry it twice, warm, the way you will wash the finished piece. Linen shrinks 3 to 5 percent and softens with each wash.',
    press: 'Linen setting (about 220 C) with plenty of steam, from the wrong side.',
  },
  wool: {
    label: 'Wool',
    cloth: 'wool',
    prewash: 'Do not wash it. Steam it all over with the iron held just above the cloth and let it dry flat, or ask a dry cleaner to steam it, so it shrinks now and not at the first press.',
    press: 'Wool setting (about 150 C) with steam, through a press cloth.',
  },
  silk: {
    label: 'Silk',
    cloth: 'silk',
    prewash: 'Wash a 10 cm square by hand first. If it keeps its colour and finish, hand wash the whole length in cool water and dry it flat; if not, keep the garment dry clean only.',
    press: 'Silk setting (about 120 C), dry, through a silk organza press cloth.',
  },
  viscose: {
    label: 'Viscose',
    cloth: 'silk',
    prewash: 'Hand wash it cool and dry it flat. Viscose can shrink up to 5 percent and is weak while wet, so do not wring it.',
    press: 'About 150 C with a little steam, through a press cloth, from the wrong side.',
  },
  polyester: {
    label: 'Polyester',
    cloth: 'silk',
    prewash: 'It barely shrinks, so a quick wash is only needed to remove the finish. Dry it on low heat.',
    press: 'Synthetic setting (about 120 C) through a press cloth: too hot and it melts or shines.',
  },
  blend: {
    label: 'Blend',
    cloth: 'cotton',
    prewash: 'Wash and dry it the way the label says for the main fibre, the way you will wash the finished piece.',
    press: 'Set the iron for the most delicate fibre on the label, and test on a scrap first.',
  },
};

export const FIBRE_IDS = Object.keys(FIBRES) as Fibre[];

const pick = (name: string, weight: FabricPick['weight'], drape: Drape, why: string): FabricPick => ({ name, weight, drape, why });

const STRETCH = 'Also avoid stretch fabrics and knits: this pattern is drafted for woven cloth.';

const SKIRT: Record<Silhouette, { picks: FabricPick[]; avoid: string }> = {
  pencil: {
    picks: [
      pick('Wool suiting or gabardine', ['medium'], 'crisp', 'Holds a close line and resists seating.'),
      pick('Cotton sateen or twill', ['medium'], 'crisp', 'Firm enough to hug the hip smoothly.'),
      pick('Wool crepe', ['medium'], 'soft', 'Moulds to the hip with steam.'),
    ],
    avoid: 'Fluid or very light fabrics like chiffon, charmeuse or voile. They cling and show every line underneath.',
  },
  straight: {
    picks: [
      pick('Linen or linen blend', ['medium'], 'crisp', 'Hangs straight and cool.'),
      pick('Wool flannel or suiting', ['medium', 'heavy'], 'crisp', 'Keeps a clean line from hip to hem.'),
      pick('Cotton twill or chambray', ['medium'], 'crisp', 'Easy to sew, a good first make.'),
    ],
    avoid: 'Fluid fabrics like charmeuse or chiffon. They collapse onto the body instead of hanging straight.',
  },
  a_line: {
    picks: [
      pick('Linen or linen blend', ['medium'], 'crisp', 'Holds the A shape away from the body.'),
      pick('Cotton twill or chambray', ['medium'], 'crisp', 'Easy to sew, a good first make.'),
      pick('Wool crepe', ['medium'], 'soft', 'Swings more and falls in softer folds.'),
    ],
    avoid: 'Very fluid fabrics like chiffon. They lose the A shape and hang limp.',
  },
  trumpet: {
    picks: [
      pick('Wool crepe', ['medium'], 'soft', 'Fitted through the hip, with a flare that swings.'),
      pick('Crepe-back satin', ['medium'], 'fluid', 'Flutes into soft folds at the flare.'),
      pick('Viscose crepe', ['light', 'medium'], 'fluid', 'Moves well and is kind on a budget.'),
    ],
    avoid: 'Stiff fabrics like heavy denim or canvas. The flare stands out like a cone.',
  },
  half_circle: {
    picks: [
      pick('Viscose crepe or challis', ['light', 'medium'], 'fluid', 'Falls in soft, even ripples.'),
      pick('Wool challis', ['light'], 'soft', 'Warm and still light enough to swing.'),
      pick('Cotton lawn or poplin', ['light'], 'crisp', 'Holds a fuller, fresher shape.'),
    ],
    avoid: 'Heavy, crisp fabrics like canvas or heavy denim. They stand out stiffly and weigh a lot.',
  },
  circle: {
    picks: [
      pick('Viscose crepe or challis', ['light'], 'fluid', 'Falls in deep, even ripples.'),
      pick('Silk crepe de chine', ['light'], 'fluid', 'Moves beautifully and weighs almost nothing.'),
      pick('Cotton lawn or poplin', ['light'], 'crisp', 'For a fuller, petticoat look.'),
    ],
    avoid: 'Heavy fabrics. A full circle uses a lot of cloth, and heavy cloth drags on the bias and stretches the hem.',
  },
  slip: {
    picks: [
      pick('Silk satin or charmeuse', ['light'], 'fluid', 'The classic 1930s slip: it pours over the hip and catches the light as it moves.'),
      pick('Silk crepe de chine', ['light'], 'fluid', 'Matte, soft and forgiving. Easier to sew than satin.'),
      pick('Viscose or rayon crepe', ['light'], 'fluid', 'Drapes like silk on the bias, at a fraction of the price.'),
    ],
    avoid: 'Crisp or stiff fabrics like cotton poplin, linen, taffeta or denim. On the bias they twist and stand away from the body instead of moulding to it. Loosely woven cloth drops too much as it hangs.',
  },
  gathered: {
    picks: [
      pick('Cotton lawn, voile or poplin', ['light'], 'crisp', 'Gathers into small, neat folds that stand away a little.'),
      pick('Viscose challis or crepe', ['light'], 'fluid', 'Gathers softly and swings as you walk.'),
      pick('Linen, light weight', ['light', 'medium'], 'crisp', 'Relaxed and cool, with a slightly fuller fall.'),
    ],
    avoid: 'Medium and heavy fabrics like denim, wool suiting or canvas. Twice the waist gathered into a band gets too bulky to sit flat.',
  },
};

const SILHOUETTE_WORDS: Record<Silhouette, string> = {
  pencil: 'pencil skirt',
  straight: 'straight skirt',
  a_line: 'A-line',
  trumpet: 'trumpet skirt',
  half_circle: 'half circle skirt',
  circle: 'full circle skirt',
  slip: 'bias-cut slip skirt',
  gathered: 'gathered skirt',
};

const LENGTH_WORDS: Record<Length, string> = { mini: 'mini', above_knee: 'above-knee', knee: 'knee-length', midi: 'midi', maxi: 'maxi' };

/** Ruched sides want a soft, fluid cloth that falls into small folds. */
const RUCHED = {
  picks: [
    pick('Viscose or rayon crepe', ['light', 'medium'], 'fluid', 'Gathers into soft, even folds.'),
    pick('Silk or polyester crepe de chine', ['light'], 'fluid', 'Fine folds that catch the light.'),
    pick('Matte satin or charmeuse', ['light'], 'fluid', 'A dressy ruche with a soft sheen.'),
  ],
  avoid: 'Crisp or heavy fabrics like denim, twill, taffeta or wool suiting. They bunch into stiff ridges instead of folds. Stretch fabrics need a pattern made for them.',
  note: 'The ruched part is cut half as long again, so allow about a third more fabric than for a plain skirt.',
};

const SKIRT_LINING = pick('Lining: Bemberg (cupro) or acetate', ['light'], 'fluid', 'Slides over tights and breathes.');
const BODICE_LINING = pick('Lining: cotton lawn or Bemberg (cupro)', ['light'], 'soft', 'Breathes and slides on easily.');

/** "a midi A-line", or for a length of the sewist's own, just "an A-line": a typed 55 cm skirt was called knee-length,
 *  the nearest named length, on Print, while the look said just above the knee (pretend tester, Nov 18). */
function skirtStyleWords(style: { silhouette: Silhouette; length: Length; lengthCm?: number }): string {
  const words = `${style.lengthCm === undefined ? `${LENGTH_WORDS[style.length]} ` : ''}${SILHOUETTE_WORDS[style.silhouette]}`;
  return `${/^[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`;
}

/** Fabrics for a skirt style. */
export function skirtFabrics(style: { fit?: Fit; silhouette: Silhouette; length: Length; lengthCm?: number; asymHem?: AsymHem; ruched?: boolean } & Partial<VolumeStyle>): FabricAdvice {
  if (style.ruched && rucheAllowed(style)) return { ...RUCHED, style: `${skirtStyleWords(style)} with ruched sides`, lining: SKIRT_LINING };
  const base = SKIRT[style.silhouette];
  const full = style.silhouette === 'half_circle' || style.silhouette === 'circle';
  const note =
    style.silhouette === 'slip'
      ? `Cut on the bias, a slip takes about a fifth to a third more fabric than a skirt on the straight grain, and every piece is cut from a single layer.${style.length === 'maxi' ? ' At maxi length, or for hips much over 110 cm, buy 150 cm wide fabric: turned to the bias, the whole pieces may not fit across narrower.' : ''}`
      : style.asymHem && style.asymHem !== 'none'
        ? `A ${style.asymHem === 'diagonal' ? 'diagonal' : 'high-low'} hem shows the inside of the skirt as it moves: choose a fabric that looks good on both sides.`
        : style.length === 'maxi' && !full
      ? 'At maxi length a lighter weight keeps it from feeling heavy.'
      : style.length === 'mini' && full
        ? 'At mini length a crisper fabric keeps the hem from flipping up.'
        : style.length === 'maxi' && full
          ? 'A maxi circle takes a lot of fabric: choose the lightest weight you like.'
          : undefined;
  // Pleats, godets, a flounce or tiers ask for their own kind of cloth.
  return volumeFabrics(style, {
    style: skirtStyleWords(style),
    picks: base.picks,
    avoid: `${base.avoid} ${STRETCH}`,
    note,
    lining: SKIRT_LINING,
  }, STRETCH);
}

const BODICE: Record<BodiceFit, { picks: FabricPick[]; avoid: string }> = {
  oversized: {
    picks: [
      pick('Cotton poplin or shirting', ['light', 'medium'], 'crisp', 'The big shirt\u2019s own cloth: it stands away from the body and presses sharp at the collar and cuffs.'),
      pick('Washed linen', ['medium'], 'crisp', 'Falls in soft folds and looks better creased.'),
      pick('Cotton voile or silk crepe de chine', ['light'], 'soft', 'Lighter and more fluid, so all that width drapes instead of standing out.'),
    ],
    avoid: 'Heavy or stiff cloth like denim or canvas. With this much width it stands out like a tent.',
  },
  fitted: {
    picks: [
      pick('Cotton poplin or sateen', ['light', 'medium'], 'crisp', 'Darts press flat and the shape stays sharp.'),
      pick('Silk dupion', ['medium'], 'crisp', 'Holds its shape. Pair it with a lining.'),
      pick('Wool crepe', ['medium'], 'soft', 'Moulds well to the body with steam.'),
    ],
    avoid: 'Very fluid fabrics like chiffon or charmeuse. They pucker at the darts and will not hold the shape.',
  },
  regular: {
    picks: [
      pick('Cotton poplin or lawn', ['light', 'medium'], 'crisp', 'Cool, easy to sew and presses well.'),
      pick('Linen or linen blend', ['medium'], 'crisp', 'Relaxed and breathable.'),
      pick('Silk or viscose crepe', ['light'], 'soft', 'Softer and dressier.'),
    ],
    avoid: 'Very fluid fabrics like chiffon or charmeuse. They are hard to sew darts in and cling.',
  },
  relaxed: {
    picks: [
      pick('Linen or washed linen', ['medium'], 'soft', 'Softens with wear and hangs easily.'),
      pick('Viscose crepe or challis', ['light'], 'fluid', 'Drapes into soft folds without darts.'),
      pick('Cotton double gauze', ['light'], 'soft', 'Airy and comfortable.'),
    ],
    avoid: 'Stiff, heavy fabrics like canvas or heavy denim. Without darts they stand away from the body.',
  },
  boxy: {
    picks: [
      pick('Silk taffeta or dupion', ['medium'], 'crisp', 'Holds the straight line and the square shoulder without any stiffening.'),
      pick('Cotton sateen or gabardine', ['medium'], 'crisp', 'Hangs straight and presses a clean edge.'),
      pick('Wool crepe or suiting', ['medium'], 'soft', 'Falls straight with a little weight.'),
    ],
    avoid: 'Fluid fabrics like chiffon, charmeuse or jersey. They collapse onto the body and lose the box. No interfacing is needed beyond the facings.',
  },
};

// A boned bodice wants a firm, closely woven cloth that takes the strain over the coutil and hides
// the bones; a cami wants a light, soft one that hangs from its straps.
const BONED = {
  picks: [
    pick('Silk duchess satin', ['medium', 'heavy'], 'crisp', 'Firm and lustrous: the classic for a boned bodice. It hides the channels and presses sharply.'),
    pick('Brocade or jacquard', ['medium', 'heavy'], 'crisp', 'Woven-in pattern and body. Match the motif at the centre front.'),
    pick('Silk taffeta', ['medium'], 'crisp', 'Crisp and light. It rustles and holds the shape well over the coutil.'),
  ],
  avoid: 'Stretch fabrics, knits and anything fluid or loosely woven (chiffon, charmeuse, jersey). A boned bodice is drafted smaller than you at the waist, and stretch would let it slide down.',
  note: 'The panels are flat-lined to cotton coutil, a firm herringbone cloth that does not stretch, and the boning sits in channels on the coutil. Buy coutil and lining as well as the fabric.',
};
const CAMI = {
  picks: [
    pick('Silk crepe de chine', ['light'], 'soft', 'Light and soft, it hangs from the straps and feels lovely.'),
    pick('Cotton lawn or voile', ['light'], 'soft', 'Cool and easy to sew. Line it if it is sheer.'),
    pick('Viscose challis', ['light'], 'fluid', 'Drapes softly and washes well.'),
  ],
  avoid: 'Heavy or stiff fabrics: the straps cannot carry them and the top edge stands away from you.',
};

const NECK_NOTES: Partial<Record<Neckline, string>> = {
  sweetheart: 'For a sweetheart neckline, choose a fabric that presses sharply so the centre dip stays crisp.',
  cami: 'Rouleau straps are cut on the bias from the same fabric, so a light, soft one turns through most easily.',
  halter: 'A halter hangs from its neck ties, so a light or medium fabric that drapes sits best. The cut-in armholes are staystitched so they keep their shape.',
  square: 'For a square neck, choose a fabric that presses sharply so the corners stay crisp.',
  v: 'For a V-neck, a fabric that presses well keeps the point sharp.',
  boat: 'A boat neck sits best in a firmer fabric that will not slip off the shoulder.',
  one_shoulder: 'For a one-shoulder bodice, choose a stable fabric with body. The top edge runs across the grain, so it is stay-taped to keep it from stretching.',
  cowl: 'A cowl needs a fluid fabric to fall into soft folds. The front is cut on the bias, so allow extra fabric.',
};

/** A cowl front falls in folds only in a fluid cloth, whatever the fit. */
const COWL: { picks: FabricPick[]; avoid: string } = {
  picks: [
    pick('Silk crepe de chine', ['light'], 'fluid', 'Falls into soft, even folds on the bias.'),
    pick('Silk or viscose satin (charmeuse)', ['light'], 'fluid', 'Catches the light in the folds of the drape.'),
    pick('Viscose crepe or georgette', ['light'], 'fluid', 'Drapes well and costs less than silk.'),
  ],
  avoid: 'Crisp or firm fabrics like poplin, linen or taffeta. They stand away in stiff ridges instead of falling into folds.',
};

const PEPLUM_NOTES = {
  flared: 'A flared peplum swings best in a soft fabric of the same weight as the top.',
  gathered: 'A gathered peplum sits neatest in a light fabric, so the gathers stay soft at the waist.',
  balloon: 'A balloon peplum needs a crisp cloth to hold its puff: taffeta, poplin or a crisp silk. A fluid fabric collapses into folds.',
};

const FIT_WORDS: Record<BodiceFit, string> = { fitted: 'fitted', regular: 'regular fit', relaxed: 'relaxed', boxy: 'boxy', oversized: 'oversized' };
/** "a" or "an" before a fit's words: Print said "Good match for a oversized jacket" (DP walk, Nov 20). */
const aFit = (fit: BodiceFit) => `${/^[aeiou]/.test(FIT_WORDS[fit]) ? 'an' : 'a'} ${FIT_WORDS[fit]}`;

/** Fabrics for a bodice style. */
export function bodiceFabrics(style: { fit: BodiceFit; neckline: Neckline; length?: BodiceLength; darts?: BodiceDarts; structure?: Structure; neck?: unknown; peplum?: 'none' | 'flared' | 'gathered' | 'balloon' }): FabricAdvice {
  if (style.structure === 'boned')
    return { style: 'a boned top', picks: BONED.picks, avoid: BONED.avoid, note: BONED.note, lining: BODICE_LINING };
  // Shirring draws up only light cloth.
  if (style.structure === 'shirred')
    return {
      style: 'a top with a shirred back',
      picks: [
        pick('Cotton lawn or voile', ['light'], 'soft', 'Draws up into fine, even shirring, and is cool to wear.'),
        pick('Double gauze or seersucker', ['light'], 'soft', 'Its crinkle hides any unevenness in the rows.'),
        pick('Cotton poplin', ['light', 'medium'], 'crisp', 'Holds a crisp front and still shirrs well if light.'),
      ],
      avoid: `Heavy or stiff cloth, which the elastic thread cannot draw up, and slippery silks, which pucker unevenly. ${STRETCH}`,
      note: 'Shirr a scrap of your fabric first: it should draw up to about two thirds of its width.',
      lining: BODICE_LINING,
    };
  if (style.neckline === 'cami')
    return { style: 'a cami top', picks: CAMI.picks, avoid: `${CAMI.avoid} ${STRETCH}`, note: NECK_NOTES.cami, lining: BODICE_LINING };
  const cowl = style.neckline === 'cowl' && !style.neck;
  const base = cowl ? COWL : BODICE[style.fit];
  // A drawn neckline replaces a draped one.
  const drawnOver = (style.neckline === 'cowl' || style.neckline === 'one_shoulder') && !!style.neck;
  const peplum = style.peplum && style.peplum !== 'none' ? PEPLUM_NOTES[style.peplum] : undefined;
  return {
    style: cowl ? `${aFit(style.fit)} cowl-neck top` : `${aFit(style.fit)} top`,
    picks: base.picks,
    avoid: `${base.avoid} ${STRETCH}`,
    note: (drawnOver ? undefined : NECK_NOTES[style.neckline]) ?? peplum,
    lining: BODICE_LINING,
  };
}

const TROUSERS: Record<Leg, { picks: FabricPick[]; avoid: string }> = {
  straight: {
    picks: [
      pick('Wool suiting or gabardine', ['medium'], 'crisp', 'Holds a crease and hangs cleanly.'),
      pick('Cotton twill or drill', ['medium', 'heavy'], 'crisp', 'Hard-wearing and easy to sew.'),
      pick('Linen or linen blend', ['medium'], 'soft', 'Cool for summer. It creases, which is part of its charm.'),
    ],
    avoid: 'Very light or sheer fabrics. The seat and knees bag and show through.',
  },
  wide: {
    picks: [
      pick('Wool crepe', ['medium'], 'soft', 'Swings as you walk.'),
      pick('Viscose twill or crepe', ['medium'], 'fluid', 'Falls in long, soft lines.'),
      pick('Linen', ['medium'], 'soft', 'Relaxed and breathable.'),
    ],
    avoid: 'Stiff, heavy fabrics like canvas. Wide legs stand out instead of falling.',
  },
  tapered: {
    picks: [
      pick('Cotton twill or chino drill', ['medium'], 'crisp', 'Keeps the narrow shape at the ankle.'),
      pick('Wool suiting', ['medium'], 'crisp', 'Smart and resists seating.'),
      pick('Corduroy, needlecord', ['medium'], 'soft', 'Warm. Cut every piece the same way up for the nap.'),
    ],
    avoid: 'Fluid fabrics. They cling at the seat and lose the taper.',
  },
  culotte: {
    picks: [
      pick('Linen or linen blend', ['medium'], 'crisp', 'Holds the wide, cropped shape.'),
      pick('Cotton twill or chambray', ['medium'], 'crisp', 'Crisp and easy to sew.'),
      pick('Wool crepe', ['medium'], 'soft', 'Softer and dressier.'),
    ],
    avoid: 'Very fluid fabrics. Culottes lose their shape and look like a skirt that clings.',
  },
  flare: {
    picks: [
      pick('Wool crepe or suiting', ['medium'], 'soft', 'Close through the thigh, then swings out below the knee.'),
      pick('Stretch cotton twill', ['medium'], 'crisp', 'Holds the flare and moves with you at the seat and knee.'),
      pick('Viscose or polyester crepe', ['medium'], 'fluid', 'A soft seventies fall to the hem.'),
    ],
    avoid: 'Stiff, heavy fabrics like canvas. The flare stands out like a bell instead of falling.',
  },
  bootcut: {
    picks: [
      pick('Stretch cotton twill or denim', ['medium', 'heavy'], 'crisp', 'The classic: holds the line over a boot.'),
      pick('Wool suiting', ['medium'], 'crisp', 'Smart, with a clean break over the shoe.'),
      pick('Corduroy, needlecord', ['medium'], 'soft', 'Warm. Cut every piece the same way up for the nap.'),
    ],
    avoid: 'Very fluid fabrics. The small flare collapses and the leg just looks long.',
  },
  barrel: {
    picks: [
      pick('Cotton twill or denim', ['medium', 'heavy'], 'crisp', 'Holds the curve out round the knee.'),
      pick('Wool suiting or gabardine', ['medium'], 'crisp', 'Sharp, with a clean curve to the ankle.'),
      pick('Linen, heavier weights', ['medium'], 'crisp', 'Relaxed, the curve softening as it wears.'),
    ],
    avoid: 'Fluid fabrics. The curve falls in and the leg just looks tapered.',
  },
};

const LEG_WORDS: Record<Leg, string> = { straight: 'straight-leg trousers', wide: 'wide-leg trousers', tapered: 'tapered trousers', culotte: 'culottes', flare: 'flared trousers', bootcut: 'bootcut trousers', barrel: 'barrel-leg trousers' };

/** Fabrics for trousers. */
export function trousersFabrics(style: { leg: Leg }): FabricAdvice {
  const base = TROUSERS[style.leg];
  return {
    style: LEG_WORDS[style.leg],
    picks: base.picks,
    avoid: `${base.avoid} ${STRETCH}`,
    note: 'Trousers take hard wear at the seat and knees: a medium weight lasts best.',
    lining: SKIRT_LINING,
  };
}

const OUTER_LINING = pick('Lining: Bemberg (cupro) or acetate twill', ['light'], 'fluid', 'Slippery, so it slides on over other clothes, and it breathes.');

const OUTER: Record<'jacket' | 'coat', FabricPick[]> = {
  jacket: [
    pick('Wool suiting, flannel or crepe', ['medium'], 'soft', 'Shapes with steam round the shoulders and collar, and tailors beautifully.'),
    pick('Linen or cotton drill', ['medium'], 'crisp', 'A crisp summer jacket that presses sharply.'),
    pick('Tweed or boucle', ['medium', 'heavy'], 'soft', 'Warm and textured. Interface the fronts so they keep their shape.'),
  ],
  coat: [
    pick('Wool melton or coating', ['heavy'], 'crisp', 'Dense and warm. Cut edges barely fray, and it presses to a sharp edge.'),
    pick('Wool and cashmere coating', ['heavy'], 'soft', 'Soft and luxurious, with a little drape.'),
    pick('Cotton gabardine or twill', ['medium', 'heavy'], 'crisp', 'A trench-weight coat for spring and autumn.'),
  ],
};

/** Fabrics for a jacket or a coat. A jacket without sleeves is named a vest, as everywhere else in the app. */
export function outerFabrics(style: { garment: 'jacket' | 'coat'; fit: BodiceFit; sleeve?: string }): FabricAdvice {
  return {
    style: `${aFit(style.fit)} ${style.garment === 'jacket' && style.sleeve === 'none' ? 'vest' : style.garment}`,
    picks: OUTER[style.garment],
    avoid: `Light or fluid fabrics like lawn, chiffon or crepe de chine. They will not hold the collar, lapels and shoulders. ${STRETCH}`,
    note: 'Interface the front facings, collar and hems with a fusible weft interfacing.',
    lining: OUTER_LINING,
  };
}

/** Fabrics for a dress: the skirt's suggestions that also suit the bodice come first. */
export function dressFabrics(style: { fit: BodiceFit; neckline: Neckline; silhouette: Silhouette; length: Length; lengthCm?: number; structure?: Structure; noSeam?: NoSeam } & Partial<VolumeStyle>): FabricAdvice {
  // A dress cut whole on the bias, with no waist seam, wants a slip's cloth from shoulder to hem: the straight skirt it
  // is drawn from, and the darted bodice, would ask for crisp linen or twill, which stands stiff and boxy on the bias
  // (CLO fabric check, Ivory Bias Slip, Nov 22).
  if (style.noSeam === 'bias') {
    const slip = skirtFabrics({ silhouette: 'slip', length: style.length, lengthCm: style.lengthCm });
    return { ...slip, style: 'a bias-cut slip dress', avoid: SKIRT.slip.avoid, lining: BODICE_LINING };
  }
  const skirt = skirtFabrics({ ...style, fit: skirtFitOf(style.fit) });
  const bodice = bodiceFabrics({ fit: style.fit, neckline: style.neckline, structure: style.structure });
  // The boned bodice sets the cloth: the skirt is cut from the same firm fabric.
  if (style.structure === 'boned') return { ...bodice, style: `a boned dress with ${skirt.style}${/skirt$/.test(skirt.style) ? '' : ' skirt'}` };
  const both = skirt.picks.filter((p) => bodice.picks.some((b) => b.drape === p.drape && b.weight[0] === p.weight[0]));
  const rest = [...skirt.picks, ...bodice.picks].filter((p, i, all) => !both.includes(p) && all.findIndex((q) => q.name === p.name) === i);
  const words = volumeWords(style);
  const plain = words ? skirt.style.replace(` ${words}`, '') : skirt.style;
  return {
    style: `a dress with ${plain}${/skirt$/.test(plain) ? '' : ' skirt'}${words ? ` ${words}` : ''}`,
    picks: [...both, ...rest].slice(0, 3),
    // Both halves warn about fluid cloth for most styles; say it once.
    avoid: /fluid/i.test(skirt.avoid) && /fluid/i.test(bodice.avoid) ? bodice.avoid : `${bodice.avoid.replace(` ${STRETCH}`, '')} ${skirt.avoid}`,
    note: bodice.note ?? skirt.note,
    lining: BODICE_LINING,
  };
}

/** "Medium, crisp" or "Light to medium, fluid". */
export function pickTag(p: Pick<FabricPick, 'weight' | 'drape'>): string {
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return `${cap(p.weight.join(' to '))}, ${p.drape}`;
}

/** The style details a fabric warning can point to. */
export type Detail = 'shape' | 'fullness' | 'neckline' | 'fit' | 'structure' | 'leg';

/** A fabric warning, and the style detail that a different choice would fix. */
interface HeadsUp {
  text: string;
  about?: Detail;
}

/** The warnings for this fabric in this style, for the Fabric step in Style, each with the detail to change if a
 * change of style fixes it (Cat, Nov 14: a heads up where the fabric is picked, not only on Print). */
export function fabricHeadsUp(style: FabricStyle, f: MyFabric | undefined): HeadsUp[] {
  if (!f) return [];
  const out = f.weight || f.drape ? styleWarnings(style, f) : [];
  // A special cloth warns only against a skirt shape or a trouser leg (specialFabrics.ts), so that is the detail.
  const about: Detail | undefined = 'silhouette' in style ? 'shape' : 'leg' in style ? 'leg' : undefined;
  if (f.special) out.push(...specialWarnings(f.special, style).map((text) => ({ text, about })));
  return out;
}

interface FabricNote {
  level: 'ok' | 'warn' | 'info';
  text: string;
}

export type FabricStyle =
  | ({ garment: 'skirt'; silhouette: Silhouette; length: Length; lengthCm?: number; asymHem?: AsymHem } & Partial<VolumeStyle>)
  | { garment: 'bodice'; fit: BodiceFit; neckline: Neckline; structure?: Structure }
  | ({ garment: 'dress'; fit: BodiceFit; neckline: Neckline; silhouette: Silhouette; length: Length; lengthCm?: number; structure?: Structure; noSeam?: NoSeam } & Partial<VolumeStyle>)
  | { garment: 'trousers'; fit: Fit; leg: Leg }
  | TeeFabricStyle
  | LingerieFabricStyle
  | { garment: 'jacket' | 'coat'; fit: BodiceFit; sleeve?: string };

const weightRank: Record<Weight, number> = { light: 0, medium: 1, heavy: 2 };

/** How the fabric suits the style: a good match, or what to watch for. Empty until weight or drape is set. */
export function checkFabric(style: FabricStyle, f: MyFabric): FabricNote[] {
  const notes: FabricNote[] = [];
  const { weight, drape } = f;
  if (weight || drape) {
    const warns = styleWarnings(style, f);
    const advice = adviceFor(style);
    if (warns.length) notes.push(...warns.map(({ text }) => ({ level: 'warn' as const, text })));
    else {
      const close = advice.picks.some(
        (p) => (!drape || p.drape === drape) && (!weight || (weightRank[weight] >= weightRank[p.weight[0]] && weightRank[weight] <= weightRank[p.weight[p.weight.length - 1]])),
      );
      notes.push(
        close
          ? { level: 'ok', text: `Good match for ${advice.style}.` }
          : { level: 'info', text: `It will work for ${advice.style}, though the fabrics suggested on the style screen suit it best.` },
      );
    }
  }
  if (f.special) {
    notes.push(...specialWarnings(f.special, style).map((text) => ({ level: 'warn' as const, text })));
    notes.push({ level: 'info', text: SPECIALS[f.special].prewash });
  } else if (f.fibre) notes.push({ level: 'info', text: FIBRES[f.fibre].prewash });
  return notes;
}

/** The advice for any garment's style. */
export function adviceFor(style: FabricStyle): FabricAdvice {
  if (style.garment === 'skirt') return skirtFabrics(style);
  if (style.garment === 'bodice') return bodiceFabrics(style);
  if (style.garment === 'dress') return dressFabrics(style);
  if (style.garment === 'tee') return teeFabrics(style);
  if (style.garment === 'lingerie') return lingerieFabrics(style);
  if (style.garment === 'trousers') return trousersFabrics(style);
  return outerFabrics(style);
}

/** What to watch for with this fabric in this style. */
function styleWarnings(style: FabricStyle, { weight, drape, knit }: MyFabric): HeadsUp[] {
  if (style.garment === 'tee') return teeWarnings(style, { weight, drape, knit }).map((text) => ({ text }));
  if (style.garment === 'lingerie') return weight === 'heavy' ? [{ text: 'A heavy knit is too thick for lingerie or swimwear. Choose a light one.' }] : [];
  const out: HeadsUp[] = [];
  // `about` names the style detail that would fix it, for the link under the warning; advice that a change of
  // style wouldn't fix (tape it, hang it, interface it) has none.
  const push = (text: string, about?: Detail) => out.push({ text, about });
  const name = adviceFor(style).style;
  // A dress cut whole on the bias is checked as a slip, whatever skirt shape it was drawn from.
  const bias = style.garment === 'dress' && style.noSeam === 'bias';
  if (style.garment === 'skirt' || style.garment === 'dress') {
    const s = bias ? 'slip' : style.silhouette;
    if (drape === 'fluid' && (s === 'pencil' || s === 'straight')) push(`A fluid fabric on ${name} will cling and show every line underneath. Lining it helps.`, 'shape');
    if (drape === 'fluid' && s === 'a_line') push('A fluid fabric will soften the A shape so it hangs closer to the body.');
    if (weight === 'light' && s === 'pencil') push('A light fabric wrinkles and seats on a pencil skirt. Line it, or choose a medium weight.', 'shape');
    if (drape === 'crisp' && weight === 'heavy' && (s === 'trumpet' || s === 'half_circle' || s === 'circle')) push('A heavy, crisp fabric makes the flare stand out stiffly. A softer one swings better.', 'shape');
    else if (weight === 'heavy' && (s === 'half_circle' || s === 'circle')) push('Heavy fabric drags on the bias of a circle. Hang the skirt for two days before you hem it.');
    else if (drape === 'crisp' && s === 'trumpet') push('A crisp fabric makes the trumpet flare stand out. A soft or fluid one flutes better.', 'shape');
    for (const text of volumeWarnings(style, { weight, drape })) push(text, 'fullness');
    if ((style as { ruched?: boolean }).ruched && (drape === 'crisp' || weight === 'heavy')) push('Ruched sides need a soft, fluid fabric: a crisp or heavy one bunches into stiff ridges. Choose a crepe or a light satin.', 'fullness');
    if (s === 'slip' && drape === 'crisp') push('A crisp fabric will not mould to the body on the bias: it twists at the seams and stands away. Choose a fluid one, like silk satin, crepe de chine or viscose crepe.', 'shape');
    if (s === 'slip' && weight === 'heavy') push('A heavy fabric drops and grows on the bias under its own weight. Choose a light one, and hang the skirt for a day before you level the hem.', 'shape');
  }
  if (style.garment === 'bodice' || style.garment === 'dress') {
    if (style.neckline === 'cowl' && drape && drape !== 'fluid') push('A cowl needs a fluid fabric. A crisp or soft one stands away in ridges instead of falling into folds.', 'neckline');
    if (style.neckline === 'one_shoulder' && drape === 'fluid') push('A fluid fabric pulls at a one-shoulder edge. Stay-tape the edge firmly, and underline the bodice if it is very slippery.');
    // (On the bias the cloth moulds to the body, so a fluid one is what holds it close.)
    if (drape === 'fluid' && !bias && style.fit !== 'relaxed' && style.structure !== 'boned' && style.neckline !== 'cowl') push('A fluid fabric puckers at the darts and will not hold a fitted bodice. Underline it with cotton batiste, or choose a relaxed fit.', 'fit');
    if (weight === 'heavy' && style.fit !== 'relaxed') push('A heavy fabric makes thick darts and a bulky neckline. Face or line it with something light, and trim the seams well.', 'fit');
    if (drape === 'crisp' && weight === 'heavy' && style.fit === 'relaxed') push('A heavy, crisp fabric stands away from the body without darts.', 'fit');
    if (style.structure === 'boned' && (drape === 'fluid' || weight === 'light'))
      push('A boned bodice needs a firm fabric. A fluid or light one wrinkles over the coutil and shows the boning channels. Choose a medium weight, crisp cloth such as duchess satin or taffeta.', 'structure');
    if (style.neckline === 'cami' && style.structure !== 'boned' && weight === 'heavy') push('A heavy fabric drags on rouleau straps. Choose a light one.', 'neckline');
    if (style.neckline === 'boat' && drape === 'fluid') push('A boat neck in a fluid fabric can slide off the shoulder. Stay the neckline with tape.');
  }
  if (isOuterwear(style.garment)) {
    if (weight === 'light') push(`A light fabric will not hold the collar and shoulders of ${name}. Interface it throughout, or choose a medium or heavy weight.`);
    if (drape === 'fluid') push(`A fluid fabric collapses at the lapels and hem of ${name}. Choose a crisper cloth.`);
  }
  if (style.garment === 'trousers') {
    if (weight === 'light') push('Light fabric bags at the seat and knees in trousers, and can show through. Choose a medium weight, or line them.');
    if (drape === 'fluid' && style.leg !== 'wide') push(`A fluid fabric clings at the seat on ${name}. It suits a wide leg better.`, 'leg');
    if (drape === 'crisp' && weight === 'heavy' && style.leg === 'wide') push('A heavy, crisp fabric makes wide legs stand out instead of falling.', 'leg');
  }
  return out;
}

/** Extra ease (cm) for the fabric: heavy cloth takes up room with its own thickness. */
export function fabricEase(f: MyFabric | undefined, garment: FabricGarment): { waist: number; hip: number; bust: number } {
  if (!f || f.matchEase === false || (f.weight !== 'heavy' && !(f.special && SPECIALS[f.special].thick))) return { waist: 0, hip: 0, bust: 0 };
  return isLowerBody(garment) ? { waist: 0.5, hip: 1, bust: 0 } : { waist: 0.5, hip: 1, bust: 1 };
}

/** The fabric's extra ease in words: "0.5 cm more at the waist and 1 cm at the hip". */
export function easeWords(f: MyFabric | undefined, garment: FabricGarment): string {
  const e = fabricEase({ ...f, matchEase: true }, garment);
  if (isLowerBody(garment)) return `${e.waist} cm more at the waist and ${e.hip} cm at the hip`;
  if (garment === 'dress') return `${e.bust} cm more at the bust and hip, and ${e.waist} cm at the waist`;
  return `${e.bust} cm more at the bust (and at the hip on longer tops) and ${e.waist} cm at the waist`;
}

/** The toile's corrections with the fabric's ease added on top. */
export function withFabricEase(fit: SkirtFitting, f: MyFabric | undefined, garment: 'skirt'): SkirtFitting;
export function withFabricEase(fit: BodiceFitting, f: MyFabric | undefined, garment: 'bodice'): BodiceFitting;
export function withFabricEase(fit: SkirtFitting | BodiceFitting, f: MyFabric | undefined, garment: 'skirt' | 'bodice'): SkirtFitting | BodiceFitting {
  const e = fabricEase(f, garment);
  if (!e.waist && !e.hip && !e.bust) return fit;
  const add = (a: number | undefined, b: number) => (a ?? 0) + b;
  if (garment === 'skirt') {
    const s = fit as SkirtFitting;
    return { ...s, waistEase: add(s.waistEase, e.waist), hipEase: add(s.hipEase, e.hip) };
  }
  const b = fit as BodiceFitting;
  return { ...b, waistEase: add(b.waistEase, e.waist), bustEase: add(b.bustEase, e.bust), hipEase: add(b.hipEase, e.hip) };
}

/** "olive washed linen" or "medium, crisp linen", or undefined when nothing is recorded. */
export function describeFabric(f: MyFabric | undefined): string | undefined {
  if (!f) return undefined;
  const name = f.name?.trim();
  if (name) return name;
  const traits = [f.weight, f.drape].filter(Boolean).join(', ');
  const fibre = f.special ? SPECIALS[f.special].label.toLowerCase() : f.knit ? KNITS[f.knit].words : f.fibre ? FIBRES[f.fibre].label.toLowerCase() : '';
  return [traits, fibre].filter(Boolean).join(' ') || undefined;
}

/** The print's repeat in cm, when the maker entered one. */
export const printRepeat = (f: MyFabric | undefined) => (printOf(f) === 'checks' ? f?.checks?.repeat : f?.motif?.repeat);

/** Lines describing the fabric, for the PDF and the tech pack. Empty when nothing is recorded. */
export function fabricLines(f: MyFabric | undefined, garment: FabricGarment): string[] {
  if (!f || (!describeFabric(f) && !printOf(f))) return [];
  const name = f.name?.trim();
  const lines: string[] = [];
  const colour = colourWords(f.colour);
  if (name) lines.push(`Fabric: ${name}${colour ? `, ${colour}` : ''}`);
  else if (colour) lines.push(`Colour: ${colour}`);
  if (f.special) lines.push(`Cloth: ${SPECIALS[f.special].label.toLowerCase()}`);
  if (f.knit) lines.push(`Knit: ${KNITS[f.knit].words}`);
  if (f.fibre) lines.push(`Fibre: ${FIBRES[f.fibre].label.toLowerCase()}`);
  if (f.weight || f.drape) lines.push(`Weight and drape: ${[f.weight, f.drape].filter(Boolean).join(', ')}`);
  if (f.special) {
    lines.push(`Before cutting: ${SPECIALS[f.special].prewash}`);
    lines.push(`Press: ${SPECIALS[f.special].press}`);
    lines.push(...specialLines(f.special).map((l) => `${l.label}: ${l.text}`));
  } else if (f.fibre) {
    lines.push(`Before cutting: ${FIBRES[f.fibre].prewash}`);
    lines.push(`Press: ${FIBRES[f.fibre].press}`);
  }
  if (fabricEase(f, garment).hip) lines.push(`Ease: ${easeWords(f, garment)}, for the ${f.special ? SPECIALS[f.special].label.toLowerCase() : 'heavy cloth'}.`);
  lines.push(...printLines(printOf(f), printRepeat(f), garment));
  return lines;
}

const PREPARE_TITLE = 'Prepare your fabric';

/** The first sewing step: shrink, press and square the fabric before any pattern goes on it. */
function prepareStep(f: MyFabric | undefined): { title: string; text: string } {
  const wash = f?.special
    ? SPECIALS[f.special].prewash
    : f?.fibre
    ? FIBRES[f.fibre].prewash
    : 'Wash and dry your fabric the way you will wash the finished piece, so it shrinks now and not after you sew it. For wool, steam it all over instead; for silk, test a small square first.';
  if (f?.special === 'leather')
    return { title: PREPARE_TITLE, text: `${wash} Look the hide over from the right side, and chalk a ring on the wrong side around any scar, hole or thin patch, so no piece sits on one.` };
  return {
    title: PREPARE_TITLE,
    text: `${wash} Press it, then straighten the grain: snip into the selvedge, pull a thread across, or tear across, and trim the end along that line. Fold it with the selvedges together and check the cut end sits square. If it doesn't, pull gently on the bias, from the short corners, until it does.`,
  };
}

const CUT_TITLES: Partial<Record<PrintKind, string>> = { checks: 'Match the checks', motif: 'Place the motifs', border: 'Lay the border', oneway: 'Lay the one-way print' };

/** A cutting step for a special cloth or checks, after preparing it. */
function cutStep(f: MyFabric | undefined): { title: string; text: string }[] {
  const kind = printOf(f);
  const repeat = kind === 'oneway' ? f?.motif?.repeat : undefined;
  const print = [printCut(kind), repeat && repeat >= BIG_PRINT ? bigPrintCut(repeat) : undefined].filter(Boolean).join(' ') || undefined;
  if (!f?.special && !print) return [];
  const s = f?.special && SPECIALS[f.special];
  const text = [s?.cut, print, s?.sew].filter(Boolean).join(' ');
  // "How to cut", not "Cut": the step says how the cloth is cut and the next, "Cut out", cuts it. "Cut the sheer" then
  // "Cut out" read as two cloths to cut (tools walk, Dec 29).
  const title = s ? `How to cut the ${s.label.toLowerCase()}` : CUT_TITLES[kind!] ?? 'Lay the print';
  return [{ title, text }];
}

/** The sewing guide with the fabric named in the notions, its details listed, and the prepare step first. */
export function withFabric(guide: SewingGuide, f: MyFabric | undefined, garment: FabricGarment): SewingGuide {
  const name = describeFabric(f);
  return {
    ...guide,
    fabric: (() => {
      const lines = braidedHem(guide, fabricLines(f, garment));
      return lines.length ? [...lines, ...muslinLine(guide, lines, /muslin|calico|toile/i.test(f?.name ?? ''))] : lines;
    })(),
    notions: toolsListed(name ? guide.notions.map((n, i) => (i === 0 ? n.replace('woven fabric', name) : n)) : guide.notions, guide.steps),
    steps: wordsExplained(frenchSaidOnce(splitLongSteps(saidPlainly(guide.steps[0]?.title === PREPARE_TITLE ? guide.steps : [prepareStep(f), ...afterPrint(cutSingle(f?.special) ? guide.steps.map(unfolded) : guide.steps, cutStep(f))])))),
  };
}

/** A cloth cut single layer (a sheer, a satin) keeps the cutting step's places, but not its first words: the Ice Peplum's
 *  step said "Cut it in a single layer" and the next "Fold the fabric in half" (release walk, Dec 2). */
const FOLD_FIRST = /(^|\. )(Then f|F)old the (rest of the )?fabric in half with the selvedges together\. /;
// Then the step's own words for folded fabric, said for a single layer: the release walk (Dec 3) found the step still
// placing pieces "on the fold" and "on both layers so you get pairs" under its single-layer first sentence.
const SINGLE_WORDS: [RegExp, string][] = [
  [/\bPlace ([^.]*?) on the fold, and ([^.]*?) on both layers so you get (pairs|a pair)( of each)?/g, 'Cut $1 whole, each from its traced copy, and $2 twice, turning the pattern over for the second, so you get $3$4'],
  [/\bPlace ([^.]*?) on both layers too, so you get (pairs|a pair)( of each)?/g, 'Cut $1 twice too, turning the pattern over for the second, so you get $2$3'],
  [/\bPlace ([^.]*?) on both layers so you get (pairs|a pair)( of each)?/g, 'Cut $1 twice, turning the pattern over for the second, so you get $2$3'],
  [/\bPlace ([^.]*?) on the fold\b/g, 'Cut $1 whole, from the traced copy'],
  [/ with its fold end on the fold, so it opens out into one long strip/g, ' whole, from its traced copy, as one long strip'],
];
const unfolded = (st: SewingGuide['steps'][number]): SewingGuide['steps'][number] =>
  FOLD_FIRST.test(st.text) ? { ...st, text: SINGLE_WORDS.reduce((t, [re, to]) => t.replace(re, to), st.text.replace(FOLD_FIRST, (_, lead: string) => `${lead}Keep the fabric single layer, as in the step before. `)) } : st;

/** A sheer's card promises a hem rolled narrow; the big peplum is hemmed on horsehair braid instead, and the two said
 *  different things (pretend tester DM walk, Nov 19). The card names the braid, and keeps the narrow hem when another
 *  step still hems narrowly. (A step that only has the word, a French seam's "narrow ridge", is not a hem: the peplum's
 *  card promised a rolled hem that no step sewed; pretend tester FP walk, Dec 9.) */
function braidedHem(guide: SewingGuide, lines: string[]): string[] {
  if (!guide.steps.some((st) => st.text.includes('horsehair braid'))) return lines;
  const narrow = guide.steps.some((st) => /\bnarrow(ly)?( [\w-]+){0,2} hem|\bhem (rolled|turned|stitched) narrow/i.test(st.text) && !st.text.includes('horsehair braid'));
  return lines.map((l) => l.replace('a 1 cm hem rolled narrow', narrow ? 'a 1 cm hem rolled narrow, the peplum hem on horsehair braid' : 'the peplum hem on horsehair braid'));
}

/** The cloth's cutting step goes after the printing step: the Ice Peplum said "Cut the sheer" before "Print and check the
 *  size" (pretend tester DM walk, Nov 19). With no printing step it leads, as before. */
function afterPrint(steps: SewingGuide['steps'], cut: { title: string; text: string }[]): SewingGuide['steps'] {
  const at = steps.findIndex((st) => st.text.includes(PRINT_FIRST));
  return at < 0 ? [...cut, ...steps] : [...steps.slice(0, at + 1), ...cut, ...steps.slice(at + 1)];
}

/** The couture route's cloth: from the recorded fibre when there is one. */
export const clothFor = (f: MyFabric | undefined, fallback: Cloth): Cloth => (f?.special ? SPECIALS[f.special].cloth : f?.fibre ? FIBRES[f.fibre].cloth : fallback);
