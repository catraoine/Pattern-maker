// Maison Tracé's own accounts, as small ink line drawings at the foot of the waitlist, so anyone checking the
// company (a grant panel, press) can find them from the front door (Cat, Dec 11: "Put all my socials as on the waitlist
// page because grant people need to see"). The business accounts only, never Cat's own.
import type { ReactNode } from 'react';

interface Account {
  name: string;
  href: string;
  /** The mark drawn as lines on a 24 box, like the rest of the wall's ink drawings. */
  icon: ReactNode;
}

const ACCOUNTS: Account[] = [
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/maisontrace.co/',
    icon: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
      </>
    ),
  },
  {
    name: 'TikTok',
    href: 'https://www.tiktok.com/@maisontrace.co',
    icon: <path d="M13.5 3.5v11.2a3.3 3.3 0 1 1-3.3-3.3M13.5 3.5c.4 2.6 2.3 4.4 5 4.6" />,
  },
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@maisontraceco',
    icon: (
      <>
        <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
        <path d="M10 9.2v5.6l4.8-2.8z" />
      </>
    ),
  },
  {
    name: 'Pinterest',
    href: 'https://www.pinterest.com/maisontraceco/',
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M11.2 9.5c1.9-1.2 4.3-.2 4.1 2-.2 2.1-2.3 3.2-3.6 2.2M12 11.5l-2.2 9" />
      </>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/maisontrace',
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M13.2 20.5v-8.3c0-1.6.6-2.6 2.6-2.6M10.6 13.2h4.8" />
      </>
    ),
  },
  {
    name: 'Threads',
    href: 'https://www.threads.net/@maisontrace.co',
    icon: <path d="M15.6 11.4c-.4-2.2-2-3.2-3.8-3.2-2.2 0-3.6 1.5-3.6 1.5M15.6 11.4c-3.9-.6-6.3.6-6.1 2.4.2 1.7 2.9 2 4.3.9 1.1-.9 1.6-2.4 1.8-3.3m0 0c2.6.8 3.6 3.2 2.4 5.3-1.4 2.4-4 3.3-6.3 3.3-4.4 0-7.2-3.2-7.2-8s2.8-8 7.4-8c3.6 0 6 1.9 7 5" />,
  },
];

/** A row of small linked marks, each opening the account in a new tab. */
export function SocialLinks() {
  return (
    <span className="social-links">
      {ACCOUNTS.map((a) => (
        <a key={a.name} href={a.href} target="_blank" rel="noopener noreferrer" aria-label={`Maison Tracé on ${a.name}`} title={a.name}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            {a.icon}
          </svg>
        </a>
      ))}
    </span>
  );
}
