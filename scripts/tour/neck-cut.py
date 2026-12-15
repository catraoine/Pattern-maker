# A smooth boat neckline for the film's closing 3D dress (Cat, Dec 15: "Dress collar needs fixing"). The app's 3D neck
# edge is wavy and the keyed-out form neck leaves flecks, so everything above one clean curve is painted black, which
# the screen blend leaves as bare wall. Usage: neck-cut.py out.png W H cx half top dip  (take-crop pixels)
import sys, math
from PIL import Image, ImageDraw
out, W, H, cx, half, top, dip = sys.argv[1], *map(float, sys.argv[2:])
W, H, S = int(W), int(H), 4
m = Image.new('L', (W * S, H * S), 0)
pts = []
for i in range(301):
    u = -1 + 2 * i / 300
    # deepest at the middle, rising to the shoulder line, and up a little past it so the band's ends meet the shoulders softly
    y = top + (dip - top) * (math.cos(u * math.pi / 2) ** 1.6) - 18 * max(0.0, abs(u) - 0.85) / 0.15
    pts.append(((cx + half * u) * S, y * S))
ImageDraw.Draw(m).polygon([((cx - half) * S, 0), ((cx + half) * S, 0)] + pts[::-1], fill=255)
m = m.resize((W, H), Image.LANCZOS)
cut = Image.new('RGBA', (W, H), (0, 0, 0, 0))
cut.putalpha(m)
cut.save(out)
