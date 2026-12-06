import { useEffect, useMemo, useState } from 'react';
import { FULLNESS, Fullness, WINDOW_ASKS, WINDOW_EMPTY, WINDOW_MAKE_DEFAULT, WINDOW_SHAPES, WindowNumbers, WindowShape, windowOutline, windowPanels, windowProblems } from '../home/window';

/**
 * Home, for Cat only while it's built (Product: Build the home collection, Dec 5 2026): no body and no form, so it skips
 * the measuring pages. The window's shape, its numbers from the floor drawn as you type, and the
 * cutting plan for each panel. Nothing here is saved yet: it is the first working pass for Cat to try on a real window.
 */
export function HomeScreen() {
  const [shape, setShape] = useState<WindowShape | null>(null);
  const [at, setAt] = useState(0);
  const [nums, setNums] = useState<WindowNumbers>(WINDOW_EMPTY);
  const [fullness, setFullness] = useState<Fullness>(WINDOW_MAKE_DEFAULT.fullness);
  const [fabricWidth, setFabricWidth] = useState(WINDOW_MAKE_DEFAULT.fabricWidth);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [shape, at]);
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
              <button type="button" className="category-row" onClick={() => {
                  setShape(s.id);
                  setAt(0);
                }}>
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
  const asks = WINDOW_ASKS[shape];
  // One number at a time, like the body measuring, its edge lit on the drawing; then all of them on one short summary.
  if (at < asks.length) {
    const ask = asks[at];
    const next = () => nums[ask.key] > 0 && setAt(at + 1);
    return (
      <section className="home-window home-step" aria-labelledby="home-title">
        <p className="muted small">
          Curtains, {name.toLowerCase()}. {at + 1} of {asks.length}
        </p>
        <WindowDrawing shape={shape} nums={nums} lit={ask.key} />
        <label className="home-ask">
          <h1 id="home-title" className="home-ask-label">
            {ask.label}
          </h1>
          <span className="muted small">{ask.how} In cm.</span>
          <input type="number" inputMode="decimal" min={0} step={0.1} autoFocus key={ask.key} value={nums[ask.key] || ''} onChange={(e) => setNums({ ...nums, [ask.key]: Number(e.target.value) || 0 })} onKeyDown={(e) => e.key === 'Enter' && next()} />
        </label>
        <div className="home-step-buttons">
          <button type="button" className="ghost" onClick={() => (at ? setAt(at - 1) : setShape(null))}>
            Back
          </button>
          <button type="button" className="primary" disabled={!(nums[ask.key] > 0)} onClick={next}>
            Next
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="home-window" aria-labelledby="home-title">
      <h1 id="home-title">Curtains, {name.toLowerCase()}</h1>
      <div className="home-measure">
        <WindowDrawing shape={shape} nums={nums} />
        <dl className="home-numbers">
          {asks.map((a, i) => (
            <div key={a.key}>
              <dt>{a.label}</dt>
              <dd>
                <button type="button" className="link" aria-label={`${a.label}, ${nums[a.key]} cm, change`} onClick={() => setAt(i)}>
                  {nums[a.key]} cm
                </button>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="home-fabric">
        <div className="chips" role="group" aria-label="Fullness">
          {(Object.keys(FULLNESS) as Fullness[]).map((f) => (
            <button key={f} type="button" className={f === fullness ? 'chip on' : 'chip'} aria-pressed={f === fullness} onClick={() => setFullness(f)}>
              {FULLNESS[f].name}, {FULLNESS[f].times} times
            </button>
          ))}
        </div>
        <label className="home-fabric-width">
          Fabric width, selvedges off <input type="number" inputMode="decimal" min={0} value={fabricWidth || ''} onChange={(e) => setFabricWidth(Number(e.target.value) || 0)} /> cm
        </label>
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
      <button type="button" className="link small" onClick={() => setShape(null)}>
        Another shape
      </button>
    </section>
  );
}

/** The window's outline to scale, its top line in champagne, so a misread number shows as a wrong shape. */
function WindowDrawing({ shape, nums, lit }: { shape: WindowShape; nums: WindowNumbers; lit?: keyof WindowNumbers }) {
  // To scale once every number is in and they agree; until then a sketch of the shape stands in.
  const real = windowProblems(shape, nums).length === 0;
  const pts = real ? windowOutline(shape, nums) : windowOutline(shape, { width: 300, high: 300, low: shape === 'raked' ? 220 : 230, lowRight: 230, leftRun: 90, flat: 120, rightRun: 90 });
  const W = Math.max(...pts.map((p) => p.x)), H = Math.max(...pts.map((p) => p.h));
  const pad = 0.06 * Math.max(W, H);
  const d = [`M 0 ${H}`, ...pts.map((p) => `L ${p.x} ${H - p.h}`), `L ${W} ${H}`, 'Z'].join(' ');
  return (
    <svg className="home-drawing" viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`} role="img" aria-label={`The window's outline, ${real ? 'to scale' : 'a sketch until the numbers are in'}`}>
      <path d={d} className="home-glass" vectorEffect="non-scaling-stroke" />
      <polyline points={pts.map((p) => `${p.x},${H - p.h}`).join(' ')} className={lit ? 'home-top quiet' : 'home-top'} vectorEffect="non-scaling-stroke" />
      <line x1={-pad} x2={W + pad} y1={H} y2={H} className="home-floor" vectorEffect="non-scaling-stroke" />
      {lit && <LitEdge shape={shape} pts={pts} lit={lit} H={H} />}
    </svg>
  );
}

/** The edge being measured, in champagne over the drawing: a width across, a height straight up from the floor. */
function LitEdge({ shape, pts, lit, H }: { shape: WindowShape; pts: { x: number; h: number }[]; lit: keyof WindowNumbers; H: number }) {
  const W = pts[pts.length - 1].x;
  const up = (x: number, h: number) => [x, H, x, H - h];
  const at: Partial<Record<keyof WindowNumbers, number[]>> =
    shape === 'pointed'
      ? { width: [0, H, W, H], leftRun: [0, H - pts[1].h, pts[1].x, H - pts[1].h], flat: [pts[1].x, H - pts[1].h, pts[2].x, H - pts[2].h], rightRun: [pts[2].x, H - pts[2].h, W, H - pts[2].h], high: up((pts[1].x + pts[2].x) / 2, pts[1].h), low: up(0, pts[0].h), lowRight: up(W, pts[3].h) }
      : { width: [0, H, W, H], high: up(shape === 'raked' ? 0 : W / 2, pts[0].h), low: up(W, pts[1].h) };
  const l = at[lit];
  return l ? <line x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} className="home-lit" vectorEffect="non-scaling-stroke" /> : null;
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
