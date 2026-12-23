// Who counts as the owner, for the owner view (Cat, Dec 5 2026: "is it possible for just me to have unhidden access to
// everything?"). The addresses live only in Netlify (OWNER_EMAILS, comma separated), never in this public repo, and the
// email is the one Supabase has confirmed for the signed-in token, never one the request names.

/** True only when `email` is on the comma-separated `list`. No list, or an empty one, means nobody is (fails closed). */
export function isOwnerEmail(email: string | null | undefined, list: string | undefined): boolean {
  const clean = (s: string) => s.trim().toLowerCase();
  if (!email || !list) return false;
  const owners = list.split(',').map(clean).filter(Boolean);
  return owners.includes(clean(email));
}

/**
 * Whether a sign-in token belongs to the owner: its email asked of Supabase itself and confirmed there, then held to
 * `owners`. Anything that can't be checked is a no (fails closed). For the owner's read-out button (security pass,
 * Dec 23), so the read-out's own key never has to be typed into a browser.
 */
export async function tokenIsOwner(token: string | null | undefined, url: string | undefined, key: string | undefined, owners: string | undefined, fetcher: typeof fetch = fetch): Promise<boolean> {
  if (!token || !url || !key || !owners) return false;
  try {
    const who = await fetcher(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
    if (!who.ok) return false;
    const { email, email_confirmed_at } = (await who.json()) as { email?: string; email_confirmed_at?: string | null };
    return !!email_confirmed_at && isOwnerEmail(email, owners);
  } catch {
    return false;
  }
}
