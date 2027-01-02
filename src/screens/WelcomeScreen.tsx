import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ShareLink } from '../ui/ShareLink';
import { SocialLinks } from '../ui/SocialLinks';
import { OWNER } from '../legal';
import { ContourForm, type FormStart } from '../ui/ContourForm';
import type { FormKind } from '../measurements';
import { TOUR_LABEL, TourPlayer } from '../ui/TourPlayer';
import { Title } from '../ui/Title';
import { filmTape } from '../ui/filmTape';
import { WaitlistForm, type FoundingSignIn } from '../ui/Waitlist';
import { FOUNDING_LINE } from '../founding';
import { myRef } from '../report/report';
import { signinSent } from '../cloud/sent';
import { onPhone } from '../ui/device';

interface Props {
  onFinish: () => void;
  /** How the dress form starts: it waits for the loading screen, which may hand it over already outlined. */
  formStart?: FormStart;
  /** The form the person's patterns are drafted on, so the welcome shows the same body as measuring. */
  form?: FormKind;
  /** Opens the Terms of Use or the Privacy Policy. */
  onLegal: (page: 'terms' | 'privacy') => void;
  /** Someone coming back with their measurements taken: the garment they were on, and the ways back in. */
  resume?: { garment: string; onResume: () => void };
  /** Coming back to a piece: no loading screen played, so the form is simply there, with no hand-over to slide in from. */
  straightIn?: boolean;
  /** Until launch, someone without a tester link gets the waitlist where Begin was (Cat's W1, 2026-10-21). */
  waitlist?: { onCode: (code: string) => void; /** From Mar 16, a way in for founding members (src/founding.ts). */ founding?: FoundingSignIn; checking?: boolean; linkMessage?: string; onRetry?: () => void };
  /** In the home-screen app with nothing here yet: bring work across from Safari with a pasted "Send to another
   *  device" link, since the home-screen app keeps its own storage (journey review, Nov 10). False when the link
   *  isn't one. */
  onBringLink?: (link: string) => Promise<boolean>;
  /** A fit tester with nothing here yet: on a computer they are pointed to the work on their phone rather than starting
   *  again (testers, Nov 18: the emails say print from a computer, and the tester link opened an empty app there). */
  tester?: boolean;
}

// The welcome has one button (Cat, 2026-10-17): Begin, and nothing else under it: the line to look around on the example body first moved to What are you sewing? and the waist page (Cat, Dec 5: keep this one clean). The tour plays from the dress form, a close crop of the
// form with no head (Cat went back to this from C1 Light Pass, 2026-10-20). Trying an example is the quiet Skip
// link on the measuring pages.
// The name is asked only when measuring someone else, on the first measuring page.
// Coming back with measurements already taken, the button carries on with the garment you were on, straight
// to its style screen, with a quiet way to your saved patterns or something new under it.
/** How long Begin's tape takes to unroll across the form while the welcome fades. The first measuring page then fades
 *  up under it as it rises to its place, so there's no moment of the tape alone on black (Cat, 2026-10-22). */
const LEAVE_MS = 1750;
/** On a computer, when the form starts sliding from the middle of the window to its place (as the loading screen
 *  fades, so its lines drop as it goes), how long the slide takes, and when the play button comes in, last of all
 *  (Cat, 2026-10-21; quicker, Cat's 3A, Dec 29). */
const SLIDE_AT = 100;
const SLIDE_MS = 800;
const PLAY_AT = SLIDE_AT + SLIDE_MS + 500;
const MARKS = Array.from({ length: 30 }, (_, i) => i + 1);
/** As many as the first measuring page's tape, which takes over from it where it stops. */
const WIDE_MARKS = Array.from({ length: 100 }, (_, i) => i + 1);
/** On a phone the waitlist opens on the form at Begin's full size, then, once its lines are drawn, the waitlist slides
 *  up over its lower half, the way the measuring pages crop it (Cat's O2 Curtain Up, 2026-10-25). When it starts after
 *  the form begins, and how long it takes: as the form lands, not after a wait, so Join can be tapped about 4s in (house
 *  cold read, Dec 28: nothing to tap for 7s; Cat's 3A, Dec 29). Handed over drawn it has landed; drawn fresh, its outline
 *  takes 2.3s to come down (ContourForm). */
const CURTAIN_AT = { drawn: 300, fresh: 2300 };
const CURTAIN_MS = 1000;
/** The line under Drafted to you on the app's welcome (Cat, Dec 11). */
const WELCOME_LINE = 'Design your piece. Print a pattern drafted to you.';

/** What the waitlist page says to a stranger (Cat, Jan 1), each step true of the app: the measuring pages, the four ways
 *  in (the garments, the collection, a photo), and Print with Sew it. */
const WAITLIST_TITLE = 'Made-to-measure sewing patterns';
const WAITLIST_PICS: [string, string][] = [
  ['/waitlist/measure.webp', 'A tape measure round the waist of a dress form, on the first measuring page'],
  ['/waitlist/front.webp', 'A pink shift dress drawn on the example body'],
  ['/waitlist/pattern.webp', 'The shift dress as its front and back pattern pieces'],
];
const WAITLIST_STEPS = ['Take your measurements once.', 'Design a dress, top, skirt or trousers, or start from a photo.', 'Print your pattern at home and sew it step by step.'];
/** When the welcome puts the form beside the words, as in styles/13-wide-and-tape.css: a wide window, not an upright
 *  iPad Pro, which gets the phone's picture with the words under it (the iPad check, 2026-10-30). */
const SIDE_BY_SIDE = '(min-width: 960px) and (min-aspect-ratio: 1/1)';

const standalone = typeof window !== 'undefined' && !!window.matchMedia?.('(display-mode: standalone)').matches;

/** The steps to move work across, by where it is: in the browser on the same phone, or on the tester's phone. */
const BRING = {
  browser: {
    ask: 'Started in your browser? Bring your work here',
    lead: 'The app on your home screen keeps its own copy of your work. To move what you started in your browser:',
    steps: ['Open Maison Tracé in your browser.', 'Tap the person icon at the top, then Your data.', 'Tap Send to another device, then Copy.', 'Come back here and paste the link below.'],
    wrong: "That isn't a Send to another device link. Copy it again in your browser.",
    field: 'Link you copied',
  },
  phone: {
    ask: 'Already measured on your phone? Bring your work here',
    lead: 'Your measurements stay on the phone you took them on. To print from this computer:',
    steps: [
      'On your phone, open your tester link and tap Print.',
      'Under Other ways, tap Print from my computer. (Not there? Tap the person icon, then Your data, then Send to another device.)',
      'Send the link to yourself, by email or message.',
      'Open it on this computer, or paste it below.',
    ],
    wrong: "That isn't the link from Print from my computer. Send it again from your phone.",
    field: 'Link you sent yourself',
  },
};

/** Bringing work kept on another copy of the app, in a sheet over the page: opened in place, it squashed the form to half
 *  its size and named only Safari in one long sentence (Cat, Nov 15).
 *  `browser`: "Started in your browser?", on the app added to the home screen only, which keeps its own copy of
 *  everything, apart from the browser's (an iPhone does this whatever the browser).
 *  `phone`: "Already measured on your phone?", for a tester on a computer with nothing here yet. */
function BringWork({ onBring, from = 'browser' }: { onBring: (link: string) => Promise<boolean>; from?: keyof typeof BRING }) {
  const say = BRING[from];
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <>
      <p className="resume-more bring-door">
        <button type="button" className="link quiet" onClick={() => setOpen(true)}>
          {say.ask}
        </button>
      </p>
      {open && (
        <div className="form-leave bring-sheet" role="dialog" aria-modal="true" aria-labelledby="bring-title">
          <form
            className="form-leave-box"
            onSubmit={async (e) => {
              e.preventDefault();
              setWrong(!(await onBring(link)));
            }}
          >
            <h2 id="bring-title">Bring your work here</h2>
            <p>{say.lead}</p>
            <ol className="bring-steps">
              {say.steps.map((st) => (
                <li key={st}>{st}</li>
              ))}
            </ol>
            <label className="field">
              <span>{say.field}</span>
              <input type="text" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} autoComplete="off" />
            </label>
            {wrong && (
              <p className="msg small" role="status">
                {say.wrong}
              </p>
            )}
            <button type="submit" className="primary done" disabled={!link.trim()}>
              Bring it here
            </button>
            <button type="button" className="secondary" onClick={() => setOpen(false)}>
              Not now
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export function WelcomeScreen({ onFinish, formStart, form, onLegal, resume, straightIn = false, waitlist, onBringLink, tester }: Props) {
  const [touring, setTouring] = useState(false);
  // Back from the newsletter's confirm email (Kit sends people to /?joined): straight to "You're on the list".
  const [joinedNow, setJoined] = useState(() => new URLSearchParams(window.location.search).has('joined'));
  // And back on a device that joined before (Dec 7 dress rehearsal, Nov 22): a reload used to show the empty form
  // again, as if they had never joined, and their link to bring friends was gone for good. One line under it leads
  // to the join page, for a tester code, another email, or (from Mar 16) the founding sign-in.
  const [returning, setReturning] = useState(() => !!myRef());
  // Not while a tester link is being checked or has just failed, and not part way through the founding sign-in:
  // those are said and finished on the join page.
  const [signingIn] = useState(() => !!signinSent());
  const busy = !!waitlist && (!!waitlist.checking || !!waitlist.linkMessage || (!!waitlist.founding && (signingIn || !!waitlist.founding.cloud.user)));
  const back = returning && !joinedNow && !busy;
  const joined = joinedNow || back;
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('joined')) return;
    url.searchParams.delete('joined');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }, []);
  // Begin's tape comes in from off the top right and pulls across the top of the window to where the first page's tape
  // sits (Cat, 2026-10-26 on a computer; 2026-10-27 on a phone too, with the tip at the form's corner gone).
  const [leaving, setLeaving] = useState<false | 'phone' | 'computer'>(false);
  // A computer already opens the waitlist on the full-size form, beside the words, so the curtain is for phones.
  const [curtain, setCurtain] = useState<'down' | 'up' | 'off'>(() =>
    waitlist && !matchMedia(SIDE_BY_SIDE).matches && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'down' : 'off',
  );
  const done = useRef(onFinish);
  done.current = onFinish;
  // The form grows into the room Begin leaves; the measuring pages draw it at this same height, so it stays put.
  const hero = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = hero.current;
    if (!el) return;
    // The canvas's height, not the hero's: on a phone the form is drawn larger than the hero and cropped (see fullForm).
    const keep = () => {
      const h = el.querySelector('canvas')?.clientHeight || el.clientHeight;
      if (h) document.documentElement.style.setProperty('--welcome-hero-h', `${h}px`);
    };
    keep();
    const ro = new ResizeObserver(keep);
    ro.observe(el);
    // The canvas grows past the hero when the form is drawn large (fullForm), with the hero staying put.
    const c = el.querySelector('canvas');
    if (c) ro.observe(c);
    return () => ro.disconnect();
  }, []);

  // The dark panel behind the words starts just above the title (76-welcome-pair.css). The card draws it, so it stays
  // inside the page; the title's place in the card moves as the form above it grows or the curtain rises.
  const card = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = card.current;
    const title = el?.querySelector<HTMLElement>(':scope > h1');
    if (!el || !title) return;
    const place = () => {
      el.style.setProperty('--words-t', `${title.offsetTop}px`);
      // From the title's top to the foot of the last words, for the square round them on a computer.
      const last = el.lastElementChild as HTMLElement | null;
      if (last) el.style.setProperty('--words-h', `${last.offsetTop + last.offsetHeight - title.offsetTop}px`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    ro.observe(title);
    if (hero.current) ro.observe(hero.current);
    return () => ro.disconnect();
  }, []);

  // On a computer the loading screen's piece becomes the form in the middle of the window, then slides across to its
  // place beside the title while its lines drop; the words come in as it arrives, the play button last (Cat, 2026-10-21).
  useLayoutEffect(() => {
    const el = hero.current;
    if (formStart !== 'drawn' || straightIn || !el || !matchMedia(SIDE_BY_SIDE).matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const dx = window.innerWidth / 2 - (r.left + r.width / 2);
    if (Math.abs(dx) < 8) return;
    const timing = { duration: SLIDE_AT + SLIDE_MS, easing: 'linear', fill: 'backwards' as const };
    const at = SLIDE_AT / (SLIDE_AT + SLIDE_MS);
    const slide = el.animate(
      [
        { transform: `translateX(${dx}px)` },
        { transform: `translateX(${dx}px)`, offset: at, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
        { transform: 'none' },
      ],
      timing,
    );
    const words = [...(el.parentElement?.children ?? [])].filter((c) => c !== el) as HTMLElement[];
    // The words rise in solid: the card on a computer is the title's square, so a slow fade showed it see-through grey
    // for half a second with grey words on it (look review, Dec 23; Cat's 2B, Dec 24). Now it is all but whole from the
    // first frame and only its place moves.
    const fadeAt = at + (1 - at) * 0.7;
    // The waitlist's words too: they used to float up in their own slow CSS rise, see-through grey on the way in (Cat's
    // 3A, Dec 29, the quicker opening).
    const solid: Keyframe[] = [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 0, transform: 'translateY(18px)', offset: fadeAt }, { opacity: 1, offset: fadeAt + 0.06 }, { opacity: 1, transform: 'none' }];
    const fades = words.map((c) => c.animate(solid, { ...timing, duration: timing.duration + 300 }));
    const play = el.querySelector('.tour-play');
    const last = play?.animate([{ opacity: 0 }, { opacity: 0, offset: PLAY_AT / (PLAY_AT + 500) }, { opacity: 1 }], { duration: PLAY_AT + 500, fill: 'backwards' });
    return () => [slide, ...fades, last].forEach((a) => a?.cancel());
  // Not on the waitlist's props: those are a new object each time the app redraws, and the redraw as the loading screen
  // went restarted the slide partway, so the form jerked back towards the middle (Dec 29).
  }, [formStart, straightIn]);

  // The waitlist on a computer drawing its form fresh (the loading screen skipped): its words wait, solid, until the outline
  // has come down (2.3s, ContourForm), so the form is still seen first (Cat, Dec 9).
  useLayoutEffect(() => {
    const el = hero.current;
    if (!waitlist || formStart !== 'fresh' || !el || !matchMedia(SIDE_BY_SIDE).matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const words = [...(el.parentElement?.children ?? [])].filter((c) => c !== el) as HTMLElement[];
    const rise: Keyframe[] = [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 0, transform: 'translateY(18px)', offset: 0.85 }, { opacity: 1, offset: 0.9 }, { opacity: 1, transform: 'none' }];
    const fades = words.map((c) => c.animate(rise, { duration: 2700, easing: 'linear', fill: 'backwards' }));
    return () => fades.forEach((a) => a.cancel());
  // Whether this is the waitlist, not its props, which are a new object on every redraw (see the slide above).
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only whether there is a waitlist matters here
  }, [formStart, !!waitlist]);

  // On a phone, Begin (and Carry on) draw the form as large as the waitlist does: at the room the words above leave,
  // cropped from the bottom where the button and the fine print sit, so the form is the same size whichever page
  // opens (Cat, Nov 29: "stay consistent with the larger size"; it had fitted the whole form above Begin, about a
  // third smaller). Measured before the first paint with the button and fine print out of the way, as the waitlist's
  // curtain is.
  const [fullForm, setFullForm] = useState<number>();
  useLayoutEffect(() => {
    if (waitlist) return;
    const el = hero.current;
    const page = el?.closest('.welcome');
    if (!el || !page) return;
    const measure = () => {
      if (matchMedia(SIDE_BY_SIDE).matches) return setFullForm(undefined);
      const now = el.clientHeight;
      page.classList.add('form-room');
      const room = el.clientHeight;
      page.classList.remove('form-room');
      setFullForm(room > now ? room : undefined);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [waitlist]);

  // Down, the waitlist is out of the way and the form takes Begin's room. Up, the form's canvas keeps that full height
  // and the hero shrinks over it, cropping the form from the bottom while the waitlist rises into the room.
  const curtainFrom = useRef(0);
  // Shown at once when the waitlist opens without the loading screen (a reload into it): nothing may move once shown.
  const waitlistNow = useRef(!!waitlist && formStart !== 'wait').current;
  // Strangers get the curtain too: the form opens at the welcome's full size, then the waitlist slides up over its
  // lower part (Cat, Dec 9: "the forms shouldn't start so tiny ... the waitlist stuff slides up to cover a bit"). Until
  // then, from Nov 10, the Join box was simply there and the form started cropped.
  useEffect(() => {
    if (curtain !== 'down' || formStart === 'wait') return;
    const t = window.setTimeout(() => {
      const el = hero.current;
      if (!el) return setCurtain('off');
      curtainFrom.current = el.clientHeight;
      el.style.setProperty('--curtain-h', `${el.clientHeight}px`);
      // The canvas keeps its own height as the frame shrinks over it: on a phone it reaches below the frame, for the stand.
      const c = el.querySelector('canvas');
      if (c) el.style.setProperty('--curtain-canvas-h', `${c.clientHeight}px`);
      setCurtain('up');
    }, CURTAIN_AT[formStart === 'drawn' ? 'drawn' : 'fresh']);
    return () => window.clearTimeout(t);
  }, [curtain, formStart]);
  // The form keeps the size it is first drawn at, the loading screen's paper too, while the frame shrinks round it and the
  // card rises over its lower half (Cat, Dec 28: "fade and shrink are weird"; Dec 29: "why is it so tiny").
  // Measured again while the words are still down if the page changes size (a font arriving, the phone turned); once
  // they are up a new size goes back to framing the form to its frame.
  useLayoutEffect(() => {
    const el = hero.current;
    const page = el?.closest('.welcome');
    if (!el || !page?.classList.contains('curtain-down')) return;
    el.dataset.seen = String(el.clientHeight);
    let wide = window.innerWidth;
    const onResize = () => {
      if (page.classList.contains('curtain-down')) el.dataset.seen = String(el.clientHeight);
      else if (window.innerWidth !== wide) delete el.dataset.seen;
      wide = window.innerWidth;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useLayoutEffect(() => {
    const el = hero.current;
    if (curtain !== 'up' || !el || !curtainFrom.current) return;
    const from = `${curtainFrom.current}px`;
    const to = `${el.clientHeight}px`;
    curtainFrom.current = 0;
    el.animate([{ flexGrow: 0, flexBasis: from }, { flexGrow: 0, flexBasis: to }], { duration: CURTAIN_MS, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' });
  }, [curtain]);

  const tape = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => {
      done.current();
    }, LEAVE_MS);
    return () => window.clearTimeout(t);
  }, [leaving]);

  const begin = () => {
    if (leaving) return;
    // The tape Begin pulls across is the How it works film's only (Cat, Nov 14): in the app Begin goes straight on.
    if (!filmTape() || matchMedia('(prefers-reduced-motion: reduce)').matches) onFinish();
    else setLeaving(matchMedia('(min-width: 960px)').matches ? 'computer' : 'phone');
  };

  const pulled = (
    <div ref={tape} className={`tape-band unrolling ${leaving}`} aria-hidden="true">
      <div className="tape-marks">
        {(leaving === 'computer' ? WIDE_MARKS : MARKS).map((n) => (
          <span key={n} />
        ))}
      </div>
    </div>
  );

  return (
    <div className={['welcome', formStart !== 'wait' && 'go', leaving && 'leaving', touring && 'pulling', waitlist && 'waitlist-page', waitlist && curtain !== 'off' && `curtain-${curtain}`, waitlistNow && 'waitlist-now', fullForm && 'full-form'].filter(Boolean).join(' ')}>
      <section ref={card} className={waitlist && joined ? 'card welcome-card joined' : 'card welcome-card'} aria-labelledby="wtitle">
        {leaving && pulled}
        <div className="welcome-hero" ref={hero} style={fullForm ? ({ '--full-form-h': `${fullForm}px` } as CSSProperties) : undefined}>
          {/* The waitlist draws the app's calico form on the wall too (Cat's D, Dec 9), no longer its plain gold lines. */}
          <ContourForm start={formStart} kind={form} />
          <button type="button" className="tour-play" onClick={() => setTouring(true)} aria-label={`Watch how it works, ${TOUR_LABEL}`}>
            {/* The label above the ring, off the waist lines and without the running time (Cat, 2026-10-25) */}
            <span className="tour-play-label">How it works</span>
            <span className="tour-play-ring" aria-hidden="true" />
          </button>
        </div>
        {waitlist && joined ? (
          <Title id="wtitle" big="You're on the list" label="We'll write when it opens" />
        ) : (
          // Coming back, the heading is just Welcome back: they know what the app does by now (Cat, Nov 30: "This can just
          // say welcome back don't need drafted to you anymore"). First visits keep the headline and its line.
          resume ? (
            <Title id="wtitle" big="Welcome back" />
          ) : waitlist ? (
            // Said plainly for strangers, what the app is and then what you do in it, in three steps (Cat, Jan 1: "It needs
            // to be spelling out more", "I'm just worried I can't market this"). A cold reader given "Drafted to you" took
            // "drafted" for trade talk; given these words they said back "sewing patterns sized to your own measurements".
            <Title id="wtitle" big={WAITLIST_TITLE} />
          ) : (
            // The app's welcome keeps its line: a tester reaching it already knows what the app does.
            <Title id="wtitle" big="Drafted to you" label={WELCOME_LINE} />
          )
        )}
        {waitlist ? (
          joined ? (
            <div className="stack waitlist">
              {/* The "one email when your invitation is ready" line came out (Cat, Nov 11 2026): just the share link. */}
              {/* What joining gets them, said once more now they are on the list (Cat, Nov 16 2026). */}
              <p className="waitlist-line">{FOUNDING_LINE}</p>
              <ShareLink />
              {/* Nothing else is open to someone on the waitlist yet, so one way to ask (Cat's A, Nov 17 2026). */}
              <p className="waitlist-tester">
                Questions? <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>
              </p>
              {back && (
                <p className="waitlist-tester">
                  Testing for us, or joining with another email?{' '}
                  <button type="button" className="inline-link" onClick={() => setReturning(false)}>
                    Open the join page
                  </button>
                </p>
              )}
            </div>
          ) : waitlist.checking ? (
            <div className="stack waitlist">
              <p className="waitlist-line" role="status">
                Checking your tester link…
              </p>
            </div>
          ) : (
            <WaitlistForm
              // Under the title, in the words' own column, so the card's edges are measured round it on a computer too.
              lead={
                <>
                  <ol className="waitlist-steps">
                    {WAITLIST_STEPS.map((step, i) => (
                      <li key={step}>
                        <span className="waitlist-step-n" aria-hidden="true">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  {/* The three steps as the app draws them (Cat's 2B, Jan 1: cold readers asked to see a real result):
                      the waist page, the Blush Shift on the example body, and its pattern pieces. Taken from the app;
                      taken again when those screens change. */}
                  <div className="waitlist-pics">
                    {WAITLIST_PICS.map(([src, alt], i) => (
                      <figure key={src}>
                        <img src={src} alt={alt} width={600} height={600} loading="lazy" decoding="async" />
                        <figcaption aria-hidden="true">{i + 1}</figcaption>
                      </figure>
                    ))}
                  </div>
                </>
              }
              onJoined={() => setJoined(true)}
              onCode={waitlist.onCode} linkMessage={waitlist.linkMessage} onRetry={waitlist.onRetry} founding={waitlist.founding} />
          )
        ) : resume ? (
          <div className="stack">
            {/* Just "Carry on" on the button (Cat, Dec 11); a screen reader still hears which piece it carries on with. */}
            <button type="button" className="primary resume-go" onClick={resume.onResume} aria-label={`Carry on with your ${resume.garment}`}>
              Carry on
            </button>
            {/* Saved patterns and Start something new came out from under it (Cat, Dec 11: "too light, just remove, those
                options are within the app"): both are in the garment drop-down on Measure and Style, and Saved
                patterns in Your account. */}
          </div>
        ) : (
          <div className="stack">
            <button type="button" className="primary" onClick={begin}>
              Begin
            </button>
            {onBringLink && standalone && <BringWork onBring={onBringLink} />}
            {/* A tester on a computer can start right here. The emails said to open the link on a phone, and the only line
                under Begin was about bringing work from one, so a tester who prints from a computer took it that they had
                to start on a phone (shift tester, Nov 29). */}
            {!standalone && tester && !onPhone() && <p className="resume-more muted small">You can measure and print on this computer, start to finish.</p>}
            {onBringLink && !standalone && tester && !onPhone() && <BringWork onBring={onBringLink} from="phone" />}
          </div>
        )}
        {/* The agreement shows once, hushed, on a first visit; coming back you've already agreed, and the links
            stay in Your account (Cat's L5 First Visit Only, 2026-10-20). */}
        {waitlist ? (
          <p className="fineprint">
            {/* The company's own accounts, for anyone checking it is real, such as a grant panel (Cat, Dec 11). */}
            <SocialLinks />
            {/* One word, where emails are collected, so people can see how theirs is used (Cat's A, Nov 6: "How it's
                made" left the waitlist; it stays in the app, from the photo screen and Your account) */}
            <button type="button" className="inline-link" onClick={() => onLegal('privacy')}>
              Privacy
            </button>
          </p>
        ) : !resume && (
          // One small line at the foot of the page (Cat's T2, Dec 5: the two lines under Begin cluttered the welcome).
          <p className="fineprint whisper">
            By beginning you agree to the{' '}
            <button type="button" className="inline-link" onClick={() => onLegal('terms')}>
              Terms
            </button>{' '}
            and{' '}
            <button type="button" className="inline-link" onClick={() => onLegal('privacy')}>
              Privacy Policy
            </button>
            .
          </p>
        )}
      </section>
      {/* The page's own form pulls in to the film's first frames as it starts (TourPlayer), its words fading. */}
      {touring && <TourPlayer onClose={() => setTouring(false)} from={hero.current?.querySelector<HTMLCanvasElement>('canvas.contour')} />}
    </div>
  );
}
