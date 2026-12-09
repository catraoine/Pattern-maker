// Read this step aloud (Cat, Dec 5: "Yes" to voiceovers, in the device's own voice). Kept apart from the button so the
// words said can be tested without a browser.

/**
 * What the voice says for one line of a step: the step's own words, unchanged on screen. Words in capitals (ZIP ENDS,
 * BACK POCKET, the names marked on the pattern) are said as words, the way a person reads them out, not spelled letter
 * by letter, which device voices do with capitals.
 */
export const spoken = (line: string) => line.replace(/\b[A-Z][A-Z']+\b/g, (w) => w.toLowerCase()).replace(/\s+/g, ' ').trim();

/** The voice that sounds least like a machine, by its name: the Enhanced and Premium ones on an iPhone or Mac.
 *  Otherwise the device's own English default. Only voices on the device itself: the online ones (Edge's Natural
 *  voices) send the words away and fall silent without signal. */
export function bestVoice<V extends { name: string; lang: string; default?: boolean; localService?: boolean }>(voices: readonly V[]): V | undefined {
  const en = voices.filter((v) => /^en/i.test(v.lang) && v.localService !== false);
  return en.find((v) => /premium|enhanced|natural|neural/i.test(v.name)) ?? en.find((v) => v.default) ?? en[0];
}
