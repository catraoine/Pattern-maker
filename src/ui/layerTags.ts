// Depth and layering tags (Cat, Dec 15: "how can we get you to stop layering items incorrectly?"): each thing drawn over
// a room picture says what it is, how far forward it stands and what it rests on, so the shared check
// (e2e/layer-check.js, run by e2e/layer-check.spec.ts) can flag one painted over something that stands in front of it.
// Depth is in rough centimetres out from the room's back wall (the wall is 0): the check treats things within 3 of
// each other as side by side, so a finer unit would hide real faults.
// ok: names it may overlap, for an overlap a person looked at and accepted (say why where it is used).
export const lc = (name: string, depth: number, on = 'floor', ok?: string) => ({ 'data-lc-name': name, 'data-lc-depth': depth, 'data-lc-on': on, ...(ok && { 'data-lc-ok': ok }) });
