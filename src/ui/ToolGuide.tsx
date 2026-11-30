import { createContext, useContext, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TestingTag } from './TestingTag';

// A full page for each of the harder style tools, opened from a link in the tool's own help line (Cat picked A, Nov 29:
// "we want to be educating the user to understand garment design"). Each page says what the tool shows, how a pattern
// cutter uses it, how to change it, and what it can't do, in sewing words. Fit map, Feel, Move points and Draw only: All
// round, Enlarge, Demo and the projector explain themselves where they are.
// The numbers here are the app's own: skirt ease from FIT_EASE (skirt.ts), the colour bands from FIT_STOPS (allRoundMesh.ts),
// Feel's two steps each way from FEEL_STEPS (clothCard.ts). Change them together.

type GuideTool = 'fit' | 'feel' | 'move' | 'draw';

/** The open page's heading id: All round holds two guides at once (Fit map and Feel), so each needs its own. */
const TitleId = createContext('tg-title');
function Title({ children }: { children: ReactNode }) {
  return <h2 id={useContext(TitleId)}>{children}</h2>;
}

const pic = (src: string, caption: string, alt: string) => (
  <figure className="tg-pic">
    <img src={src} alt={alt} loading="lazy" decoding="async" />
    <figcaption>{caption}</figcaption>
  </figure>
);

function FitGuide() {
  return (
    <>
      <p className="eyebrow">Fit map</p>
      <Title>Reading the fit map</Title>
      <p>
        The colours show how much room the garment leaves around your body. Pattern cutters call this room <b>ease</b>: the garment&rsquo;s measurement, less
        yours.
      </p>
      {pic('/guides/fit-map-a-line.webp', 'An A-line skirt. Yellow at the waistband, green over the hip, blue where it flares.', 'An A-line skirt with the fit map on, yellow at the waist, green at the hip and blue towards the hem.')}
      <div className="tg-scale">
        <span className="tg-bar" aria-hidden="true" />
        <dl>
          <div>
            <dt>Tight</dt>
            <dd>Less than 0 cm. The cloth would have to stretch to go round you. In woven cloth it pulls, or won&rsquo;t go on.</dd>
          </div>
          <div>
            <dt>Snug</dt>
            <dd>Up to about 4 cm round. Close to you. Right for a waistband, which holds the garment up.</dd>
          </div>
          <div>
            <dt>Easy</dt>
            <dd>About 4 to 12 cm. Room to sit, reach and breathe. Most bust and hip lines sit here.</dd>
          </div>
          <div>
            <dt>Loose</dt>
            <dd>12 cm and more. On a flared skirt or a boxy top this is the design, not a fault.</dd>
          </div>
        </dl>
      </div>
      <p className="eyebrow">How a pattern cutter reads it</p>
      <ol className="tips">
        <li>Start where it has to fit: bust, waist and hip. Where tags show beside the garment, such as Bust +7 cm, they give the ease at those lines, from your pattern&rsquo;s own finished measurements.</li>
        <li>Then look for colour you didn&rsquo;t plan, such as a red band across the back. That is where it will pull.</li>
        <li>Blue isn&rsquo;t wrong. Fullness is ease you can see: a flared hem is blue because it is meant to swing.</li>
      </ol>
      <p className="eyebrow">Changing it</p>
      <ul className="tips">
        <li>
          <b>Fit</b> sets the ease. On a skirt, Regular leaves 2 cm at the waist and 7 cm at the hip. Fitted leaves 1 and 4, Relaxed 3 and 11.
        </li>
        <li>
          <b>Your measurements</b> set the rest. If a colour surprises you, check the tape first.
        </li>
      </ul>
      <p className="eyebrow">T-shirts</p>
      <p>A knit is cut to your size or smaller, so the stretch hugs you. Red across a T-shirt&rsquo;s chest is how it should be.</p>
      <p className="eyebrow">What it can&rsquo;t show</p>
      <p>It shows the room around you as you stand still. How the garment moves with you, and folds from your own posture, show up in your toile.</p>
    </>
  );
}

function FeelGuide() {
  return (
    <>
      {/* In testing is said here, on the guide's first line, so the window's Feel row stays one quiet row (Cat's F4, Nov 29). */}
      <p className="eyebrow">
        Feel <TestingTag tool="fabric_feel" />
      </p>
      <Title>How the cloth hangs</Title>
      <p>
        The same skirt hangs very differently in a crisp cotton and a fluid silk. Feel lets you try that before you buy: make the cloth softer or stiffer, lighter or
        heavier, and watch it hang on your form.
      </p>
      <div className="tg-pair">
        {pic('/guides/feel-stiffer.webp', 'A full circle skirt, two taps stiffer. It stands away.', 'A full circle skirt in a stiffer cloth, standing out from the legs.')}
        {pic('/guides/feel-softer.webp', 'The same skirt, two taps softer. It falls closer.', 'The same skirt in a softer cloth, falling closer to the legs.')}
      </div>
      <p className="eyebrow">The two pairs</p>
      <ul className="tips">
        <li>
          <b>Softer or stiffer</b> is how much the cloth resists bending. Stiff cloth, like denim or gabardine, holds its shape and stands away from you. Soft cloth, like
          viscose or crepe de chine, pours into folds.
        </li>
        <li>
          <b>Lighter or heavier</b> is how hard the cloth pulls down. Heavy cloth falls straight and swings. Light cloth floats.
        </li>
        <li>Each tap is one step, two at most each way. Reset takes you back to your fabric.</li>
      </ul>
      <p className="eyebrow">Why it matters</p>
      <p>Pattern cutters pick the cloth with the shape. An A-line in a crisp cloth keeps its triangle. In a fluid cloth it falls into soft folds. A circle skirt wants a fluid cloth to ripple.</p>
      <p className="eyebrow">What it changes</p>
      <p>Only the picture. Your pattern and the fabric you need stay the same. To keep a change, set that weight and drape in the Fabric step.</p>
      <p className="eyebrow">Where you&rsquo;ll see it</p>
      <p>Skirts and dresses, where the cloth hangs free. Feel is in testing: it shows how a kind of cloth tends to hang, not one exact fabric.</p>
    </>
  );
}

function MoveGuide() {
  return (
    <>
      <p className="eyebrow">Move points</p>
      <Title>Shaping the pattern by hand</Title>
      <p>This is how pattern cutters work at the table: changing the flat pieces until they make the shape they want. Move points lets you do it on your own pattern.</p>
      {pic('/guides/move-points-skirt.webp', "A skirt's front and back, with the points you can move.", 'A skirt front and back as flat pattern pieces, with dots at the corners, the side and the dart tips.')}
      <p className="eyebrow">What you can do</p>
      <ul className="tips">
        <li>
          <b>Drag a point:</b> a corner, a join between curves or a dart&rsquo;s tip. Pull a hem corner out for more flare, or a dart&rsquo;s tip up or down to change
          where the shaping ends.
        </li>
        <li>
          <b>Tap an edge</b> to add a point, then pull it into a curve.
        </li>
        <li>
          <b>Press and hold</b> a point for a tape measure, to set what it measures exactly.
        </li>
        <li>
          <b>Draw a line across a piece</b> to cut it. Then spread it open for flare, add gathers or pleats, or make it a new piece, like a yoke.
        </li>
      </ul>
      <p className="eyebrow">Slash and spread</p>
      <p>
        Cutting a piece and opening it like a fan is the classic way to add flare: the waist stays the same and the hem grows. Gathers and pleats work the same way,
        with the extra cloth gathered or folded back in at the seam.
      </p>
      <p className="eyebrow">What it looks after</p>
      <p>
        The seam a point sews to moves with it, so both pieces still match. Darts stay even, both legs the same length. Pattern cutters call this truing. The pattern
        as drafted shows as a dashed outline, so you can see what you changed.
      </p>
      <p className="eyebrow">Good to know</p>
      <p>Sleeves, bands, collars, facings and waistbands print as drafted. Undo, Redo and Start again sit at the bottom right. Move points is in testing.</p>
    </>
  );
}

/** The Draw guide lists this garment's own lines with the words its help line gives on the front, so the two can't drift. */
function DrawGuide({ lines }: { lines: [string, string][] }) {
  const neck = lines.some(([label]) => /neckline/i.test(label));
  const pleats = lines.some(([, help]) => /pleats/i.test(help) && /gathers/i.test(help));
  return (
    <>
      <p className="eyebrow">Draw</p>
      <Title>Designing on the form</Title>
      <p>
        Couture designers often design straight on the dress form. They pin a thin tape where a neckline or seam should go, step back, and move it until it looks
        right. Draw works the same way, on a form built from your measurements. Draw a line and your pattern follows it.
      </p>
      {pic('/guides/draw-skirt-form.webp', 'A skirt on its form, ready to draw on.', 'A skirt on a dress form, seen from the front.')}
      <p className="eyebrow">What you can draw on this garment</p>
      <ul className="tips">
        {lines.map(([label, help]) => (
          <li key={label}>
            <b>{label}:</b> {help}
          </li>
        ))}
      </ul>
      {!neck && <p>Each garment has its own lines. A top or a dress also takes the neckline, princess seams or darts, and where the waist seam sits.</p>}
      {pleats && (
        <>
          <p className="eyebrow">Pleats or gathers?</p>
          <p>Both fit more cloth into the waist than the waist itself. Pleats fold it in crisp, even steps and hang in lines. Gathers draw it up softly and puff out from the seam.</p>
        </>
      )}
      <p className="eyebrow">How</p>
      <p>One finger draws. On All round, two fingers turn the form. Done keeps your lines, and the back arrow leaves without them.</p>
    </>
  );
}

/** A link at the end of a tool's help line that opens its guide as a page: the whole screen on a phone, a column on a
 *  computer, a square close in its top corner. `lines` (Draw only) are the garment's line names with their help. */
export function ToolGuide({ tool, children = 'How it works', className = 'tg-link', lines = [] }: { tool: GuideTool; children?: ReactNode; className?: string; lines?: [string, string][] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        {children} <span aria-hidden="true">›</span>
      </button>
      {createPortal(
        // Its taps and keys stay inside: the turning view and Enlarge under it listen for taps, drags and Escape too.
        <dialog
          ref={dialog}
          className="guide tool-guide"
          aria-labelledby={title}
          onClick={(e) => {
            e.stopPropagation();
            // Only a tap on the dimmed screen around the page closes it, not one on the page's own margins.
            const r = dialog.current?.getBoundingClientRect();
            if (e.target === dialog.current && r && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <TitleId.Provider value={title}>
          <div className="guide-body">
            <div className="tg-top">
              <button type="button" className="tg-close" aria-label="Close" onClick={close}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5" />
                </svg>
              </button>
            </div>
            {tool === 'fit' ? <FitGuide /> : tool === 'feel' ? <FeelGuide /> : tool === 'move' ? <MoveGuide /> : <DrawGuide lines={lines} />}
          </div>
          </TitleId.Provider>
        </dialog>,
        document.body,
      )}
    </>
  );
}
