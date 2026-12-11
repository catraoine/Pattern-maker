"""Hallway sound for the How it works film (Cat, Dec 9: "Sound is way off on hallway, we need a new sound approach").

The film's music runs on under the chapter hallways, where nothing in it matched what is seen. Now each hallway sounds
like the chapter films through the house, with the same real recordings Cat picked by ear for those (Pixabay, free
under the Pixabay Content Licence; pages listed in the chapter films' sound CREDITS.md): the light switch clicks as the
light comes on, the door opens, and the music goes soft and muffled in the hallway and opens up again as the door
swings, as it does in the house films. No footsteps (Cat). The recordings stay in project files, not in this public
repo.

Where each hallway is found: its chapter cut's frame just as the door opens is matched against the finished film.

    python3 scripts/tour/hall-sound.py <film.mp4> <out.mp4> <cuts dir> [<sound dir>] [<music-only wav>]
"""
import subprocess, sys, json
import numpy as np

film, out, cuts = sys.argv[1], sys.argv[2], sys.argv[3]
SOUND = sys.argv[4] if len(sys.argv) > 4 else '/mnt/project-files/creative/chapter-films/journey-house/source/sound'
MUSIC_ONLY = sys.argv[5] if len(sys.argv) > 5 else None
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

def audio(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)

music = audio(MUSIC_ONLY or film)
n = len(music)
t = np.arange(n) / SR
door, switch = audio(f'{SOUND}/door.mp3'), audio(f'{SOUND}/switch.mp3')
# Levels as in the house films: there the open music sits at about -24 dB RMS, the door peaks 7 dB above it and the
# switch 4 dB above it. Here they are set against this film's own music the same way.
level = float(np.sqrt((music ** 2).mean()))

fx = np.zeros((n, 2))
def put(sig, at, over_db):
    sig = sig / (np.abs(sig).max() + 1e-9) * level * 10 ** (over_db / 20)
    i = int(at * SR)
    if i < 0 or i >= n: return
    j = min(n, i + len(sig)); fx[i:j] += sig[:j - i]

# How far the music is closed off: 1 in the hallway (soft and muffled, as if through the wall), 0 once the room is open.
closed = np.zeros(n)
for name, start, err in rooms:
    # start = the cut's first frame in the film. The light comes on about 0.33 s in, the door opens from 0.5 s, the
    # push into the room runs to 3 s.
    put(switch, start + 0.28, 4)
    # The last door, Sew's, softer (Cat, Dec 10: "make the sound of the door quieter at the end").
    put(door, start + 0.45, 1 if name == 'sew' else 7)
    a, b, c, d = start - 0.6, start - 0.1, start + 0.6, start + 2.4
    up = np.clip((t - a) / (b - a), 0, 1); op = np.clip((t - c) / (d - c), 0, 1); op = op * op * (3 - 2 * op)
    closed = np.maximum(closed, up * (1 - op))

# The muffle: a gentle low-pass at 420 Hz (the house films' setting), done in one FFT so no filter library is needed.
fr = np.fft.rfftfreq(n, 1 / SR)
muffled = np.fft.irfft(np.fft.rfft(music, axis=0) / np.sqrt(1 + (fr / 420) ** 6)[:, None], n, axis=0) * 1.1
mix = (music * (1 - closed[:, None]) + muffled * closed[:, None]) * (1 - 0.3 * closed[:, None]) + fx
peak = np.abs(mix).max()
if peak > 0.98: mix *= 0.98 / peak
p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-i', film, '-map', '1:v', '-map', '0:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], input=mix.astype(np.float32).tobytes())
sys.exit(p.returncode)
