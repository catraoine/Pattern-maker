/** The app's colours for the drawings painted on canvas, SVG and the all-round scene, where CSS variables can't reach.
 *  They match --paper, --gild, --gild-glow, --ink and --muted in src/styles/01-base.css: change both together.
 *  The ground is true black again: Cat tried oxblood (T3) on Nov 6 and took it back the same day ("looking bad"). */
/** @public Also used by the measuring-clip tool page (measure3d.html), which the dead-code check doesn't follow. */
export const GROUND = '#000000';
/** The ground as r,g,b for fades into the page. */
const GROUND_RGB = '0,0,0';
export const SHADOW = '#000000';
/** @public Also used by the measuring-clip tool page (measure3d.html), which the dead-code check doesn't follow. */
export const GILD = '#cfb98e';
export const GLOW = '#f3e6c8';
export const INK = '#efe4cc';
const MUTED = '#9a8e78';
/** A colour as the number three.js wants. */
export const hex = (c: string) => parseInt(c.slice(1), 16);

/** The colours a picture is painted in: the ground behind it, its lines and its quiet words. */
export type Tone = { ground: string; groundRgb: string; gild: string; glow: string; muted: string };
/** Black ground, champagne lines: the app everywhere outside the style screen's picture windows. */
export const DARK: Tone = { ground: GROUND, groundRgb: GROUND_RGB, gild: GILD, glow: GLOW, muted: MUTED };
/** The style screen's picture windows (Cat's B, Nov 11; C1 warm stone depth): chalk inside the window, the lines in dark ink so they
 *  still show. Match --chalk and the window's colours in src/styles/34-chalk-windows.css. */
export const CHALK: Tone = { ground: '#dcd5c7', groundRgb: '220,213,199', gild: '#2a2622', glow: '#1d1a17', muted: '#6c6250' };
/** The measuring pages' dress form in the colour drawing style (colour list place 9, Dec 2026): a calico form with an ink outline,
 *  standing on a chalk sheet like the Style window's. `ground` is the calico, which fills the form and the head; the
 *  sheet behind is CHALK's ground. */
// The form's cover: a pale, cool linen like the museum forms (Cat's 1C, Dec 25; was calico #efe6d2).
export const CALICO_FORM: Tone = { ground: '#e7e2d7', groundRgb: '231,226,215', gild: '#1d1a17', glow: '#1d1a17', muted: '#6c6250' };
/** Small marks drawn straight on Cat's cement wall (the floor line, "Seen from the back"): the calico's own light colour,
 *  which reads on the mid grey wall where the ink outline would not. */
export const WALL_INK = '#efe6d2';
/** The seams on the calico form, a shade lighter than its outline. */
export const FORM_SEAM = '#2a2622';
