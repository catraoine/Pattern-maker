// GET with the signed-in person's token: whether they are the owner, who sees every hidden collection (src/ownerView.ts).
// The email comes from Supabase, never from the request, and must be one its owner has confirmed. Owner addresses are
// OWNER_EMAILS in Netlify (Site configuration > Environment variables). Anything that can't be checked answers "not the
// owner" (fails closed), so a fault never opens the hidden collections to anyone.
import { createHash } from 'node:crypto';
import { blobCounts } from '../../src/server/blobCounts';
import { isOwnerEmail } from '../../src/server/owner';
import { takeAllowance } from '../../src/photo/limit';

// Provided by the Netlify runtime.
declare const Netlify: { env: { get(name: string): string | undefined } };

// Asked once per app visit; the cap only stops a script hammering Supabase through us.
const CAPS = { visitor: 60, all: 5_000 };

export default async (req: Request, context: { ip?: string }) => {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const url = Netlify.env.get('SUPABASE_URL') ?? Netlify.env.get('VITE_SUPABASE_URL');
  const key = Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Netlify.env.get('VITE_SUPABASE_ANON_KEY');
  const owners = Netlify.env.get('OWNER_EMAILS');
  if (!url || !key || !owners) return Response.json({ ok: false, owner: false, error: 'not_set_up' }, { status: 503 });
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ ok: false, owner: false, error: 'signed_out' }, { status: 401 });

  try {
    const ip = createHash('sha256').update(context.ip ?? 'unknown').digest('hex').slice(0, 24);
    const allowance = await takeAllowance(blobCounts('owner-limits'), ip, new Date(), CAPS);
    if (allowance !== 'ok') return Response.json({ ok: false, owner: false, error: allowance }, { status: allowance === 'busy' ? 503 : 429 });

    // Who the token belongs to, asked of Supabase itself. Only an email Supabase has checked counts, so nobody can sign
    // up under the owner's address without its inbox.
    const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
    // Only Supabase refusing the token is a clear no (401). An outage or its own limit is a fault the app waits out, so a
    // passing fault never switches the owner view off mid-visit (502: the app treats it as "couldn't check").
    if (who.status === 401 || who.status === 403) return Response.json({ ok: false, owner: false, error: 'signed_out' }, { status: 401 });
    if (!who.ok) return Response.json({ ok: false, owner: false, error: 'failed' }, { status: 502 });
    const { email, email_confirmed_at } = (await who.json()) as { email?: string; email_confirmed_at?: string | null };
    if (!email || !email_confirmed_at) return Response.json({ ok: true, owner: false });
    return Response.json({ ok: true, owner: isOwnerEmail(email, owners) });
  } catch (e) {
    console.error('owner check failed', e);
    return Response.json({ ok: false, owner: false, error: 'failed' }, { status: 502 });
  }
};
