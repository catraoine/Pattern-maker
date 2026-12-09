"""The head of MakeHuman's body (CC0), in the form's units, for the drawn measuring model: the part of the body the
whole-body export (pose.py) leaves off above the neck, with the two eyes. python3 -I head.py <mh dir> <out.json>"""
import sys, json, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from slice_body import read_obj, apply_target
D, OUT = sys.argv[1], sys.argv[2]
v, f = read_obj(f'{D}/base.obj')
for t, w in [('caucasian', .3334), ('african', .3333), ('asian', .3333)]: apply_target(v, f'{D}/{t}-female-young.target', w)
ZC = 0.33
SX = 0.845 / 1.82
# Where the whole body's neck stops on the form (measure3d.ts fitBody cuts it at NECK_TOP + 0.06 = -1.69), as a
# height on MakeHuman's body (pose.py form_y: -1.47 + (y - 5.37) * 0.8).
CUT_FORM = -1.69
# The form's neck is drawn a little long for a head to sit on, so the head is set down onto it by SINK: the cut is
# taken that much higher up the real neck.
SINK = float(sys.argv[3]) if len(sys.argv) > 3 else 0.42
CUT = 5.37 + (CUT_FORM + 1.47) / 0.8 + SINK
keep = (v[f][:, :, 1] > CUT - 0.02).any(1)
faces = f[keep]
ids = np.unique(faces)
idx = {int(k): i for i, k in enumerate(ids)}
sm = lambda t: (lambda u: u * u * (3 - 2 * u))(np.clip(t, 0, 1))
pos, ring = [], []
for k in ids:
    x, y, z = v[k]
    pos += [round(float(x * SX), 4), round(float(CUT_FORM - (y - CUT) * SX), 4), round(float((z - ZC) * SX), 4)]
    # How much of a point is the neck's own (to be laid on the form's neck ring, so head and body meet with no
    # step): all of it at the cut, none by the jaw, and none out at the chin, which hangs forward of the neck.
    r = float(np.hypot(x, z - ZC))
    # Below the cut everything but the chin and jaw (forward of the neck) is the neck's.
    fwd = (z - ZC) > 0.5 and y > CUT - 0.45
    ring.append(round(float((1 - sm((y - CUT) / 0.3)) * ((1 - sm((r - 0.5) / 0.22)) if fwd else 1.0)), 3))
def group_verts(name):
    g, out = None, set()
    for line in open(f'{D}/base.obj'):
        if line.startswith('g '): g = line.split()[1]
        elif line.startswith('f ') and g == name: out.update(int(t.split('/')[0]) - 1 for t in line.split()[1:])
    return v[sorted(out)]
eyes = []
for name in ('helper-l-eye', 'helper-r-eye'):
    q = group_verts(name)
    c = (q.min(0) + q.max(0)) / 2
    eyes.append([round(float(c[0] * SX), 4), round(float(CUT_FORM - (c[1] - CUT) * SX), 4), round(float((c[2] - ZC) * SX), 4), round(float((q[:, 0].max() - q[:, 0].min()) / 2 * SX), 4)])
json.dump({'pos': pos, 'idx': [idx[int(k)] for fc in faces for k in fc], 'ring': ring, 'eyes': eyes}, open(OUT, 'w'))
print('head ok', len(ids), 'verts', len(faces), 'faces', eyes)
