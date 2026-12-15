import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// A soft blur of the wall tight behind the words on it, so the cement's flecks stop fighting the letters, with the wall
// between the lines and round the words left as it is (Cat's 10A, Dec 15: "stronger blur kept tight behind text, we
// shouldn't have big blur patches where there is no text ... we don't want to notice the blur"). The press page wraps
// each word in a span for it; the app's words belong to React, so instead this measures each line of words on the wall
// and lays a feathered blur under it, in a layer of its own between the wall and the page. Anything with a ground of its
// own (a button, a card, a window) covers the blur under its words, so only words standing on the wall show it.

// Words never measured: hidden ones, the drawings, and the layer itself.
const SKIP = 'script, style, svg, canvas, video, .visually-hidden, [aria-hidden="true"], .wall-blur';
// The blur's feather, as on the press page: wider at the sides than above and below.
const SIDE = 0.22;
const TOP = 0.06;

type Box = { x: number; y: number; w: number; h: number; fs: number };

function lines(): Box[] {
  const out: Box[] = [];
  const vh = innerHeight;
  const range = document.createRange();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest(SKIP)) continue;
    // Words still waiting to come in (opacity 0, hidden) would leave a blur with nothing on it.
    // (Safari before 17.4 can't tell, and there the words are blurred under as they come.)
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    range.selectNodeContents(n);
    const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.bottom < -40 || r.top > vh + 40) continue;
      out.push({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, fs });
    }
  }
  return out;
}

export function WallWordBlur() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = layer.current;
    if (!host) return;
    let frame = 0;
    let last = '';
    const draw = () => {
      frame = 0;
      const boxes = lines();
      // Rebuilt only when a line moved or changed, so a still page does no work.
      const key = boxes.map((b) => `${b.x | 0},${b.y | 0},${b.w | 0},${b.h | 0}`).join(';');
      if (key !== last) {
        last = key;
        host.replaceChildren(
          ...boxes.map((b) => {
            const d = document.createElement('div');
            d.style.cssText = `left:${b.x - SIDE * b.fs}px;top:${b.y - TOP * b.fs}px;width:${b.w + 2 * SIDE * b.fs}px;height:${b.h + 2 * TOP * b.fs}px;font-size:${b.fs}px`;
            return d;
          }),
        );
      }
      // Words that float up or fade in move for a moment: follow them while something on the page is still on its way
      // in. A glow that loops for good never ends, so it doesn't keep this measuring every frame.
      if (document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity)) soon();
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    soon();
    const seen = new MutationObserver(soon);
    seen.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
    const sized = new ResizeObserver(soon);
    sized.observe(document.body);
    addEventListener('scroll', soon, { capture: true, passive: true });
    addEventListener('resize', soon);
    addEventListener('transitionend', soon, true);
    addEventListener('animationend', soon, true);
    document.fonts?.ready.then(soon);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      removeEventListener('scroll', soon, { capture: true });
      removeEventListener('resize', soon);
      removeEventListener('transitionend', soon, true);
      removeEventListener('animationend', soon, true);
    };
  }, []);
  return createPortal(<div ref={layer} className="wall-blur" aria-hidden="true" />, document.body);
}
