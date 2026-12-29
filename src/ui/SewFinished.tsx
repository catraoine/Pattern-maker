import { ReactNode, useEffect, useRef, type KeyboardEvent } from 'react';
import { CloseX } from './CloseX';
import { lc } from './layerTags';
import { GarmentFabric } from './FabricFill';
import type { MyFabric } from '../engine/fabrics';
import { TESTER_REPORT_URL } from '../testerReport';

// Finished (Cat's 1B on the Less cartoonish sheet, Dec 24, replacing the Sew room of her 6A, Dec 9): Done on the last
// step shows the front of the piece you made, in your own cloth, large on the bare cement wall, with FINISHED over it
// in the house's own heading type. The drawn room (toy machine, red ball, scribble heading) read as cartoonish. A tap
// anywhere, the cross or Escape closes it.
export function SewFinished({ flat, fabric, name, tester, onClose }: { flat: ReactNode; fabric?: MyFabric; name: string; tester?: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // A tap closes it only once it has faded in: a quick double tap on Done opened it and closed it at once.
  const opened = useRef(Date.now());
  useEffect(() => {
    box.current?.focus();
  }, []);
  // Tab stays inside (the cross is its one control, and a tester's form link), so the steps behind it can't be reached unseen.
  const keep = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const stops = [...(box.current?.querySelectorAll<HTMLElement>('button, a[href]') ?? [])];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    // Round and round its own stops, either way, never out to the steps.
    const to = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : at < 0 || at === stops.length - 1 ? 0 : at + 1;
    e.preventDefault();
    stops[to]?.focus();
  };
  return (
    <div className="sew-finished" role="dialog" aria-modal="true" aria-label="Finished" ref={box} tabIndex={-1} onKeyDown={keep} onClick={() => Date.now() - opened.current > 700 && onClose()}>
      <div className={tester ? 'sew-finished-board has-report' : 'sew-finished-board'}>
        <p className="sew-finished-words">
          <span className="sew-finished-big">Finished</span>
          <span>Your {name}</span>
        </p>
        {/* In its own cloth: Sewing mode sits outside the Style page's cloth, so the flat came out black (FQ walk). */}
        {flat && (
          <div className="sew-finished-piece" {...lc('the finished piece', 5, 'wall')}>
            <GarmentFabric fabric={fabric}>{flat}</GarmentFabric>
          </div>
        )}
      </div>
      {/* A fit tester's next step, where the sewing ends (pretend-tester walk, Dec 22: the form showed only on Print, after
          a download, so a tester who had sewn it couldn't find where the report goes). */}
      {tester && (
        <a className="sew-finished-report" href={TESTER_REPORT_URL} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
          Tried it on? Open the tester form <span aria-hidden="true">›</span>
          {/* The three photos the invite asked for, said where the report goes: no screen named them (cold tester walks, Dec 23). */}
          <span className="sew-finished-photos">Take your three photos first, front, side and back. The form says where they go.</span>
        </a>
      )}

      <CloseX className="sew-finished-close" onClick={onClose} />
    </div>
  );
}
