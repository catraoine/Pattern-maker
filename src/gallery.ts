// The house gallery (Cat's 5A, Dec 25 2026, then 1A 2A 3A on "House gallery of real art"): the frames on the Print and
// Sew room walls hang real art, chosen to teach a maker something, and it changes. One theme a month, and each visit
// shows a different piece from that month's show. A tap on the frame opens a museum card: the piece big, its credit, and
// one line that tells something a maker wouldn't spot. Every piece is public domain (the Met's Open Access, checked Dec 25),
// and every line says only what the museum's record or the picture itself shows. Sources: the gallery's SOURCES.md in
// the project files (creative/house-wings/real-art/). Pictures in public/rooms/gallery/, made by its gallery-build.py.

export type GalleryWall = 'print' | 'sew';

interface Piece {
  title: string;
  /** Who made it, when, in what, and the museum: the credit, as a museum label gives it. */
  who: string;
  /** What to look at: one thing a maker would not spot by themselves (Cat: "never too obvious"). */
  line: string;
}

const MET = 'The Metropolitan Museum of Art.';

export const PIECES = {
  'alcega-layout': {
    title: 'Cloak and doublet, laid out',
    who: `Juan de Alcega, Libro de Geometría, Práctica y Traça, Madrid, 1589. Woodcut. ${MET}`,
    line: 'One of the first printed books of tailors’ patterns. Every piece is laid on a cloth of known width, so the tailor knew how much to buy before a single cut. Your cutting layout in Print does the same job.',
  },
  'prudhon-drapery': {
    title: 'Study of Drapery',
    who: `Pierre-Paul Prud’hon, about 1813. Black and white chalk on blue paper. ${MET}`,
    line: 'The blue paper is the middle tone. He drew only the shadow in black and the light in white. Squint at any cloth and you will find the same three tones, which is how to read a drape before you cut it.',
  },
  'bartolomeo-drapery': {
    title: 'Drapery over the knees',
    who: `Fra Bartolomeo, Florence (1472 to 1517). Black chalk with white. ${MET}`,
    line: 'He is said to have studied cloth on a jointed wooden figure, so the folds would hold still for hours, the job a dress form does for you. The grid over the drawing was for scaling it up onto the painting.',
  },
  'worth-two-gowns': {
    title: 'Two gowns, one house',
    who: `House of Worth, Paris. Ball gown, 1898, and evening dress, about 1897. Silk. ${MET}`,
    line: 'Worth built his gowns from interchangeable pattern pieces, so his workroom could turn one design into many. It became the idea behind ready-to-wear, and it is what Style does when you mix pieces.',
  },
  'degas-milliner': {
    title: 'The Milliner',
    who: `Edgar Degas, about 1882. Pastel and charcoal. ${MET}`,
    line: 'A milliner at work, the finished hats around her. Trims were pinned and tried by eye before a stitch went in, the same way you pin a toile on the body before you sew it.',
  },
  'braekel-dressmaker': {
    title: 'The Dressmaker',
    who: `Henri de Braekel, about 1863. Etching. ${MET}`,
    line: 'Look where she sits, right under the window. Before electric light the work went to the window, side-on, so the light ran along the seam and her own hand never shaded it. It still works.',
  },
  'hokusai-wave': {
    title: 'Under the Wave off Kanagawa',
    who: `Katsushika Hokusai, about 1830 to 32. Woodblock print. ${MET}`,
    line: 'Each colour was cut into its own block and printed one after another, lined up by small marks in the corner. The deep blue was Prussian blue, then new to Japan. Marks that line up layers are how pattern pieces match too.',
  },
  'lace-collar': {
    title: 'Collar',
    who: `Silk bobbin lace, early 19th century. ${MET}`,
    line: 'A collar is a curve, not a strip. This one was worked to its shape, so it lies flat around the neck with no seam and no gathers. A cut collar works the same way. The curve of its inner edge is the neckline.',
  },
  chemise: {
    title: 'Chemise',
    who: `Linen, American, 1790 to 1810. ${MET}`,
    line: 'Cut almost entirely from rectangles and triangles, so not an inch of hand-woven linen was wasted. The small square set in under each arm, a gusset, is what lets the arm lift.',
  },
  'tanagra-woman': {
    title: 'Draped woman',
    who: `Terracotta statuette, Greek, 3rd century BCE. ${MET}`,
    line: 'Figures like her were pressed from moulds, then finished and painted by hand. Her cloak is one uncut rectangle. Every fold comes from how she wraps it and where her arm holds it.',
  },
  'neferu-linen': {
    title: 'Pleated linen of Queen Neferu',
    who: `Egypt, about 2051 to 2030 BCE. Linen. ${MET}`,
    line: 'Pleats set into linen four thousand years ago, and still there. Linen holds a crease better than most fibres, which is why it presses so sharply, and why it creases the moment you sit.',
  },
  'wicar-drapery': {
    title: 'Study of Drapery',
    who: `Jean-Baptiste Wicar, 1818. Black and white chalk on beige paper. ${MET}`,
    line: 'The cloth is thrown over one shoulder and pools in the lap. Follow the folds back and they all point to where the cloth is held. Find that point on any drape and you know how it will hang.',
  },
  'moore-drapery': {
    title: 'Drapery study for “A Venus”',
    who: `Albert Moore, about 1868. Black and white chalk on brown paper. ${MET}`,
    line: 'Moore drew the cloth on its own, over a chair, with no body inside it. Cloth left to hang by its own weight shows its true drape, which is why a fabric is judged hanging, never flat on the table.',
  },
  'worth-ball-gown': {
    title: 'Ball gown',
    who: `House of Worth, Paris, 1885. Silk. ${MET}`,
    line: 'The skirt is far longer at the back than the front, and the extra length spreads into a train. Fullness at the back of a skirt starts in the pattern, long before the sewing.',
  },
  corset: {
    title: 'Corset',
    who: `Corset Parisien, about 1890. Cotton, metal and bone. ${MET}`,
    line: 'Count the panels. Each is shaped only a little, and together they make the whole curve. A princess seam works the same way, with many small changes rather than one big dart.',
  },
  'alcega-title': {
    title: 'Libro de Geometría, Práctica y Traça',
    who: `Juan de Alcega, title page, Madrid, 1589. Woodcut. ${MET}`,
    line: 'The tailor on the title page holds a compass. The whole book drafts by measure and geometry, the same idea your pattern is drawn from.',
  },
  'millet-seamstress': {
    title: 'The Seamstress',
    who: `Jean-François Millet, 1853. Etching. ${MET}`,
    line: 'Her work is held close and high, near the light. Good hand sewing is mostly steady tension on the thread, and holding the cloth up keeps it taut.',
  },
  'seurat-grande-jatte': {
    title: 'Study for A Sunday on La Grande Jatte',
    who: `Georges Seurat, 1884. Oil on canvas. ${MET}`,
    line: 'His last study before the big canvas, still in loose patches where the final painting is in tight dots. Look at the woman on the right, set in strict profile, the one angle that shows the whole line of a bustle.',
  },
  'worth-bustle-to-train': {
    title: 'Where the fullness went',
    who: `House of Worth, Paris. Dress, 1883 to 85, and afternoon dress, 1889. Silk. ${MET}`,
    line: 'Same house, a few years apart. On the left the fullness stands out behind on a bustle. On the right it has fallen into a long smooth train, the first step toward the slim skirts of the 1890s. The cut moved the volume.',
  },
  'whitework-sampler': {
    title: 'Whitework sampler',
    who: `Silk on linen, 17th century. ${MET}`,
    line: 'For the open squares she cut threads out of the linen and rebuilt the holes with buttonhole stitch, so every motif follows the weave. Samplers were a maker\'s own record, kept to copy a pattern again later.',
  },
  'combing-jacket': {
    title: 'Dressing jacket',
    who: `Linen, British, 1725 to 50. ${MET}`,
    line: 'Cord quilting with no padding, so the pattern is all texture and no warmth. A summer jacket, worn while her hair was dressed, and cut like a man\'s dressing gown of the time.',
  },
  'linen-handkerchief': {
    title: 'Handkerchief',
    who: `Embroidered linen, probably French, 1825 to 50. ${MET}`,
    line: 'White on white. The pattern lives in the border and the middle stays plain and sheer. Weight at the edge and air in the centre is how a fine hem helps a light cloth hang.',
  },
} satisfies Record<string, Piece>;

export type PieceId = keyof typeof PIECES;

/** The pieces the rooms rest on, and the ones their films end on: the Alcega plate Cat locked for Print, and the linen
 *  chemise she picked for Sew (Dec 25). A visitor's first look at each room shows it, so the room matches its film. */
export const HOME: Record<GalleryWall, PieceId> = { print: 'alcega-layout', sew: 'chemise' };

interface Show {
  name: string;
  print: PieceId[];
  sew: PieceId[];
}

// The shows, in the order they come round. The making opens (Cat's 4C, Dec 25), then the others, one a month.
export const SHOWS: Show[] = [
  { name: 'The making', print: ['degas-milliner', 'braekel-dressmaker', 'alcega-layout'], sew: ['alcega-title', 'millet-seamstress', 'chemise'] },
  { name: 'Silhouette', print: ['worth-two-gowns', 'seurat-grande-jatte', 'worth-bustle-to-train'], sew: ['worth-ball-gown', 'corset'] },
  { name: 'Drape', print: ['prudhon-drapery', 'bartolomeo-drapery'], sew: ['tanagra-woman', 'wicar-drapery', 'moore-drapery', 'neferu-linen'] },
  { name: 'Pattern', print: ['hokusai-wave', 'lace-collar'], sew: ['linen-handkerchief', 'whitework-sampler', 'combing-jacket'] },
];

const OPENS = 2026 * 12 + 11; // December 2026, on the visitor's own calendar.

/** This month's show. */
export function showAt(d = new Date()): Show {
  const n = SHOWS.length;
  return SHOWS[(((d.getFullYear() * 12 + d.getMonth() - OPENS) % n) + n) % n];
}

/** A piece from this month's show for the wall, never the one shown last visit while the show has another. */
export function pickPiece(wall: GalleryWall, d = new Date(), last?: string, rnd = Math.random): PieceId {
  const all = showAt(d)[wall];
  const pool = all.length > 1 ? all.filter((p) => p !== last) : all;
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}
