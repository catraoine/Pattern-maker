import { useContext, useEffect, useMemo, useState } from 'react';
import { ExampleBody } from '../ui/exampleBody';
import { ARCHIVE, ARCHIVE_OPEN, ArchiveCut, accession, canMake } from '../archive';
import { COLLECTION, HouseLook, SEASON, lookFlat, lookValues } from '../collection';
import { NEXT_DROP, clock, dropLook, dropNo, dropState, editionLabel } from '../drops';
import type { MeasurementValues } from '../measurements';
import { describePattern } from './describe';
import { Envelope } from '../ui/Envelope';
import { InterestCard } from '../ui/InterestCard';
import { TechFlatView } from '../ui/TechFlatView';
import { HouseFlat, widestView } from '../ui/HouseFlat';
import { GarmentFabric } from '../ui/FabricFill';
import { ClothSwatch } from '../ui/ClothSwatch';
import { darkCloth } from '../ui/clothTone';
import { lookFabric } from '../collection';
import { EraShelf } from './EraShelf';
import { ERA_PIECES } from '../eraLines';
import { ClosetOpening } from '../ui/ClosetOpening';

interface Props {
  values: MeasurementValues;
  onMake: (look: HouseLook) => void;
  /** The shelf it opens on: What to make has a button for the house looks and one for the eras (Cat, Dec 5). */
  start?: Shelf;
  /** For a fit tester: the looks in the fit test, each tagged so (Cat's 2B, Dec 23). */
  fitTest?: readonly string[];
}

type Shelf = 'house' | 'eras' | 'archive';

// Each look carries its season, as a house's lookbook does (Cat, 2026-10-30).
const lookNo = (n: number) => `${SEASON.code} Look ${String(n).padStart(2, '0')}`;

/** The time now, ticking each second while a drop clock is on screen. */
function useNow(ticking: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [ticking]);
  return now;
}

function Flat({ look, values }: { look: HouseLook; values: MeasurementValues }) {
  const flat = useMemo(() => lookFlat(look, lookValues(look, values).values), [look, values]);
  return flat ? <GarmentFabric fabric={lookFabric(look.fabric)}><TechFlatView flat={flat} title={describePattern(look.choices).toLowerCase()} /></GarmentFabric> : <p className="muted small">The drawing for this look isn&rsquo;t showing just now.</p>;
}

/**
 * The next numbered drop, first in the collection under a gold strip. Before a piece and a date are set
 * it is a sign-up for the drop alert; once live, it is made like any look and each copy is numbered.
 */
function DropSlot({ values, onMake }: Pick<Props, 'values' | 'onMake'>) {
  const drop = NEXT_DROP;
  const example = useContext(ExampleBody);
  const look = dropLook(drop);
  const announced = dropState(drop, new Date()).kind === 'announced';
  const state = dropState(drop, useNow(!announced));
  const strip =
    state.kind === 'live' ? `${clock(state.left)} left` : state.kind === 'opens' ? `Opens in ${clock(state.in)}` : state.kind === 'closed' ? 'Closed' : 'Date soon';
  return (
    <section className="drop-slot" aria-labelledby="drop-title">
      <p className="drop-strip">
        <span>
          {dropNo(drop)}
          {state.kind === 'live' ? ', live' : ''}
        </span>
        <span>{strip}</span>
      </p>
      {look && state.kind !== 'announced' ? (
        <div className="house-look">
          <p className="eyebrow">
            {drop.editions} numbered copies{drop.designer ? `, by ${drop.designer}${drop.city ? ` in ${drop.city}` : ''}` : ''}
          </p>
          <div className="house-flat">
            <Flat look={look} values={values} />
          </div>
          <h2 id="drop-title">{look.name}</h2>
          <p className="muted">{look.line}</p>
          {state.kind === 'live' && (
            <button type="button" className="secondary" onClick={() => onMake(look)}>
              Make this look
            </button>
          )}
        </div>
      ) : (
        <>
          <h2 id="drop-title" className="visually-hidden">
            {dropNo(drop)}
          </h2>
          <InterestCard offer="drops" inset />
        </>
      )}
      <div className="edition-sample" aria-label="How the edition number is printed">
        <p className="eyebrow">On every pattern piece</p>
        <dl className="title-block">
          <div>
            <dt>Piece</dt>
            <dd>Front · cut 1 on fold</dd>
          </div>
          <div className="ed">
            <dt>Edition</dt>
            <dd>{editionLabel(drop, 127)}</dd>
          </div>
          <div>
            <dt>Drafted for</dt>
            <dd>{example ? 'The example body' : 'You'}</dd>
          </div>
          <div>
            <dt>Drop</dt>
            <dd>{String(drop.number).padStart(2, '0')}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/** An Archive cut as a catalogue record: number, year, where it's from and who it's credited to. */
function Record({ cut, values, onMake }: { cut: ArchiveCut; values: MeasurementValues; onMake: Props['onMake'] }) {
  const open = canMake(cut);
  const flat = useMemo(() => lookFlat(cut, lookValues(cut, values).values), [cut, values]);
  return (
    <li className="archive-record">
      <Envelope house={false} name={cut.name} flat={flat} foot={String(cut.year)} />
      <div className="record-body">
        <p className="accession">{accession(cut)}</p>
        <h2>{cut.name}</h2>
        <dl>
          <div>
            <dt>Year</dt>
            <dd>{cut.year}</dd>
          </div>
          <div>
            <dt>From</dt>
            <dd>{cut.origin}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{cut.source ?? 'To be announced'}</dd>
          </div>
        </dl>
        <p className="muted small">{cut.line}</p>
        {open ? (
          <>
            <p className="credit">{cut.credit}</p>
            <button type="button" className="secondary" onClick={() => onMake(cut)}>
              Make this cut
            </button>
          </>
        ) : (
          <p className="muted small">Preview. Opens when its source is licensed.</p>
        )}
      </div>
    </li>
  );
}

/** The looks grouped by number: a set's pieces (SS27 Look 02) shown together under one look. */
function sets<T extends { look: HouseLook }>(looks: T[]): T[][] {
  const out: T[][] = [];
  for (const l of looks) {
    const last = out[out.length - 1];
    if (last && last[0].look.number === l.look.number) last.push(l);
    else out.push([l]);
  }
  return out;
}

/** The Maison collection, laid out like a lookbook: each house look drawn flat to the sewist's measurements. */
export function CollectionScreen({ values, onMake, start = 'house', fitTest }: Props) {
  const [shelf, setShelf] = useState<Shelf>(start);
  const looks = useMemo(
    () =>
      COLLECTION.map((look) => {
        const at = lookValues(look, values);
        return { look, own: at.own, flat: lookFlat(look, at.values) };
      }),
    [values],
  );
  // Every house look is drawn at one scale, set by the widest view among them.
  const widest = useMemo(() => Math.max(...looks.map((l) => widestView(l.flat))), [looks]);
  const sample = (shelf === 'house' ? COLLECTION : shelf === 'eras' ? ERA_PIECES : ARCHIVE).some((l) => !lookValues(l, values).own);

  return (
    <div className="collection">
      {/* The house looks open like a closet, once a visit (Cat picked 22B, Dec 8); the eras shelf opens straight. */}
      {start === 'house' && <ClosetOpening />}
      <header className="collection-head">
        {/* No In testing tag above the title (Cat, Dec 8): before launch the whole app is in testing, and a first-time
            tester read the small words as jargon. The collection stays on the testing list in launch.ts. */}
        <h1 id="ctitle">The collection</h1>
        {shelf === 'house' && <p className="season-name">{SEASON.code}, {SEASON.name}</p>}
        <p className="muted">
          {shelf === 'house'
            ? 'This season\u2019s house looks, in its colours, each drafted to your measurements. Make one, then change any detail you like.'
            : shelf === 'eras'
              ? 'A whole line from each era, from Edwardian to the nineties: skirts, a top, a dress and a trouser, jacket or coat, each drafted to your measurements.'
              : 'Last season\u2019s house looks, and cuts from fashion history credited to the museum, dealer or pattern cutter they come from, all drafted to you.'}
        </p>
        {sample && <p className="muted small">Looks you haven&rsquo;t measured for yet are drawn to sample measurements.</p>}
        <div className="seg shelves" role="group" aria-label="Collection">
          {(ARCHIVE_OPEN ? (['house', 'eras', 'archive'] as const) : (['house', 'eras'] as const)).map((s) => (
            <button key={s} type="button" aria-pressed={shelf === s} className={shelf === s ? 'on' : undefined} onClick={() => setShelf(s)}>
              {s === 'house' ? 'House' : s === 'eras' ? 'Eras' : 'Archive'}
            </button>
          ))}
        </div>
        {/* No "Back to styling" here: the header's arrow and the Style step both go back to styling (declutter, Cat's E, Nov 21;
            from What to make the arrow was already the only way back, desktop review, Nov 21). */}
      </header>
      {shelf === 'house' ? (
        <>
          {/* Hidden until a drop has its own piece; it opens with a clear word on what a drop is (Cat, 2026-10-29). */}
          {dropLook(NEXT_DROP) && <DropSlot values={values} onMake={onMake} />}
          <ol className="lookbook" aria-labelledby="ctitle">
            {sets(looks).map((pieces) => {
              const [{ look }] = pieces;
              const set = pieces.length > 1 ? look.set : undefined;
              return (
                <li key={look.id} className={set ? 'house-look house-set' : 'house-look'}>
                  <p className="eyebrow">{lookNo(look.number)}</p>
                  {set && <h2>{set}</h2>}
                  <div className={set ? 'set-pieces' : undefined}>
                    {pieces.map(({ look: piece, flat }) => {
                      const cloth = lookFabric(piece.fabric);
                      return (
                      <div key={piece.id} className="set-piece">
                        {/* Drawn on a chalk sheet with the cloth pinned under it (the H8 Atelier Sheet, Nov 14); a dark cloth keeps pale lines. */}
                        <div className={darkCloth(cloth) ? 'house-flat dark-cloth' : 'house-flat'}>{flat ? <GarmentFabric fabric={cloth}><HouseFlat flat={flat} title={describePattern(piece.choices).toLowerCase()} widest={widest} /><ClothSwatch name={piece.fabric} /></GarmentFabric> : <p className="muted small">The drawing for this look isn&rsquo;t showing just now.</p>}</div>
                        {set ? <h3>{piece.name}</h3> : <h2>{piece.name}</h2>}
                        {/* Nothing said which looks were being tested, among the season's nine (pretend-tester walk, Dec 22). "In",
                            not "Your": each tester sews only one of the four (Cat's 4B, Dec 24). */}
                        {fitTest?.includes(piece.id) && <p className="fit-test-tag">In the fit test</p>}
                        <p className="muted">{piece.line}</p>
                        <p className="muted small">Cut in {piece.fabric[0].toLowerCase() + piece.fabric.slice(1)}.</p>
                        <button type="button" className="secondary make-look" onClick={() => onMake(piece)}>
                          {set ? `Make the ${piece.name.split(' ').pop()!.toLowerCase()}` : 'Make this look'}
                        </button>
                      </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      ) : shelf === 'eras' ? (
        <EraShelf values={values} onMake={onMake} />
      ) : (
        <>
          <ol className="archive" aria-label="The Archive">
            {ARCHIVE.map((cut) => (
              <Record key={cut.id} cut={cut} values={values} onMake={onMake} />
            ))}
          </ol>
          {ARCHIVE.some((c) => !canMake(c)) && <InterestCard offer="archive" />}
        </>
      )}
    </div>
  );
}
