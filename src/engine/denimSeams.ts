// Denim trousers' inside leg seam (seam types review, Nov 28). The denim card promised "felled seams with two rows of
// topstitching", but the steps sewed every seam plain and pressed it open. The inside leg is the seam jeans fell: it
// takes the strain and rubs the skin. It is sewn before the side seams, while each leg still opens flat, since the
// rows of topstitching cannot be run down the inside of a closed leg on a home machine.
import type { SewingGuide } from './instructions';

/** The trousers' guide with the inside leg felled, fold inside, and sewn before the side seams. */
export function withDenimSeams(g: SewingGuide, seam: string): SewingGuide {
  const legs = g.steps.findIndex((s) => s.title === 'Sew the inside legs');
  const sides = g.steps.findIndex((s) => s.title === 'Sew the side seams');
  const plain = /Sew [^ ]+ cm from the edge and press open\./;
  if (legs < 0 || sides < 0 || !plain.test(g.steps[legs].text)) return g;
  // A 1 cm allowance is too narrow to trim the front's and still fold it over: only the back's is trimmed.
  const narrow = parseFloat(seam) < 1.3;
  const felled = {
    ...g.steps[legs],
    text: g.steps[legs].text
      .replace(
        plain,
        `Sew ${seam} from the edge. Trim the back's allowance to ${narrow ? '0.4 cm and leave the front\'s as it is' : '0.5 cm and the front\'s to 1.2 cm'}, fold the front's in half over it, and press both flat onto the back. From the right side, topstitch on the back ${narrow ? '0.4' : '0.5'} cm from the seam, so the stitching catches the fold underneath, then stitch a second row close beside the seam: a flat-felled seam, as on jeans.`,
      )
      .replace(' You now have two legs.', ' Each leg still opens flat: the side seams close it next.'),
  };
  const steps = g.steps.filter((_, i) => i !== legs);
  steps.splice(steps.findIndex((s) => s.title === 'Sew the side seams'), 0, felled);
  return {
    ...g,
    steps: steps.map((s) =>
      s.title === 'Neaten the edges' ? { ...s, text: s.text.replace('the side seam, inside leg and crotch edges', 'the side seam and crotch edges') + ' Leave the inside leg edges as cut: that seam is felled, which encloses them.' } : s.title === 'Sew the side seams' ? { ...s, text: `${s.text} You now have two legs.` } : s,
    ),
  };
}
