import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloseX } from './CloseX';

// The cutting layout bigger (cold tester walks, Dec 23): on a phone it was a thin strip whose piece names couldn't be
// read, and tapping it did nothing. Enlarge opens it across the screen, wide enough to read, scrolling sideways along
// the fabric's length; Escape or the cross closes it.

/** The layout as drawn, with an Enlarge button over its corner that opens it full screen. `length` is the fabric's
 *  length in cm, for the enlarged width (5 px a centimetre, so the names read at a phone's size). */
export function LayEnlarge({ children, length, label }: { children: ReactNode; length: number; label: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', on);
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', on);
      document.body.style.overflow = was;
    };
  }, [open]);
  return (
    <>
      <button type="button" className="lay-enlarge-tap" aria-label={`Enlarge the ${label}`} onClick={() => setOpen(true)}>
        {children}
        <span className="lay-enlarge-word" aria-hidden="true">
          Enlarge
        </span>
      </button>
      {open &&
        createPortal(
          <div className="lay-enlarged" role="dialog" aria-modal="true" aria-label={label}>
            <CloseX className="lay-enlarged-close" onClick={() => setOpen(false)} />
            <div className="lay-enlarged-scroll">
              <div className="lay-enlarged-art" style={{ width: `max(100%, ${Math.round(length * 5)}px)` }}>
                {children}
              </div>
            </div>
            <p className="lay-enlarged-tip small muted">Scroll sideways along the fabric.</p>
          </div>,
          document.body,
        )}
    </>
  );
}
