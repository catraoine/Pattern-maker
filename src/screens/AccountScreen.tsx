import { EasierReading } from '../ui/EasierReading';
import { MakePic } from '../ui/MakePic';
import { SendToDevice } from '../ui/SendToDevice';
import { fmtMeasure } from '../units';
import { TesterCode } from '../ui/TesterCode';
import type { FitTarget } from '../engine/fitting';
import { CloudAccount } from '../ui/CloudAccount';
import type { Cloud } from '../cloud/useCloud';
import { foundingLines, type FoundingPlace } from '../founding';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { countStep } from '../report/report';
import { deletePhoto } from '../photoStore';
import { garmentKind } from '../fit';
import { Account, ME, Person, SavedPattern, activePerson, formOf, personName } from '../account';
import { withEstimates } from '../estimate';
import { COLLECTION, choicesFlat, lookFabric, lookNameOf } from '../collection';
import { Envelope } from '../ui/Envelope';
import { SavedCloset } from '../ui/SavedCloset';
import { PeopleSwitch } from '../ui/PeopleSwitch';
import { BODICE_FIELDS, LOW_WAIST, SKIRT_FIELDS, TROUSERS_FIELDS, Unit, type FormKind } from '../measurements';
import { describePattern } from './describe';
import { FitForm } from '../ui/FitForm';
import { FitFeedback, fitReport, fitSummary, sendFitReport } from '../fit';
import type { Garment, MeasurementId, MeasurementValues } from '../measurements';
import { Mode, shows } from '../mode';
import { stillInTesting } from '../launch';
import { GARMENTS, GARMENT_NAME } from '../measureFlow';
import { HIDDEN_COLLECTIONS, ownerViewOn } from '../ownerView';
import { OwnerReadOut } from '../ui/OwnerReadOut';
import { InterestCard } from '../ui/InterestCard';
import { ExtrasSignup } from '../ui/ExtrasSignup';
import type { OfferId } from '../offers';
import { TesterReport } from '../ui/TesterReport';
import { YourPlan } from '../ui/PlanPrompts';
import { savedLimit } from '../plans';
import { findByCode, readCode } from '../labels';

/** What Coming soon lists, in this order, under one email box. */
const SOON: OfferId[] = ['sewalong', 'designers', 'gift', 'classroom', 'designer-partner', 'sponsor'];

// Skirt and bodice share a few measurements (waist, hip); list each once.
const ALL_FIELDS = [...SKIRT_FIELDS, LOW_WAIST, ...TROUSERS_FIELDS.filter((t) => !SKIRT_FIELDS.some((f) => f.id === t.id)), ...BODICE_FIELDS.filter((b) => !SKIRT_FIELDS.some((f) => f.id === b.id))];

interface Props {
  account: Account & { people: Person[]; active: string };
  unit: Unit;
  onName: (name: string) => void;
  onUnit: (u: Unit) => void;
  onEditMeasurements: () => void;
  onSwitchPerson: (id: string) => void;
  /** Open the person's client book: measurement history, fittings, notes, toile photos and patterns. */
  onClientBook?: () => void;
  /** Open a pattern file from elsewhere and walk its seams. */
  onCheckFile?: () => void;
  /** Open Body Double: a store form padded to the person, with a cover drafted to them. */
  onBodyDouble?: () => void;
  onAddPerson: (name: string) => void;
  onRemovePerson: (id: string) => void;
  onOpen: (p: SavedPattern) => void;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
  onFit: (id: string, fit: FitFeedback | undefined) => void;
  /** A saved pattern whose "How did it fit?" opens straight away (from the print screen's prompt). */
  openFit?: string;
  onReset: () => void;
  /** Opens the Privacy Policy or the Terms of Use. */
  onLegal: (page: 'privacy' | 'terms' | 'tester' | 'news' | 'brands' | 'nights' | 'made' | 'help') => void;
  onBackup: () => void;
  /** The link that carries everything on this device to another one; see moveLink.ts. */
  sendLink: () => Promise<string>;
  /** Keep or clear a fit tester's code. */
  onTesterCode: (code: string | undefined) => void;
  /** Whether the person's own top or dress has a bust dart, for the tester's name-only toile box. */
  bustDart: (g: FitTarget) => boolean;
  onRestore: (file: File) => Promise<boolean>;
  /** Simple or all tools; all when not given. */
  mode?: Mode;
  onMode?: (m: Mode) => void;
  /** Opens the plans; only given while the plan screens are shown (see plansShown). */
  onPlans?: () => void;
  /** Sign-in, once it's shown (see cloud/flag.ts). */
  cloud?: Cloud;
  /** The signed-in person's Founding Atelier place, if they have one. */
  founding?: FoundingPlace;
}

const show = (id: string, cm: number | undefined, unit: Unit) => (cm === undefined ? '–' : fmtMeasure(id, cm, unit));

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

// The six most asked-for measurements show first; the rest wait behind "See all".
const KEY_FIELDS = ['waist', 'full_hip', 'full_bust', 'high_bust', 'waist_to_knee', 'arm_length'];

/** One folded row: a heading with a short summary on the right, and its contents underneath. */
function Fold({ id, title, summary, open, children }: { id: string; title: string; summary?: string; open?: boolean; children: ReactNode }) {
  return (
    <section className="fold" aria-labelledby={id}>
      <details open={open}>
        <summary>
          <h2 id={id}>{title}</h2>
          {summary && <span className="fold-sum">{summary}</span>}
        </summary>
        <div className="fold-in">{children}</div>
      </details>
    </section>
  );
}

export function AccountScreen({ account, unit, onName, onUnit, onEditMeasurements, onSwitchPerson, onAddPerson, onRemovePerson, onClientBook, onCheckFile, onBodyDouble, onOpen, onRename, onRemove, onFit, openFit, onReset, onLegal, onBackup, sendLink, onTesterCode, bustDart, onRestore, mode = 'all', onMode, onPlans, cloud, founding }: Props) {
  const limit = savedLimit(account);
  const [confirmReset, setConfirmReset] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState('');
  const [naming, setNaming] = useState(false);
  const [allMeasured, setAllMeasured] = useState(false);
  const display = account.name.trim() || 'Me';
  const person = activePerson(account);
  const { values } = person;
  // The example body's numbers aren't yours, so they don't count as measured (Cat's pick, Dec 28).
  const measured = ALL_FIELDS.filter((f) => values[f.id] !== undefined && !person.example?.includes(f.id));
  const key = measured.filter((f) => KEY_FIELDS.includes(f.id));
  const shown = allMeasured ? measured : key.length ? key : measured.slice(0, KEY_FIELDS.length);
  const saved = account.patterns.length;
  const left = stillInTesting((g) => GARMENT_NAME[g], GARMENTS);
  // Sent fit notes carry the measurements of whoever the pattern was saved for.
  const personFor = (p: SavedPattern) => account.people.find((x) => x.id === (p.personId ?? ME)) ?? person;
  const valuesFor = (p: SavedPattern) => personFor(p).values;
  // Each saved pattern's drawing, for the closet's rail: drawn from the same numbers as its row's envelope.
  const closetPieces = useMemo(
    () => account.patterns.map((p) => {
        // A house look keeps its cloth on the rail. It is found by its design, as Print's title card finds it, so a renamed
        // one or a second "Blush Shift 2" still hangs in blush (Cat, Dec 8); failing that, by the name it was saved under,
        // less any number. Anything else hangs in calico.
        const values = valuesFor(p);
        const base = p.name.replace(/ \d+$/, '');
        // (Only a look of the pattern's own garment: a skirt's choices say nothing of being a skirt.)
        const garment = (p.choices as { garment?: Garment }).garment ?? 'skirt';
        const look = COLLECTION.find((l) => l.garment === garment && lookNameOf(garment, p.choices, values) === l.name) ?? COLLECTION.find((l) => l.name === base);
        return { id: p.id, name: p.name, flat: choicesFlat(p.choices, withEstimates(values, formOf(personFor(p)))), fabric: look && lookFabric(look.fabric) };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- valuesFor and personFor read only account and person
    [account, person],
  );
  const whoFor = (p: SavedPattern) => {
    const who = p.personId && p.personId !== ME ? account.people.find((x) => x.id === p.personId) : undefined;
    return who ? personName(account, who) : undefined;
  };

  return (
    <div className="account">
      <EasierReading inCard />
      {/* The name is the page's title, and tapping it lets you type a new one there, with a line under it to show it can
          be typed in (Cat, Nov 30: the big initial, Your account, the name and Change name stacked "seems excessive";
          then "taping name just turns on an edit indicator"). The initial is in the top bar. */}
      <div className="account-who">
        {naming ? (
          <form
            className="account-name"
            onSubmit={(e) => {
              e.preventDefault();
              setNaming(false);
            }}
          >
            <h1 id="ptitle" className="visually-hidden">
              Your account
            </h1>
            <input id="aname" className="account-name-input" aria-label="Name" autoComplete="given-name" value={account.name} autoFocus onChange={(e) => onName(e.target.value)} onBlur={() => setNaming(false)} />
          </form>
        ) : (
          <h1 id="ptitle">
            <button type="button" className="account-name-show" onClick={() => setNaming(true)} aria-label={account.name.trim() ? `${display}, change your name` : 'Add your name'}>
              {display}
            </button>
            <span className="visually-hidden">, your account</span>
          </h1>
        )}
      </div>

      {/* The fit tester call-out (Cat, Dec 11). Wording agreed with the fit testers' lead: an interest list for the next
          round, no dates or rewards promised. Not shown to someone who already tests. Only in the owner's own account
          until Cat says it can show to everyone (applications aren't open as a round yet). */}
      {ownerViewOn && !account.testerCode && (
        <aside className="tester-callout" aria-labelledby="tcalltitle">
          <h2 id="tcalltitle">Help shape the patterns</h2>
          <p>Sign up and I'll be in touch when the next fit test round opens.</p>
          <button type="button" className="tester-callout-go" onClick={() => onLegal('tester')}>
            Apply to be a fit tester
          </button>
        </aside>
      )}

      <div className="folds">
        <Fold id="stitle" title="Saved patterns" summary={limit === Infinity ? `${saved} saved` : `${saved} of ${limit}`} open>
          {saved === 0 ? (
            // An empty place shows the shape of what will fill it: a dress in a dashed calico outline (colour list place
            // 12, Cat's A).
            <div className="empty-saved">
              <div className="calico-sheet dashed" aria-hidden="true">
                <MakePic garment="dress" />
              </div>
              <p className="muted">Nothing saved yet. Patterns you print are saved here.</p>
            </div>
          ) : (
            <>
            <SavedCloset pieces={closetPieces} onOpen={(id) => { const p = account.patterns.find((x) => x.id === id); if (p) onOpen(p); }} />
            <ul className="saved">
              {account.patterns.map((p) => (
                <PatternRow key={p.id} pattern={p} values={valuesFor(p)} form={formOf(personFor(p))} helped={personFor(p).helped} whoFor={whoFor(p)} startFitting={openFit === p.id} tester={!!account.testerCode} onOpen={() => onOpen(p)} onRename={(n) => onRename(p.id, n)} onRemove={() => onRemove(p.id)} onFit={(f) => onFit(p.id, f)} />
              ))}
            </ul>
            </>
          )}
          {saved > 0 && cloud?.usable && !cloud.user && (
            <p className="small keep-safe">
              Keep your patterns safe: sign in and they're there on any device.{' '}
              <button
                type="button"
                className="link"
                onClick={() => {
                  const fold = document.getElementById('datatitle')?.closest('details');
                  if (fold) fold.open = true;
                  const email = document.getElementById('signin-email');
                  email?.scrollIntoView({ block: 'center' });
                  email?.focus();
                }}
              >
                Sign in
              </button>
            </p>
          )}
          {saved >= limit && (
            <p className="muted small">
              That's the free limit. Delete one to save another. <span className="badge">Premium</span> will save as many as you like.
              {onPlans && (
                <>
                  {' '}
                  <button type="button" className="link" onClick={onPlans}>
                    See plans
                  </button>
                </>
              )}
            </p>
          )}
          {onCheckFile && shows(mode, 'checkFile') && (
            <div className="fold-extra">
              <p className="muted small">Have a DXF or SVG from pattern software or a tracing? Its seams are walked to the millimetre.</p>
              <button type="button" className="secondary sm" onClick={onCheckFile}>
                Check a pattern file
              </button>
            </div>
          )}
        </Fold>

        <OpenByCode account={account} onOpen={onOpen} />

        <Fold id="mtitle" title={person.id === ME ? 'My measurements' : `${personName(account, person)}'s measurements`} summary={measured.length ? `${measured.length} taken` : 'None yet'}>
          <PeopleSwitch account={account} onSwitch={onSwitchPerson} onAdd={onAddPerson} />
          {measured.length === 0 && <p className="muted">Nothing measured yet.</p>}
          <dl className="mlist">
            {shown.map((f) => (
              <div key={f.id}>
                <dt>{f.label}</dt>
                <dd>{show(f.id, values[f.id], unit)}</dd>
              </div>
            ))}
          </dl>
          <div className="row wrap fold-actions">
            {measured.length > shown.length && (
              <button type="button" className="link" onClick={() => setAllMeasured(true)}>
                See all {measured.length}
              </button>
            )}
            {allMeasured && measured.length > KEY_FIELDS.length && (
              <button type="button" className="link" onClick={() => setAllMeasured(false)}>
                Show fewer
              </button>
            )}
            <button type="button" className="secondary sm" onClick={onEditMeasurements}>
              Edit measurements
            </button>
            {onClientBook && shows(mode, 'clientBook') && (
              <button type="button" className="link" onClick={onClientBook}>
                Client book
              </button>
            )}
            {person.id !== ME && (
              <button type="button" className="link" onClick={() => onRemovePerson(person.id)}>
                Delete {personName(account, person)}
              </button>
            )}
          </div>
        </Fold>

        <Fold id="settitle" title="Settings" summary={[unit, onMode ? (mode === 'simple' ? 'Simple mode' : 'All tools') : ''].filter(Boolean).join(', ')}>
          <fieldset className="group">
            <legend>Units</legend>
            <div className="seg" role="group" aria-label="Units">
              {(['cm', 'in'] as Unit[]).map((u) => (
                <button key={u} type="button" aria-pressed={unit === u} className={unit === u ? 'on' : ''} onClick={() => onUnit(u)}>
                  {u === 'cm' ? 'Centimetres' : 'Inches'}
                </button>
              ))}
            </div>
          </fieldset>
          {onMode && (
            <fieldset className="group">
              <legend>Tools</legend>
              <div className="seg" role="group" aria-label="Tools">
                {(['simple', 'all'] as Mode[]).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} className={mode === m ? 'on' : ''} onClick={() => onMode(m)}>
                    {m === 'simple' ? 'Simple' : 'All tools'}
                  </button>
                ))}
              </div>
              <p className="muted small">
                {mode === 'simple'
                  ? 'Just what you need for a first pattern: style it, print it at home and sew it, step by step.'
                  : 'Everything, for dressmakers and pattern cutters: fitting toiles, couture finishes, size runs, client books and files for a maker.'}
              </p>
            </fieldset>
          )}
        </Fold>

        <Fold id="datatitle" title="Your data" summary={cloud?.user ? 'In your account' : 'On this device'} open={!!cloud?.usable}>
          {cloud?.usable && <CloudAccount cloud={cloud} />}
          <p className="small">
            {cloud?.user ? 'A copy is also kept on this device.' : 'Everything is kept on this device.'} Send it to your computer to carry on there, or download a backup to keep a copy.
          </p>
          {/* One boxed button, Send, which testers use to move to a computer to print; the rarely used backup and restore are
              quiet links on one line under it (Cat, Dec 5: three boxes of different widths wrapped unevenly). */}
          <div className="row">
            <SendToDevice link={sendLink} label="Send to another device" className="secondary sm" />
          </div>
          <div className="row wrap data-links">
            <button type="button" className="link" onClick={onBackup}>
              Download a backup
            </button>
            <label className="link filebtn">
              Restore
              <input
                type="file"
                accept="application/json,.json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setRestoreMsg((await onRestore(file)) ? 'Restored from your backup.' : "That file isn't a Maison Tracé backup.");
                }}
              />
            </label>
          </div>
          {restoreMsg && (
            <p className="msg small" role="status">
              {restoreMsg}
            </p>
          )}
          {confirmReset ? (
            <div className="stack">
              <p className="small">
                This deletes your name, everyone's measurements and saved patterns from this device. It can't be undone.
                {cloud?.user && ' You\'ll be signed out first, so your account keeps its copy.'}
              </p>
              <div className="row wrap">
                <button type="button" className="primary" onClick={onReset}>
                  Delete everything
                </button>
                <button type="button" className="link" onClick={() => setConfirmReset(false)}>
                  Keep my data
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="link" onClick={() => setConfirmReset(true)}>
              Delete my data and start over
            </button>
          )}
        </Fold>

        {/* Help & feedback in the main list, under Your data (Cat's 1A, Dec 9): open to everyone, not only testers, and
            no longer the last small link at the foot of the page, where few found it. A row that opens its own page,
            so it ends in an arrow rather than the folds' plus. */}
        <section className="fold fold-go" aria-labelledby="helprow">
          <button type="button" onClick={() => onLegal('help')}>
            <h2 id="helprow">Help &amp; feedback</h2>
            <span className="fold-sum">Questions, ideas, something broken</span>
          </button>
        </section>

        {/* "Tester" for the testers' own things, "In testing" only for options not yet sewn: the two read as one (cold read EE, Nov 24). */}
        <Fold id="testtitle" title="Tester" summary={account.testerCode ? 'Tester code on' : 'For testers'}>
          <TesterCode code={account.testerCode} unit={unit} onCode={onTesterCode} bustDart={bustDart} />
        </Fold>

        <Fold id="intesttitle" title="In testing" summary={`${left.length} options still in testing`}>
          {/* Where to find each, not our own test for taking the tag off: "comes off when drop 01 published" was in-house
              wording a newcomer couldn't use (cold read EF, Nov 24). The test stays in the tooltip. */}
          <p className="muted small">You can use all of these now. Each shows an In testing tag until our fit testers have sewn it.</p>
          {left.some((t) => !t.where) && (
            <p className="muted small">
              <b>Garments:</b> {left.filter((t) => !t.where).map((t) => t.name).join(', ')}.
            </p>
          )}
          <ul className="muted small testing-list">
            {left
              .filter((t) => t.where)
              .map((t) => (
                <li key={t.name} title={`The tag comes off when ${t.proof}.`}>
                  <b>{t.name}</b>, {/^(in|under|inside)\b/.test(t.where!) ? t.where : `in ${t.where}`}
                </li>
              ))}
          </ul>
        </Fold>

        {ownerViewOn && (
          // The owner's own list of every hidden collection (src/ownerView.ts); nobody else's account shows it.
          <Fold id="ownertitle" title="Owner view" summary={`${HIDDEN_COLLECTIONS.length} hidden collections`}>
            <p className="muted small">Only you see these, on devices signed in to your account. Testers and everyone else still see none of them.</p>
            <ul className="muted small testing-list" data-testid="owner-view">
              {HIDDEN_COLLECTIONS.map((c) => (
                <li key={c.name}>
                  <b>{c.name}</b>: {c.state}
                </li>
              ))}
            </ul>
            {/* The daily totals, notes and sign-ups, last 90 days, as a file (it used to open from a link with the key in it). */}
            <OwnerReadOut />
          </Fold>
        )}

        <Fold id="memtitle" title="Membership" summary={founding ? `Founding member No. ${founding.n}` : onPlans ? undefined : 'Founding places'}>
          {onPlans && <YourPlan account={account} onPlans={onPlans} />}
          {founding ? (
            <div className="stack" data-testid="founding-member">
              <p>
                <b>Founding Atelier No. {founding.n}</b>
              </p>
              <ul className="muted small testing-list">
                {foundingLines(founding).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : (
            <InterestCard offer="founding" inset />
          )}
        </Fold>

        {onBodyDouble && (
          <Fold id="bdtitle" title="Body Double" summary="Pad a real dress form to your shape">
            <p className="muted small">Pad a store form to your measurements and cover it with a pattern drafted to your body, so you can fit on yourself.</p>
            <button type="button" className="secondary" onClick={onBodyDouble}>
              Make my form
            </button>
          </Fold>
        )}

        <Fold id="soontitle" title="Coming soon" summary="Sew-alongs, designers, gifts">
          <p className="muted small">None of these are open yet. Tick any you'd like and we'll tell you when they open.</p>
          {/* One email for all six, as in Print's Extras (messy buttons sweep, Cat's apply, Dec 5): six cards each with
              its own email line and box read as six forms with no main action. */}
          <ExtrasSignup offers={SOON}>
            {SOON.map((o) => (
              <InterestCard key={o} offer={o} inset />
            ))}
          </ExtrasSignup>
        </Fold>
      </div>

      <p className="fineprint plain">
        <button type="button" className="inline-link" onClick={() => onLegal('made')}>
          How your pattern is made
        </button>
        <button type="button" className="inline-link" onClick={() => onLegal('privacy')}>
          Privacy Policy
        </button>
        <button type="button" className="inline-link" onClick={() => onLegal('terms')}>
          Terms of Use
        </button>
        {/* Not offered to someone who already is one (pretend-tester walk, Nov 24). */}
        {!account.testerCode && (
          <>
                <button type="button" className="inline-link" onClick={() => onLegal('tester')}>
              Be a fit tester
            </button>
          </>
        )}
        <button type="button" className="inline-link" onClick={() => onLegal('news')}>
          News
        </button>
        <button type="button" className="inline-link" onClick={() => onLegal('nights')}>
          Atelier Nights (sewing evenings)
        </button>
        <button type="button" className="inline-link" onClick={() => onLegal('brands')}>
          For brands
        </button>
      </p>
    </div>
  );
}

function PatternRow({
  pattern,
  values,
  form,
  helped,
  whoFor,
  onOpen,
  onRename,
  onRemove,
  onFit,
  startFitting = false,
  tester = false,
}: {
  pattern: SavedPattern;
  values: MeasurementValues;
  /** The dress form the pattern's person is drafted on. */
  form: FormKind;
  /** The measurements a friend held the tape for, sent with fit notes. */
  helped?: MeasurementId[];
  whoFor?: string;
  startFitting?: boolean;
  /** A fit tester's device: fit notes start ticked to send. */
  tester?: boolean;
  onOpen: () => void;
  onRename: (n: string) => void;
  onRemove: () => void;
  onFit: (fit: FitFeedback | undefined) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [fitting, setFitting] = useState(startFitting);
  const [more, setMore] = useState(false);
  const [sendMsg, setSendMsg] = useState('');
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (startFitting) row.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [startFitting]);
  const saveFit = async (fit: FitFeedback, share: boolean) => {
    setFitting(false);
    const kept = { ...fit, sentAt: pattern.fit?.sentAt };
    onFit(kept);
    // One of the four weekly numbers: a fit reported, by garment. Only the count goes; the notes stay here.
    if (!pattern.fit) countStep('fit_reported', garmentKind(pattern.choices));
    if (!share) return setSendMsg('');
    setSendMsg('Sending…');
    const sent = await sendFitReport(fitReport(fit, pattern.choices, values, helped));
    if (sent) onFit({ ...kept, sentAt: new Date().toISOString() });
    setSendMsg(sent ? 'Sent to Maison Tracé. Thank you.' : "Couldn't send just now. Your notes are saved on this device; try again later.");
  };
  const [name, setName] = useState(pattern.name);
  const commit = () => {
    onRename(name.trim() || pattern.name);
    setEditing(false);
  };
  const detail = describePattern(pattern.choices);
  // Drawn from the same numbers Style drafts with: what was measured, plus estimates for the upper body not taken
  // yet. From the measured numbers alone a top or dress drew as nothing, with NaN in the drawing (tester personas, Nov 15).
  const flat = useMemo(() => choicesFlat(pattern.choices, withEstimates(values, form)), [pattern.choices, values, form]);

  return (
    <li ref={row}>
      <Envelope house={false} size="small" name={pattern.name} flat={flat} />
      <div className="grow">
        {editing ? (
          <input
            aria-label="Pattern name"
            className="inline"
            value={name}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
        ) : (
          <strong>{pattern.name}</strong>
        )}
        <p className="muted small">
          {whoFor ? `For ${whoFor}, ` : ''}
          {pattern.name.toLowerCase() === detail.toLowerCase() ? '' : `${detail[0].toUpperCase()}${detail.slice(1)}, `}
          {/* "Fitted fit" read twice (pretend tester EJ walk, Nov 27): a fit already ending in "fit" isn't followed by it. */}
          {'fit' in pattern.choices ? `${pattern.choices.fit[0].toUpperCase() + pattern.choices.fit.slice(1)}${/fit/i.test(pattern.choices.fit) ? '' : ' fit'}, ` : ''}saved {dateFmt.format(new Date(pattern.savedAt))}
        </p>
        {pattern.fit && !fitting && (
          <p className="small fitnote">
            {pattern.fit.made === 'toile' ? 'Toile' : 'Sewn'} {dateFmt.format(new Date(pattern.fit.at))}: {fitSummary(pattern.fit, pattern.choices)}
            {pattern.fit.notes ? `, “${pattern.fit.notes}”` : ''}
            {pattern.fit.sentAt ? ', sent to Maison Tracé' : ''}
          </p>
        )}
        {sendMsg && !fitting && (
          <p className="msg small" role="status">
            {sendMsg}
          </p>
        )}
      </div>
      <div className="row wrap actions">
        <button type="button" className="secondary sm" onClick={onOpen}>
          Open
        </button>
        <button type="button" className="link" aria-expanded={fitting} onClick={() => setFitting(!fitting)}>
          {pattern.fit ? 'Fit notes' : 'How did it fit?'}
        </button>
        {/* Named for what it holds: a fit tester with five saved shifts looked for a way to delete them and didn't find it
            under "More" (Dec 2). */}
        <button type="button" className="link more-btn" aria-label={`Rename or delete ${pattern.name}`} aria-expanded={more} onClick={() => setMore(!more)}>
          Rename or delete
        </button>
      </div>
      {more && (
        <div className="row wrap more-menu">
          <button
            type="button"
            className="link"
            onClick={() => {
              setMore(false);
              setEditing(true);
            }}
          >
            Rename
          </button>
          <button type="button" className="link" onClick={onRemove}>
            Delete
          </button>
        </div>
      )}
      {fitting && (
        <>
        {tester && <TesterReport lead="These notes stay with your saved pattern." />}
        <FitForm
          choices={pattern.choices}
          initial={pattern.fit}
          shareByDefault={tester}
          onSave={saveFit}
          onCancel={() => setFitting(false)}
          onClear={
            pattern.fit
              ? () => {
                  if (pattern.fit?.photo) void deletePhoto(pattern.fit.photo).catch(() => {});
                  onFit(undefined);
                  setFitting(false);
                }
              : undefined
          }
        />
        {/* A paid fit check would muddle a fit tester's report: not offered to them (tester journey, Nov 11). */}
        {!tester && <InterestCard offer="fitcheck" inset pattern={pattern.name} />}
        </>
      )}
    </li>
  );
}

/** Type the code from a signature label to open the pattern it was made from. */
function OpenByCode({ account, onOpen }: { account: Account; onOpen: (p: SavedPattern) => void }) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  if (!account.patterns.length) return null;
  const open = (e: React.FormEvent) => {
    e.preventDefault();
    if (!readCode(code)) return setMsg('A label code is MT and four letters or numbers, like MT-7K3Q.');
    const found = findByCode(account, code);
    if (found) onOpen(found);
    else setMsg('No saved pattern on this phone has that code. Patterns are kept on the phone they were saved on.');
  };
  return (
    <section className="card" aria-labelledby="codetitle">
      <h2 id="codetitle">Open from a label</h2>
      <p className="muted small">Type the code woven or printed on a label to open the pattern it was made from.</p>
      <form className="row" onSubmit={open}>
        <input
          id="label-code"
          aria-label="Label code"
          placeholder="MT-7K3Q"
          autoCapitalize="characters"
          autoComplete="off"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setMsg('');
          }}
        />
        <button type="submit" className="secondary">
          Open
        </button>
      </form>
      {msg && <p className="msg small">{msg}</p>}
    </section>
  );
}
