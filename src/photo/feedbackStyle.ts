// The style as drafted, for a "Did we read it right?" answer. The privacy policy says that answer carries no
// measurements, but a photo's exact sizes are set on the wearer's own body (choicesFor in ./garments): a sleeve that
// ends at 0.4 of the arm becomes 24 cm on a 60 cm arm, and the reading beside it gives back the 60. So every size
// worked out from her body is left out, at any depth (a dress keeps its top's sizes inside it).

/** Sizes in the choices that come from the wearer's own measurements, never from the photo alone. */
// The jacket's pieces (yoke, collar point, lapel, notch) are scaled from an average front to hers, so they give back
// her front length; an oversized waistcoat's shoulder follows its ease, so it gives back her bust.
const FROM_HER_BODY = new Set(['sleeveCm', 'dropCm', 'bustEase', 'lengthCm', 'legCm', 'easeCm', 'breakCm', 'buttonGapCm', 'yokeCm', 'collarPointCm', 'lapelWidthCm', 'notchCm', 'shoulderCm']);

/** The drafted choices without any size worked out from the wearer's body. */
export function styleOnly(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(styleOnly);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([k]) => !FROM_HER_BODY.has(k)).map(([k, v]) => [k, styleOnly(v)]));
}
