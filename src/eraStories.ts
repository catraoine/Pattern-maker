// Each era's story (Cat, Dec 25 2026: "the era side of the app can get so much more depth, lets get inspired by
// history"; she picked era stories first, 1D). Two plain sentences on why the era's shape happened and who cut it, and
// the era's signature details, which can be picked onto any modern top or dress from the From history row
// (eraDetails.ts). Facts are general fashion history; keep each claim to what any costume history agrees on.
import { ERA_DETAILS, EraDetail } from './eraDetails';

interface EraStory {
  story: string;
  /** Ids in ERA_DETAILS. */
  details: string[];
}

const STORIES: Record<string, EraStory> = {
  edwardian: {
    story: 'A long corset curved the body into an S, the bust forward and the hips back, under high boned collars by day and lace by evening. Houses like Doucet and Lucile made it soft and pale, until Poiret raised the waist and let the corset go.',
    details: ['high_collar', 'corset', 'bishop'],
  },
  '1920s': {
    story: 'The corset came off and the waist dropped to the hip, while hems rose to the knee by the middle of the decade. Chanel dressed women in jersey, and Vionnet began cutting whole dresses on the bias.',
    details: ['peter_pan'],
  },
  '1930s': {
    story: 'The waist went back to its own place and dresses were cut on the bias, so the cloth clung and fell. Evening went bare at the back, with halters and cowls, and Schiaparelli brought wit and stronger shoulders.',
    details: ['cowl', 'halter', 'flutter', 'bow'],
  },
  '1940s': {
    story: 'War rationed cloth, so skirts were short and narrow and shoulders squared with pads to look smart with less. In 1947 Dior answered with the New Look, a tiny waist and a long full skirt.',
    details: ['puff', 'sweetheart', 'peplum'],
  },
  '1950s': {
    story: 'Dior\'s New Look set the decade: a neat waist over a full skirt or a close pencil one, built with structure inside. Balenciaga went the other way, letting the cloth stand away from the body.',
    details: ['cap', 'peter_pan', 'square', 'sweetheart'],
  },
  '1960s': {
    story: 'Young London and Paris cut the hem to the thigh, with Mary Quant\'s minis and Courrèges\'s crisp white A-lines. Shapes went simple and geometric, the shift and the trapeze, often under a little round collar.',
    details: ['peter_pan'],
  },
  '1970s': {
    story: 'Hems fell to the ankle again and everything softened, with long wrap dresses, full bishop sleeves, a bow at the neck. Halston cut fluid jersey for evening, and trousers flared wide from the knee.',
    details: ['bishop', 'bow'],
  },
  '1980s': {
    story: 'The decade of power dressing, with wide padded shoulders, big puffed sleeves and peplums nipping the waist. Mugler and Montana made the shoulders architecture, and Alaïa cut close to every curve.',
    details: ['puff', 'peplum'],
  },
  '1990s': {
    story: 'Minimalism stripped it all back to the bias slip dress, fine straps, plain cloth and almost no decoration. Calvin Klein, Helmut Lang and Prada made less the point.',
    details: ['cowl'],
  },
};

/** An era's story and its signature details, or undefined for an era with none written. */
export function eraStory(eraId: string): { story: string; details: EraDetail[] } | undefined {
  const s = STORIES[eraId];
  if (!s) return undefined;
  return { story: s.story, details: s.details.map((id) => ERA_DETAILS.find((d) => d.id === id)!).filter(Boolean) };
}
