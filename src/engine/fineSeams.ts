// Seams for fine cloth that is not sheer: a light silk or satin, and lace (seam types review, Nov 28). Sewn plain and
// pressed open, each edge zigzagged or overlocked, the edge stitching shows through a fine silk and can pucker it, and
// through lace the two wide allowances show as a band. Unlined, a silk or satin gets French seams where a seam has
// nothing in it (no zip, pocket, slit or vent), as the sheers already do; lace gets a narrow seam, its edges together.
import type { MyFabric } from './fabrics';
import type { SewStep, SewingGuide } from './instructions';
import { asFrenchSeam } from './sheerTop';

const SEAMS = ['Sew the shoulders', 'Sew the side seams', 'Sew the sleeve seams'];
// A French seam cannot go round these, and a step that words its seam some other way keeps it.
const PLAIN_ONLY = /zip|pocket|slit|vent|French|zigzag|bias/i;

/** Which fine seam the cloth takes, if any: a heavy satin (duchess) is too thick to fold twice. */
export function fineSeam(f: MyFabric | undefined): 'french' | 'narrow' | undefined {
  // (Nor a crisp, thick-edged silk: a French seam in taffeta or dupion stands up as a ridge.)
  if (!f || f.weight === 'heavy' || f.knit || f.drape === 'crisp' || /taffeta|dupion|duchess|brocade/i.test(f.name ?? '')) return undefined;
  if (f.special === 'lace') return 'narrow';
  if (f.special === 'satin' || (!f.special && f.fibre === 'silk')) return 'french';
  return undefined;
}

const narrow = (st: SewStep): SewStep => ({
  ...st,
  text: st.text.replace(/ and press (it|the seams?|them) open[^.]*\./, '. Trim both allowances to 0.6 cm, zigzag or overlock them together, and press the seam toward the back: pressed open, the wide allowances show through lace.'),
});

// The try-on moves up to the pinned seam, as on the shirts: after a fine seam is trimmed it cannot be let out.
const tryFirst = (st: SewStep): SewStep => {
  const m = st.text.match(/ (Try the [^.:]+ on now[^.]*\.)/);
  const first = st.text.indexOf('. ');
  if (!m || first < 0) return st;
  const rest = st.text.replace(m[0], '');
  return { ...st, text: `${rest.slice(0, first + 1)} ${m[1].replace(' on now', ' on now, pinned')}${rest.slice(first + 1)}` };
};

/** The guide with its plain shoulder, side and sleeve seams sewn the cloth's fine way. */
export function withFineSeams(g: SewingGuide, seam: string, kind: 'french' | 'narrow'): SewingGuide {
  const done: string[] = [];
  const steps = g.steps.map((st) => {
    if (!SEAMS.includes(st.title) || PLAIN_ONLY.test(st.text) || !/press (it|the seams?|them) open/.test(st.text)) return st;
    done.push(st.title);
    return tryFirst(kind === 'french' ? asFrenchSeam(st, seam) : narrow(st));
  });
  if (!done.length) return g;
  const skip = kind === 'french' ? 'Skip the edges of any seam a later step sews as a French seam: it encloses its own edges.' : 'Skip the edges of any seam a later step trims and zigzags together: they are neatened there.';
  return {
    ...g,
    steps: steps.map((st) => (st.title === 'Neaten the edges' ? { ...st, text: `${st.text} ${skip}` } : st)),
  };
}
