import { createContext, useContext, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseX } from './CloseX';
import { InfoClip } from './InfoClip';
import { TestingTag } from './TestingTag';

// A full page for each tool, opened from the i in the window's corner (Cat, Nov 29 to 30: "we want to be educating the
// user to understand garment design"; one button per tool opens an info page, and Demo goes). The harder style tools
// (Fit map, Feel, Move points, Draw) get the long pages: what the tool shows, how a pattern cutter uses it, how to
// change it, and what it can't do, in sewing words.
// The numbers here are the app's own: skirt ease from FIT_EASE (skirt.ts), the colour bands from FIT_STOPS (allRoundMesh.ts),
// Feel's two steps each way from FEEL_STEPS (clothCard.ts). Change them together.

/** Every info page: the style tools' own, the views', and the tools after Style. */
type InfoPage = 'fit' | 'feel' | 'move' | 'draw' | 'style' | 'allround' | 'pattern' | 'photo' | 'fabric' | 'print' | 'projector' | 'scale' | 'fitting';

/** The open page's heading id: All round holds two guides at once (Fit map and Feel), so each needs its own. */
/** Each page's name, as its i is read out ("About Fit map"), so the buttons on one screen can be told apart. */
const NAME: Record<InfoPage, string> = {
  fit: 'Fit map',
  feel: 'Feel',
  move: 'Move points',
  draw: 'Draw',
  style: 'Style',
  allround: 'All round',
  pattern: 'Pattern',
  photo: 'From a photo',
  fabric: 'Fabric',
  print: 'Print',
  projector: 'Projector',
  scale: 'True size',
  fitting: 'Fitting',
};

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
      <InfoClip
        name="fit"
        label="Fit map on an A-line skirt in the All round window, turned to the back and closed again."
        steps={[
          [0, 'Tap Fit map.'],
          [4.5, 'Yellow at the waistband: snug. Green over the hip: easy. Blue where it flares: loose.'],
          [8.7, 'Drag to turn it, and check the back.'],
          [18.9, 'Tap Fit map again to see the cloth.'],
          [22.7, 'Stuck? Help & feedback is just below.'],
        ]}
      />
      <p>
        The colours show how much room the garment leaves around your body. Pattern cutters call this room <b>ease</b>: the garment&rsquo;s measurement, less
        yours.
      </p>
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
      <InfoClip
        name="feel"
        label="Feel on a full circle skirt in the All round window: two taps stiffer, then two taps softer, then Reset."
        steps={[
          [0, 'Tap Feel.'],
          [3.4, 'Stiffer: the cloth stands away from you, like denim.'],
          [10.3, 'Softer: it falls into folds, like viscose.'],
          [18, 'Reset takes you back to your fabric.'],
          [23, 'Stuck? Help & feedback is just below.'],
        ]}
      />
      <p>
        The same skirt hangs very differently in a crisp cotton and a fluid silk. Feel lets you try that before you buy: make the cloth softer or stiffer, lighter or
        heavier, and watch it hang on your form.
      </p>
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
      <div className="tg-pair">
        {pic('/guides/feel-stiffer.webp', 'A full circle skirt, two taps stiffer. It stands away.', 'A full circle skirt in a stiffer cloth, standing out from the legs.')}
        {pic('/guides/feel-softer.webp', 'The same skirt, two taps softer. It falls closer.', 'The same skirt in a softer cloth, falling closer to the legs.')}
      </div>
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
      <InfoClip
        name="move"
        label="Move points on a skirt's pattern: the front hem corner dragged out, the side seam following it."
        steps={[
          [0, 'Tap Move points.'],
          [2.5, 'Drag a point. Here, the front hem corner, out for more flare.'],
          [5.9, 'The side seam moves with it. The dashed line is the pattern as drafted.'],
          [8.9, 'Done keeps it.'],
          [11.7, 'Stuck? Help & feedback is just below.'],
        ]}
      />
      <p>This is how pattern cutters work at the table: changing the flat pieces until they make the shape they want. Move points lets you do it on your own pattern.</p>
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
      <InfoClip
        name="draw"
        label="Draw on a skirt: a hem line drawn across the front, then a lower one on the back for a high-low hem."
        steps={[
          [0, 'On a skirt, Hem is picked. Draw across where you want the hem.'],
          [5.8, 'The skirt follows your line.'],
          [7.4, 'Tap Back, and draw it lower for a high-low hem.'],
          [13.3, 'Done keeps your lines.'],
          [15.7, 'Stuck? Help & feedback is just below.'],
        ]}
      />
      <p>
        Couture designers often design straight on the dress form. They pin a thin tape where a neckline or seam should go, step back, and move it until it looks
        right. Draw works the same way, on a form built from your measurements. Draw a line and your pattern follows it.
      </p>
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

/** A short page in the same shape as the style tools' guides, for a view or a tool after Style: what it is, then its steps. */
function Steps({ eyebrow, title, intro, steps, after }: { eyebrow: string; title: string; intro: string; steps: string[]; after?: ReactNode }) {
  return (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <Title>{title}</Title>
      <p>{intro}</p>
      <ol className="tips">
        {steps.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      {after}
    </>
  );
}

// The views' and later tools' pages. Their steps are the words their old Demo clips said, which were checked against
// the app when the clips were made; each gets a clip of the real screen when it is recorded again (Cat, Nov 30).
const PAGES: Record<Exclude<InfoPage, 'fit' | 'feel' | 'move' | 'draw'>, () => ReactNode> = {
  // Not "drag the hem": on the Ice Peplum the dot moves the peplum seam, and the Black Vest has set lengths only (FP walk,
  // Dec 8). Its clip is the example skirt, where the dot is the hem.
  style: () => (
    <>
      <p className="eyebrow">Style</p>
      <Title>Styling your pattern</Title>
      {/* The clip's skirt is the example's, at its own length: a tester whose skirt was shorter read it as hers changed,
          and on the Black Vest, which has no dot, as an instruction (FQ walk, Dec 9). */}
      <p>Shown here on an example skirt. Your own garment keeps its length until you change it.</p>
      <InfoClip
        name="style"
        label="The example skirt on Front: its hem dragged shorter, then shown on Flat and Pattern."
        steps={[
          [0, 'Where the window has a dot, drag it to set the length.'],
          [5, 'Flat shows it laid flat.'],
          [7.6, 'Pattern shows the pieces you will cut.'],
          [11.6, 'Stuck? Help & feedback is just below.'],
        ]}
      />
      <p>Every choice here redraws your pattern to fit your measurements. Pick a shape, then choose a length, or drag the dot in the window where there is one.</p>
      <p>Front shows the garment on your form, and All round turns it in its cloth.</p>
    </>
  ),
  allround: () => (
    <Steps
      eyebrow="All round"
      title="Your garment all round"
      intro="The pieces of your pattern, sewn together in your fabric and hung on a form built from your measurements."
      steps={[
        'Drag to turn it, and see every side.',
        'Fit map colours the garment by the room it leaves around you.',
        'Feel, on skirts and dresses, makes the cloth softer or stiffer, lighter or heavier.',
        'Double tap or pinch to look closer. The square in the top right corner makes the window bigger.',
      ]}
      after={<p>With Fit map or Feel open, the i in the corner opens that tool&rsquo;s own page.</p>}
    />
  ),
  pattern: () => (
    <Steps
      eyebrow="Pattern"
      title="Your pattern pieces"
      intro="These are the pieces you will print and cut, drafted to your measurements."
      steps={[
        'The solid line is the cutting line. The dashed line inside it is the stitching line, with the seam allowance between them.',
        'The long arrow is the grain line: lay it along the length of the fabric. Place on fold marks an edge that goes on the fold.',
        'Each piece says how many to cut.',
        'Draft it plays the pattern being drafted, line by line. Move points lets you change the pieces by hand.',
      ]}
    />
  ),
  photo: () => (
    <Steps
      eyebrow="From a photo"
      title="Starting from a photo"
      intro="Seen something you love? Start your pattern from a picture of it."
      steps={['Take a photo or choose one.', 'The app reads its shape, length and fit.', 'Anything read wrong? Tap Change.', 'Your pattern is drafted to your measurements. Then style it your way.']}
    />
  ),
  fabric: () => (
    <Steps
      eyebrow="Fabric"
      title="Fabric and the cutting layout"
      intro="The fabric you pick shows on the drawing, and sets how the pieces are laid out to cut."
      steps={[
        'Pick the fabric you will sew with. The drawing shows it.',
        'Checks or stripes? Pick one, and the pieces are placed so they match.',
        'On Print, the cutting layout shows where each piece goes on your fabric.',
        'Set your fabric\u2019s width. The layout moves the pieces to fit.',
      ]}
    />
  ),
  print: () => (
    <Steps
      eyebrow="Print"
      title="Printing your pattern"
      intro="Your pattern prints on ordinary paper, in pages you tape together."
      steps={[
        'Pick your paper size. The pattern splits into pages to fit.',
        'Each page is numbered, so you know where it goes.',
        'Trim each page. Line up the half diamonds and tape the pages together.',
        'Download the PDF. Print it at 100%, not \u201cfit to page\u201d.',
      ]}
    />
  ),
  projector: () => (
    <Steps
      eyebrow="Projector"
      title="Projecting your pattern"
      intro="With a projector over your cutting mat, each piece shows at its real size on your fabric, with no printing or taping."
      steps={[
        'Point your projector at your cutting mat. Drag each corner onto a corner of the mat\u2019s grid.',
        'Lay a ruler across the square. Each side should be exactly 10 cm.',
        'Each piece shows at its real size. Drag it into place on your fabric, and turn or flip it to fit.',
        'Cut it out, then tap Next piece.',
      ]}
    />
  ),
  scale: () => (
    <Steps
      eyebrow="True size"
      title="Checking the true size"
      intro="Before you print, check that your screen shows the pattern at its real size."
      steps={['Hold a bank card on the screen. Make the box match the card.', 'Now the piece shows at its real size. Tap two points to measure.', 'Or tap along a seam to see how long it is.']}
    />
  ),
  fitting: () => (
    <Steps
      eyebrow="Fitting"
      title="Fitting after your toile"
      intro="A toile is a test version in cheap cloth. What you see on it tells the pattern what to change."
      steps={[
        'Tick what you see, like pulling across the hips.',
        'Then set how much to fix it.',
        'Your pattern is corrected the way a pattern cutter would. Dashed line: before. Solid line: after.',
        'Save it as version 2, then print the new pattern.',
      ]}
    />
  ),
};

// The tool open in the drawing window (Fit map, Feel), so the window's one i opens that tool's page. More than one All
// round can be on screen (the style window's, and Draw's on All round), so only the one that opened a tool can say it
// closed: another one starting up or going away leaves it as it is.
let openTool: InfoPage | undefined;
let opener: object | undefined;
const listeners = new Set<() => void>();
/** Says which tool `who` has open in its window, or that it has none. */
export function setOpenTool(t: InfoPage | undefined, who: object) {
  if (!t && opener !== who) return;
  opener = t ? who : undefined;
  if (openTool === t) return;
  openTool = t;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** One way to learn each tool (Cat, Nov 30): a lowercase i in a thin square, in the window's top-left corner where Demo
 *  was, opening the page for what is in front of you: the tool open in the window if there is one, otherwise `page`.
 *  The page fills a phone's screen and is a column on a computer, with a square close. `lines` (Draw only) are the
 *  garment's line names with their help. */
export function InfoButton({ page, lines = [], className = '' }: { page: InfoPage; lines?: [string, string][]; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const tool = useSyncExternalStore(subscribe, () => openTool);
  // Kept as it opened, so the page doesn't change under the reader if a tool closes behind it.
  const [shown, setShown] = useState<InfoPage>(page);
  // The page is only built while it is open, so its clips load and play only then.
  const [isOpen, setIsOpen] = useState(false);
  const close = () => dialog.current?.close();
  // Only a tool open in a window that can show it: the Draw page and the Move points page name their own.
  const now = page === 'style' || page === 'allround' || page === 'pattern' ? (tool ?? page) : page;
  const open = () => {
    setShown(now);
    setIsOpen(true);
    dialog.current?.showModal();
  };
  const Page = shown === 'fit' ? FitGuide : shown === 'feel' ? FeelGuide : shown === 'move' ? MoveGuide : shown === 'draw' ? null : PAGES[shown];
  return (
    <>
      {/* It keeps the old Demo button's class, so it stands where Demo stood in every window. */}
      <button type="button" className={`demo-play info-i ${className}`.trim()} aria-haspopup="dialog" aria-label={`About ${NAME[now]}`} onClick={open}>
        i
      </button>
      {createPortal(
        // Its taps and keys stay inside: the turning view and Enlarge under it listen for taps, drags and Escape too.
        <dialog
          ref={dialog}
          className="guide tool-guide"
          aria-labelledby={title}
          onClose={() => setIsOpen(false)}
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
                {/* The app's one close, the × (Cat, Nov 30). */}
                <CloseX onClick={close} />
              </div>
              {isOpen && (Page ? <Page /> : <DrawGuide lines={lines} />)}
            </div>
          </TitleId.Provider>
        </dialog>,
        document.body,
      )}
    </>
  );
}
