// Whether the signed-in person is the owner (src/ownerView.ts), asked of the server on every visit. Only a clear answer
// changes this device: a yes turns the owner view on, a no or signing out turns it off. A check that can't be made
// (offline, busy) changes nothing, so a passing fault never hides the owner's work mid-visit, and a device the server has
// never said yes to stays shut. When the answer differs from how the app loaded, the page reloads once so every garment
// list matches it, but only once the account's sync has settled, so a reload never cuts a save off partway.
import { useEffect, useState } from 'react';
import { rememberOwnerView } from '../ownerView';
import { cloud, type CloudUser } from './api';
import { keepSignin } from './flag';
import type { CloudStatus } from './useCloud';

/** The server's answer for whoever is signed in: undefined while it's asked, 'failed' when it couldn't be checked. */
export type OwnerAnswer = boolean | 'failed' | undefined;

/** The answer, and a way to ask again after a check that failed (the waitlist's owner sign-in offers it). */
export function useOwner(user: CloudUser | null | undefined, status: CloudStatus, reload: () => void = () => location.reload()): [OwnerAnswer, () => void] {
  const [answer, setAnswer] = useState<{ email: string; owner: boolean | 'failed' }>();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!user) return;
    let live = true;
    cloud()
      .then((api) => api.owner())
      .then((owner) => live && setAnswer({ email: user.email, owner }))
      // Not a no: the owner view stays as it was for this visit, and the next visit asks again.
      .catch(() => live && setAnswer({ email: user.email, owner: 'failed' }));
    return () => {
      live = false;
    };
  }, [user?.email, tries]); // eslint-disable-line react-hooks/exhaustive-deps -- asked again only when a different person signs in, or on Try again

  const signedOut = status === 'out' || status === 'off';
  const settled = status !== 'checking' && status !== 'syncing' && status !== 'ask';
  const now: OwnerAnswer = signedOut ? false : user && answer?.email === user.email ? answer.owner : undefined;
  useEffect(() => {
    if (typeof now !== 'boolean' || !settled) return;
    if (now) keepSignin();
    if (rememberOwnerView(now)) reload();
  }, [now, settled]); // eslint-disable-line react-hooks/exhaustive-deps -- reload is fixed for the visit
  return [now, () => setTries((n) => n + 1)];
}
