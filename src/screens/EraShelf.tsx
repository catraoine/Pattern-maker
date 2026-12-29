import { useMemo, useState } from 'react';
import { HouseLook, lookFabric, lookFlat, lookValues } from '../collection';
import { ERAS } from '../engine/eras';
import { ERA_PIECES, eraLine } from '../eraLines';
import { eraStory } from '../eraStories';
import type { MeasurementValues } from '../measurements';
import { describePattern } from './describe';
import { GarmentFabric } from '../ui/FabricFill';
import { HouseFlat, widestView } from '../ui/HouseFlat';
import { darkCloth } from '../ui/clothTone';

const list = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);

interface Props {
  values: MeasurementValues;
  onMake: (look: HouseLook) => void;
}

/** The Eras shelf: pick an era and see its whole line (skirts, top, dress and a trouser, jacket or coat), each drawn
 *  flat to the sewist's measurements and made like any house look. */
export function EraShelf({ values, onMake }: Props) {
  const [eraId, setEraId] = useState(ERAS[0].id);
  const era = ERAS.find((e) => e.id === eraId) ?? ERAS[0];
  const story = eraStory(era.id);
  const pieces = useMemo(
    () =>
      eraLine(era.id).map((look) => {
        const at = lookValues(look, values);
        return { look, flat: lookFlat(look, at.values) };
      }),
    [era.id, values],
  );
  // Every era's pieces at one scale, as the house looks are (Cat, Dec 5: "Scale discrepancy needs fixing across app"):
  // set by the widest view in all the eras, so switching era keeps a centimetre the same size.
  const widest = useMemo(() => Math.max(...ERA_PIECES.map((look) => widestView(lookFlat(look, lookValues(look, values).values)))), [values]);
  return (
    <>
      <div className="chips era-chips" role="group" aria-label="Era">
        {ERAS.map((e) => (
          <button key={e.id} type="button" className={e.id === era.id ? 'chip on' : 'chip'} aria-pressed={e.id === era.id} onClick={() => setEraId(e.id)}>
            {e.name}
          </button>
        ))}
      </div>
      <p className="muted small">
        {era.years}. {era.about}
      </p>
      {/* The era's story and its signature details (Cat's era picks, Dec 25), which any top or dress can borrow. */}
      {story && (
        <div className="era-story">
          <p>{story.story}</p>
          {story.details.length > 0 && (
            <p className="muted small">
              Its signature details, {list(story.details.map((d) => d.name.toLowerCase()))}, go onto any top or dress from From history, in the Details step.
            </p>
          )}
        </div>
      )}
      <ol className="lookbook" aria-label={`The ${era.name} line`}>
        {pieces.map(({ look, flat }) => (
          <li key={look.id} className="house-look">
            <p className="eyebrow">{era.name}</p>
            <div className={darkCloth(lookFabric(look.fabric)) ? 'house-flat dark-cloth' : 'house-flat'}>{flat ? <GarmentFabric fabric={lookFabric(look.fabric)}><HouseFlat flat={flat} title={describePattern(look.choices).toLowerCase()} widest={widest} /></GarmentFabric> : <p className="muted small">The drawing for this look isn&rsquo;t showing just now.</p>}</div>
            <h2>{look.name}</h2>
            <p className="muted">{look.line}</p>
            <p className="muted small">Try: {look.fabric[0].toLowerCase() + look.fabric.slice(1)}.</p>
            <button type="button" className="secondary" onClick={() => onMake(look)}>
              Make this look
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
