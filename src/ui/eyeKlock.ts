// The little wooden "klock" when the corner eye is tapped (Cat, Dec 10). It is a real recording (public/sounds/CREDITS.md),
// never a sound made in code: Cat turned those down. It plays only on a tap, quietly, and is silent when an iPhone's
// ringer is off. Web Audio follows the ringer switch on iPhones, where a plain <audio> tag would play through it, and
// asking for an 'ambient' session (Safari 17 and later) makes sure. The session is the whole page's, so it is handed
// back as it was just after the klock, and the films' music keeps playing with the ringer off as before.
const SRC = '/sounds/eye-klock.mp3';
const VOLUME = 0.5;

type WithSession = Navigator & { audioSession?: { type: string } };

let ctx: AudioContext | null = null;
const clips = new Map<string, Promise<AudioBuffer | null>>();

function context() {
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

function load(ac: AudioContext, src: string) {
  // Fetched on the first tap, not on page load, so nobody who never taps downloads it.
  let clip = clips.get(src);
  if (!clip) {
    clip = fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ac.decodeAudioData(b))
      .catch(() => null);
    clips.set(src, clip);
  }
  return clip;
}

function quietSession() {
  try {
    const session = (navigator as WithSession).audioSession;
    if (!session || session.type !== 'auto') return null;
    session.type = 'ambient';
    return {
      restore: () => {
        try {
          if (session.type === 'ambient') session.type = 'auto';
        } catch {
          // Nothing to hand back.
        }
      },
    };
  } catch {
    // Older Safari has no audio session to ask for: Web Audio already keeps quiet with the ringer off there.
    return null;
  }
}

/** Plays the klock once. Never throws: a phone that can't play it just stays quiet. */
export function playEyeKlock() {
  playTapSound(SRC, VOLUME);
}

/** Plays one of the app's real recordings once, on a tap, the same quiet way as the klock (the attic projector's
 *  start-up uses it too). Never throws. */
export function playTapSound(src: string, volume: number) {
  try {
    const ac = context();
    if (!ac) return;
    // A tap is what lets a phone start sound, so resume here, inside the tap.
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    void load(ac, src).then((buf) => {
      if (!buf) return;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const gain = ac.createGain();
      gain.gain.value = volume;
      src.connect(gain).connect(ac.destination);
      const session = quietSession();
      src.onended = () => session?.restore();
      src.start();
    });
  } catch {
    // No sound is better than a broken button.
  }
}
