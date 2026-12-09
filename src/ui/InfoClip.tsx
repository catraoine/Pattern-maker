import { useState } from 'react';
import { openHelp } from './helpLink';

// A clip of the real screen at the top of a tool's info page (Cat, Nov 30: "no more tool on black background, should
// show real view for clarity"). The clips are recorded from the app by scripts/record-info-clips.mjs, which prints the
// time each step starts; the steps are listed under the clip and the one playing is marked, so no words are burned into
// the picture. Re-record a clip whenever its tool's look changes, and copy the new times here.

/** Each step's start in seconds, with what it says. */
type ClipSteps = [number, string][];

export function InfoClip({ name, steps, label }: { name: string; steps: ClipSteps; label: string }) {
  const [at, setAt] = useState(0);
  // With less motion asked for, the clip waits for a tap on its play control instead of playing by itself.
  const [still] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <figure className="tg-clip">
      <video
        src={`/info/${name}.mp4`}
        poster={`/info/${name}.jpg`}
        aria-label={label}
        muted
        loop
        playsInline
        autoPlay={!still}
        controls={still}
        preload="metadata"
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setAt(steps.reduce((i, [from], k) => (t >= from ? k : i), 0));
        }}
        // A tap pauses it on a step, to look closer, and another plays it on. With its own controls showing, they do this.
        onClick={(e) => {
          const v = e.currentTarget;
          if (still) return;
          if (v.paused) void v.play().catch(() => {});
          else v.pause();
        }}
      />
      <ol className="tg-steps">
        {steps.map(([, says], k) => (
          <li key={says} aria-current={k === at ? 'step' : undefined}>
            {says}
          </li>
        ))}
      </ol>
      {/* A quiet way on to Help & feedback under every clip (Cat, Dec 9). The info page is a window over the app, so it
          closes as the Help screen opens; Back there comes back to where they were. */}
      <p className="tg-help">
        Stuck, or have an idea?{' '}
        <button
          type="button"
          className="inline-link"
          onClick={(e) => {
            e.currentTarget.closest('dialog')?.close();
            openHelp();
          }}
        >
          Help &amp; feedback
        </button>
      </p>
    </figure>
  );
}
