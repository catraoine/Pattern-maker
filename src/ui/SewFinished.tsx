import { ReactNode, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CloseX } from './CloseX';
import { RoomSecrets } from './RoomSecrets';
import { NoteTag } from './RoomNote';
import { lc } from './layerTags';
import { GarmentFabric } from './FabricFill';
import type { MyFabric } from '../engine/fabrics';

// Finished in the Sew room (Cat's 6A, Dec 9): Done on the last step shows the piece you made, in your own cloth, on
// the wall of the Sew room from the chapter films, with "Finished" written above it in the same handwriting as How it
// works. A tap anywhere, the cross or Escape closes it. The room is the films' own drawing (public/rooms/sew-*.webp,
// from the Sew room holds), filling the screen; the piece is pinned on the bare wall above the machine.
export function SewFinished({ flat, fabric, name, onClose }: { flat: ReactNode; fabric?: MyFabric; name: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // A tap closes it only once it has faded in: a quick double tap on Done opened it and closed it at once.
  const opened = useRef(Date.now());
  // The same test as the picture's wide source, so the room's hidden things sit on the drawing shown.
  const [wide] = useState(() => typeof matchMedia === 'function' && matchMedia('(min-aspect-ratio: 1/1)').matches);
  useEffect(() => {
    box.current?.focus();
  }, []);
  // Tab stays inside (the cross is its one control), so the steps behind it can't be reached unseen.
  const keep = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    box.current?.querySelector<HTMLButtonElement>('button')?.focus();
  };
  return (
    <div className="sew-finished" role="dialog" aria-modal="true" aria-label="Finished" ref={box} tabIndex={-1} onKeyDown={keep} onClick={() => Date.now() - opened.current > 700 && onClose()}>
      <div className="sew-finished-room">
        <picture>
          <source media="(min-aspect-ratio: 1/1)" srcSet="/rooms/sew-wide.webp" />
          <img src="/rooms/sew-tall.webp" alt="" />
        </picture>
        <RoomSecrets room={wide ? 'sew-wide' : 'sew-tall'} />
        {/* The tag hangs off the sewing table's front edge, clear of the pin and the chair. */}
        <NoteTag id="sew" at={wide ? [0.555, 0.505] : [0.93, 0.553]} label="The tag on the sewing table" stands={[120, 'the sewing table']} />
        <div className="sew-finished-board">
          <p className="sew-finished-words">
            <span className="sew-finished-big">Finished</span>
            <span>Your {name}</span>
          </p>
          {/* In its own cloth: Sewing mode sits outside the Style page's cloth, so the flat came out black (FQ walk). */}
          {/* Pinned to the wall above the machine. In the wide room the machine's tap place reaches higher than its
              drawing (room for its stitch), so their boxes meet though the drawings don't: looked at Dec 15. */}
          {flat && (
            <div className="sew-finished-piece" {...lc('the finished piece', 5, 'wall', 'the sewing machine')}>
              <GarmentFabric fabric={fabric}>{flat}</GarmentFabric>
            </div>
          )}
        </div>
      </div>
      <CloseX className="sew-finished-close" onClick={onClose} />
    </div>
  );
}
