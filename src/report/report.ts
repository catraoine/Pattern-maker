// Crash reports and anonymous visit counts. Everything waits in memory and goes in one small request when the visit
// ends or the tab is hidden, so a visit costs at most one or two requests. No cookies, no stored ids: a visit is a
// browser's first load of the day (only the date is kept). Never measurements, names or photos: a crash report is the error's message and stack, the screen, the
// app version and the browser family.
import type { Garment } from '../measurements';
import { ACCESS_KEY } from '../access';
import { ownerViewOn } from '../ownerView';

const ENDPOINT = '/.netlify/functions/report';
export const MAX_CRASHES_PER_VISIT = 5;
/** Print's pattern checks share those five places with real crashes, so they may take only two: a person trying several
 *  designs would otherwise fill the visit and a real crash after them would never reach us. */
export const MAX_PATTERN_REPORTS_PER_VISIT = 2;

/**
 * The steps of the way that are counted, once per visit each (per garment), and the four numbers the business
 * plan watches weekly: a sign-up (by where the visitor came from), a pattern printed, a fit reported, a payment.
 */
type Step = 'measured' | 'styled' | 'printed' | 'photo' | 'signup' | 'fit_reported' | 'paid';

const SOURCE_KEY = 'maison-trace-source';

/** Only plain lower-case words, as the server accepts: "pinterest", "class-vancouver". */
export const cleanSource = (s: string | null | undefined) => {
  const v = (s ?? '').trim().toLowerCase().replace(/[^a-z-]/g, '').slice(0, 20);
  return v.length >= 2 ? v : undefined;
};

/**
 * Where this visitor first came from: the `?src=` on the link they arrived by (a creator's video, a Pinterest pin, a
 * class), kept on the device so a sign-up weeks later still counts against it. The first source wins.
 */
export function rememberSource(search: string, storage: Pick<Storage, 'getItem' | 'setItem'> | undefined): string | undefined {
  const fromLink = cleanSource(new URLSearchParams(search).get('src'));
  try {
    const kept = cleanSource(storage?.getItem(SOURCE_KEY));
    if (kept) return kept;
    if (fromLink) storage?.setItem(SOURCE_KEY, fromLink);
  } catch {
    // Storage can be off (private windows); the source is then only this visit's.
  }
  return fromLink;
}

const REF_KEY = 'maison-trace-ref';
const MY_REF_KEY = 'maison-trace-my-ref';
const cleanRef = (s: string | null | undefined) => {
  const v = (s ?? '').trim().toLowerCase();
  return /^[a-z0-9]{8}$/.test(v) ? v : undefined;
};

/**
 * The friend's referral code from a shared link (?ref=, Cat's "apply" Nov 11 2026), kept on the device like the
 * source so a sign-up later still counts for them. The first one wins. A visitor from a friend's link with no other
 * source counts as "friend".
 */
export function rememberRef(search: string, storage: Pick<Storage, 'getItem' | 'setItem'> | undefined): string | undefined {
  const fromLink = cleanRef(new URLSearchParams(search).get('ref'));
  try {
    const kept = cleanRef(storage?.getItem(REF_KEY));
    if (kept) return kept;
    if (fromLink) {
      storage?.setItem(REF_KEY, fromLink);
      if (!cleanSource(storage?.getItem(SOURCE_KEY))) storage?.setItem(SOURCE_KEY, 'friend');
    }
  } catch {
    // Storage can be off (private windows).
  }
  return fromLink;
}

const readKey = (key: string) => {
  try {
    return cleanRef(typeof localStorage === 'undefined' ? undefined : localStorage.getItem(key));
  } catch {
    return undefined;
  }
};

/** The friend whose link brought this visitor, if any. */
export const signupRef = () => readKey(REF_KEY);
/** This person's own referral code, kept after they join so "You're on the list" can show their link again. */
export const myRef = () => readKey(MY_REF_KEY);
export const keepMyRef = (code: unknown) => {
  const v = typeof code === 'string' ? cleanRef(code) : undefined;
  if (!v) return;
  try {
    localStorage.setItem(MY_REF_KEY, v);
  } catch {
    // Without storage the link still shows for this visit.
  }
};

export const signupSource = (): string | undefined => {
  try {
    return cleanSource(typeof localStorage === 'undefined' ? undefined : localStorage.getItem(SOURCE_KEY));
  } catch {
    return undefined;
  }
};
type Where = 'error' | 'promise' | 'render' | 'sync' | 'draft' | 'pattern';

interface CrashReport {
  message: string;
  stack?: string;
  where: Where;
  view: string;
  version: string;
  browser: string;
  at: string;
}

interface Options {
  /** Sends a body; false if it couldn't be handed over. */
  send: (body: string) => boolean;
  version: string;
  browser: string;
  /** False when the browser asks not to be tracked: crash reports still go, counts don't. */
  counting: boolean;
  /** False when this load isn't a new visitor today: a reload, a second tab the same day, or a let-in device (Cat's,
   *  a tester's). Its steps still count; only the visit doesn't (the waitlist review, Cat's C, 2026-11-10). */
  countVisit?: boolean;
  now?: () => Date;
}

const VISIT_DAY_KEY = 'maison-trace-visit-day';

/** Whether this load counts as a visit: once a day per browser, never on a let-in device. Keeps only today's date
 *  (no id), so the scorecard's "visits that join" reads real visitors, not reloads, testers and test runs. */
export function firstVisitToday(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined, now = new Date()): boolean {
  const today = now.toISOString().slice(0, 10);
  try {
    if (!storage) return true;
    if (storage.getItem(ACCESS_KEY)) return false;
    if (storage.getItem(VISIT_DAY_KEY) === today) return false;
    storage.setItem(VISIT_DAY_KEY, today);
    return true;
  } catch {
    return true;
  }
}

/** The family and major version of a browser, and its system, from the user agent: "Safari 17 iOS". An iPad's Safari
 *  says it is a Mac; its touch points give it away (`touchPoints`, from navigator.maxTouchPoints). */
export function browserFamily(ua: string, touchPoints = 0): string {
  const os = /iPhone|iPod/.test(ua)
    ? 'iOS'
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
      ? 'iPadOS'
      : /Android/.test(ua)
      ? 'Android'
      : /CrOS/.test(ua)
        ? 'ChromeOS'
        : /Mac OS X/.test(ua)
          ? 'Mac'
          : /Windows/.test(ua)
            ? 'Windows'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Other';
  const names: [string, RegExp][] = [
    ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
    ['Samsung', /SamsungBrowser\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ];
  for (const [name, re] of names) {
    const m = ua.match(re);
    if (m) return `${name} ${m[1]} ${os}`;
  }
  return `Other ${os}`;
}

function describeError(err: unknown): { message: string; stack?: string } {
  if (err instanceof Error) return { message: `${err.name}: ${err.message}`, stack: err.stack };
  if (typeof err === 'string') return { message: err };
  return { message: Object.prototype.toString.call(err) };
}

/**
 * Things a browser reports that are not a fault in the app, so they don't go in as crashes and bury the real ones
 * (79 of the 100 reports on file on Nov 13 were the first kind, from our own test runs on preview builds):
 * the offline copy not being saved (the app works without it), the browser's own notice that a resize needs another
 * frame, an error in someone else's script that the browser won't describe, and scripts an extension or an in-app
 * browser adds to the page.
 */
export function notOurs(message: string, stack?: string): boolean {
  if (/Failed to register a ServiceWorker|^ResizeObserver loop |^Script error\.?$/.test(message)) return true;
  // Only where the error was thrown (the stack's first frame): an app fault that merely passes through an extension's
  // wrapper further down is still ours.
  const thrownAt = (stack ?? '').split('\n').find((l) => /^\s*at\s|@/.test(l)) ?? '';
  return /\b(?:iabjs|chrome-extension|moz-extension|safari-extension|safari-web-extension|webkit-masked-url):\/\//.test(thrownAt);
}

export class Reporter {
  /** The screen on show, for crash reports. */
  view = 'start';
  private counts: Record<string, number> = {};
  private counted = new Set<string>();
  private crashes: CrashReport[] = [];
  private seen = new Set<string>();
  private patternReports = 0;

  constructor(private opts: Options) {
    if (opts.countVisit !== false) this.count('visit');
  }

  /** Counts a step of the way, once per visit. The suffix is the garment it was for, or a sign-up's source. */
  count(step: Step | 'visit', suffix?: Garment | string) {
    const key = suffix ? `${step}:${suffix}` : step;
    if (!this.opts.counting || this.counted.has(key)) return;
    this.counted.add(key);
    this.counts[key] = 1;
  }

  /** Queues a crash report. The same error is reported once, and at most five a visit; what isn't the app's fault
   *  (notOurs) not at all. False if it was dropped. */
  crash(err: unknown, where: Where): boolean {
    const { message, stack } = describeError(err);
    if (notOurs(message, stack)) return false;
    const sig = `${message}\n${stack?.split('\n').slice(0, 2).join('\n') ?? ''}`;
    if (this.seen.has(sig) || this.seen.size >= MAX_CRASHES_PER_VISIT) return false;
    if (where === 'pattern' && this.patternReports++ >= MAX_PATTERN_REPORTS_PER_VISIT) return false;
    this.seen.add(sig);
    this.crashes.push({
      message: message.slice(0, 500),
      stack: stack?.split('\n').slice(0, 15).join('\n').slice(0, 2_000),
      where,
      view: this.view.slice(0, 30),
      version: this.opts.version.slice(0, 40),
      browser: this.opts.browser.slice(0, 40),
      at: (this.opts.now?.() ?? new Date()).toISOString(),
    });
    return true;
  }

  /** Sends whatever is waiting, in one request. Nothing waiting: no request. Nothing is sent twice. */
  flush(): boolean {
    const counts = Object.keys(this.counts).length ? this.counts : undefined;
    const crashes = this.crashes.length ? this.crashes : undefined;
    if (!counts && !crashes) return false;
    this.counts = {};
    this.crashes = [];
    return this.opts.send(JSON.stringify({ counts, crashes }));
  }
}

/** Kept outside the app's own "pattern-maker:" keys, so a ?fresh review link doesn't switch counting back on. */
const NO_COUNT_KEY = 'maison-trace-no-count';

/**
 * Whether this device is one of ours, so looking at the live site doesn't add to the visitor and printed numbers the
 * scorecard watches ("some reads are writes", Dec 15): ?count=off marks a device (Cat's phone, Claude's browser on her
 * Mac), ?count=on clears it. Crash reports still go, as a crash on our own device is still a real crash.
 */
export function ourDevice(search: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | undefined): boolean {
  const asked = new URLSearchParams(search).get('count');
  try {
    if (asked === 'off') storage?.setItem(NO_COUNT_KEY, '1');
    if (asked === 'on') storage?.removeItem(NO_COUNT_KEY);
    return asked === 'off' || (asked !== 'on' && storage?.getItem(NO_COUNT_KEY) === '1');
  } catch {
    return asked === 'off';
  }
}

let reporter: Reporter | null = null;

/** Starts listening for crashes and sends the visit's reports when the tab is hidden or closed. */
export function startReports(version: string) {
  if (reporter || typeof window === 'undefined') return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const store = (() => {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  })();
  rememberRef(window.location.search, store);
  const source = rememberSource(window.location.search, store);
  const countVisit = firstVisitToday(store);
  reporter = new Reporter({
    version,
    browser: browserFamily(nav.userAgent, nav.maxTouchPoints),
    // A browser driven by a test (our own checks and screenshots) isn't a visitor either, nor is the owner's own device
    // or one marked ?count=off.
    counting: !(nav.doNotTrack === '1' || nav.globalPrivacyControl === true || nav.webdriver === true || ownerViewOn || ourDevice(window.location.search, store)),
    countVisit,
    send: (body) => {
      // The dev server has no functions: show what would go instead.
      if (import.meta.env.DEV) return console.info('[report]', JSON.parse(body)), true;
      try {
        if (nav.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'text/plain' }))) return true;
        void fetch(ENDPOINT, { method: 'POST', body, keepalive: true }).catch(() => {});
        return true;
      } catch {
        return false;
      }
    },
  });
  // A visit that arrived by a tracked link is counted against its source too, so sign-ups per source have a base.
  if (countVisit && cleanSource(new URLSearchParams(window.location.search).get('src'))) reporter.count('visit', source);
  window.addEventListener('error', (e) => reporter?.crash(e.error ?? e.message, 'error'));
  window.addEventListener('unhandledrejection', (e) => reporter?.crash(e.reason, 'promise'));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && reporter?.flush());
  window.addEventListener('pagehide', () => reporter?.flush());
}

export const countStep = (step: Step, suffix?: Garment | string) => reporter?.count(step, suffix);
export const reportCrash = (err: unknown, where: Where) => reporter?.crash(err, where);
export const flushReports = () => reporter?.flush();
export const setReportView = (view: string) => {
  if (reporter) reporter.view = view;
};
