// Which garments are launched, and which are still in testing (Cat, 2026-10-20: lead with the dress, skirt and bodice
// until the stage 1 fit gate passes). Every garment stays usable; the others carry a quiet "In testing" tag, so one
// unproven garment can't hurt the launch garments' name. Move a garment here once sewists score it 4 of 5 or better.
import type { Garment } from './measurements';
import { ownerViewOn } from './ownerView';

export const LAUNCH_GARMENTS: Garment[] = ['skirt', 'bodice', 'dress'];

export const IN_TESTING = 'In testing';

/** What the tag means, said once under a question that has one (clarity review A1, Nov 22). */
// Said as "not passed its fit test yet", not "not yet sewn": testers are sewing some garments in testing now (the
// Chocolate Barrel Trouser is a pair of trousers), and the old words told them their own piece wasn't being sewn
// (the Nov 22 walk).
// Starts with the star the choices carry now in place of a boxed tag (Cat picked A, Nov 29), so the line reads as its key.
export const TESTING_WHY = '* In testing: you can use it now, but it hasn\'t passed our fit test yet.';

/** True for a garment that hasn't passed its fit test yet. */
export const inTesting = (g: Garment | undefined) => !!g && !LAUNCH_GARMENTS.includes(g);

/** The one line that says which garments are still in testing, under the list of what to make (the aesthetic
 *  review, 2026-10-21: said once, not on every garment). */
export function testingNote(name: (g: Garment) => string, garments: readonly Garment[]): string | undefined {
  const names = garments.filter(inTesting).map(name);
  if (!names.length) return undefined;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `In testing, not yet through our fit test: ${list}.`;
}

/** Every tool that carries the "In testing" tag, and what takes the tag off. One list, so nothing built stays tagged by
 *  accident (Cat, 2026-10-28): the Account page's "Still in testing" and docs/SHIP-LIST.md both read it, and
 *  launch.test.ts fails the build if a tag on any screen isn't here, an entry here is on no screen, or the ship list
 *  has drifted. Taking a tag off is deleting its entry and its tag; garments come off by moving to LAUNCH_GARMENTS. */
export type TestingTool =
  | 'draw_lines'
  | 'draw_round'
  | 'body_double'
  | 'prints'
  | 'any_colour'
  | 'exact_colour'
  | 'pro_files'
  | 'size_run'
  | 'check_file'
  | 'client_book'
  | 'collection'
  | 'projector'
  | 'new_details'
  | 'oversized'
  | 'low_peplum'
  | 'oversized_outer'
  | 'plunge'
  | 'high_low_peplum'
  | 'fullness'
  | 'big_peplum'
  | 'jacket_collars'
  | 'flared_jacket'
  | 'drop_yoke'
  | 'low_rise'
  | 'bias_mini'
  | 'bias_dress'
  | 'polo_collar'
  | 'trouser_ruffle'
  | 'slip_slit'
  | 'shift_waist'
  | 'button_shift'
  | 'oversized_cuff'
  | 'trouser_pleats'
  | 'belt_loops'
  | 'balloon_peplum'
  | 'waist_plunge'
  | 'full_sleeve'
  | 'flared_sleeves'
  | 'lantern_sleeves'
  | 'gigot_sleeves'
  | 'history_details'
  | 'lace'
  | 'cropped_top'
  | 'sleeveless_outer'
  | 'fabric_photo'
  | 'trim_band'
  | 'fabric_feel'
  | 'front_pockets'
  | 'barrel_leg'
  | 'trouser_rise'
  | 'back_welts'
  | 'tank_tee'
  | 'boxy_tee'
  | 'flap_pockets'
  | 'wide_sleeves'
  | 'chest_pocket'
  | 'pattern_tools'
  | 'describe_fit'
  | 'read_aloud'
  | 'menswear'
  | 'read_right'
  | 'sewn_fit'
  | 'look_like_you';

export const TESTING_TOOLS: Record<TestingTool, { name: string; where: string; proof: string }> = {
  draw_lines: { name: 'Draw your lines', where: 'Style, Draw on your form', proof: 'fit testers draw a hem, a neckline and a side and the pattern follows' },
  draw_round: { name: 'Draw on it all round', where: 'Draw your lines, the all round switch', proof: 'three testers draw a hem and a side on the turning garment and get the same pattern as drawn flat' },
  body_double: { name: 'Body Double', where: 'Account and the form page', proof: 'one padded form checked against its person' },
  prints: { name: 'Prints beyond checks', where: "What's the print?, About your fabric", proof: 'three testers cut a one-way or border print from the cutting layout' },
  any_colour: { name: 'Any colour', where: 'the colour dots on the Fabric tab', proof: 'shop colourways match the picked colour on five fabrics' },
  // Cat broke the freeze for it (2026-11-07, every gap in the design flexibility rating).
  fabric_feel: { name: 'Fabric feel', where: 'Feel, under All round', proof: 'five testers set the Feel to their own cloth and say All round hangs as it does' },
  fabric_photo: { name: 'Your own fabric, photographed', where: 'Your photo on the Fabric tab', proof: 'five testers photograph their own fabric and say the drawing looks like their cloth' },
  // Cat, Dec 6: her linen sheet's hemstitch band on the lower half of the sleeves.
  trim_band: { name: 'Embroidery band', where: 'Embroidery band on the Fabric tab', proof: 'a sleeve cut with its hem on a sheet\'s hem is sewn and its band sits where the pattern marks it' },
  exact_colour: { name: 'Exact colour', where: 'under Any colour', proof: 'the first custom-dyed order delivered and matched' },
  pro_files: { name: 'Pro files', where: 'More files on Print', proof: 'one factory or dressmaker cuts from the pack' },
  size_run: { name: 'Size run', where: 'Print, For production', proof: 'a graded run sewn in two sizes' },
  check_file: { name: 'Check any pattern file', where: 'Account', proof: 'five outside files walked with no false alarm' },
  client_book: { name: 'Client book', where: 'Account', proof: 'one dressmaker keeps three clients in it' },
  collection: { name: 'The collection and the Archive', where: 'the Collection heading', proof: 'drop 01 published' },
  // Cat broke the freeze for it (2026-10-28), modelled on the free Pattern Projector app.
  projector: { name: 'Projector mode', where: 'Print, Projector, and inside projector mode', proof: 'two sewists cut a garment with it on their own projectors' },
  // Cat broke the freeze for these too (2026-10-28), so a photo can name them.
  // Cat broke the freeze for the big shirt (2026-10-31), so the Parma Shirt can be cut oversized and long.
  // Cat broke the freeze for it too (2026-10-31), for the SS27 peplum top's longer, cinched look.
  low_peplum: { name: 'Lowered peplum', where: 'the Peplum chips on a top longer than the waist', proof: 'two testers sew a peplum lowered 6 to 9 cm and the waist stays nipped in above it' },
  // And for the big jacket (2026-10-31), so the stone jacket from her picture can be cut.
  oversized_outer: { name: 'Oversized jackets and coats', where: 'the Oversized fit chip on a jacket or coat', proof: 'two testers sew an oversized jacket and it hangs open and straight, the dropped shoulders sitting past their own' },
  // And for the plunging slip (2026-10-31): a V nearly to the waist on narrow straps.
  plunge: { name: 'Plunging V neckline', where: 'the Plunge neckline chip on a top or dress', proof: 'two testers sew a plunging slip and the V lies flat to the body without gaping' },
  // And for the lilac top's peplum (2026-10-31), dropping longer at the back.
  high_low_peplum: { name: 'High-low peplum', where: 'the Peplum hem chips on a top with a peplum', proof: 'two testers sew a high-low peplum and it falls smoothly from the sides to the longer back' },
  // And for a fuller gathered skirt (2026-10-31), so the ivory D1 dress can swing.
  fullness: { name: 'Gathered skirt fullness', where: 'the Gathers chips on a gathered skirt or dress skirt', proof: 'two testers sew a Full or Dramatic gathered skirt and the gathers sit evenly into the waist' },
  // And for a bigger peplum on the ice-blue top (2026-10-31).
  big_peplum: { name: 'Big peplum', where: 'the Peplum size chips on a top with a peplum', proof: 'two testers sew a big peplum and it stands out evenly from the waist' },
  // And for more fashion-forward jackets and coats (2026-10-31).
  // And for the skirt to match it: fitted over the hip, full below (2026-10-31).
  drop_yoke: { name: 'Drop-yoke skirt', where: 'the One, drop yoke chip under Tiers on a skirt', proof: 'two testers sew a drop-yoke skirt and the yoke lies smooth over the hip, the gathers falling evenly below it' },
  // From Cat's ivory-shirt picture (2026-11-01, "a shirt with oversized cuffs").
  oversized_cuff: { name: 'Oversized shirt cuffs', where: 'the Oversized cuff chip on a long straight or bishop sleeve', proof: 'two testers sew oversized cuffs and they sit loose and level over the hand, the buttons lining up' },
  // Four from Cat's two SS27 runway pictures for Look 09 (2026-11-06): a puffed peplum top and a sheer lace plunge blouse.
  balloon_peplum: { name: 'Balloon peplum', where: 'the Balloon chip under Peplum on a top', proof: 'two testers sew a balloon peplum in a crisp cloth and it puffs out and turns under all round' },
  waist_plunge: { name: 'Plunge to the waist', where: 'the To the waist chip under Plunge depth on a plunge neckline', proof: 'two testers sew a plunge to the waist and the V lies flat without gaping' },
  // Cat, Dec 7: bell and trumpet sleeves, from a slash-and-spread drawing; she asked for every option on the sheet.
  flared_sleeves: { name: 'Bell and trumpet sleeves', where: 'the Bell and Trumpet chips under Sleeve shape', proof: 'two testers sew a bell and a trumpet sleeve and each sets into the armhole without puckers and hangs evenly to a level hem' },
  gigot_sleeves: { name: 'Gigot sleeves', where: 'the Gigot chip under Sleeve shape', proof: 'two testers sew a gigot sleeve and its gathered head sits up evenly over the shoulder without dragging, the forearm closing smoothly to the wrist' },
  history_details: { name: 'From history details', where: 'the From history row and its Amount dial on the top and dress Style pages', proof: 'two testers each add a history detail to a modern top or dress, at Bold or Runway, and it sews up as drawn' },
  lantern_sleeves: { name: 'Lantern sleeves', where: 'the Lantern chip under Sleeve shape', proof: 'two testers sew a lantern sleeve and its two pieces join smoothly at the lantern seam, the sleeve standing out round the arm and setting into the armhole without puckers' },
  full_sleeve: { name: 'Full puff, bishop, bell, trumpet and lantern sleeves', where: 'the Full chip under Sleeve fullness on a puff, bishop, bell, trumpet or lantern sleeve', proof: 'two testers sew a full bishop sleeve and it gathers evenly into its cuff, and two a full bell or trumpet and it hangs to a level hem without dragging at the armhole, and two a full lantern and it stands out evenly at its seam' },
  lace: { name: 'Lace drawn on the turning garment', where: 'All round, with a lace fabric picked', proof: 'the lace drawing matched against two bought laces' },
  // Cat's SS27 balloon-top picture again (2026-11-06, round 4): the top cut off under the bust, the peplum hanging from there.
  cropped_top: { name: 'Cropped top', where: 'the Cropped chip under Length on a top', proof: 'two testers sew a cropped top and its hem sits under the bust without riding up' },
  sleeveless_outer: { name: 'Sleeveless jacket (waistcoat)', where: 'the Sleeveless chip under Sleeves on a jacket or coat', proof: 'two testers sew a sleeveless jacket and its armholes lie flat and close to the body, bagged out cleanly with the lining' },
  // For the SS27 black knife-pleat skirt (Cat, 2026-11-01: "make the skirt low rise"; design options need no flag).
  low_rise: { name: 'Low-rise skirt', where: 'the Rise chips on a skirt', proof: 'two testers sew a low-rise skirt and it sits level on the hip without slipping, the hem where it was' },
  // For the SS27 shell top and bias mini (Cat, 2026-11-02: "Mini"; a design option, no freeze flag).
  // For SS27 Look 07, from Cat's picture of a bias maxi with no waist seam (2026-11-11: "Build bias"; a design option, no freeze flag).
  bias_dress: { name: 'Bias slip dress', where: 'the Bias slip chip under Cut on a dress', proof: 'two testers sew a bias slip dress and it goes on over the head, clings at the hip and hangs level without twisting, the neckline lying flat' },
  bias_mini: { name: 'Bias slip mini', where: 'the Slip chip on a skirt cut above the knee', proof: 'two testers sew a bias slip mini and it moulds over the hip and swings without twisting, the hem level' },
  // For the SS27 cropped polo set from Cat's picture (2026-11-02, "Let's make it this"; a design option, no flag).
  polo_collar: { name: 'Open polo collar', where: 'the Open polo chip under Collar on a top', proof: 'two testers sew an open polo collar and the slit lies flat and open, the collar points sitting level on the chest' },
  // For the SS27 black cropped flares from Cat's picture (2026-11-02, "Let's do these in black").
  trouser_ruffle: { name: 'Ruffled trouser hem', where: 'the Hem chips on trousers', proof: 'two testers sew ruffled hems and the gathers sit evenly round each leg, the trousers ending where they set them' },
  // For the SS27 lavender bias slip (Cat, 2026-11-02: "Can the lavender skirt have a high side slit").
  slip_slit: { name: 'Bias slip side slit', where: 'the Side chip under Slit on a bias slip skirt', proof: 'two testers sew a slit bias slip and the slit edges hang straight without stretching or flaring, the top holding' },
  shift_waist: { name: 'Shift waist darts', where: 'the Waist darts chip under Waist on a shift dress', proof: 'two testers sew a shift with the waist darts and the front hangs clean under the bust, the back skimming, the hem level' },
  // The seam test set, Dec 23: a denim shirt dress and a T-shirt dress, read right as shifts, were drawn with a waist seam (Cat: apply).
  button_shift: { name: 'Button-front shift', where: 'the Buttons chip under Closure on a shift dress', proof: 'two testers sew a button-front shift and the front hangs straight and closed, the facings lying flat to the hem' },
  // For the SS27 gold python Bermuda, loose and pleated like the season's runway shorts (Cat, 2026-11-05: "R1 with pleats").
  trouser_pleats: { name: 'Front pleats on trousers', where: 'the Front pleats chips on trousers', proof: 'two testers sew a pleated front and the pleats lie flat and even from the waistband, releasing into the leg without pulling' },
  // Cat's styling options round 1 (Nov 7 2026: "Apply your picks", P1 and P3).
  front_pockets: { name: 'Patch and slant pockets on skirts and dresses', where: 'the Patch and Slant front chips under Pockets on a skirt or dress', proof: 'two testers sew patch pockets and two sew slant pockets, and each lies flat on the hip without gaping, the slant opening staying closed when standing' },
  barrel_leg: { name: 'Barrel-leg trousers', where: 'the Barrel chip under Leg on trousers', proof: 'two testers sew barrel-leg trousers and the leg curves out evenly round the knee and in to the ankle, with no break in the side seam' },
  // Cat, 2026-11-07: "Yes add rise picker" (low rise was only drawn on the form before).
  trouser_rise: { name: 'Low and high rise trousers', where: 'the Low and High chips under Rise on trousers', proof: 'two testers sew a low rise and two a high rise, and each waistband sits where they picked, level all round, without gaping at the back' },
  back_welts: { name: 'Back welt pockets on trousers', where: 'the Welt chip under Back pockets on trousers', proof: 'two testers sew back welt pockets and they lie flat and level with the waist, the corners clean, the shortened darts smooth over the seat' },
  tank_tee: { name: 'Tank', where: 'the None (tank) chip under Sleeves on the T-shirt', proof: 'two testers sew a tank and the armhole bands lie flat against the body with no gaping at the front or under the arm' },
  boxy_tee: { name: 'Boxy drop-shoulder T-shirt', where: 'the Dropped, boxy chip under Shoulder on the T-shirt', proof: 'two testers sew a boxy tee and the shoulder seam sits evenly down the arm, the sleeve going in with no puckers' },
  flap_pockets: { name: 'Flap pockets on jackets and coats', where: 'the Flap chip under Pockets on a jacket or coat', proof: 'two testers sew flap pockets and the jets are even, the flap lies flat over the opening and the corners are clean' },
  wide_sleeves: { name: 'Wide sleeves on jackets and coats', where: 'the Wide chip under Sleeve width on a jacket or coat', proof: 'two testers sew wide sleeves and they hang straight and roomy from the shoulder, going into the armhole without puckers' },
  chest_pocket: { name: 'Chest welt pocket on jackets and coats', where: 'the Welt chip under Chest pocket on a jacket or coat', proof: 'two testers sew a chest pocket and it sits level with the slight rise toward the side, clear of the lapel, flat over the chest' },
  // Shown but not pickable while this fit round tests womenswear only (Cat, Nov 14); see menswearOpen below.
  menswear: { name: 'Menswear form', where: 'the form choice on the first measuring page and Your form', proof: 'a menswear fit round is run and two testers sew a menswear toile that fits' },
  pattern_tools: { name: 'Draw a line on the pattern', where: 'Style, Pattern, Move points: a line drawn across a piece to spread it, add fullness or make a new piece', proof: 'two testers spread or cut a piece with a drawn line and sew it as edited, and it hangs as the edited pattern shows' },
  // Cat, 2026-11-28: "Yes I want that", a box at the top of the fitting page that reads what someone sees on their toile.
  describe_fit: { name: 'Describe your toile', where: 'Cut it, I’ve tried on my toile, the box at the top of What do you see?; for fit testers, a name-only box under Tester on Your account', proof: 'five testers describe their toile in their own words and the problems it ticks are the ones a pattern cutter would pick' },
  // Cat, Dec 5: "Yes" to voiceovers on the sewing steps, then "Devices voice".
  read_aloud: { name: 'Read this step aloud', where: 'Sewing mode, top left', proof: 'five testers sew a step with it read aloud and say the voice is clear and reads the step as written' },
  // Cat, Dec 18: "Build both", two feedback loops in the app (the Fit department's plan, feedback-loops in project files).
  sewn_fit: { name: 'How did it fit? after sewing', where: 'Sew it, once every step is sewn (not for fit testers, who have their tester form)', proof: 'twenty sewists answer it and the fit department reads every sent answer against the measurements, with no answer found muddled or misread' },
  look_like_you: { name: 'Does this look like you?', where: 'Measure, Do these look right?, under the numbers (not for fit testers)', proof: 'twenty people answer it and those who tap Not quite go back to the number they picked and measure it again' },
  belt_loops: { name: 'Belt loops on trousers', where: 'the Belt loops chips on trousers', proof: 'two testers sew the five loops and a belt sits level in them, the loops clear of the pockets and the fly' },
  // And for the flared lilac blazer from Cat's plaid-blazer picture (2026-10-31).
  flared_jacket: { name: 'Flared jacket and coat hem', where: 'the Flared chip below the waist on a jacket or coat', proof: 'two testers sew a flared jacket and it stays close at the waist, kicking out evenly over the hips with a level hem' },
  jacket_collars: { name: 'Peak, shawl and funnel collars, wide and plunging lapels', where: 'the Collar and Lapels chips on a jacket or coat', proof: 'two testers sew a peak or shawl lapel and it rolls cleanly from the break point, the collar sitting flat at the back neck' },
  oversized: { name: 'Oversized and long tops', where: 'the Oversized fit and Long length chips on the top', proof: 'two testers sew an oversized long shirt and it hangs straight, its sleeves lifting without pulling' },
  new_details: { name: 'Ruffles, ruching, cape and balloon hem', where: 'the chips for each on the Style screens', proof: 'three testers sew a ruffled hem, ruched sides and a cape and each hangs as drawn' },
  // Cat, Dec 18: every photo read asks, so the reader keeps learning; each shared miss can become a seam test case.
  read_right: { name: 'Did we read it right? after a photo', where: 'Photo-to-pattern, the result screen', proof: 'twenty sewists answer it and every Not quite with a shared photo is checked against the photo, with none misfiled' },
};

/** What takes a garment's tag off: moving it to LAUNCH_GARMENTS once sewists score it at the fit gate. */
export const GARMENT_PROOF = 'sewists score it 4 of 5 or better';

/** Everything still tagged, for the Account page and the ship list: garments first, then tools. */
export function stillInTesting(name: (g: Garment) => string, garments: readonly Garment[]): { name: string; proof: string; where?: string }[] {
  const gs = garments.filter(inTesting).map((g) => ({ name: `${name(g)[0].toUpperCase()}${name(g).slice(1)}`, proof: GARMENT_PROOF }));
  const ts = (Object.keys(TESTING_TOOLS) as TestingTool[]).map((k) => ({ name: TESTING_TOOLS[k].name, proof: TESTING_TOOLS[k].proof, where: TESTING_TOOLS[k].where }));
  return [...gs, ...ts];
}

/** The style options under the new_details tool, by option group: their chips carry its In testing tag. */
const OPTIONS_IN_TESTING: Record<string, readonly string[]> = {
  volume: ['ruffle', 'balloon', 'ruched'],
  ruched: ['ruched'],
  collar: ['cape'],
  sleeveCuff: ['ruffle', 'turnback'],
  belt: ['side_tie'],
};

export const optionInTesting = (group: string, id: string) => !!OPTIONS_IN_TESTING[group]?.includes(id);

/** The top's chips under the oversized tool. */
const OVERSIZED_OPTIONS: Record<string, readonly string[]> = { fit: ['oversized'], length: ['long'] };
export const oversizedInTesting = (group: string, id: string) => !!OVERSIZED_OPTIONS[group]?.includes(id);

/** Menswear stays on the form choice but can't be picked while this fit round tests womenswear only (Cat, Nov 14),
 *  with the "In testing" tag. The menswear checks open it with this switch, and keepMenswear opens it for good on a
 *  browser that already drafts on it, so switching to womenswear and back never locks anyone out. */
const MENSWEAR_KEY = 'maison-trace-menswear';
export function menswearOpen() {
  // The owner sees menswear open on their own signed-in devices (src/ownerView.ts).
  if (ownerViewOn) return true;
  try {
    return localStorage.getItem(MENSWEAR_KEY) === 'on';
  } catch {
    return false;
  }
}
export function keepMenswear() {
  // Not on the owner view: it opens menswear only while the owner is signed in, so nothing stays open after sign-out.
  if (ownerViewOn) return;
  try {
    localStorage.setItem(MENSWEAR_KEY, 'on');
  } catch {
    // Storage blocked: the form choice still keeps menswear for this visit (MeasureStepsScreen's onMenswear).
  }
}

/** A link with ?menswear=on opens menswear on that device for good, so someone designing menswear before its fit round
 *  can pick it without touching the browser's storage by hand. Everyone else still sees it shut. */
export function menswearFromLink(search: string) {
  if (new URLSearchParams(search).get('menswear') === 'on') keepMenswear();
}

// Read once, when the app loads, before the address is tidied (the tester link and ?go are taken out of it).
if (typeof location !== 'undefined') menswearFromLink(location.search);
