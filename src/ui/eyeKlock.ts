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
  try {
    const ac = context();
    if (!ac) return;
    // A tap is what lets a phone start sound, so resume here, inside the tap.
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    void load(ac, SRC).then((buf) => {
      if (!buf) return;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const gain = ac.createGain();
      gain.gain.value = VOLUME;
      src.connect(gain).connect(ac.destination);
      const session = quietSession();
      src.onended = () => session?.restore();
      src.start();
    });
  } catch {
    // No sound is better than a broken button.
  }
}

/** The attic film's sound (Cat, Dec 11: "play the whole film but let it soften after the beginning"): a real recording
 *  of a film running, looped for as long as the film plays, a little louder as the projector starts and then soft
 *  underneath. Start it inside the tap; call the function it returns to stop it. Never throws. */
export function playSoundLoop(src: string, start: number, rest: number, softenAfter: number) {
  let stopped = false;
  let stop = () => {
    stopped = true;
  };
  try {
    const ac = context();
    if (!ac) return () => (stopped = true);
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    void load(ac, src).then((buf) => {
      if (!buf || stopped) return;
      const node = ac.createBufferSource();
      node.buffer = buf;
      node.loop = true;
      // An mp3 carries a sliver of silence at each end; looping just inside it keeps the hum unbroken.
      node.loopStart = Math.min(0.06, buf.duration / 4);
      node.loopEnd = Math.max(node.loopStart, buf.duration - 0.06);
      const gain = ac.createGain();
      const now = ac.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(start, now + 0.4);
      gain.gain.setValueAtTime(start, now + softenAfter);
      gain.gain.linearRampToValueAtTime(rest, now + softenAfter + 2.5);
      node.connect(gain).connect(ac.destination);
      const session = quietSession();
      node.start(now, node.loopStart);
      stop = () => {
        try {
          // A short fade, so stopping the film never clicks.
          const t = ac.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(gain.gain.value, t);
          gain.gain.linearRampToValueAtTime(0, t + 0.3);
          node.stop(t + 0.35);
        } catch {
          // Already stopped.
        }
        session?.restore();
      };
    });
  } catch {
    // No sound is better than a broken button.
  }
  return () => stop();
}
