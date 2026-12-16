import { useEffect, useRef, useState } from 'react';
import { bestVoice, spoken } from '../readAloud';

// Read this step aloud (Cat, Dec 5, "Devices voice"): a quiet control at the top of Sewing mode that reads the step's
// title and then each line, so hands can stay on the cloth. It uses the device's own voice: free, nothing sent
// anywhere, and it works offline in the sewing room.

type State = 'idle' | 'playing' | 'paused';

/** The line being said. Held here as well as by the voice, because Chrome can drop an utterance nothing else holds,
 *  and then never says it has finished. */
let live: SpeechSynthesisUtterance | null = null;

/** Stops whatever is being said. Resumed first: Chrome stays paused through a cancel, and would say nothing after. */
const hush = () => {
  live = null;
  window.speechSynthesis.resume();
  window.speechSynthesis.cancel();
};

interface Props {
  title: string;
  lines: string[];
  /** Which line is being read (-1 for the title), or null once reading stops, so Sewing mode can light it. */
  onLine: (i: number | null) => void;
}

export function ReadAloud({ title, lines, onLine }: Props) {
  const [state, setState] = useState<State>('idle');
  const run = useRef(0);
  // Where a pause left off: Pause stops the voice and Carry on starts that line again, because some phones (Chrome on
  // Android) can't pause a voice part way through a line.
  const from = useRef(-1);
  const has = typeof window !== 'undefined' && 'speechSynthesis' in window;
  useEffect(() => {
    if (!has) return;
    // Some browsers list their voices only once asked, so asking now means the first line already has its voice.
    window.speechSynthesis.getVoices();
    // A new step, or closing Sewing mode, stops the voice: any reading still going sees the count move on and stops.
    const count = run;
    return () => {
      count.current++;
      hush();
    };
  }, [has]);
  // A browser with no voice gets no button, rather than one that does nothing.
  if (!has) return null;
  const synth = window.speechSynthesis;

  const say = (text: string, go: number) =>
    new Promise<void>((done) => {
      if (go !== run.current) return done();
      const u = new SpeechSynthesisUtterance(spoken(text));
      const v = bestVoice(synth.getVoices());
      if (v) u.voice = v;
      // English even before the voices have been listed, so a French phone doesn't read it in French.
      u.lang = v?.lang ?? 'en-GB';
      u.rate = 0.95;
      u.onend = u.onerror = () => {
        if (live === u) live = null;
        done();
      };
      live = u;
      synth.speak(u);
    });

  const read = async (first: number) => {
    hush();
    const go = ++run.current;
    setState('playing');
    for (let i = first; i < lines.length; i++) {
      if (go !== run.current) return;
      from.current = i;
      onLine(i);
      await say(i < 0 ? title : lines[i], go);
    }
    if (go !== run.current) return;
    from.current = -1;
    onLine(null);
    setState('idle');
  };

  const press = () => {
    if (state === 'playing') {
      run.current++;
      hush();
      return setState('paused');
    }
    void read(state === 'paused' ? from.current : -1);
  };

  return (
    <span className="read-aloud">
      <button type="button" className="read-aloud-go" onClick={press}>
        {state === 'playing' ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" fill="currentColor" />
            <rect x="14" y="5" width="4" height="14" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 9v6h4l5 4V5L8 9H4z" />
            <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
          </svg>
        )}
        <span>{state === 'playing' ? 'Pause' : state === 'paused' ? 'Carry on' : 'Read this step'}</span>
      </button>
      {/* No In testing tag here (Cat, Dec 8): a first-time tester read it on every step as jargon. Read aloud stays on
          the testing list in launch.ts and Your account until its proof is in. */}
    </span>
  );
}
