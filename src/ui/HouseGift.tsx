import { useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { Account } from '../account';
import { GIFT_DAYS, keyShows, readGift, saveGift, seasonOf, spotOf, tasteFor, type GiftSpot, type GiftTaste } from '../houseGift';
import { ownerViewOn } from '../ownerView';

// The hidden gift (Cat's picks, Dec 15; the rules are in src/houseGift.ts): a small brass key hangs high on the wall by a
// lamp and catches the light now and then. A tap turns it in the air and a gift box appears below; the box opens "A gift
// for you". Owner view only until paid plans start (Cat's 8A): before then nothing is locked, so there is nothing to give.

type Box = [number, number, number, number];
const at = ([l, t, w, h]: Box): CSSProperties => ({ left: `${l * 100}%`, top: `${t * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });

const WORDS: Record<GiftTaste, { lead: string; more: string; go: string }> = {
  premium: {
    lead: `Every garment is yours to try for ${GIFT_DAYS} days.`,
    more: 'Style any of them and see it all round on your body. Print one to keep; the rest stay with Premium.',
    go: 'Open my gift',
  },
  maker: {
    lead: `The Maker tools are yours for ${GIFT_DAYS} days.`,
    more: 'A client book for each person you sew for, and graded size runs, to see how they fit the way you sew.',
    go: 'Open my gift',
  },
};

export function HouseGift({ spot, account, keyAt, boxAt }: { spot: GiftSpot; account: Account; keyAt: Box; boxAt: Box }) {
  const [now] = useState(() => new Date());
  const [stage, setStage] = useState<'key' | 'turning' | 'box' | 'card' | 'gone'>('key');
  const box = useRef<HTMLButtonElement>(null);
  const taste = tasteFor(account);
  if (!ownerViewOn || !taste || spotOf(seasonOf(now)) !== spot || !keyShows(account, readGift(), now) || stage === 'gone') return null;
  return (
    <div className="house-gift">
      {(stage === 'key' || stage === 'turning') && (
        <button
          type="button"
          className={stage === 'turning' ? 'gift-key turning' : 'gift-key'}
          style={at(keyAt)}
          aria-label="A little brass key"
          data-lc-name="gift key"
          data-lc-depth="1.5"
          data-lc-on="wall"
          onClick={(e) => {
            e.stopPropagation();
            if (stage !== 'key') return;
            setStage('turning');
            setTimeout(() => setStage('box'), 900);
          }}
        >
          <BrassKey />
        </button>
      )}
      {(stage === 'box' || stage === 'card') && (
        <button
          ref={box}
          type="button"
          className="gift-box"
          style={at(boxAt)}
          aria-label="A gift box"
          data-lc-name="gift box"
          data-lc-depth="2"
          data-lc-on="floor"
          onClick={(e) => {
            e.stopPropagation();
            setStage('card');
          }}
        >
          <GiftBox />
        </button>
      )}
      {stage === 'card' && (
        <GiftCard
          taste={taste}
          from={box.current}
          onOpen={() => {
            saveGift({ season: seasonOf(now), taste, opened: Date.now() });
            setStage('gone');
          }}
          onLater={() => setStage('box')}
        />
      )}
    </div>
  );
}

function GiftCard({ taste, from, onOpen, onLater }: { taste: GiftTaste; from: HTMLElement | null; onOpen: () => void; onLater: () => void }) {
  const w = WORDS[taste];
  // The card grows out of the box, as the plaque's card grows out of the plaque.
  const [origin] = useState(() => {
    if (!from) return undefined;
    const r = from.getBoundingClientRect();
    return { '--from-x': `${r.left + r.width / 2 - window.innerWidth / 2}px`, '--from-y': `${r.top + r.height / 2 - window.innerHeight / 2}px` } as CSSProperties;
  });
  return createPortal(
    <div className="room-note gift-note" onClick={(e) => e.stopPropagation()}>
      <div className="room-note-card gift-card from-wall" style={origin} role="dialog" aria-modal="true" aria-labelledby="gift-title">
        <GiftBox />
        <h2 id="gift-title">A gift for you</h2>
        <p className="gift-lead">{w.lead}</p>
        <p className="gift-more">{w.more}</p>
        <button type="button" className="gift-go" autoFocus onClick={onOpen}>
          {w.go}
        </button>
        <button type="button" className="gift-later" onClick={onLater}>
          Not now
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** An old brass key on a big round key ring, the ring hooked over a nail in the wall (Cat's third key, Dec 15: the
 *  ring reads as "keys" at a glance). Drawn back to front: nail, the key's ornate bow, then the ring threaded through it. */
function BrassKey() {
  return (
    <svg viewBox="0 0 40 100" aria-hidden="true">
      <defs>
        <linearGradient id="gift-brass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f3e2b2" />
          <stop offset="0.45" stopColor="#c9a65f" />
          <stop offset="1" stopColor="#86662f" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="7" r="1.7" fill="#2b2418" />
      <g fill="url(#gift-brass)" stroke="#3b2c12" strokeWidth="0.8" strokeLinejoin="round">
        <path fillRule="evenodd" d="M20 23.5 C16.6 23.5 15.6 26.4 16.6 28 C13.4 28.2 12.4 32.6 15.2 34.2 C14.6 37.6 18 39.4 20 37.6 C22 39.4 25.4 37.6 24.8 34.2 C27.6 32.6 26.6 28.2 23.4 28 C24.4 26.4 23.4 23.5 20 23.5 Z M20 27.4 A3.2 3.2 0 1 0 20.01 27.4 Z" />
        <rect x="16.8" y="38.4" width="6.4" height="2.2" rx="0.9" />
        <rect x="17.6" y="41.4" width="4.8" height="1.8" rx="0.8" />
        <rect x="18.4" y="43.2" width="3.2" height="43" rx="1.2" />
        <path d="M21.6 72 H28.6 V76.5 H25.6 V79.5 H28.6 V84 H21.6 Z" />
        <circle cx="20" cy="87" r="1.9" />
      </g>
      <circle cx="20" cy="18" r="11" fill="none" stroke="#3b2c12" strokeWidth="3.6" />
      <circle cx="20" cy="18" r="11" fill="none" stroke="url(#gift-brass)" strokeWidth="2.2" />
      <path d="M12.5 11.5 A11 11 0 0 1 17 7.4" fill="none" stroke="#fff6dc" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
      <path d="M18.9 45 V84" stroke="#fff6dc" strokeWidth="0.6" opacity="0.55" />
    </svg>
  );
}

/** The gift box: cream box, champagne ribbon and bow, in the house's ink. */
function GiftBox() {
  return (
    // Sits on the bottom edge of its box, with a soft shadow where it meets the floor, so it rests on something real.
    <svg className="gift-box-art" viewBox="0 0 40 38" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <ellipse cx="20" cy="36" rx="17" ry="1.8" fill="rgba(0,0,0,0.35)" />
      <rect x="6" y="16" width="28" height="20" fill="#efe6d2" stroke="#1a1714" strokeWidth="1.1" />
      <rect x="4" y="11" width="32" height="6" fill="#efe6d2" stroke="#1a1714" strokeWidth="1.1" />
      <rect x="18" y="11" width="4" height="25" fill="#cfb98e" stroke="#1a1714" strokeWidth="0.7" />
      <path d="M20 11 C13 3 8 7 12 10 C14 11 18 11 20 11 C22 11 26 11 28 10 C32 7 27 3 20 11Z" fill="#cfb98e" stroke="#1a1714" strokeWidth="0.8" />
      <path d="M20 11 l-4 6 M20 11 l4 6" stroke="#1a1714" strokeWidth="0.8" fill="none" />
    </svg>
  );
}
