# Back 9 Tour — trees, low poly, in the game's own unit space (index.html, buildHole / TREE):
#   canopy: radius 1 at its base, which is TREE.base (0.28) of the way up; its top at y = 1. The game scales each
#           instance by (r, h, r) with r = 0.3 h, so these are authored round in "world" proportions (radius 1,
#           height 1 / 0.3) and squashed by 0.3 in y at the end: a 10 m tree comes out the shape it is drawn.
#   trunk:  radius 1 at the ground, height 1 (the game: (TREE.trunkR, h * (TREE.base + 0.05), TREE.trunkR)).
# Each model carries a colour attribute 'Col' (light on top, dark underneath) that multiplies the material's colour
# and the game's per-tree instance colour, so the hue stays the game's and the trees get their shading.
import math, random
from mathutils import Vector, Matrix
exec(open(HERE + '/common.py', encoding='utf-8').read())

BASE = 0.28
H = 1 / 0.3                    # the canopy's top, in world proportions
HB = BASE * H                  # its base
MATS = {'leaf': material('b9_leaf', 0x3f7a3a, vcol=True), 'leaf_broad': material('b9_leaf_broad', 0x4f8a3a, vcol=True),
        'bark': material('b9_bark', 0x5a4030, vcol=True)}

root = collection('Back9_Trees')
clear_collection(root)
models = collection('Tree_Models', root)
SQUASH = Matrix.Diagonal((1, 0.3, 1, 1))


def shade_by_height(lo, hi, dark=0.5, light=1.0):
    return lambda co: tuple([dark + (light - dark) * max(0, min(1, (co.y - lo) / (hi - lo)))] * 3)


def conifer(name, tiers, sides, seed, droop=0.06):
    rnd = random.Random(seed)
    b = Builder(['leaf'])
    lay = b.vcolors()
    for ti, (t0, t1, rs) in enumerate(tiers):
        ys, ya = HB + t0 * (H - HB), HB + t1 * (H - HB)
        tint = rnd.uniform(-0.05, 0.05)
        rot = rnd.uniform(0, math.pi * 2)
        skirt, mid = [], []
        for j in range(sides):
            a = rot + 2 * math.pi * j / sides
            rr = rs * rnd.uniform(0.86, 1.06)
            dy = -droop * (H - HB) * rnd.uniform(0.3, 1.0) * (1 if j % 2 == 0 else 0.4)
            skirt.append(b.v((rr * math.cos(a), ys + dy, rr * math.sin(a))))
            am = a + math.pi / sides
            mid.append(b.v((0.5 * rs * math.cos(am), ys + 0.5 * (ya - ys) + 0.05 * (ya - ys), 0.5 * rs * math.sin(am))))
        apex = b.v((rnd.uniform(-0.03, 0.03) * rs, ya, rnd.uniform(-0.03, 0.03) * rs))
        under = b.v((0, ys + 0.18 * (ya - ys), 0))
        def col(v, k):
            return (k * (0.92 + tint), k * (1.0 + tint), k * (0.9 + tint), 1.0)
        def put(f, ks):
            for l, k in zip(f.loops, ks):
                l[lay] = col(l.vert, k)
        for j in range(sides):
            k = (j + 1) % sides
            put(b.face([skirt[j], skirt[k], mid[j]], 'leaf'), (0.72, 0.72, 0.9))
            put(b.face([mid[j], skirt[k], mid[k]], 'leaf'), (0.9, 0.72, 0.9))
            put(b.face([mid[j], mid[k], apex], 'leaf'), (0.9, 0.9, 1.08))
            put(b.face([skirt[k], skirt[j], under], 'leaf'), (0.5, 0.5, 0.3))
    b.bm.transform(SQUASH)
    return b.finish(name, models, MATS)


def broadleaf(name, seed):
    rnd = random.Random(seed)
    b = Builder(['leaf_broad'])
    lay = b.vcolors()
    # clumps: (x, y, z, radius) in world proportions, the crown an upturned egg from HB to H
    clumps = [(0, 2.05, 0, 0.82), (0.05, 2.78, -0.05, 0.55)]
    for i in range(5):
        a = 2 * math.pi * i / 5 + rnd.uniform(-0.3, 0.3)
        clumps.append((0.52 * math.cos(a), rnd.uniform(1.45, 2.35), 0.52 * math.sin(a), rnd.uniform(0.46, 0.58)))
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.6
        clumps.append((0.32 * math.cos(a), 1.28, 0.32 * math.sin(a), 0.42))
    for (x, y, z, r) in clumps:
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=r)
        R = Matrix.Rotation(rnd.uniform(0, 6.3), 4, 'Y') @ Matrix.Rotation(rnd.uniform(0, 6.3), 4, 'X')
        m = {}
        for v in tmp.verts:
            p = R @ v.co
            p *= rnd.uniform(0.88, 1.1)
            p.y *= 0.85
            m[v] = b.v(Vector((x, y, z)) + p)
        tint = rnd.uniform(-0.05, 0.05)
        for f in tmp.faces:
            nf = b.face([m[v] for v in f.verts], 'leaf_broad')
            nrm = (R @ f.normal).normalized()
            for l in nf.loops:
                h = max(0, min(1, (l.vert.co.y - HB) / (H - HB)))
                k = 0.5 + 0.35 * h + 0.22 * max(0, nrm.y) - 0.12 * max(0, -nrm.y)
                l[lay] = (k * (0.95 + tint), k * (1.0 + tint), k * (0.85 + tint), 1.0)
        tmp.free()
    b.bm.transform(SQUASH)
    return b.finish(name, models, MATS)


def trunk(name):
    b = Builder(['bark'])
    rows = [(0.0, 1.45), (0.05, 1.05), (0.45, 0.88), (1.0, 0.7)]
    rings = [[(r * math.cos(2 * math.pi * j / 6 + i * 0.25), y, r * math.sin(2 * math.pi * j / 6 + i * 0.25)) for j in range(6)] for i, (y, r) in enumerate(rows)]
    b.loft(rings, 'bark', cap0=False, shade=lambda co: (0.6 + 0.4 * co.y,) * 3)
    return b.finish(name, models, MATS)


pine = conifer('tree_pine', [(0.0, 0.42, 1.0), (0.24, 0.62, 0.8), (0.46, 0.8, 0.58), (0.66, 1.0, 0.38)], 8, seed=7)
fir = conifer('tree_fir', [(0.0, 0.3, 1.0), (0.17, 0.46, 0.84), (0.33, 0.62, 0.68), (0.5, 0.77, 0.5), (0.66, 1.0, 0.33)], 7, seed=21, droop=0.075)
oak = broadleaf('tree_broadleaf', seed=3)
tr = trunk('tree_trunk')
for i, ob in enumerate((pine, fir, oak, tr)):
    ob.location = (0, -30 - i * 3, 0)
result = {o.name: tri_count(o) for o in (pine, fir, oak, tr)}
