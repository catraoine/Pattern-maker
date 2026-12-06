import { useEffect } from 'react';
import type { CategoryRow } from '../categories';
import type { FormKind } from '../measurements';
import type { View } from '../navigation';
import { TapeDemo } from '../ui/ContourForm';
import { CategoryPic } from '../ui/CategoryPic';
import { Shell } from './MeasureStepsScreen';

interface Props {
  rows: CategoryRow[];
  /** The form the person is on, drawn above the question as the waist page will draw it. */
  form?: FormKind;
  /** The form picked, then on to the first measurement. */
  onPick: (form: FormKind) => void;
  /** A screen of its own, for one that measures no body (Home). */
  onOpen: (view: View) => void;
  /** Opens Style on the example body, to look around before measuring: the line moved here off the welcome (Cat, Dec 5). */
  onExample?: () => void;
}

/**
 * What are you sewing? (Cat picked E Big type, Dec 5 2026): the names as headings, one to a ruled line, each beside a
 * small chalk window of its garment (Cat's 7 Chalk thumbnails). One not built yet steps back in a darker tone, its
 * reason at the right, and can't be picked. Laid out as the waist page is, the form glides in from the welcome to the
 * waist and waits there, so picking only changes the words and wraps the tape (Cat's M3 Form carries through, Dec 5).
 */
export function CategoryScreen({ rows, form, onPick, onOpen, onExample }: Props) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <Shell className="category-pick" title="What are you sewing?" hero={<TapeDemo id="waist" mode="ready" kind={form} />} skip={onExample}>
        <ul className="category-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" className={r.form || r.to ? 'category-row' : 'category-row off'} disabled={!r.form && !r.to} onClick={() => (r.to ? onOpen(r.to) : r.form && onPick(r.form))}>
                <CategoryPic id={r.id} />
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
    </Shell>
  );
}
