import { useState } from 'react';
import { OWNER } from '../legal';
import type { Unit } from '../measurements';

type ScanError = 'not_tester' | 'not_configured' | 'limit_reached' | 'busy' | 'failed';

// Each reason gets its own words, so a tester (or Cat) can tell a stale code from a scan that isn't switched on.
const SCAN_MESSAGE: Record<ScanError, string> = {
  not_tester: "Your tester code isn't recognised any more. Tap Remove the code, then open your tester link again.",
  not_configured: `The body scan isn't switched on yet. Email ${OWNER.email} and we'll sort it out.`,
  limit_reached: "That's all the scans for today. Try again tomorrow.",
  busy: `The body scan is full for now. Email ${OWNER.email} and we'll sort it out.`,
  failed: "The scan couldn't start just now. Check you're online and try again.",
};

// Opened from the home screen, the app's links open in a small built-in browser that may not run the camera, which
// fits the testers who saw a blank scanner (Dec 4-6). There the scanner's address is copied for Safari instead.
const fromHomeScreen = () =>
  typeof window !== 'undefined' && (!!window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/**
 * Your account > Tester, for the testers who asked to try a body scan (Cat, Nov 14). Our server gets a pass for
 * one scan; the scan itself runs on Bodygram's site in a new tab, so the photos go to Bodygram and never to us. The
 * pass is fetched first and then shown as a plain link, because phones block a new tab that opens after a wait.
 */
export function BodyScan({ code, unit }: { code: string; unit: Unit }) {
  const [url, setUrl] = useState<string>();
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch('/.netlify/functions/body-scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unit, code }) });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (data.ok && data.url) setUrl(data.url);
      else setMsg(SCAN_MESSAGE[data.error && data.error in SCAN_MESSAGE ? (data.error as ScanError) : 'failed']);
    } catch {
      setMsg(SCAN_MESSAGE.failed);
    }
    setBusy(false);
  };

  return (
    <div className="stack body-scan">
      <p className="small">
        <b>Body scan.</b> Only if you said yes to trying it. It takes about 5 minutes on your phone, with a helper or the phone propped up. Your photos go to Bodygram, the scan company, and never come to us.
      </p>
      {url ? (
        <>
          {/* Two testers got stuck at the outline (Dec 2-3): the scan only starts once the whole body fills it, which
              Bodygram's page doesn't say in words. So the how-to sits right above the link. */}
          <ul className="muted small scan-tips">
            <li>Use Safari or Chrome, and allow the camera when asked.</li>
            <li>Stand the phone upright at hip height, not tilted.</li>
            <li>Step closer or further back until your head and feet touch the top and bottom of the outline. The scan starts by itself.</li>
            <li>
              Bodygram's{' '}
              <a className="link" href="https://youtu.be/sbVALm25xJI" target="_blank" rel="noopener noreferrer">
                2-minute guide
              </a>{' '}
              shows how.
            </li>
          </ul>
          {fromHomeScreen() ? (
            <>
              <p className="small">
                You opened Maison Tracé from your home screen, where the camera may not start. Copy the scanner's link, then open Safari or Chrome and paste it into the address bar.
              </p>
              <button
                type="button"
                className="secondary sm"
                onClick={() => {
                  // No clipboard (or it's refused): the link is shown instead, to copy by hand.
                  if (!navigator.clipboard) return setCopied('failed');
                  navigator.clipboard.writeText(url).then(
                    () => setCopied('yes'),
                    () => setCopied('failed'),
                  );
                }}
              >
                {copied === 'yes' ? 'Link copied' : 'Copy the scanner link'}
              </button>
              {copied === 'failed' && <input className="small" readOnly value={url} aria-label="Scanner link" onFocus={(e) => e.currentTarget.select()} />}
            </>
          ) : (
            <a className="link" href={url} target="_blank" rel="noopener noreferrer">
              Open the scanner ›
            </a>
          )}
          <p className="muted small">
            When it's done, screenshot your measurements and email just the numbers to {OWNER.email}.
          </p>
        </>
      ) : (
        <button type="button" className="secondary sm" disabled={busy} onClick={start}>
          {busy ? 'Getting your scan ready…' : 'Start a body scan'}
        </button>
      )}
      {msg && (
        <p className="msg small" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
