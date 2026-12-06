import { useEffect } from 'react';
import type { CategoryRow } from '../categories';
import type { FormKind } from '../measurements';
import type { View } from '../navigation';

interface Props {
  rows: CategoryRow[];
  /** The form picked, then on to the first measurement. */
  onPick: (form: FormKind) => void;
  /** A screen of its own, for one that measures no body (Home). */
  onOpen: (view: View) => void;
}

/**
 * What are you sewing? (Cat picked E Big type, Dec 5 2026): the names as big headings, one to a ruled line, nothing
 * else. One not built yet steps back in a darker tone, its reason at the right, and can't be picked.
 */
export function CategoryScreen({ rows, onPick, onOpen }: Props) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <section className="category-pick" aria-labelledby="category-q">
      <h1 id="category-q" className="category-q">
        What are you sewing?
      </h1>
      <ul className="category-list">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" className={r.form || r.to ? 'category-row' : 'category-row off'} disabled={!r.form && !r.to} onClick={() => (r.to ? onOpen(r.to) : r.form && onPick(r.form))}>
              <span className="category-name">
                <span className="category-word">{r.name}</span>
                {r.also && (
                  <span className="category-also">
                    {r.also}
                    {r.alsoTag && <span className="category-also-tag"> {r.alsoTag}</span>}
                  </span>
                )}
              </span>
              {r.tag ? <span className="category-tag">{r.tag}</span> : <span className="category-go" aria-hidden="true">›</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
