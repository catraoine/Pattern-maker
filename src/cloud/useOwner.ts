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

export function useOwner(user: CloudUser | null | undefined, status: CloudStatus, reload: () => void = () => location.reload()) {
  // The server's answer for the person signed in now; undefined until it comes, or when it couldn't be checked.
  const [answer, setAnswer] = useState<{ email: string; owner: boolean }>();
  useEffect(() => {
    if (!user) return;
    let live = true;
    cloud()
      .then((api) => api.owner())
      .then((owner) => live && setAnswer({ email: user.email, owner }))
      .catch(() => {
        // Not a no: the owner view stays as it was for this visit, and the next visit asks again.
      });
    return () => {
      live = false;
    };
  }, [user?.email]); // eslint-disable-line react-hooks/exhaustive-deps -- asked again only when a different person signs in

  const signedOut = status === 'out' || status === 'off';
  const settled = status !== 'checking' && status !== 'syncing' && status !== 'ask';
  const owner = signedOut ? false : user && answer?.email === user.email ? answer.owner : undefined;
  useEffect(() => {
    if (owner === undefined || !settled) return;
    if (owner) keepSignin();
    if (rememberOwnerView(owner)) reload();
  }, [owner, settled]); // eslint-disable-line react-hooks/exhaustive-deps -- reload is fixed for the visit
}
