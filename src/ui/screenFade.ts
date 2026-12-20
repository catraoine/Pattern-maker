// Screens come up gently instead of cutting in (Cat, Dec 10: "all transitions must be graceful"; cold walk, Dec 20:
// screens snapped between the grey wall and black, and after walking into a room's doorway the wall flashed grey for a
// moment on the way to a black screen). html[data-arrive] fades the page and the wall in for a moment
// (87-screen-fade.css) and clears itself. 'black' is an arrival out of the black of a doorway: the wall behind the last
// screen is already gone under the black, so it doesn't come back just to fade out.

const ARRIVE = 520; // ms, a touch longer than the fade itself

let timer: ReturnType<typeof setTimeout> | undefined;

export function fadeInScreen(fromBlack = false) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  // The screen change that follows a doorway's black is the same arrival, not a new one.
  if (!fromBlack && root.dataset.arrive === 'black') return;
  // Off and on again, so a second arrival straight after the first starts its fade over.
  delete root.dataset.arrive;
  void root.offsetWidth;
  root.dataset.arrive = fromBlack ? 'black' : '1';
  clearTimeout(timer);
  timer = setTimeout(() => delete root.dataset.arrive, ARRIVE);
}
