"""Hallway sound for the How it works film (Cat, Dec 9: "Sound is way off on hallway, we need a new sound approach").

The film's music runs on under the chapter hallways, where nothing in it matches what is seen. Here each hallway gets
its own sound: the music dips, a light switch clicks as the light comes on, the door's latch lifts and the door swings
with a soft breath of air, and the room comes up with the music again. Every sound is made here from noise and tones
(no sound library, nothing licensed), kept quiet and close.

Where each hallway is found: its chapter cut's frame just as the door opens is matched against the finished film.

    python3 scripts/tour/hall-sound.py <film.mp4> <out.mp4> <cuts dir>
"""
import subprocess, sys, json
import numpy as np

film, out, cuts = sys.argv[1], sys.argv[2], sys.argv[3]
SR = 48000
probe = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', film]))
W, H = probe['streams'][0]['width'], probe['streams'][0]['height']
DUR = float(probe['format']['duration'])
size = '1920x1080' if W > H else '1080x1920'
SW, SH = (64, 36) if W > H else (36, 64)

def frames(path, fps=None, at=None):
    cmd = ['ffmpeg', '-v', 'error'] + (['-ss', str(at)] if at is not None else []) + ['-i', path]
    cmd += ['-vf', (f'fps={fps},' if fps else '') + f'scale={SW}:{SH},format=gray'] + (['-frames:v', '1'] if at is not None else [])
    raw = subprocess.check_output(cmd + ['-f', 'rawvideo', '-'])
    return np.frombuffer(raw, np.uint8).reshape(-1, SH, SW).astype(np.float32)

FPS = 10
seen = frames(film, fps=FPS)
# The moment each door starts to open in its cut (light on at about 0.33 s, door moving from about 0.5 s).
DOOR = 0.6
rooms = []
for name in ['style', 'print', 'sew']:
    tpl = frames(f'{cuts}/{name}-house-cut4s-{size}.mp4', at=DOOR)[0]
    err = ((seen - tpl) ** 2).mean(axis=(1, 2))
    i = int(err.argmin())
    rooms.append((name, i / FPS - DOOR, float(err[i])))
print(json.dumps(rooms))

music = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', film, '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']), np.float32).reshape(-1, 2).copy()
n = len(music)
t = np.arange(n) / SR
rng = np.random.default_rng(7)

def band(x, lo, hi):
    f = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR)
    f[(fr < lo) | (fr > hi)] = 0
    return np.fft.irfft(f, len(x))

def env(length, a, d):
    k = np.arange(int(length * SR)) / SR
    return np.minimum(1, k / max(a, 1e-4)) * np.exp(-np.maximum(0, k - a) / d)

fx = np.zeros(n)
def put(sig, at, gain):
    i = int(at * SR)
    if i < 0 or i >= n: return
    j = min(n, i + len(sig)); fx[i:j] += sig[:j - i] * gain

def click(at, gain, lo=1800, hi=7000, body=180):
    # A switch: a sharp tick and a small knock under it.
    L = 0.06
    tick = band(rng.standard_normal(int(L * SR)), lo, hi) * env(L, 0.0008, 0.004)
    k = np.arange(int(L * SR)) / SR
    knock = np.sin(2 * np.pi * body * k) * env(L, 0.001, 0.012)
    put(tick / (np.abs(tick).max() + 1e-9) + 0.5 * knock, at, gain)

def latch(at, gain):
    click(at, gain * 0.8, 2500, 9000, 420)
    click(at + 0.07, gain, 1500, 6000, 260)

def swing(at, length, gain):
    # The door's swing: air moving, a breath that swells and settles, with the faintest wooden groan under it.
    k = np.arange(int(length * SR)) / SR
    shape = np.sin(np.pi * np.clip(k / length, 0, 1)) ** 2
    air = band(rng.standard_normal(len(k)), 250, 2200)
    air /= np.abs(air).max() + 1e-9
    f0 = 70 + 25 * np.sin(2 * np.pi * 0.7 * k)
    groan = np.sin(2 * np.pi * np.cumsum(f0) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * k)) * 0.25
    put((air * 0.8 + groan) * shape, at, gain)

def room(at, length, gain):
    # The room's own air, a soft warm hush that rises as you go in.
    k = np.arange(int(length * SR)) / SR
    tone = band(rng.standard_normal(len(k)), 80, 900)
    tone /= np.abs(tone).max() + 1e-9
    put(tone * np.clip(k / 1.2, 0, 1) * np.clip((length - k) / 0.8, 0, 1), at, gain)

dip = np.ones(n)
for name, start, err in rooms:
    # start = the cut's first frame in the film. The light comes on about 0.33 s in, the door opens from 0.5 s, the
    # push into the room runs to 3 s.
    click(start + 0.28, 0.16)
    latch(start + 0.48, 0.13)
    swing(start + 0.55, 1.3, 0.06)
    room(start + 0.9, 3.0, 0.035)
    # The music steps back for the hallway and comes up again with the room.
    a, b = start - 0.3, start + 3.0
    down = np.clip((t - a) / 0.4, 0, 1) * (1 - np.clip((t - b) / 0.8, 0, 1))
    dip = np.minimum(dip, 1 - 0.55 * down)

mix = music * dip[:, None] + fx[:, None]
peak = np.abs(mix).max()
if peak > 0.98: mix *= 0.98 / peak
p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-i', film, '-map', '1:v', '-map', '0:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], input=mix.astype(np.float32).tobytes())
sys.exit(p.returncode)
