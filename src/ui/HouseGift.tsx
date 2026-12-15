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

/** A small brass key: a three-lobed bow, a collar, the shank and two bits, with a glint that crosses it now and then. */
function BrassKey() {
  return (
    <svg viewBox="0 0 40 96" aria-hidden="true">
      <defs>
        <linearGradient id="gift-brass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f1dfae" />
          <stop offset="0.45" stopColor="#c9a65f" />
          <stop offset="1" stopColor="#8a6a32" />
        </linearGradient>
      </defs>
      <path d="M20 0 L20 9" stroke="#2b2418" strokeWidth="0.9" />
      <circle cx="20" cy="10" r="1.6" fill="#2b2418" />
      <g fill="url(#gift-brass)" stroke="#3b2c12" strokeWidth="0.9" strokeLinejoin="round">
        <path d="M20 13 C14 13 11 17 13 21 C8 21 7 28 12 30 C11 35 16 38 20 35 C24 38 29 35 28 30 C33 28 32 21 27 21 C29 17 26 13 20 13 Z" />
        <rect x="16.5" y="35" width="7" height="4" rx="1" />
        <rect x="18.3" y="39" width="3.4" height="46" rx="1" />
        <path d="M21.7 74 H29 V79 H26 V82 H21.7 Z" />
        <path d="M21.7 85 H27 V90 H21.7 Z" />
      </g>
      <circle cx="20" cy="25" r="3.2" fill="none" stroke="#3b2c12" strokeWidth="0.9" />
      <path d="M17 19 Q20 17 23 19" fill="none" stroke="#fff6dc" strokeWidth="0.8" opacity="0.7" />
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
