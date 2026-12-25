import { typeCaps } from './typeCaps';
import { TesterReport } from './TesterReport';
import { NameFitProblems } from './NameFitProblems';
import type { FitTarget } from '../engine/fitting';
import { BodyScan } from './BodyScan';
import type { Unit } from '../measurements';
import { useEffect, useState } from 'react';
import { TESTER_CAPS, cleanCode } from '../photo/limit';
import { CODE_MESSAGE, checkCode, holdCodeInAddress, holdingCode } from '../access';


/**
 * Your account > Tester: type the code from the tester email. It's checked once, then kept on this device
 * and sent with each photo, so testers get more readings a day than everyone else.
 */
export function TesterCode({ code, unit, onCode, bustDart }: { code?: string; unit: Unit; onCode: (code: string | undefined) => void; bustDart: (g: FitTarget) => boolean }) {
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState('');
  const [checking, setChecking] = useState(false);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanCode(typed)) return;
    setChecking(true);
    setMsg('');
    const result = await checkCode(typed);
    if (result === 'tester') {
      onCode(cleanCode(typed));
      setTyped('');
    } else setMsg(CODE_MESSAGE[result]);
    setChecking(false);
  };

  if (code)
    return (
      <div className="stack">
        <p className="small">You're in as a fit tester. Thank you. You can start from a photo {TESTER_CAPS.visitor} times a day.</p>
        <TesterReport lead="Sewn your toile?" />
        <NameFitProblems testerCode={code} hasBustDart={bustDart} />
        <BodyScan code={code} unit={unit} />
        <HomeScreenStep code={code} />
        <button type="button" className="link" onClick={() => onCode(undefined)}>
          Remove the code
        </button>
      </div>
    );
  return (
    <form className="stack" onSubmit={check}>
      <p className="muted small">Came in without your tester link? Type the code from your tester email.</p>
      <div className="field plain">
        <label htmlFor="tester-code">Tester code</label>
        {/* In capitals as it is typed, like the code box on the welcome page (Cat, Nov 15); the check ignores case. */}
        <input id="tester-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={typed} onChange={typeCaps(setTyped)} />
      </div>
      <button type="submit" className="secondary sm" disabled={checking || !cleanCode(typed)}>
        {checking ? 'Checking…' : 'Use code'}
      </button>
      {msg && (
        <p className="msg small" role="status">
          {msg}
        </p>
      )}
    </form>
  );
}

/**
 * Adding the app to the home screen: the address carries the tester code only while this is open, because the icon opens
 * the address it was added from, in storage of its own, and without the code it opened the waitlist (journey review,
 * Nov 10). Closed, or left, the code comes out of the address again.
 */
function HomeScreenStep({ code }: { code: string }) {
  const [open, setOpen] = useState(holdingCode);
  // Leaving the Tester fold takes the code out of the address, as Done does.
  useEffect(() => () => {
    if (holdingCode()) holdCodeInAddress(undefined);
  }, []);
  const show = (on: boolean) => {
    holdCodeInAddress(on ? code : undefined);
    setOpen(on);
  };
  if (!open)
    return (
      <button type="button" className="link" onClick={() => show(true)}>
        Put it on your home screen
      </button>
    );
  return (
    <div className="stack" role="region" aria-label="Put it on your home screen">
      <p className="small">Your code is in this page's address for now, so the icon opens straight into your tester account.</p>
      <ol className="small">
        <li>On an iPhone, tap Share, then Add to Home Screen.</li>
        <li>On Android, open the browser's menu, then Add to Home screen.</li>
      </ol>
      <p className="muted small">Then come back and tap Done, so a link you copy from here doesn't carry your code.</p>
      <button type="button" className="secondary sm" onClick={() => show(false)}>
        Done
      </button>
    </div>
  );
}
