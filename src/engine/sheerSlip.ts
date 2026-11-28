// A bias slip in a satin you can just see through (the Ivory Bias Slip, Nov 28). Its steps were a plain satin's: the
// edges zigzagged or overlocked, the seams pressed open and the neck bound with bought binding turned to the inside,
// where the Ice Peplum's steps say none of that may be done to a sheer, since it shows through (EM walk, Nov 28). Here
// the shoulder and side seams are French, the darts trimmed fine, and the neck and armholes bound in the satin itself,
// a fine band wrapped round the edge.
import type { SewingGuide } from './instructions';
import { FRENCH, asFrenchSeam } from './sheerTop';

/** The bias dress's guide sewn for a cloth that shows its seams: `seam` and `curve` are its seam allowances, as words. */
export function withSheerSlip(g: SewingGuide, seam: string, curve: string): SewingGuide {
  const steps = g.steps.map((st) => {
    switch (st.title) {
      case 'Neaten the edges':
        return { title: 'Sew French seams', text: `Every seam shows through this cloth, so none is overlocked: the shoulder and side seams are sewn as French seams, which leave a neat 0.6 cm fold inside, their raw edges shut in. Test one on scraps first, with a fine needle and a short straight stitch.` };
      case 'Sew the shoulders':
        return asFrenchSeam(st, seam);
      case 'Sew the side seams':
        // The fitting moment and the bias stitch stay: a French seam is sewn twice, and on the bias both rows must give.
        return {
          ...st,
          text: `Pin the front to the back at the sides, wrong sides together, matching the underarms and the hem without stretching either edge. Try the dress on now, over your head: this is the easiest moment to take it in or let it out at the sides. Then sew the side seams as French seams. ${FRENCH(seam)}. For both rows use a short straight stitch and pull the seam very slightly as it feeds, so the stitching gives with the bias and does not pucker or snap.`,
        };
      case 'Sew the bust darts':
        return { ...st, text: `${st.text} Then trim each dart to 0.3 cm from its stitching and overcast the edges together by hand, so only a fine line shows through.` };
      case 'Bind the neckline':
        return {
          ...st,
          text: `Cut 2.5 cm bias strips from the same cloth. Pin a strip to the neckline right sides together, starting at a shoulder seam, all the way round, and sew it on the neck's stitching line, ${curve} from the edge. Trim the seam to 0.5 cm. Where the ends meet, fold the top end under and lap it 1 cm over the other, then wrap the strip round the raw edges to the inside and slip-stitch its fold down by hand over the stitching, so a fine band of the cloth edges the neck. Bought binding is heavier and darker than this cloth and would show through as a band.`,
        };
      case 'Bind the armholes':
        return { ...st, text: 'Bind each armhole the same way, with a strip of the same cloth, starting and ending at the side seam with the ends overlapped by 1 cm.' };
      default:
        return st;
    }
  });
  return { ...g, notions: g.notions.filter((n) => !/bias binding/i.test(n)), steps };
}
