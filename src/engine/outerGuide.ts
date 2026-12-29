// Plain-language sewing steps for a jacket or a coat, in the app and at the end of the PDF: interfacing,
// the shell, the collar and facings, set-in sleeves, then a bagged lining. Plain ASCII only: the PDF's
// standard font has no curly quotes.
import { SEAM_WIDTHS, SeamWidths } from './allowances';
import type { SewingGuide, SewStep } from './instructions';
import { LINING_JUMP_SEW, type OuterDraft } from './outerwear';
import { PRINT_FIRST } from './printFirst';

const n1 = (v: number) => `${v} cm`;
const tailoredWord = (names: string[]) => (names.includes('Top sleeve') ? 'top and under sleeves' : 'sleeves');

/** A list in words: "a", "a and b", "a, b and c". The marks to chalk read "the buttonholes, the roll line." with two
 *  and "the darts, the buttonholes and the pocket boxes and the top of the vent" with four (sewing instructions review, Nov 28). */
const listed = (items: string[]) => {
  const all = items.filter(Boolean);
  return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`;
};

export function outerGuide(
  d: OuterDraft,
  fabricM: number,
  finish: {
    seams?: SeamWidths;
    width?: number;
    liningM?: number;
    interfacingM?: number;
  } = {},
): SewingGuide {
  const sw = finish.seams ?? SEAM_WIDTHS.home;
  const seam = n1(sw.seam);
  const curve = n1(sw.curve);
  const kind = d.kind;
  const [over, under] = d.lapsLeft ? ['left', 'right'] : ['right', 'left'];
  const names = d.pieces.map((pc) => pc.name);
  const princess = names.some((n) => /side front/i.test(n));
  // A princess front may have no front lining: the facing is then the whole centre front panel, cut to
  // the princess seam, and the side front lining joins it there.
  const panelFacing = princess && !names.some((n) => /^front lining$/i.test(n));
  const collar = names.includes('Collar') ? (d.lapel ? 'notched' : 'stand') : d.hood ? 'hood' : 'none';
  const raglan = names.some((n) => /^Raglan sleeve front$/.test(n));
  // The front lining stops at the facing, so the top of the facing is part of the lining's shoulder seam. With no
  // sentence for it that short edge was sewn nowhere (steps against pieces check, Dec 23).
  const facingToShoulder = !panelFacing && d.pieces.some((pc) => pc.name === 'Front facing' && pc.outline.tags.includes('shoulder'));
  const zip = d.buttons.at.length === 0;
  const rib = d.rib;
  const sleevesWord = raglan ? 'raglan sleeve fronts and backs' : tailoredWord(names);
  const pockets = names.includes('Patch pocket');
  const welts = names.includes('Welt');
  // Flap pockets and the chest welt (In testing).
  const flaps = names.includes('Pocket flap');
  const chest = names.includes('Chest welt');
  const bagCount = (welts || flaps ? 4 : 0) + (chest ? 2 : 0);
  const bagWords = bagCount ? `, and ${bagCount === 2 ? 'two' : bagCount === 4 ? 'four' : 'six'} pocket bags${flaps ? ' and the two flap linings' : ''}` : '';
  const tailored = names.includes('Top sleeve');
  // Sleeveless (a waistcoat, In testing): no sleeves to cut, set in or line; the armholes are bagged out with the lining.
  const bare = !!d.sleeveless;
  const vent = d.vent;
  // (Named a vest in the steps when it has no sleeves: Fable cut check of the Look 02 vest, Nov 11.)
  const word = bare ? 'vest' : kind;
  // A seam across the chest (the Look 02 vest): the front and back are each cut in two, a yoke above the seam.
  const yoked = !!d.chestSeam;
  // Cut on the fold without a vent, so there is one back yoke (Fit audit's steps check, Nov 27).
  const backYokes = vent ? 'each back yoke' : 'the back yoke';
  // A vest's notches are on its armholes and chest seam, none on the side seams, the facings or the back neck: the
  // steps said to match notches there (Fit audit's steps check, Nov 27). Sleeved jackets keep their wording.
  const sideMatch = bare ? 'matching the underarms and the hems' : 'matching the notches';
  const darts = !princess && d.base.bustDart > 0.3;
  const waistDarts = !princess && (d.base.waistDarts.front > 0.3 || d.base.waistDarts.back > 0.3);
  const count = d.buttons.at.length * d.buttons.columns.length + (d.buttons.show?.columns.length ?? 0);
  const holes = d.buttons.at.length;
  const hem = d.pieces[0].allowances['opening-hem'] ?? 4;
  const sleeveHem = d.sleeve.pieces[0].allowances.hem ?? 4;
  const width = finish.width ?? 140;

  const notions = [
    // Named like every other garment's, the cloth and its width: the vest's read "1.8 m of 115 cm wide fabric" with no
    // fibre, and its lining gave no width (FR walk, Dec 9).
    `${fabricM} m of woven fabric, ${width} cm wide`,
    ...(finish.liningM ? [`${finish.liningM} m of lining, ${width} cm wide`] : []),
    `${finish.interfacingM ?? (kind === 'coat' || bare ? 1.5 : 1)} m of fusible weft interfacing`,
    ...(bare ? ['3 m of 1 cm fusible stay tape, for the armholes and the roll line'] : []),
    ...(d.tapedRoll && !bare ? ['1.5 m of 1 cm fusible stay tape, for the roll lines'] : []),
    ...(zip
      ? [`An open-ended (separating) zip, about ${Math.round(d.lengthCm - (rib ? rib.hem : 0))} cm long: buy the nearest length and set its bottom stop at the ${rib ? 'hem band seam' : 'hem'}`]
      : [`${count} button${count === 1 ? '' : 's'}, ${n1(d.buttons.sizeCm)} across${d.buttons.columns.length > 1 ? `, plus one small button for the inside` : ''}`]),
    ...(rib ? [`0.3 m of rib knit (tubular or 2x2 rib) for the hem band${bare ? '' : ' and cuffs'}`] : []),
    ...(d.pads ? [`A pair of set-in shoulder pads, ${d.pads < 1 ? `${Math.round(d.pads * 10)} mm` : n1(d.pads)} thick: the shoulders are drafted for them`] : []),
    ...(bagCount ? ['A strip of lining or pocketing for the pocket bags'] : []),
    zip ? 'Matching thread' : 'Matching thread, and silk buttonhole twist if you sew the buttonholes by hand',
  ];

  const steps: SewStep[] = [
    {
      title: 'Print and check the size',
      text: PRINT_FIRST + ' Cut each page along the solid line marked CUT on its left and top edges, lay it over the page before it, its cut edge on the line there, so the half diamonds make whole ones, and tape, matching the row letters and column numbers.',
    },
    {
      title: 'Cut the fabric',
      text: `Fold the fabric in half with the selvedges together. Cut the ${princess ? 'centre fronts, side fronts, side backs' : yoked ? 'fronts and front yokes' : 'fronts'}${vent ? (yoked ? ', the backs and back yokes' : ', the backs') : ''}${bare ? '' : ` and the ${sleevesWord}`} on both layers so you get pairs${vent ? '' : yoked ? ', and the back and the back yoke on the fold' : ', and the back on the fold'}. Cut the front facings${collar === 'hood' ? ' and the two hood pieces' : collar !== 'none' ? ' and the collar (twice, where its piece says cut 2: one is the under collar)' : ''}${rib ? `, and the hem band${bare ? '' : ' and cuff bands'} from rib knit, the ribs running across the band` : ''}${pockets ? ' and the pockets' : ''}${welts ? ', the welts and the pocket facings' : ''}${flaps ? ', the pocket flaps, the jets and the pocket facings' : ''}${chest ? ', the chest welt and its facing' : ''} too. Keep each grain arrow parallel to the selvedge. Snip the notches and chalk-mark ${listed([darts || waistDarts ? 'the darts' : '', zip ? 'the centre front' : 'the buttonholes', d.lapel ? 'the roll line' : '', pockets ? 'the pocket corners' : '', welts || flaps ? 'the pocket boxes' : '', chest ? 'the chest pocket box on the left front only' : '', vent ? 'the top of the vent' : ''])}.`,
    },
    {
      title: 'Cut the lining',
      text: vent
        ? `Cut the ${panelFacing ? '' : 'front linings, '}${princess ? 'side front linings, ' : ''}two back linings${princess ? ', side back linings' : ''}${bare ? '' : ` and the ${raglan ? 'raglan sleeve linings' : tailored ? 'top and under sleeve linings' : 'sleeve linings'}`} from the lining fabric${bagWords}. Cut the left back lining on the main line and the right one on the second line, which stops short at the vent. Each back lining is wider at the centre back for a pleat that gives you room to reach forward.${panelFacing ? ' There is no front lining: the front facing is the whole centre front panel, cut to the princess seam.' : ''}`
        : `Cut the ${panelFacing ? '' : 'front linings, '}${princess ? 'side front linings, ' : ''}the back lining on the fold${princess ? ', side back linings' : ''}${bare ? '' : ` and the ${raglan ? 'raglan sleeve linings' : tailored ? 'top and under sleeve linings' : 'sleeve linings'}`} from the lining fabric${bagWords}. The back lining is wider at the centre back for a pleat that gives you room to reach forward.${panelFacing ? ' There is no front lining: the front facing is the whole centre front panel, cut to the princess seam.' : ''}`,
    },
    {
      title: 'Interface',
      text: `${bare ? `For a crisp, boxy vest, fuse interfacing to the whole of each front${yoked ? `, each front yoke, ${backYokes}` : ''}, the front facings and both collar pieces${welts ? ', the welts, and a 5 cm strip behind each welt pocket box' : ''}${vent ? ', and the vent underlaps' : ''}. Then press 1 cm stay tape over the armhole seam line all round. Tape each roll line too, with the tape cut 3 mm shorter than the line and the front eased onto it, so the lapel hugs the chest. Fuse a 5 cm strip along the back hem. Use a press cloth and hold the iron still for 10 seconds at a time; let each piece cool flat before you move it.` : `Fuse interfacing to the wrong side of the front facings${collar === 'hood' ? ", a 3 cm strip along each hood piece's face edge" : collar !== 'none' ? ', both collar pieces' : ''}, and the top 10 cm of each ${princess ? 'centre front' : 'front'} and the back${pockets ? ', and the top fold of each pocket' : ''}${welts ? ', the welts, and a 5 cm strip behind each welt pocket box' : ''}${flaps ? ', the pocket flaps and jets, and a 5 cm strip behind each pocket box' : ''}${chest ? ', the chest welt and a strip behind its box' : ''}${vent ? ', and the vent underlaps' : ''}. ${rib ? `The hem${bare ? '' : ' and sleeve edges'} take${bare ? 's a rib band' : ' rib bands'}, so ${bare ? 'it needs' : 'they need'} no strip.` : `Fuse a 5 cm strip along the hem of every shell piece${bare ? '' : ' and the sleeve hems'}.`}${d.tapedRoll ? ' The lapels roll from near the waist, so fuse interfacing to the whole of each front as well, then press 1 cm stay tape along each roll line, cut 1 cm shorter than the line and the front eased onto it, so the lapel hugs the chest and the front stays closed.' : ''} Use a press cloth and hold the iron still for 10 seconds at a time; let each piece cool flat before you move it.`}`,
    },
    ...(darts || waistDarts
      ? [
          {
            title: 'Sew the darts',
            text: `Fold each dart right sides together, matching the lines, and stitch to the point, running off the fold. The waist darts are fish-eye darts, pointed at both ends: sew from one point to the other. Press bust darts down, waist darts toward the centre. In thick cloth, slash the darts open and press them flat.`,
          },
        ]
      : []),
    ...(princess
      ? [
          {
            title: 'Sew the princess seams',
            text: `Pin each side front to its centre front, matching the notches, and ease the side front over the bust. Sew ${seam} from the edge, clip the curve and press the seams open over a tailor's ham. Sew the side backs to the back the same way.`,
          },
        ]
      : []),
    ...(pockets
      ? [
          {
            title: 'Make and sew on the patch pockets',
            text: 'Fold the top of each pocket to the outside along the fold line and stitch the sides 1 cm in. Turn it right side out and press. Press the curved edges under 1 cm, easing the corners with a gathering stitch. Pin each pocket on its marks and topstitch close to the edge, with a small triangle of stitching at each top corner for strength.',
          },
        ]
      : []),
    ...(welts
      ? [
          {
            title: 'Make the welt pockets',
            // The welt's ends are closed before it goes on: folded right side out, its raw ends showed where the step slip-stitches
            // them down (Fit, D26, Dec 21).
            // The welt and facing are cut with 1 cm allowances and the box is 1.2 cm deep: their stitching lines go on the box's
            // lines, raw edges inside the box (UX/UI's step diagrams and the Fit audit, Nov 27, findings row 162).
            text: `Fold each welt in half lengthwise, right sides together, and stitch across both ends 1 cm in. Trim the corners, turn it right side out and press. Lay it on the front below its box, raw edges toward the box, with its stitching line on the box's lower line, and stitch along that line from end to end. Lay a pocket facing above the box, raw edge toward it, with its stitching line on the box's upper line, and stitch along it, stopping 0.5 cm short of each end. Cut through the front between the lines and into each corner in a small V, stopping just short of the stitching. Push the facing through, flip the welt up over the opening and press. Sew a pocket bag to the welt's seam allowance and another to the facing's, then sew the two bags together round their edges, catching the little triangles at the ends. Slip-stitch the welt's ends down by hand.`,
          },
        ]
      : []),
    ...(flaps
      ? [
          {
            title: 'Make the flap pockets',
            text: `Sew each flap to its lining round the sides and the rounded foot, right sides together, 0.6 cm from the edge. Trim, turn, and press with the lining rolled just out of sight; topstitch 0.5 cm in if you like. Fold each jet in half lengthwise, right side out, and press. Lay one jet on the front above the box's centre line and one below it, raw edges meeting on the line, and stitch each down its middle, 0.6 cm from the line, stopping exactly at the box's ends. Cut through the front along the line and into each corner in a small V. Push the jets through, press them so they meet in the middle of the opening, and stitch the little triangles to the jet ends. Slip the flap into the top jet, raw edge up, and stitch through the top jet's seam to hold it. Sew a pocket bag to the lower jet and a facing and a bag to the upper one, then sew the bags together round their edges.`,
          },
        ]
      : []),
    ...(chest
      ? [
          {
            title: 'Make the chest pocket',
            text: `On the left front only. The box rises a little toward the side, as a chest pocket does: keep the welt on that slant. Fold the chest welt in half lengthwise, right sides together, and stitch across both ends 1 cm in. Trim the corners, turn it right side out and press. Lay it below the box, raw edges toward the box, with its stitching line on the box's lower line, and stitch along that line. Lay the facing above the box, raw edge toward it, with its stitching line on the upper line, and stitch along it, stopping 0.5 cm short of each end. Cut between the lines and into each corner, push the facing through, flip the welt up over the opening and press. Sew a bag to the welt's allowance and one to the facing's, sew the bags together, and slip-stitch the welt's ends down by hand.`,
          },
        ]
      : []),
    ...(yoked
      ? [
          {
            title: 'Sew the chest seam',
            text: `Sew each front yoke to its front, and ${vent ? 'each back yoke to its back' : 'the back yoke to the back'}, right sides together along the straight edge, 1 cm from the edge, matching the two ends. Press the seams open and flat with a press cloth, so the seam lies as one clean line across the chest: the front, the back and the armhole are then sewn as whole pieces. When you sew the side seams later, check that the front and back chest seams meet in one line at the armhole.`,
          },
        ]
      : []),
    ...(vent
      ? [
          {
            title: 'Sew the centre back and the vent',
            text: `Sew the backs together down the centre back, from the neck to the vent mark, and pivot to stitch across the top of the vent along its slanted edge. Clip into the corner on the right back only, and press the seam open above the vent. Fold the right back's underlap to the inside along the centre back line as a facing; the left back's lies flat under it. From the outside, stitch a short slanted line through all layers at the top of the vent to hold it.`,
          },
        ]
      : []),
    {
      title: raglan ? 'Sew the side seams' : 'Sew the shoulders and side seams',
      text: raglan
        ? `Sew the side seams, matching the notches, and press them open over a sleeve board. There are no shoulder seams: the shoulders are part of the raglan sleeves, which go in next.`
        : `Sew the fronts to the back at the shoulders, right sides together, easing the back shoulder in to fit (it is 1 cm longer). Sew the side seams, ${sideMatch}. Try the ${word} on now, with the fronts pinned closed centre front on centre front: this is the easiest moment to take it in or let it out at the side seams. Whatever you change there, change the lining's side seams by the same amount${bare ? '' : ', and run the new line back into the old one before the armhole, so the sleeve still fits'}. Press every seam open over a sleeve board or a ham.`,
    },
    ...(raglan
      ? [
          {
            title: 'Sew in the raglan sleeves',
            text: `Sew each raglan sleeve front to its sleeve back along the top seam, from the neck down to the wrist: this seam stands in for the shoulder seam${d.pads ? ', and the pads sit under it' : ''}. Press it open. Pin each sleeve into its opening right sides together, the sleeve front to the ${word} front and the sleeve back to the back, matching the notches, and sew from the neck down the raglan line, round the underarm and back up to the neck on the other side. Sew the underarm seam of each sleeve and press it open.${d.pads ? ' Slip in raglan shoulder pads (the rounded kind), centred on the top seam, and tack them by hand to the seam allowances.' : ''}`,
          },
        ]
      : []),
    ...(zip
      ? [
          {
            title: 'Sew in the zip',
            text: `Open the zip. Pin one half to each front edge, right sides together, the teeth ${seam} in from the raw edge so they sit just inside the seam line, the top stop ${collar === 'hood' ? "at the hood's neck seam" : collar === 'stand' ? "at the collar's neck seam" : 'at the neck seam line'} and the bottom stop at the ${rib ? 'hem band seam line' : 'hem fold'}. Baste by hand, close the zip to check the two sides match, then sew each half on with a zip foot. The facing is sewn over the zip tape in the next step and covers it inside.`,
          },
        ]
      : []),
    ...(collar === 'notched'
      ? [
          {
            title: `Sew the collar to the ${word}`,
            text: `Use one collar as the under collar. Sew it to the neck of the ${word} from one gorge mark to the other, with the collar's centre back fold on the centre back of the neck and its notches on the shoulder seams, and stop exactly at the end of each gorge line. The gorge is the short seam where the collar joins the lapel. Clip the neck seam allowance at the shoulder seams and press the seam open.`,
          },
          {
            title: 'Sew the upper collar to the facings',
            text: 'Sew the other collar, the upper collar, to the neck edge of each front facing, from the gorge mark to the shoulder end of the facing. Its middle stays free for now: it is sewn to the back neck of the lining later. Press the seams open.',
          },
          {
            title: 'Join the collar and lapels',
            // The trim comes first: it read "Before you sew" after the sewing and turning (pretend tester DM walk, Nov 19).
            text: `${bare ? "First trim 3 mm off the under collar's outer edge and off each front's lapel edge from the gorge to the break point, so the upper collar and the facings are a little bigger and the seam rolls out of sight. " : ''}Pin the facings and upper collar to the ${word} right sides together, matching the gorge seams exactly. ${d.lapel?.shawl ? 'Sew round the outer edge of the collar and on in one smooth curve across each gorge seam (a shawl has no notch), down the lapels to the break point and the front edge to the hem. Trim, clip the curve, and turn.' : 'Sew round the outer edge of the collar as far as the gorge seam. At that corner, where the collar meets the lapel, stop with the needle exactly on the seam, lift the seam allowances out of the way and start again on the other side, so no stitch crosses the seam. Carry on down each lapel to the break point and the front edge to the hem. Trim, clip into the two corners, and turn.'} Roll the lapels and collar along the roll line and press so the seam rolls just to the underside.`,
          },
        ]
      : [
          {
            title: collar === 'stand' ? 'Sew the stand collar' : collar === 'hood' ? 'Make and sew on the hood' : 'Face the neck and front',
            text:
              collar === 'hood'
                ? `Sew the two hood pieces together along the curved seam from the neck up over the head to the face edge, right sides together, ${curve} from the edge; clip the curve and press the seam open. Turn the face edge under 2.5 cm and stitch it down, or bind it. Pin the hood to the neck of the ${word} right sides together, matching the centre back notch, its front edges meeting the front edges${zip ? ' at the top of the zip' : ''}, and sew it on. Pin the front facings to the fronts right sides together and sew up each front edge and across the hood seam to the shoulder${raglan ? ' line' : ' seam'}; trim, turn and press. The rest of the neck seam is covered by the lining.`
                : collar === 'stand'
                  ? `Sew one collar piece to the neck of the ${word}, matching the centre back and the ends to the front edges. Sew the other to the neck edge of each front facing, from the front edge to the shoulder end of the facing; its middle stays free for now and is sewn to the lining's back neck later. Pin the facings to the fronts right sides together and sew up each front edge, round the collar and down the other front. Trim, clip the curves and turn.`
                  : `Pin the front facings to the fronts right sides together, and sew up each front edge and round the neck as far as the shoulder seam, ${curve} from the edge. Trim and clip the curve, then understitch the facing and press it to the inside. The back neck is finished by the lining.`,
          },
        ]),
    ...(raglan || bare
      ? []
      : [
          {
            title: 'Set in the sleeves',
            text: `${tailored ? 'Sew each top sleeve to its under sleeve along the back seam, then the front seam, matching the elbow notches, and press both seams open over a sleeve board' : `Sew each sleeve seam${d.sleeve.elbowDart ? ' (sew the elbow dart first)' : ''} and press it open`}. Run two rows of long stitches round the crown between the notches and draw them up a little: the crown is ${Math.round((d.sleeve.crownEase.front + d.sleeve.crownEase.back) * 10) / 10} cm longer than the armhole, and shrinking that ease over a ham with steam gives a smooth, round head. Pin the sleeve in, matching the crown notch to the shoulder seam and the double notches at the back, and sew from the sleeve side. Sew again in the underarm and trim it there.${d.pads ? ' Slip the shoulder pads in, their straight edge 1 cm past the armhole seam and their middle notch on the shoulder seam, and tack them by hand to the shoulder and armhole seam allowances.' : ''}`,
          },
        ]),
    rib
      ? {
          title: 'Sew on the rib bands',
          text: `Join the short ends of the hem band into a ring and fold it in half lengthwise, wrong sides together, so both raw edges are together. Divide the band and the ${word}'s hem into quarters with pins. Pin the band to the hem right sides together, raw edges level, matching the pins, and sew with a narrow zigzag or a stretch stitch, stretching the band to fit between the pins so the ${word} gathers in evenly onto it. ${bare ? '' : 'Make each cuff band the same way, in a ring, and sew it to the sleeve hem. '} Press the seams up into the ${word}, never flattening the rib.`,
        }
      : {
          title: `Hem the ${word}`,
          text: `Turn up the ${word} hem by ${n1(hem)}${bare ? '' : ` and the sleeve hems by ${n1(sleeveHem)}`}, press, and catch-stitch the raw edges by hand to the interfacing. Leave the front facings unfolded at the hem for now.${vent ? " At the vent, mitre the corner of the right back facing and turn the left back underlap's hem up with the rest." : ''}`,
        },
    {
      title: 'Make the lining',
      text: `${
        panelFacing
          ? `Sew each side back lining to its back lining along the princess seam, ${seam} from the edge, and press the seam open. `
          : princess
            ? `Sew each side front lining to its front lining and each side back lining to its back lining along the princess seams, ${seam} from the edge, and press the seams open. `
            : ''
      }${vent ? 'Sew the back linings together down the centre back to just above the vent, then tack the pleat' : 'Tack the back lining pleat'} along its line, 8 cm down from the neck. ${bare ? `Sew the lining's shoulders and side seams, ${sideMatch}, leaving a 25 cm gap in one side seam for turning` : raglan ? "Sew the lining's side seams, the raglan sleeve linings' top and underarm seams, and sew the sleeve linings into their openings" : "Sew the lining's shoulders, side seams and sleeve seams, and set the sleeve linings into the armholes"}${bare ? '' : ', leaving a 25 cm gap in one sleeve lining seam for turning'}. ${panelFacing ? `Sew each side front lining to its front facing along the princess seam, right sides together, ${seam} from the edge (the facing is the lining's centre front panel)` : 'Sew the lining to the inner edges of the front facings'}${
        collar === 'notched'
          ? " and the upper collar to the lining's back neck"
          : collar === 'stand'
            ? " and the inner collar to the lining's back neck"
            : collar === 'hood'
              ? ", and its back neck to the hood's neck seam allowance, right sides together, so the lining covers the seam"
              : `, and its back neck to the ${word}'s back neck between the ${raglan ? 'raglan seams' : 'shoulder seams'}, right sides together`
      }${bare ? '' : ', matching the notches'}.${facingToShoulder ? ' Where each lining shoulder seam meets its facing, carry the seam on across the top of the facing to the neck, so the facing is sewn to the back lining too.' : ''}`,
    },
    {
      title: 'Bag the lining',
      text: `With the ${word} and its lining right sides together, sew the lining to the ${rib ? 'hem band seam allowance' : 'hem allowance'} of the ${word} all round, ${LINING_JUMP_SEW} cm from the lining's edge, so a small fold of lining (the jump hem) stands below the stitching.${vent ? " Sew the back linings' lower edges round the vent: the left one to the underlap's edge, the right one to the vent facing's edge." : ''}${bare ? '' : ` Reach into each sleeve and sew the sleeve lining hems to the ${rib ? 'cuff band seam allowances' : 'sleeve hems'} the same way.`}`,
    },
    // One job to a step: this was all one step with the hem, eleven sentences long on the vest (sewing instructions
    // review, Nov 28).
    ...(bare
      ? [
          {
            title: 'Sew the armholes',
            text: `Sew the armholes one at a time. With the hem sewn they can't be pinned flat, so reach in through the gap in the lining side seam, between the ${word} and its lining, take hold of both armhole edges at the shoulder seam and pull them out through the gap, right sides together. Matching the shoulder seams, sew ${curve} from the edge from the shoulder down the front to the side seam, then from the shoulder down the back, pulling more of the armhole out as you go. Trim to 5 mm, clip the curve every 1 cm, and push it back through.`,
          },
        ]
      : []),
    {
      title: `Turn the ${word} through`,
      text: `Turn the ${word} right side out through the gap in the ${bare ? 'lining side seam' : 'sleeve lining'}, then close the gap by machine close to the edge.${bare ? ' Roll each armhole edge so the lining sits 2 mm inside and press it.' : ''}`,
    },
    ...(rib
      ? []
      : [
          {
            title: 'Finish the front facings',
            text: `Finish the foot of each front facing, left open until now: turn its hem allowance up level with the ${word}'s hem and slip-stitch it to the hem allowance, then slip-stitch the facing's loose inner edge down as far as the lining.`,
          },
        ]),
    ...(zip
      ? []
      : [
          {
            title: 'Buttonholes and buttons',
            text: `Mark ${holes} buttonhole${holes === 1 ? '' : 's'} on the ${over} front (as you wear it) where the pattern shows ${holes === 1 ? 'it' : 'them'}, ${n1(d.buttons.sizeCm + 0.3)} long. Sew ${holes === 1 ? 'it' : 'them'} by machine or by hand with buttonhole twist, and cut ${holes === 1 ? 'it' : 'them'} open. Sew the button${holes === 1 ? '' : 's'} to the ${under} front to match${d.buttons.columns.length > 1 ? `, and the second column on the ${over} front as the pattern shows${d.buttons.show ? `, and the pair for show above them, one on each front where the pattern marks it` : ''}; sew the small button inside the ${under} front to hold the underlap` : ''}, on a thread shank as long as the cloth is thick.`,
          },
        ]),
    {
      title: 'Final press',
      text: `Press the whole ${word} from the wrong side with a press cloth, ${d.lapel ? 'rolling the lapels over your hand rather than pressing a crease into the roll line, and ' : ''}letting each part cool before it moves.`,
    },
  ];
  return { notions, steps };
}
