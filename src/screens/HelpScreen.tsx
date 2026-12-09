import { EasierReading } from '../ui/EasierReading';
import { CloseX } from '../ui/CloseX';
import { useEffect, useState } from 'react';
import { sendNote, shrinkShot } from '../help/note';
import { REPLY_EMAIL, REPLY_EMAIL_MAX } from '../help/replyEmail';
import { OWNER } from '../legal';
import { signinShown } from '../cloud/flag';

interface Props {
  /** The screen they came from, sent with the note so they don't have to say where they were. */
  from: string;
  /** This device holds a tester code: the note says so (never the code), so testers are answered first. */
  tester: boolean;
  onDone: () => void;
}

/** The app opened from the home screen, not in a browser tab. */
const installed = typeof window !== 'undefined' && !!window.matchMedia?.('(display-mode: standalone)').matches;

/** Short answers to what testers trip on first (the handbook's testers page lists them). */
const ANSWERS: [string, string][] = [
  ['My printed pattern is the wrong size', 'Measure the 10 cm test square on page A2 (near the top left on a copy-shop sheet). If it isn’t exactly 10 cm, print again at 100% or “Actual size”, never “Fit to page”. That setting is in the app you print from (Preview on a Mac, Adobe Acrobat Reader on Windows), not on the printer. A phone’s print has none, so print from a computer or at a copy shop.'],
  ['Letter or A4?', 'Pick the paper on Print: Letter in North America, A4 almost everywhere else. A large pattern prints best as one A0 sheet at a copy shop.'],
  [
    'Getting my pattern to a computer',
    signinShown
      ? 'Sign in under Your data in Your account, on the phone and on the computer, and your patterns are on both. Or tap Send to another device there and open the link on the computer.'
      : 'In Your account, open Your data and tap Send to another device. Open the link on the computer and everything is there.',
  ],
  // A peplum tester on an iPhone asked how to put the app on her home screen: nothing in the app said (Dec 6). Not shown
  // in the home screen app itself, which is already there.
  ...(installed
    ? []
    : ([
        [
          'Putting the app on my home screen',
          'On an iPhone, open the app in Safari, tap Share (in the bar, or under ••• next to the address), then Add to Home Screen. On Android, in Chrome, tap ⋮ then Add to home screen. The home screen app keeps its own copy of your work, so to carry on there, tap Started in your browser? on its first page.',
        ],
      ] as [string, string][])),
  ['A measurement looks wrong', 'Tap Measure, change it, and every pattern redrafts to the new number.'],
  ['Where is my work kept?', signinShown ? 'On this phone or computer, and in your account once you sign in under Your data. Download a backup from Your data to keep a copy of your own.' : 'On this phone or computer. Download a backup from Your data to keep a copy.'],
  // Only once there is sign-in to ask about (the Dec 7 rehearsal, Nov 16).
  ...(signinShown
    ? ([['My sign-in email hasn’t come', 'It comes within a minute, so look in spam too. Ask for a new one if it isn’t there: only the newest email works. If its link opens somewhere other than the app, type the code from that email in the app instead.']] as [string, string][])
    : []),
];

/**
 * Help & feedback (Cat's H3, Nov 6, 2026): opened from its row in Your account's main list (under Your data since Dec 9, Cat's 1A), for everyone. The answers first,
 * then a note to us for anything else. Kept plain, not a praise grab (Cat, Nov 5).
 */
export function HelpScreen({ from, tester, onDone }: Props) {
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [writing]);
  if (writing) return <NotePage from={from} tester={tester} onClose={() => setWriting(false)} onDone={onDone} />;
  return (
    <article className="card legal help" aria-labelledby="helptitle">
      <EasierReading inCard />
      <h1 id="helptitle">Help &amp; feedback</h1>
      <div className="help-answers">
        {ANSWERS.map(([q, a], i) => (
          <details key={q} open={i === 0}>
            <summary>{q}</summary>
            <p className="muted small">{a}</p>
          </details>
        ))}
      </div>
      <div className="help-note">
        <p className="small">Didn’t find it here?</p>
        <p className="muted small">Every note is read.</p>
        <button type="button" className="secondary sm" onClick={() => setWriting(true)}>
          Send us a note
        </button>
      </div>
    </article>
  );
}

function NotePage({ from, tester, onClose, onDone }: { from: string; tester: boolean; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [email, setEmail] = useState('');
  const [shot, setShot] = useState<string>();
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'limit' | 'busy' | 'failed' | 'badshot' | 'bademail'>('idle');

  if (state === 'sent')
    return (
      <article className="card legal help" aria-labelledby="notetitle">
      <EasierReading inCard />
        <p className="eyebrow">Feedback</p>
        <h1 id="notetitle">Thank you</h1>
        <p>{email.trim() ? 'Your note is in. We’ll reply by email.' : 'Your note is in.'}</p>
        <button type="button" className="secondary" onClick={onDone}>
          Done
        </button>
      </article>
    );

  return (
    <article className="card legal help" aria-labelledby="notetitle">
      <div className="help-top">
        <p className="eyebrow">Feedback</p>
        <CloseX onClick={onClose} />
      </div>
      <h1 id="notetitle">Send us a note</h1>
      <p className="muted">Something confusing, broken, or an idea? Every note is read. We add which screen you came from and what phone or computer you use, so you don’t have to.</p>
      <form
        className="stack"
        // Our own words for a mistyped email, the same on every browser, instead of each browser's bubble.
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (!note.trim() || state === 'sending') return;
          // Caught here, with its own words, so the note is never lost to a typo in the address.
          if (email.trim() && !REPLY_EMAIL.test(email.trim())) return setState('bademail');
          setState('sending');
          setState(await sendNote(note, from, { shot, email, tester }));
        }}
      >
        <div className="field plain">
          <label htmlFor="helpnote">What happened, or what would make it better?</label>
          <textarea id="helpnote" rows={6} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="field plain">
          <label htmlFor="helpemail">Your email, if you’d like a reply</label>
          <input id="helpemail" type="email" autoComplete="email" inputMode="email" maxLength={REPLY_EMAIL_MAX} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {shot ? (
          <div className="row help-shot">
            <img src={shot} alt="Your screenshot" />
            <span className="small">Screenshot added</span>
            <button type="button" className="link" onClick={() => setShot(undefined)}>
              Remove
            </button>
          </div>
        ) : (
          <label className="secondary sm filebtn">
            Add a screenshot
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const small = await shrinkShot(file);
                setState(small ? 'idle' : 'badshot');
                setShot(small ?? undefined);
              }}
            />
          </label>
        )}
        <p className="help-added">
          {tester ? 'Added for you: that you’re a fit tester, the screen you came from, your browser and the app version.' : 'Added for you: the screen you came from, your browser and the app version.'}
        </p>
        <button type="submit" className="primary" disabled={!note.trim() || state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Send'}
        </button>
        {state === 'failed' && (
          <p className="msg small" role="status">
            That didn’t go through. Check you’re online and try again.
          </p>
        )}
        {state === 'limit' && (
          <p className="msg small" role="status">
            That’s the most notes we can take from you today. Please send more tomorrow, or email {OWNER.email}.
          </p>
        )}
        {state === 'busy' && (
          <p className="msg small" role="status">
            We’ve had a lot of notes today. Please try again tomorrow, or email {OWNER.email}.
          </p>
        )}
        {state === 'bademail' && (
          <p className="msg small" role="status">
            That email doesn’t look right. Check it, or leave it empty to send the note without a reply.
          </p>
        )}
        {state === 'badshot' && (
          <p className="msg small" role="status">
            That picture couldn’t be read. Try a screenshot from your photos.
          </p>
        )}
      </form>
    </article>
  );
}
