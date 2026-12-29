import { CloseX } from './CloseX';
import { HouseGlossed } from './Term';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Piece } from '../engine/piece';
import type { Lay } from '../engine/layplan';
import type { SewStep } from '../engine/instructions';
import { stepPicture } from '../engine/stepPictures';
import { SewPicture } from './SewPicture';
import { readAt, readTicks, saveAt, saveDone, saveTicks } from './sewPlace';
import { isNote, stepLines } from '../engine/stepLines';
import { framesFor } from '../engine/stepFrames';
import { testerStepNote } from '../engine/muslinNote';
import { DiagramKey, StepDiagram } from './StepDiagram';
import { ReadAloud } from './ReadAloud';
import { SewFinished } from './SewFinished';
import type { MyFabric } from '../engine/fabrics';

// Sewing mode (Cat's C, Nov 21): the steps one at a time, each with a drawing of the garment's own pieces where the
// edges being sewn draw themselves in, so it reads at arm's length beside the machine. The words are the steps' own.

interface Props {
  steps: SewStep[];
  pieces: Piece[];
  lays: Lay[];
  /** The finished garment, front and back, for the steps that finish it. */
  flat: ReactNode;
  /** The front alone, for Finished; the flat stands in where there is none. */
  front?: ReactNode;
  title: string;
  /** What to call it when it is finished: the look's name or the garment's (the title is the whole description). */
  name?: string;
  /** The cloth the piece is made in, for the finished piece in the Sew room. */
  fabric?: MyFabric;
  /** Where this pattern's place is kept, so coming back opens on the step you were on. */
  keep: string;
  inCm: (s: string) => string;
  /** Open on this step instead of the one you were on (a step picked from the Sew tab's list). */
  from?: number;
  /** For a fit tester, what changes in muslin, shown on the first step: its words are written for the look's own cloth
   *  ("Do not wash it" for wool) while testers sew a toile (EA pretend-tester walk, Nov 21). */
  muslin?: string;
  /** A fit tester: Finished shows the way to the tester form. */
  tester?: boolean;
  onClose: () => void;
}

/** What scrolls a step's words: their own column on a computer (it scrolls there), else the whole step. */
const scrollerOf = (words: HTMLElement | null, box: HTMLElement | null) => (words && /auto|scroll/.test(getComputedStyle(words).overflowY) ? words : box);

export function SewingMode({ steps, pieces, lays, flat, front, fabric, title, name = title, keep, inCm, from, muslin, tester, onClose }: Props) {
  const [at, setAt] = useState(() => {
    if (from === undefined) return readAt(keep, steps.length);
    saveAt(keep, from);
    return from;
  });
  // The lines ticked off so far, by step (Cat's A Tick list, Nov 21): each one fades back once done, so after looking
  // down at the machine your eye lands on the next.
  const [ticks, setTicks] = useState(() => readTicks(keep));
  // The line being read aloud (-1 the title), so it stays bright while the others dim; null when nothing is read.
  const [reading, setReading] = useState<number | null>(null);
  // The line whose drawing you picked by tapping its words or the arrows; null follows your ticks. The cold tester
  // walks (Dec 23) read the welt and fly steps without ticking and only ever saw the first of their drawings, so any
  // drawing can be reached without ticking too (Cat's pick, Dec 23).
  const [shown, setShown] = useState<number | null>(null);
  const tick = (line: number) => {
    setShown(null);
    const these = ticks[at] ?? [];
    const next = { ...ticks, [at]: these.includes(line) ? these.filter((l) => l !== line) : [...these, line] };
    setTicks(next);
    saveTicks(keep, next);
  };
  // Done on the last step shows the piece finished in the Sew room (Cat's 6A, Dec 9) before Sewing mode closes.
  const [done, setDone] = useState(false);
  const finish = () => {
    saveDone(keep);
    // Without a drawing of the piece (a pattern read from a file) there is nothing to hang, so it closes as before.
    if (flat) setDone(true);
    else onClose();
  };
  const go = (n: number) => {
    const to = Math.max(0, Math.min(steps.length - 1, n));
    setAt(to);
    setReading(null);
    setShown(null);
    saveAt(keep, to);
    // Each step opens at its picture, not part way down the last one's words.
    box.current?.scrollTo(0, 0);
  };
  const box = useRef<HTMLDivElement>(null);
  // Focus starts inside once, on opening, for keyboards and screen readers (not on every step, which would pull it off
  // the Next button just pressed).
  useEffect(() => {
    box.current?.focus();
  }, []);
  // The keys a computer has: arrows step, Escape closes.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (done) return;
      if (e.key === 'ArrowRight') go(at + 1);
      if (e.key === 'ArrowLeft') go(at - 1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });
  // The screen stays on while you sew, where the browser allows it.
  // The phone lets go of it whenever the page is hidden, so it is asked for again on coming back; one granted after
  // closing is let go at once.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined;
    let open = true;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock?.request('screen').then(
        (l) => (open ? (lock = l) : void l.release().catch(() => undefined)),
        () => undefined,
      );
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      open = false;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release().catch(() => undefined);
    };
  }, []);
  // The page underneath doesn't scroll while this is open.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = was;
    };
  }, []);
  const pictures = useMemo(() => steps.map((st) => stepPicture(st, pieces)), [steps, pieces]);
  // Along the foot, a step with close-ups shows its first one, the same drawing the step opens on.
  const firsts = useMemo(() => steps.map((st) => framesFor(st.title, stepLines(inCm(st.text)))?.[0]), [steps, inCm]);
  const step = steps[at];
  const last = at === steps.length - 1;
  const lines = stepLines(inCm(step.text));
  // A trickier step has a close-up for each of its sentences (Cat's A Follows your tick, Nov 27): the picture shows the
  // one for the first line not yet ticked, so it moves on as you tick, and the last once all are done.
  const frames = framesFor(step.title, lines);
  const todo = lines.findIndex((ln, i) => !isNote(ln) && !(ticks[at] ?? []).includes(i));
  const now = todo >= 0 ? todo : lines.length - 1;
  // Each drawing once, in the order the lines reach them, for the arrows and the count under the picture.
  const drawings = frames ? [...new Set(frames)] : [];
  const pick = shown ?? now;
  const drawn = frames ? drawings.indexOf(frames[pick]) : 0;
  const toDrawing = (k: number) => frames && setShown(frames.indexOf(drawings[k]));
  // A tapped line far down a phone's page would change a picture already scrolled out of sight: bring it back.
  const pic = useRef<HTMLDivElement>(null);
  const showLine = (i: number) => {
    setShown(i);
    pic.current?.scrollIntoView({ block: 'nearest' });
  };
  // A tester's line for this step, where sewing it in muslin changes it.
  const testNote = muslin ? testerStepNote(step, steps) : undefined;
  // Words running on under Back and Next (cold tester walks, Dec 23: on 15 of 24 walks the last lines of a long step sat
  // behind the buttons, and the fade above them alone didn't read as more): a line says so, and scrolls to them. The
  // words scroll in their own column on a computer, the whole step on a phone.
  const words = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const scroller = () => scrollerOf(words.current, box.current);
    const check = () => {
      const el = scroller();
      setMore(!!el && el.scrollHeight - el.scrollTop - el.clientHeight > 24);
    };
    check();
    const w = words.current;
    const b = box.current;
    w?.addEventListener('scroll', check, { passive: true });
    b?.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    // The picture draws after the words, and the page grows with it.
    const grows = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(check);
    if (w) grows?.observe(w);
    if (w?.parentElement) grows?.observe(w.parentElement);
    return () => {
      w?.removeEventListener('scroll', check);
      b?.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
      grows?.disconnect();
    };
  }, [at, done, testNote]);
  const showMore = () => {
    const el = scrollerOf(words.current, box.current);
    el?.scrollBy({ top: el.clientHeight * 0.6, behavior: 'smooth' });
  };

  return createPortal(
    <div className="sewmode" role="dialog" aria-modal="true" aria-label={`Sewing your ${title}`} ref={box} tabIndex={-1}>
      <div className="sewmode-top">
        {/* The number sits with the title now (Cat's A, Nov 21); the count stays for screen readers, and the bar shows it. */}
        <span className="eyebrow visually-hidden">
          Step {at + 1} of {steps.length}
        </span>
        {/* Keyed by the step, so moving on stops the voice and the next step starts from its title (Cat, Dec 5). */}
        {/* Off once it is finished, so the voice does not read on behind the Sew room. */}
        {!done && <ReadAloud key={at} title={`Step ${at + 1}. ${step.title}`} lines={lines} onLine={setReading} />}
        <CloseX className="sewmode-close" onClick={onClose} />
      </div>
      <div className="sewmode-bar" aria-hidden="true">
        {steps.map((s, i) => (
          <i key={s.title + i} className={i < at ? 'done' : i === at ? 'on' : undefined} />
        ))}
      </div>
      <div className="sewmode-body">
        {/* Keyed by the line too, so each close-up fades in as the line before it is ticked (Cat's A, Nov 27). */}
        <div className={frames ? 'sewmode-pic framed' : 'sewmode-pic'} key={frames ? `${at}-${drawn}` : at} ref={pic}>
          {frames ? (
            <div className="sewpic sewpic-diagram sewframe">
              <StepDiagram dg={frames[pick]} set={frames} />
              <DiagramKey dgs={frames} now={frames[pick]} />
            </div>
          ) : (
            <SewPicture picture={pictures[at]} pieces={pieces} lays={lays} flat={flat} label={step.title} />
          )}
          {drawings.length > 1 && (
            <div className="sewframe-nav">
              <button type="button" className="ghost" aria-label="Previous drawing" disabled={drawn === 0} onClick={() => toDrawing(drawn - 1)}>
                <span aria-hidden="true">‹</span>
              </button>
              <span className="sewframe-count" aria-live="polite">
                Drawing {drawn + 1} of {drawings.length}
              </span>
              <button type="button" className="ghost" aria-label="Next drawing" disabled={drawn === drawings.length - 1} onClick={() => toDrawing(drawn + 1)}>
                <span aria-hidden="true">›</span>
              </button>
            </div>
          )}
        </div>
        <div className="sewmode-words" ref={words}>
          {/* Step and title on one line in the heading capitals, the number in champagne (Cat's A, Nov 21). */}
          <h2 className={reading === null ? 'sewmode-title' : reading === -1 ? 'sewmode-title reading-now' : 'sewmode-title reading-not'} aria-live="polite">
            <span className="sew-num">{at + 1}</span>
            <span className="sew-title-words">{step.title}</span>
          </h2>
          {/* A tester reads what muslin changes above the step, not below it: under the lines it sat behind Back and Next,
              after "Do not wash it" (cold tester walks, Dec 23). */}
          {at === 0 && muslin && <p className="sew-muslin">{inCm(muslin)}</p>}
          {at > 0 && testNote && <p className="sew-muslin sew-test-note">{inCm(testNote)}</p>}
          {/* One action per line, split at each full stop: the step's own words, nothing reworded (Cat's A, Nov 21). */}
          <ul className={reading === null ? 'sew-lines' : 'sew-lines reading'} aria-label="Tick each one as you do it">
            {lines.map((line, i) => {
              const on = (ticks[at] ?? []).includes(i);
              const lit = reading === i ? ' reading-now' : frames && shown === i ? ' drawn-now' : '';
              if (isNote(line)) return <li key={`${at}-${i}`} className={`note${lit}`}><HouseGlossed text={line} /></li>;
              // On a step with drawings, the box ticks and the words show that line's drawing.
              if (frames)
                return (
                  <li key={`${at}-${i}`} className={[on && 'done', lit.trim()].filter(Boolean).join(' ') || undefined}>
                    <div className="sew-line-shows">
                      <input type="checkbox" checked={on} onChange={() => tick(i)} aria-label={line} />
                      {/* Not a <button>: in owner view the words hold their own meaning buttons, and a button can't sit in a button. */}
                      <span className="sew-line-words" role="button" tabIndex={0} onClick={() => showLine(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showLine(i); } }}>
                        <HouseGlossed text={line} />
                      </span>
                    </div>
                  </li>
                );
              return (
                <li key={`${at}-${i}`} className={[on && 'done', lit.trim()].filter(Boolean).join(' ') || undefined}>
                  <label>
                    <input type="checkbox" checked={on} onChange={() => tick(i)} />
                    <span>
                      <HouseGlossed text={line} />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="sewmode-go">
            {more && (
              <button type="button" className="link sew-more" onClick={showMore}>
                More of this step below <span aria-hidden="true">↓</span>
              </button>
            )}
            {/* Never a dead button (Cat, Nov 28): on the first step, Back leaves Sewing mode for where it was opened. */}
            <button type="button" className="ghost" onClick={() => (at === 0 ? onClose() : go(at - 1))}>
              <span aria-hidden="true">‹</span> Back
            </button>
            {last ? (
              <button type="button" className="primary" onClick={finish}>
                Done
              </button>
            ) : (
              <button type="button" className="primary" onClick={() => go(at + 1)}>
                Next step <span aria-hidden="true">›</span>
              </button>
            )}
          </div>
        </div>
      </div>
      {/* Every step as a small picture along the foot on a computer: tap one to go straight there. */}
      <ol className="sewmode-strip">
        {steps.map((s, i) => (
          <li key={s.title + i}>
            <button type="button" className={i === at ? 'on' : i < at ? 'done' : undefined} aria-label={`Step ${i + 1}: ${s.title}`} aria-current={i === at ? 'step' : undefined} onClick={() => go(i)}>
              {firsts[i] ? (
                <div className="sewpic still sewpic-diagram">
                  <StepDiagram dg={firsts[i]!} />
                </div>
              ) : (
                <SewPicture picture={pictures[i]} pieces={pieces} lays={lays} flat={flat} still />
              )}
            </button>
          </li>
        ))}
      </ol>
      {done && <SewFinished flat={front ?? flat} fabric={fabric} name={name} tester={tester} onClose={onClose} />}
    </div>,
    document.body,
  );
}
