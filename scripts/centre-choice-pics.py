"""Centre the option pictures whose garment sits off to one side of its tile (Cat, Dec 9: the gold selection box
should sit evenly round the choice). Each picture is moved sideways so its garment's middle is the tile's middle;
the strip it leaves is filled with the picture's own dark edge, so the backdrop stays even.

    python3 scripts/centre-choice-pics.py public/pics
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

DIR = Path(sys.argv[1])
GROUPS = ('skirt-silhouette-', 'trousers-leg-')   # the pictures cropped round the form, not the garment
for p in sorted(DIR.glob('*.webp')):
    if not p.stem.startswith(GROUPS):
        continue
    a = np.asarray(Image.open(p).convert('RGB'))
    xs = np.where((a.mean(2) > 110).any(0))[0]
    dx = round(a.shape[1] / 2 - (xs.min() + xs.max() + 1) / 2)
    if abs(dx) < 3:
        continue
    out = np.roll(a, dx, axis=1)
    if dx > 0:
        out[:, :dx] = a[:, :1]
    else:
        out[:, dx:] = a[:, -1:]
    Image.fromarray(out).save(p, quality=82, method=6)
    print(p.stem, dx)
