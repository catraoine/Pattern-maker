import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A quiet drop-down (Cat applied, 2026-10-24): the current choice in tracked capitals with a champagne underline and
 * a chevron; tap for the list, the picked one marked with a short line. Used where a choice is only a word (the
 * garment on the Style title, the paper and the fabric width on Print), so a row of buttons becomes one line.
 * Items that share a `group` get its name once, as a quiet heading above them.
 */
// `lead` goes before the value inside the button, and an item's `pic` above its words: the garment title's drawing cards
// (Cat, Dec 5). With `onLead` the lead is a door of its own, beside the button rather than inside it (the garment's
// picture on Measure opens its Style room, Cat, Dec 9), named by `leadName`.
export function DropMenu({ name, label, value, lead, onLead, leadName, items, onPick, className }: { name: string; label?: string; value: ReactNode; lead?: ReactNode; onLead?: () => void; leadName?: string; items: { id: string; text: ReactNode; on?: boolean; note?: string; group?: string; pic?: ReactNode }[]; onPick: (id: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className={className ? `drop ${className}` : 'drop'} ref={root} role="group" aria-label={name}>
      {label && <span className="drop-label">{label}</span>}
      {onLead && lead && (
        <button type="button" className="drop-lead" aria-label={leadName} onClick={onLead}>
          {lead}
        </button>
      )}
      <button type="button" className="drop-button" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        {!onLead && lead}
        <span>{value}</span>
        <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path d={open ? 'M1 7l5-5 5 5' : 'M1 1l5 5 5-5'} fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      {open && (
        <div className="drop-list" role="menu" aria-label={name}>
          {items.map((it, i) => [
            // A group heading said once above its run of items (Cat, Nov 11 2026: "In testing" was on 7 rows in a row).
            it.group && it.group !== items[i - 1]?.group && (
              <div key={`group-${it.group}`} className="drop-group" role="presentation">
                {it.group}
              </div>
            ),
            <button
              key={it.id}
              type="button"
              role="menuitemradio"
              aria-checked={!!it.on}
              aria-label={it.group && typeof it.text === 'string' ? `${it.text}, ${it.group.toLowerCase()}` : undefined}
              className={it.on ? 'on' : ''}
              onClick={() => {
                setOpen(false);
                onPick(it.id);
              }}
            >
              {it.pic}
              {it.text}
              {it.note && <span className="drop-note">{it.note}</span>}
            </button>,
          ])}
        </div>
      )}
    </div>
  );
}
