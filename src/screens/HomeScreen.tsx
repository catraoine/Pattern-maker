import { useEffect, useMemo, useState } from 'react';
import { FULLNESS, Fullness, WINDOW_ASKS, WINDOW_EMPTY, WINDOW_MAKE_DEFAULT, WINDOW_SHAPES, WindowNumbers, WindowShape, windowOutline, windowPanels, windowProblems } from '../home/window';

/**
 * Home, for Cat only while it's built (Product: Build the home collection, Dec 5 2026): no body and no form, so it skips
 * the measuring pages. The window's shape, its numbers from the floor drawn as you type, and the
 * cutting plan for each panel. Nothing here is saved yet: it is the first working pass for Cat to try on a real window.
 */
export function HomeScreen() {
  const [shape, setShape] = useState<WindowShape | null>(null);
  const [nums, setNums] = useState<WindowNumbers>(WINDOW_EMPTY);
  const [fullness, setFullness] = useState<Fullness>(WINDOW_MAKE_DEFAULT.fullness);
  const [fabricWidth, setFabricWidth] = useState(WINDOW_MAKE_DEFAULT.fabricWidth);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [shape]);
  const problems = shape ? windowProblems(shape, nums) : [];
  const panels = useMemo(() => (shape && !problems.length && fabricWidth > 0 ? windowPanels(shape, nums, { fullness, fabricWidth }) : []), [shape, nums, fullness, fabricWidth, problems.length]);

  if (!shape) {
    return (
      <section className="category-pick home" aria-labelledby="home-q">
        <h1 id="home-q" className="category-q">
          What shape is the window?
        </h1>
        <p className="muted small">Curtains and sheers, drafted to your own window, for the ones a shop can&rsquo;t fit. Roman blinds come next.</p>
        <ul className="category-list">
          {WINDOW_SHAPES.map((s) => (
            <li key={s.id}>
              <button type="button" className="category-row" onClick={() => setShape(s.id)}>
                <span className="category-name">
                  <span className="category-word">{s.name}</span>
                  <span className="category-also">{s.hint}</span>
                </span>
                <span className="category-go" aria-hidden="true">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const name = WINDOW_SHAPES.find((s) => s.id === shape)!.name;
  return (
    <section className="home-window" aria-labelledby="home-title">
      <h1 id="home-title">Curtains, {name.toLowerCase()}</h1>
      <p className="muted small">
        Take every number from the floor with a tape or a laser, in cm. Nobody needs to climb.{' '}
        <button type="button" className="link" onClick={() => setShape(null)}>
          Another shape
        </button>
      </p>
      <div className="home-measure">
        <WindowDrawing shape={shape} nums={nums} />
        <div className="home-asks">
          {WINDOW_ASKS[shape].map((a) => (
            <label key={a.key} className="home-ask">
              <span className="home-ask-label">{a.label}</span>
              <span className="muted small">{a.how}</span>
              <input type="number" inputMode="decimal" min={0} step={0.1} value={nums[a.key] || ''} onChange={(e) => setNums({ ...nums, [a.key]: Number(e.target.value) || 0 })} />
            </label>
          ))}
          <div className="home-ask">
            <span className="home-ask-label">Fullness</span>
            <div className="chips" role="group" aria-label="Fullness">
              {(Object.keys(FULLNESS) as Fullness[]).map((f) => (
                <button key={f} type="button" className={f === fullness ? 'chip on' : 'chip'} aria-pressed={f === fullness} onClick={() => setFullness(f)}>
                  {FULLNESS[f].name}, {FULLNESS[f].times} times
                </button>
              ))}
            </div>
          </div>
          <label className="home-ask">
            <span className="home-ask-label">Fabric width</span>
            <span className="muted small">What you can use, selvedges off.</span>
            <input type="number" inputMode="decimal" min={0} value={fabricWidth || ''} onChange={(e) => setFabricWidth(Number(e.target.value) || 0)} />
          </label>
        </div>
      </div>
      {problems.length > 0 ? (
        <ul className="home-problems">
          {problems.map((p) => (
            <li key={p} className="msg small">
              {p}
            </li>
          ))}
        </ul>
      ) : (
        <WindowPlan panels={panels} />
      )}
    </section>
  );
}

/** The window's outline to scale, its top line in champagne, so a misread number shows as a wrong shape. */
function WindowDrawing({ shape, nums }: { shape: WindowShape; nums: WindowNumbers }) {
  const top = windowOutline(shape, nums);
  const w = Math.max(...top.map((p) => p.x)), h = Math.max(...top.map((p) => p.h));
  // Until there are numbers, a sketch of the shape stands in.
  const pts = w > 0 && h > 0 ? top : windowOutline(shape, { width: 300, high: 300, low: shape === 'raked' ? 220 : 230, lowRight: 230, leftRun: 90, flat: 120, rightRun: 90 });
  const W = Math.max(...pts.map((p) => p.x)), H = Math.max(...pts.map((p) => p.h));
  const pad = 0.06 * Math.max(W, H);
  const d = [`M 0 ${H}`, ...pts.map((p) => `L ${p.x} ${H - p.h}`), `L ${W} ${H}`, 'Z'].join(' ');
  return (
    <svg className="home-drawing" viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`} role="img" aria-label={`The window's outline, ${w > 0 && h > 0 ? 'to scale' : 'a sketch until the numbers are in'}`}>
      <path d={d} className="home-glass" vectorEffect="non-scaling-stroke" />
      <polyline points={pts.map((p) => `${p.x},${H - p.h}`).join(' ')} className="home-top" vectorEffect="non-scaling-stroke" />
      <line x1={-pad} x2={W + pad} y1={H} y2={H} className="home-floor" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function WindowPlan({ panels }: { panels: ReturnType<typeof windowPanels> }) {
  const total = panels.reduce((s, p) => s + p.plan.metres, 0);
  const cm = (n: number) => `${n.toFixed(1)} cm`;
  return (
    <div className="home-plan">
      <h2>Cutting plan</h2>
      <p>
        About <strong>{total.toFixed(1)} m</strong> of fabric before any pattern repeat and spare. Add about 10% spare, and buy it all from one dye lot.
      </p>
      {panels.map(({ name, plan }) => {
        const cuts = plan.pleats.map((p) => p.cut);
        const hidden = plan.seams.every((s) => s.inFold);
        return (
          <details key={name} className="home-panel" open={panels.length === 1}>
            <summary>
              <strong>{name}</strong>: {plan.pleats.length} pleats, {plan.drops.length} fabric {plan.drops.length === 1 ? 'width' : 'widths'}, {plan.metres.toFixed(2)} m
            </summary>
            <p className="small">
              Cut lengths from {cm(Math.min(...cuts))} to {cm(Math.max(...cuts))}, allowances in. Flat width {cm(plan.flatWidth)} before side hems.{' '}
              {plan.seams.length === 0 ? 'No joins.' : hidden ? 'Every join hides inside a pleat.' : 'Not every join lands inside a pleat: shift the widths so each join falls in a fold.'}
            </p>
            <table className="home-table">
              <caption className="small muted">Flat cutting line: across the fabric from the far edge, and the cut top&rsquo;s height above the raw hem edge.</caption>
              <thead>
                <tr>
                  <th scope="col">Across</th>
                  <th scope="col">Height</th>
                  <th scope="col">Mark</th>
                </tr>
              </thead>
              <tbody>
                {plan.cuttingLine.map((c, i) => (
                  <tr key={i}>
                    <td>{c.across.toFixed(1)}</td>
                    <td>{c.height.toFixed(1)}</td>
                    <td>{c.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        );
      })}
      <p className="muted small">Next: a full-size printed template for a shaped top, on the usual print pages.</p>
    </div>
  );
}
