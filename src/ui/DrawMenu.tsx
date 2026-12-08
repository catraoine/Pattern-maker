import { ReactNode, useRef } from 'react';

/** The ways to draw on a garment behind one Draw button, so the row above the sketch stays short. A tap on
 * any of them closes the list. */
export function DrawMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <details className="drawmenu" ref={menu}>
      <summary>
        {/* "Draw" alone, in the drawing's bottom-right corner (Cat, Nov 29), where "Draw on it" had been since a cold
            read (EE, Nov 24): the list it opens names what it draws on. */}
        <span className="tool-word">Draw</span>
      </summary>
      <div className="drawmenu-list" onClick={() => menu.current?.removeAttribute('open')}>
        {children}
      </div>
    </details>
  );
}
