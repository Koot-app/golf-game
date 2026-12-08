# Back 9 Tour — the course's props, low poly, in the game's own space (metres, +Y up; see common.py):
#   prop_pole    the flagstick: radius 1, height 1, its foot at the origin (the game scales it per view: index.html
#                PROPS); white, red bands near the top so it reads against the trees, a dark ferrule at the foot
#   prop_flag    the flag: 1 x 1, hung from the pole at x = 0, y from -0.5 to 0.5, a gentle ripple baked in (the game
#                waves it more, and droops it, by the wind: flagWave). Shading only: the game gives the red
#   prop_marker  a tee marker: an oversized ball, flattened underneath, 0.17 m across (white: the game tints it)
#   prop_tuft    a clump of grass blades, about 0.3 m tall (shading only: the game colours each by its ground)
#   prop_washer  a ball washer on its post, 1.05 m tall, at the tee
#   prop_bench   a bench, 1.4 m long, its seat along x, facing +z
# The pole, flag, marker and tuft carry a colour attribute 'Col' (light and shade) that multiplies the game's colour;
# the washer and bench are coloured by their materials.
import math, random
from mathutils import Vector, Matrix
exec(open(HERE + '/common.py', encoding='utf-8').read())

MATS = {
    'pole': material('b9_pole', 0xffffff, vcol=True), 'flag': material('b9_flag', 0xffffff, vcol=True),
    'marker': material('b9_marker', 0xffffff, vcol=True), 'tuft': material('b9_tuft', 0xffffff, vcol=True),
    'paint': material('b9_paint', 0x2f5f3e), 'steel': material('b9_steel', 0xc9ccd0, rough=0.4, metal=0.3),
    'wood': material('b9_wood', 0x9a6b43), 'iron': material('b9_iron', 0x2a2c2e, rough=0.5, metal=0.4),
}
root = collection('Back9_Props')
clear_collection(root)
models = collection('Prop_Models', root)
RED, WHITE, DARK = (0.86, 0.12, 0.1, 1), (1, 1, 1, 1), (0.18, 0.18, 0.2, 1)


def box(b, c, s, mat, rot_y=0.0, shade=None):
    """an axis box (centre c, size s), turned rot_y about Y"""
    R = Matrix.Rotation(rot_y, 3, 'Y')
    pts = [Vector(c) + R @ Vector((sx * s[0] / 2, sy * s[1] / 2, sz * s[2] / 2)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    b.hull(pts, mat, shade)


def pole():
    b = Builder(['pole'])
    # rings at each colour change: (y, colour of the band above it)
    marks = [(0.0, DARK), (0.035, WHITE), (0.72, RED), (0.78, WHITE), (0.84, RED), (0.9, WHITE), (0.95, RED), (1.0, None)]
    rings = [[(math.cos(2 * math.pi * j / 6), y, math.sin(2 * math.pi * j / 6)) for j in range(6)] for y, _ in marks]
    R = [[b.v(p) for p in r] for r in rings]
    lay = b.vcolors()
    for i in range(len(R) - 1):
        col = marks[i][1]
        for j in range(6):
            k = (j + 1) % 6
            f = b.face([R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]], 'pole')
            side = 0.82 + 0.18 * math.cos(2 * math.pi * (j + 0.5) / 6 - 0.8)      # a little light and shade round it
            for l in f.loops: l[lay] = (col[0] * side, col[1] * side, col[2] * side, 1)
    top = b.v((0, 1.0, 0))
    for j in range(6):
        f = b.face([R[-1][j], top, R[-1][(j + 1) % 6]], 'pole')
        for l in f.loops: l[lay] = RED
    return b.finish('prop_pole', models, MATS)


def flag():
    b = Builder(['flag'])
    lay = b.vcolors()
    NX, NY = 5, 3
    wave = lambda x: 0.05 * math.sin(x * math.pi * 1.6) * x                      # (more ripple toward the free end)
    V = [[b.v((i / NX, 0.5 - j / NY, wave(i / NX))) for i in range(NX + 1)] for j in range(NY + 1)]
    for j in range(NY):
        for i in range(NX):
            f = b.face([V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]], 'flag')
            x = (i + 0.5) / NX
            k = 0.86 + 0.14 * math.cos(x * math.pi * 1.6)                     # the ripple's crests lighter, its folds darker
            for l in f.loops: l[lay] = (k, k, k, 1)
    return b.finish('prop_flag', models, MATS)


def marker():
    b = Builder(['marker'])
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=2, radius=0.085)
    m = {}
    for v in tmp.verts:
        p = v.co.copy()
        p.y = max(p.y, -0.05)                                                     # sat down flat on the grass
        m[v] = b.v(p + Vector((0, 0.05, 0)))
    lay = b.vcolors()
    for f in tmp.faces:
        nf = b.face([m[v] for v in f.verts], 'marker')
        k = 0.72 + 0.28 * max(0.0, f.normal.y) + 0.08 * max(0.0, f.normal.x)
        for l in nf.loops: l[lay] = (k, k, k, 1)
    tmp.free()
    return b.finish('prop_marker', models, MATS)


def tuft():
    rnd = random.Random(5)
    b = Builder(['tuft'])
    lay = b.vcolors()
    for i in range(7):
        a = 2 * math.pi * i / 7 + rnd.uniform(-0.3, 0.3)
        r0, h = rnd.uniform(0.0, 0.05), rnd.uniform(0.18, 0.3)
        lean = rnd.uniform(0.05, 0.12)
        cx, cz = r0 * math.cos(a), r0 * math.sin(a)
        tx, tz = -math.sin(a), math.cos(a)                                          # the blade's width, across its lean
        w = 0.022
        p0 = b.v((cx - tx * w, 0, cz - tz * w)); p1 = b.v((cx + tx * w, 0, cz + tz * w))
        tip = b.v((cx + math.cos(a) * lean, h, cz + math.sin(a) * lean))
        f = b.face([p0, p1, tip], 'tuft')
        for l in f.loops:
            k = 0.62 + 0.5 * l.vert.co.y / 0.3                                      # dark at the root, light at the tip
            l[lay] = (k, k, k * 0.92, 1)
    return b.finish('prop_tuft', models, MATS)


def washer():
    b = Builder(['paint', 'steel'])
    box(b, (0, 0.45, 0), (0.07, 0.9, 0.07), 'paint')                               # the post
    box(b, (0, 0.98, 0), (0.17, 0.2, 0.12), 'paint')                               # the washer
    box(b, (0, 1.11, 0), (0.025, 0.08, 0.025), 'steel')                            # the plunger's rod
    box(b, (0, 1.155, 0), (0.12, 0.022, 0.03), 'steel')                            # its handle
    box(b, (0, 0.025, 0), (0.18, 0.05, 0.18), 'paint')                             # the foot
    return b.finish('prop_washer', models, MATS)


def bench():
    b = Builder(['wood', 'iron'])
    L = 1.4
    for k, z in enumerate((-0.12, 0.0, 0.12)):
        box(b, (0, 0.45, z), (L, 0.035, 0.1), 'wood')                               # the seat's slats
    for y in (0.62, 0.76):
        box(b, (0, y, -0.21), (L, 0.1, 0.03), 'wood', shade=None)                   # the back's slats
    for x in (-0.58, 0.58):
        box(b, (x, 0.22, -0.13), (0.045, 0.44, 0.045), 'iron')                      # the back legs...
        box(b, (x, 0.22, 0.15), (0.045, 0.44, 0.045), 'iron')                       # ...the front ones
        box(b, (x, 0.43, 0.0), (0.04, 0.03, 0.36), 'iron')                          # the seat's frame
        box(b, (x, 0.62, -0.19), (0.04, 0.36, 0.035), 'iron')                       # the back's frame
    return b.finish('prop_bench', models, MATS)


made = [pole(), flag(), marker(), tuft(), washer(), bench()]
for i, ob in enumerate(made):
    ob.location = (i * 2.0, -60, 0)
result = {o.name: tri_count(o) for o in made}
