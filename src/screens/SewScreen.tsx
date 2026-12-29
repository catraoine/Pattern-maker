import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { Printable } from './ExportScreen';
import { stepPicture } from '../engine/stepPictures';
import { frontOf } from '../engine/flat';
import { SewPicture } from '../ui/SewPicture';
import { TechFlatView } from '../ui/TechFlatView';
import { hasPlace, readAt, readDone } from '../ui/sewPlace';
import { TesterReport } from '../ui/TesterReport';
import { NameFitProblems } from '../ui/NameFitProblems';
import { SewnFit, type SewnFitProps } from '../ui/SewnFit';
import type { FitTarget } from '../engine/fitting';
import { inCm } from '../units';
import { WrittenSteps } from '../ui/WrittenSteps';
import { CutPart, type CutProps } from './CutPart';
import { cutReturning, dropCutReturn, dropFabricReturn, fabricReturning } from '../ui/printReturn';
import { usePageHistory } from '../nav';
import { stepsMark } from '../sewKeep';
import type { MyFabric } from '../engine/fabrics';
import { partFile } from './load';

// Sew, the fourth step after Print (Cat, Nov 21), in two pages since Nov 28: Cut it first (the fabric, the cutting
// layout, what you'll need and the toile), then Sew it, with Sewing mode's start, where you left off, and every step as a
// picture to jump straight to, then the written list.

const SewingMode = lazy(() => partFile(import('../ui/SewingMode')).then((m) => ({ default: m.SewingMode })));

interface Props {
  made?: Printable;
  title: string;
  /** What to call it in the line under the heading: the look's name, or the garment's. */
  name?: string;
  /** The cloth picked on Style, so the finished piece in the Sew room is in it (Releases FQ walk, Dec 9). */
  fabric?: MyFabric;
  /** Where this pattern's place is kept between visits. */
  keep: string;
  /** Cut it, the chapter's first page: the fabric, its layout, what you'll need and a toile. */
  cut?: Omit<CutProps, 'made' | 'title' | 'onNext'>;
  /** To Style, when the pattern can't be drafted. */
  onStyle: () => void;
  /** Opened from a row on Sew's chapter page (Cat's 1A, Dec 10): Cut it or Sew it. `n` counts the taps. */
  open?: { part: 'cut' | 'sew'; n: number };
  /** A fit tester: sewn to the end, the finished state points to the tester form. */
  tester?: boolean;
  /** For a fit tester's name-only "What do you see on your toile?" box: which garment, whether its top has a bust
   *  dart, and the tester code that counts it in the testers' allowance. */
  fit?: { garment: FitTarget; hasBustDart: boolean; testerCode?: string };
  /** "How did it fit?" once sewn to the end, for everyone but fit testers (Cat's "Build both", Dec 18). */
  sewnFit?: Omit<SewnFitProps, 'keep' | 'name'>;
}

export function SewScreen({ made, title, fabric, name = title, keep: owner, cut, onStyle, open: opened, tester, fit, sewnFit }: Props) {
  // Sewing mode, open on the kept step (undefined) or on one picked from the list.
  const [open, setOpen] = useState<{ from?: number }>();
  const steps = useMemo(() => made?.guide.steps ?? [], [made]);
  // The place is kept for these very steps: a style change that adds or drops a step starts afresh, so ticks never
  // land on the wrong step and a garment with new steps isn't called finished.
  const keep = useMemo(() => `${owner}#${stepsMark(steps)}`, [owner, steps]);
  // Cut it first, then Sew it (Cat, Nov 28: "Doesn't the cut step make more sense for the sew chapter?"). Opened from
  // Print's Next, or back from choosing the fabric, it's Cut it; opened from the tab once sewing has begun, Sew it.
  const [fabricBack] = useState(fabricReturning);
  const [cutNext] = useState(cutReturning);
  useEffect(() => {
    dropFabricReturn();
    dropCutReturn();
  }, []);
  // Each page is its own entry, so the phone's Back from Sew it returns to Cut it (code review, Nov 28).
  const [part, goPart] = usePageHistory<'cut' | 'sew'>(
    () => (!cut ? 'sew' : opened ? opened.part : fabricBack || cutNext ? 'cut' : readAt(keep, steps.length) > 0 || readDone(keep) ? 'sew' : 'cut'),
    (sub) => sub === 'cut' || sub === 'sew',
    fabricBack || cutNext,
  );
  const toSew = () => goPart('sew');
  // A row tapped on Sew's page while Sew is already open under it: on to the page it names, as its own entry, so the
  // phone's back still steps between them.
  useEffect(() => {
    if (opened && cut && opened.part !== part) goPart(opened.part);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- each tap on a row, not each page change
  }, [opened?.n]);
  useEffect(() => {
    // Back from choosing the fabric: open on the fabric, where they left (Cat, Nov 21), clear of the top bar.
    if (!fabricBack) {
      window.scrollTo(0, 0);
      return;
    }
    requestAnimationFrame(() => {
      const fabric = document.querySelector('.yourfabric');
      if (!fabric) return;
      const bar = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
      window.scrollTo(0, fabric.getBoundingClientRect().top + window.scrollY - bar - 16);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as Sew opens
  }, []);
  // Between Cut it and Sew it, each opens at its top: the browser's Back put "‹ Cut it" at the foot of Cut it, mid-way
  // through a paragraph with no heading in view (EM walk, Nov 28).
  const shownPart = useRef(part);
  useEffect(() => {
    if (shownPart.current === part) return;
    shownPart.current = part;
    window.scrollTo(0, 0);
  }, [part]);
  const pictures = useMemo(() => (made ? steps.map((st) => stepPicture(st, made.pieces)) : []), [made, steps]);
  // Read again each time Sewing mode closes, so "Carry on" names the step you stopped at.
  const at = useMemo(() => (open ? 0 : readAt(keep, steps.length)), [open, keep, steps.length]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read again each time Sewing mode closes, like `at`
  const done = useMemo(() => readDone(keep), [open, keep]);
  if (!made || !steps.length) {
    return (
      <section className="card" aria-labelledby="sewhead">
        <h1 id="sewhead">Sew</h1>
        <p>Your pattern isn't drafted yet. Finish your style and the steps to sew it appear here.</p>
        <button type="button" className="primary" onClick={onStyle}>
          Back to Style <span aria-hidden="true">›</span>
        </button>
      </section>
    );
  }
  // No boxed backs to Print or Cut it (Cat's 3A, Dec 10): the header's one arrow goes up to Sew's page, which has both
  // as rows, and the phone's back still steps between the pages.
  if (part === 'cut' && cut) return <CutPart {...cut} made={made} title={title} onNext={toSew} />;
  const flat = made.flat ? <TechFlatView flat={made.flat} title={title} /> : null;
  // Finished shows the front alone, large on the wall (Cat's 1B, Dec 24).
  const front = made.flat ? <TechFlatView flat={frontOf(made.flat)} title={title} /> : null;
  // Printing and cutting are done on Cut it, the page before, so Sew it starts at the first sewing step, with that step's
  // picture, not the cutting layout again (EM walk, Nov 28). The list below still has every step.
  // Only before sewing has begun: a place kept at step 1 (From the start) opens there.
  const sewFrom = cut && !hasPlace(keep) ? Math.max(0, pictures.findIndex((pic) => pic.kind !== 'prep' && pic.kind !== 'print' && pic.kind !== 'cut')) : 0;
  return (
    <>
      <section className="card sew-card sewscreen" aria-labelledby="sewhead">
        {/* A modest heading and one guiding line, like Print's (Cat, Nov 3: big capitals for a whole choice jar). */}
        <h1 id="sewhead">Sew it</h1>
        {/* By name: the whole description read "Your Low-rise barrel-leg trousers with ..., one step at a time" (cold
            read EJ, Nov 27). */}
        <p className="sew-guide">Your {name}, one step at a time.</p>
        {done ? (
          // Sewn to the end (DZ pretend-tester walk, Nov 21: it said "You stopped at step 17 of 17"). Its own class name:
          // "sew-finished" is the full-screen Finished room's (src/ui/SewFinished), and sharing it laid this page under a
          // see-through cement wall once the room closed (Dec 18 walk).
          <div className="sew-start sew-done">
            <div className="sewmode-pic">
              <SewPicture picture={{ kind: 'flat' }} pieces={made.pieces} lays={made.lays} flat={flat} />
            </div>
            {/* Just the fact: the last step already says to try it on (Cat, Nov 21: "over explaining"). Any step's
                picture below opens it again. */}
            <p className="small">All {steps.length} steps sewn.</p>
            {tester && <TesterReport lead="Tried it on?" />}
            {tester && fit && <NameFitProblems {...fit} />}
            {!tester && sewnFit && <SewnFit {...sewnFit} keep={keep} name={name} />}
          </div>
        ) : (
        <div className="sew-start">
          <div className="sewmode-pic">
            <SewPicture picture={pictures[at || sewFrom]} pieces={made.pieces} lays={made.lays} flat={flat} />
          </div>
          <p className="small">
            {at
              ? `You stopped at step ${at + 1} of ${steps.length}: ${steps[at].title}.`
              : sewFrom
                ? `Starts at step ${sewFrom + 1}, ${steps[sewFrom].title}, once it's cut. Each step is drawn from your own pieces. Keep it open by your machine.`
                : `${steps.length} steps, one at a time, each drawn from your own pieces. Keep it open by your machine.`}
          </p>
          <div className="sew-start-go">
            <button type="button" className="primary" onClick={() => setOpen(sewFrom && !at ? { from: sewFrom } : {})}>
              {at ? 'Carry on sewing' : 'Start sewing'} <span aria-hidden="true">›</span>
            </button>
            {at > 0 && (
              <button type="button" className="ghost" onClick={() => setOpen({ from: 0 })}>
                From the start
              </button>
            )}
          </div>
        </div>
        )}
      </section>
      <section className="card sew-index" aria-labelledby="sewall">
        <h2 id="sewall">Every step</h2>
        <ol className="sew-index-list">
          {steps.map((st, i) => (
            <li key={st.title + i}>
              <button type="button" className={i === at ? 'on' : undefined} onClick={() => setOpen({ from: i })}>
                <span className="sew-index-pic">
                  <SewPicture picture={pictures[i]} pieces={made.pieces} lays={made.lays} flat={flat} still />
                </span>
                <span className="sew-index-title">
                  <span className="sew-num">{i + 1}</span>
                  <span className="sew-title-words">{st.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <WrittenSteps guide={made.guide} />
      {open && (
        <Suspense fallback={null}>
          <SewingMode steps={steps} pieces={made.pieces} lays={made.lays} flat={flat} front={front} fabric={fabric} title={title} name={name} keep={keep} inCm={inCm} from={open.from} muslin={tester ? made.guide.fabric?.find((l) => l.startsWith('Sewing in muslin')) : undefined} tester={tester} onClose={() => setOpen(undefined)} />
        </Suspense>
      )}
    </>
  );
}
