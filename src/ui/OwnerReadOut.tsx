// The owner's read-out (daily totals, crash reports, notes, sign-ups, fit reports) as a dated file, from Your account's
// Owner view. The read-out's key is never typed into a browser (coding rule 8): the server takes the owner's own
// sign-in token instead, checked against Supabase and OWNER_EMAILS (netlify/functions/report.mts).
import { useState } from 'react';
import { cloud } from '../cloud/api';

export function OwnerReadOut() {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const download = async () => {
    setState('busy');
    try {
      const token = await (await cloud()).token();
      if (!token) throw new Error('signed out');
      // The token goes in a header, never in the address.
      const res = await fetch('/.netlify/functions/report?days=90&download=1', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`read-out ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `maison-trace-read-out-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setState('idle');
    } catch {
      setState('failed');
    }
  };
  return (
    <p className="small">
      <button type="button" className="secondary sm" onClick={download} disabled={state === 'busy'} data-testid="owner-read-out">
        {state === 'busy' ? 'Getting the read-out…' : 'Download the read-out'}
      </button>{' '}
      {state === 'failed' && <span className="muted">Couldn't get it just now. Try again in a moment.</span>}
    </p>
  );
}
