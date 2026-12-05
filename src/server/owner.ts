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
