import { FabricAdvice, MyFabric, describeFabric, pickTag } from '../engine/fabrics';
import { ReactNode, createContext, useContext } from 'react';
import { widthWords } from '../engine/layplan';
import { FabricGuide } from './FabricGuide';

interface Props {
  metres: number;
  advice: FabricAdvice;
  /** The era look's own suggestion, while the style is still that look. */
  look?: { name: string; fabric: string };
  fabric?: MyFabric;
  /** A knit garment: knit fabric to buy, and the neckband's fabric in place of a lining. */
  knit?: boolean;
  /** Always lined (a jacket or coat), so the lining isn't optional. */
  lined?: boolean;
  /** The fabric to see the sketch in, first, so it sits right under the tabs on a phone. */
  children?: ReactNode;
}

/** The fabric this garment needs, in metres, for the shop fabric's buy strip inside the Fabric tab. */
export const FabricMetres = createContext<number | undefined>(undefined);

/** The style screen's Fabric tab (Cat's S3 Style Tab, 2026-10-18): the fabric to see the sketch in, how much to
 * buy, what suits this style, and what to avoid, all in one place. */
export function FabricCard({ metres, advice, look, fabric, knit, lined, children }: Props) {
  const mine = describeFabric(fabric);
  return (
    <div className="fabric">
      <FabricMetres.Provider value={metres}>{children}</FabricMetres.Provider>
      <p className="fabric-amount">
        <span className="muted small">About</span> <span className="big">{metres.toFixed(1)} m</span>{' '}
        <span className="muted small">{knit ? 'of knit fabric, 150 cm wide' : 'of woven fabric, 140 cm wide'}</span>
      </p>
      {mine && <p className="small">Your fabric: {mine}.</p>}
      {/* Folded, so the tab stays short on a phone, under the pinned sketch. */}
      <details className="small fold-link">
        <summary>Fabrics that suit this style</summary>
        <ul className="picks">
          {look && (
            <li>
              <strong>{look.fabric}</strong>
              <span className="muted small">The {look.name} look</span>
            </li>
          )}
          {advice.picks.map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong>
              <span className="tag">{pickTag(p)}</span>
              <span className="muted small">{p.why}</span>
            </li>
          ))}
          <li>
            <strong>{advice.lining.name}</strong>
            <span className="tag">{pickTag(advice.lining)}</span>
            <span className="muted small">{knit ? advice.lining.why : `${lined ? 'For the lining.' : 'If you line it.'} ${advice.lining.why}`}</span>
          </li>
        </ul>
        {advice.note && <p className="small">{advice.note}</p>}
        <p className="avoid small">
          <b>Avoid</b> {advice.avoid}
        </p>
        <FabricGuide />
      </details>
    </div>
  );
}

/** The amount the cutting layout on Cut it and the booklet give, with its width: the Style screens read their own
 *  layout of the pieces without seam allowances, so Style said 1.5 m where Cut it said 1.8 m (cold tester walks, Dec 23:
 *  on every trouser walk and two tops). */
export const LaidFabric = createContext<{ metres: number; width: number } | undefined>(undefined);

/** The Review page's one line on fabric, now that choosing it happens on the Fabric tab. */
export function FabricSummary({ metres, fabric }: { metres: number; fabric?: MyFabric }) {
  const mine = describeFabric(fabric);
  const laid = useContext(LaidFabric);
  return (
    <p className="small fabric-summary">
      <b>Fabric</b> {(laid?.metres ?? metres).toFixed(1)} m{mine ? ` of ${mine}` : ''}{laid ? `, ${widthWords(laid.width)} wide` : ''}. Change it under Fabric in Style.
    </p>
  );
}
