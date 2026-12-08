// The one way to close something that only goes away (Cat, Nov 30: "make this x a bit bigger and make it a consistent
// icon to replace close across app"): a drawn ×, in a square of at least 44px, in the top-right corner. Done stays a
// word where it keeps work (Draw, Move points), since it confirms rather than dismisses.
import { forwardRef } from 'react';

/** The × itself, drawn rather than typed, so it is the same size and weight in every font. */
export function CloseMark() {
  return (
    <svg className="close-mark" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path d="M3.5 3.5 14.5 14.5M14.5 3.5 3.5 14.5" />
    </svg>
  );
}

/** A close button: the × alone, named for screen readers. */
export const CloseX = forwardRef<HTMLButtonElement, { onClick: () => void; label?: string; className?: string }>(function CloseX({ onClick, label = 'Close', className }, ref) {
  return (
    <button ref={ref} type="button" className={className ? `close-x ${className}` : 'close-x'} aria-label={label} onClick={onClick}>
      <CloseMark />
    </button>
  );
});
