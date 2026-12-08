import { typeCaps } from './typeCaps';
import { useState } from 'react';
import { countStep, flushReports, keepMyRef, signupRef, signupSource } from '../report/report';
import { CODE_MESSAGE, checkCode } from '../access';
import { cleanCode } from '../photo/limit';
import { SEW_LANGS, SEW_LANG_NAME, type SewLang } from '../langs';
import type { Cloud } from '../cloud/useCloud';
import type { Founding } from '../cloud/useFounding';
import type { OwnerAnswer } from '../cloud/useOwner';
import { CloudAccount } from './CloudAccount';
import { FOUNDING_LINE } from '../founding';
import { keepSigninSent, signinSent } from '../cloud/sent';

/** Founding members' way in, from Mar 16: sign in with the email on the founding list. Before then, wherever sign-in shows
 *  (on for everyone since Dec 2026, or ?signin=preview), the same sign-in is the way in for the owner (`owner`: the server
 *  decides, and the owner view lets her account past the waitlist, src/ownerView.ts) and for a tester on a new device, whose
 *  account carries their tester code: it reaches this device as the account joins it, and lets the device in. */
export interface FoundingSignIn {
  cloud: Cloud;
  founding: Founding;
  /** Asks again after a check that failed. */
  retry: () => void;
  /** Before founding members come in: the sign-in is for account holders (the owner, testers), so it doesn't talk about founding places. */
  forOwner?: boolean;
  /** The server's answer for whoever signed in there (useOwner). */
  owner?: OwnerAnswer;
}

/** What the founding sign-in says once someone has signed in (a member is simply let in). */
const FOUNDING_MESSAGE: Partial<Record<Founding['state'], string>> = {
  checking: 'Checking your founding place…',
  'not-listed': "That email isn't on the founding list. Sign out and sign in with the email you joined the waitlist with.",
  failed: "Your place couldn't be checked just now.",
};

/** What the owner sign-in says once someone has signed in (the owner is let in by a reload). */
const OWNER_MESSAGE: Record<string, string> = {
  undefined: 'Checking your account…',
  true: 'Opening the app…',
  false: "This account can't come in before launch. Testing for us? Sign out and use your tester code instead.",
  failed: "Your account couldn't be checked just now.",
};

type Sent = 'idle' | 'sending' | 'failed' | 'busy';

/**
 * The welcome's Begin, while the app is in testing (Cat's W1 Begin Becomes Join, 2026-10-21): a line to write your
 * email on and Join the waitlist, with a quiet way in for testers. A sign-up goes to the same list as "Get news",
 * and counts (with no email) against where the visitor first came from, so bio links like ?src=ig keep counting.
 * It also asks which language they sew in (Cat's L5 Ask First, 2026-10-24), as a tag on the email line (L1, 2026-10-25).
 */
export function WaitlistForm({ onJoined, onCode, linkMessage, onRetry, founding }: { onJoined: () => void; onCode: (code: string) => void; linkMessage?: string; /** Checks the tester link's code again, offered when the check couldn't reach the server. */ onRetry?: () => void; founding?: FoundingSignIn }) {
  const [email, setEmail] = useState('');
  // Left empty by people; bots fill in every box.
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<Sent>('idle');
  const [lang, setLang] = useState<SewLang>('en');
  const [coding, setCoding] = useState(!!linkMessage);
  const [code, setCode] = useState('');
  const [codeMsg, setCodeMsg] = useState(linkMessage ?? '');
  const [checking, setChecking] = useState(false);
  // Back on the sign-in if its email is already on the way: a phone reloads the page while its owner fetches the code.
  const [signingIn, setSigningIn] = useState(() => !!founding && !!signinSent());
  const ownerSignIn = !!founding?.forOwner;

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    try {
      const res = await fetch('/.netlify/functions/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'news', email, src: signupSource(), lang, ref: signupRef(), website }) });
      if (!res.ok) return setState(res.status === 429 ? 'busy' : 'failed');
      // Their own referral code, for the share link on "You're on the list".
      keepMyRef(((await res.json().catch(() => null)) as { ref?: unknown } | null)?.ref);
    } catch {
      return setState('failed');
    }
    countStep('signup', signupSource());
    flushReports();
    onJoined();
  };

  const useCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanCode(code)) return;
    setChecking(true);
    setCodeMsg('');
    const result = await checkCode(code);
    setChecking(false);
    if (result === 'tester') onCode(cleanCode(code));
    else setCodeMsg(CODE_MESSAGE[result]);
  };

  // A founding member signing in sees only the sign-in, so there's one email box on the page, not two.
  if (founding && (signingIn || founding.cloud.user))
    return (
      <div className="stack waitlist waitlist-founding">
        <p className="waitlist-line">{ownerSignIn ? 'Sign in with the email on your account.' : 'Founding members come in from Mar 16. Sign in with the email you joined the waitlist with.'}</p>
        {ownerSignIn && founding.cloud.user && (
          <p className="msg small" role="status">
            {OWNER_MESSAGE[String(founding.owner)]}
            {founding.owner === 'failed' && (
              <>
                {' '}
                <button type="button" className="inline-link" onClick={founding.retry}>
                  Try again
                </button>
              </>
            )}
          </p>
        )}
        {!ownerSignIn && FOUNDING_MESSAGE[founding.founding.state] && (
          <p className="msg small" role="status">
            {FOUNDING_MESSAGE[founding.founding.state]}
            {founding.founding.state === 'failed' && (
              <>
                {' '}
                <button type="button" className="inline-link" onClick={founding.retry}>
                  Try again
                </button>
              </>
            )}
          </p>
        )}
        <CloudAccount cloud={founding.cloud} />
        {/* Signed in with an email that isn't on the list: back to the waitlist and the tester code means signing out. */}
        <p className="waitlist-tester">
          <button
            type="button"
            className="inline-link"
            onClick={async () => {
              if (founding.cloud.user) await founding.cloud.signOut();
              // Forgotten too, or a reload would bring the sign-in back.
              keepSigninSent('');
              setSigningIn(false);
            }}
          >
            {founding.cloud.user ? 'Sign out and go back to the waitlist' : 'Back to the waitlist'}
          </button>
        </p>
      </div>
    );

  return (
    <div className="stack waitlist">
      {/* Why to join, in Cat's one line (Nov 16 2026; before that B1, 2026-11-10) */}
      <p className="waitlist-line">Opening 2027. {FOUNDING_LINE}</p>
      <form className="stack" onSubmit={join}>
        {/* The language is a small tag at the end of the email line, not a line of its own (Cat's L1, 2026-10-25): it
            shows the language's short name and opens the full list. */}
        <div className="field plain waitlist-email">
          <label htmlFor="wl-email" className="visually-hidden">
            Your email
          </label>
          <input id="wl-email" name="email" type="email" required maxLength={200} autoComplete="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <span className="waitlist-lang">
            <span aria-hidden="true">{lang.toUpperCase()}</span>
            <label htmlFor="wl-lang" className="visually-hidden">
              I sew in
            </label>
            <select id="wl-lang" name="language" value={lang} onChange={(e) => setLang(e.target.value as SewLang)}>
              {SEW_LANGS.map((id) => (
                <option key={id} value={id}>
                  {SEW_LANG_NAME[id]}
                </option>
              ))}
            </select>
          </span>
        </div>
        {lang !== 'en' && <p className="waitlist-lang-note">We'll tell you when Maison Tracé speaks it.</p>}
        <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="mt-hp" value={website} onChange={(e) => setWebsite(e.target.value)} />
        <button type="submit" className="primary" disabled={state === 'sending'}>
          {state === 'sending' ? 'Joining…' : 'Join the waitlist'}
        </button>
        {state === 'failed' && (
          <p className="msg small" role="status">
            That didn't go through. Please try again in a moment.
          </p>
        )}
        {state === 'busy' && (
          <p className="msg small" role="status">
            We've had a lot of sign-ups today. Please try again tomorrow.
          </p>
        )}
      </form>
      {coding ? (
        <form className="waitlist-code" onSubmit={useCode}>
          <div className="field plain">
            <label htmlFor="wl-code" className="visually-hidden">
              Tester code
            </label>
            {/* Shown in capitals as it is typed, as the codes are written, so nobody wonders whether case matters (Cat, Nov 15).
                It doesn't: the check ignores case (isTesterCode). */}
            <input id="wl-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="Tester code" value={code} onChange={typeCaps(setCode)} />
          </div>
          <button type="submit" className="secondary sm" disabled={checking || !cleanCode(code)}>
            {checking ? 'Checking…' : 'Use code'}
          </button>
          {codeMsg && (
            <p className="msg small" role="status">
              {codeMsg}
              {onRetry && codeMsg === linkMessage && (
                <>
                  {' '}
                  <button type="button" className="inline-link" onClick={onRetry}>
                    Try again
                  </button>
                </>
              )}
            </p>
          )}
        </form>
      ) : (
        <p className="waitlist-tester">
          Testing for us?{' '}
          <button type="button" className="inline-link" onClick={() => setCoding(true)}>
            Use your code
          </button>
        </p>
      )}
      {founding && (
        <p className="waitlist-tester">
          {ownerSignIn ? 'Have an account?' : 'Founding member?'}{' '}
          <button type="button" className="inline-link" onClick={() => setSigningIn(true)}>
            {ownerSignIn ? 'Sign in' : 'Sign in to come in early'}
          </button>
        </p>
      )}
    </div>
  );
}
