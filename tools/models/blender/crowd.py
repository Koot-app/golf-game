# Back 9 Tour — the gallery's spectators, low poly, in the game's own space (metres, +Y up; see common.py). Each
# stands at the origin, about 1.74 m tall, facing +Z (the game turns each to face the play: index.html, THE GALLERY).
#   crowd_cap       arms at the sides, a cap
#   crowd_crossed   arms folded, bare-headed (hair)
#   crowd_hat       hands behind the back, a sun hat
#   crowd_umbrella  holding a golf umbrella up, bare-headed
#   crowd_far       the far stand-in: legs, body and head only, for people well away from the ball
# One mesh each, one material. Every person is coloured by the game, not here: the colour attribute 'Col' says which
# of five colours of theirs each face takes, in its red and blue (0 or 1 each: skin 0,0 · shirt 1,0 · trousers 0,1 ·
# cap, hat or umbrella 1,1; hair is 1,1 with alpha 0), and how light it is in its green (a little darker low down, as
# if in the crowd's shade).
# Written as linear floats so the codes come through the export exactly.
import math, random
from mathutils import Vector, Matrix
exec(open(HERE + '/common.py', encoding='utf-8').read())

MATS = {'crowd': material('b9_crowd', 0xffffff)}
root = collection('Back9_Crowd')
clear_collection(root)
models = collection('Crowd_Models', root)
CODE = {'skin': (0, 0), 'shirt': (1, 0), 'pants': (0, 1), 'top': (1, 1), 'hair': (1, 1)}
H = 1.74


def person(name):
    b = Builder(['crowd'])
    b.col = b.bm.loops.layers.float_color.new('Col')
    return b


def part(b, pts, region, light=None):
    """a convex lump from pts, coloured as region; light: its shade (default: by height, 0.78 at the feet to 1 up top)"""
    r, bl = CODE[region]
    a = 0.0 if region == 'hair' else 1.0
    b.hull(pts, 'crowd', shade=lambda co: (r, light if light is not None else 0.78 + 0.22 * min(1.0, co.y / 1.5), bl, a))


def box(c0, s0, c1, s1):
    """the 8 corners of a tapered block: a rectangle s0 = (w, d) at c0, another s1 at c1"""
    return [Vector(c) + Vector((sx * s[0] / 2, 0, sz * s[1] / 2)) for c, s in ((c0, s0), (c1, s1)) for sx in (-1, 1) for sz in (-1, 1)]


def legs(b):
    for x in (-0.095, 0.095):
        pts = box((x, 0.92, 0), (0.17, 0.19), (x * 0.95, 0.09, 0.0), (0.1, 0.1))
        pts += [Vector((x + sx * 0.045, 0.0, z)) for sx in (-1, 1) for z in (-0.07, 0.17)]      # the foot: heel to toe
        part(b, pts, 'pants')


def torso(b):
    """hips, chest, shoulders: six-sided rings, the front and back rounded"""
    pts = []
    for y, w, d in ((0.9, 0.33, 0.21), (1.34, 0.4, 0.24), (1.47, 0.34, 0.17)):
        pts += [Vector((w / 2 * math.cos(a), y, d / 2 * math.sin(a))) for a in (math.radians(30 + 60 * j) for j in range(6))]
    part(b, pts, 'shirt')


HEAD = dict(c=Vector((0, 1.6, 0)), r=(0.1, 0.122, 0.105))


def head_pts(scale=1.0):
    """the head's points: an egg of 6 round by 4 high, its poles on Y"""
    out = [HEAD['c'] + Vector((0, -HEAD['r'][1] * scale, 0)), HEAD['c'] + Vector((0, HEAD['r'][1] * scale, 0))]
    for i in range(1, 4):
        la = -math.pi / 2 + math.pi * i / 4
        for j in range(6):
            a = 2 * math.pi * j / 6 + (math.pi / 6 if i % 2 else 0)
            out.append(HEAD['c'] + Vector((HEAD['r'][0] * scale * math.cos(la) * math.cos(a), HEAD['r'][1] * scale * math.sin(la), HEAD['r'][2] * scale * math.cos(la) * math.sin(a))))
    return out


def head(b, k=1.0):
    part(b, head_pts(), 'skin', light=0.95 * k)


def dome(b, scale, y_min, back=0.0, region='top'):
    """the top of the head, a little bigger than it: hair, or a hat's crown (everything above y_min, and behind z = back)"""
    pts = head_pts(scale)
    keep = [p for p in pts if p.y >= y_min or p.z <= back]
    keep += [Vector((p.x, max(p.y, y_min), p.z)) for p in pts if p.y < y_min and p.z > back]
    part(b, keep, region, light=1.0)


def arm_down(b, sx, out=0.03):
    """an arm hanging at the side, long-sleeved, the hand below it"""
    sh, wr = Vector((sx * 0.215, 1.44, 0)), Vector((sx * (0.235 + out), 0.86, 0.02))
    part(b, box(sh, (0.1, 0.11), wr, (0.075, 0.08)), 'shirt')
    part(b, [wr + Vector((0, 0.02, 0)) + Vector(d) for d in ((0.03, 0, 0.03), (-0.03, 0, 0.03), (0.03, 0, -0.03), (-0.03, 0, -0.03), (0, -0.1, 0.01))], 'skin')


def limb(b, a, c, w, region):
    """a block from point a to point c, w across (a forearm, a sleeve)"""
    a, c = Vector(a), Vector(c)
    d = (c - a).normalized()
    u = d.cross(Vector((0, 1, 0))) if abs(d.y) < 0.9 else d.cross(Vector((1, 0, 0)))
    u.normalize(); v = d.cross(u).normalized()
    pts = [p + u * su * w / 2 + v * sv * w / 2 for p in (a, c) for su in (-1, 1) for sv in (-1, 1)]
    part(b, pts, region)


def cap(b):
    dome(b, 1.1, 1.63)
    part(b, [Vector(p) for p in ((-0.085, 1.645, 0.06), (0.085, 1.645, 0.06), (-0.075, 1.625, 0.2), (0.075, 1.625, 0.2),
                                  (-0.085, 1.655, 0.06), (0.085, 1.655, 0.06), (0, 1.63, 0.21))], 'top', light=0.9)     # the brim


def hair(b):
    dome(b, 1.08, 1.62, back=-0.035, region='hair')


def sun_hat(b):
    dome(b, 1.12, 1.64)
    ring = [Vector((0.2 * math.cos(2 * math.pi * j / 8), 1.655 + dy, 0.2 * math.sin(2 * math.pi * j / 8))) for j in range(8) for dy in (0, 0.015)]
    part(b, ring, 'top', light=0.92)                                                            # the brim


def crowd_cap():
    b = person('crowd_cap'); legs(b); torso(b); head(b); cap(b)
    arm_down(b, -1); arm_down(b, 1)
    return b.finish('crowd_cap', models, MATS)


def crowd_crossed():
    b = person('crowd_crossed'); legs(b); torso(b); head(b); hair(b)
    for sx in (-1, 1):
        el = (sx * 0.24, 1.17, 0.07)
        limb(b, (sx * 0.215, 1.44, 0), el, 0.1, 'shirt')                                         # upper arm, down the side
        limb(b, el, (-sx * 0.13, 1.25 + 0.03 * sx, 0.17), 0.085, 'shirt')                       # forearm, across the chest
        part(b, [Vector((-sx * 0.15, 1.25 + 0.03 * sx, 0.17)) + Vector(d) for d in ((0, 0.03, 0.03), (0, -0.03, 0.03), (0, 0.03, -0.03), (0, -0.03, -0.03), (-sx * 0.07, 0, 0))], 'skin')
    return b.finish('crowd_crossed', models, MATS)


def crowd_hat():
    b = person('crowd_hat'); legs(b); torso(b); head(b); sun_hat(b)
    for sx in (-1, 1):
        el = (sx * 0.25, 1.14, -0.07)
        limb(b, (sx * 0.215, 1.44, 0), el, 0.1, 'shirt')
        limb(b, el, (sx * 0.06, 1.0, -0.16), 0.085, 'skin')                                     # hands clasped behind the back
    return b.finish('crowd_hat', models, MATS)


def crowd_umbrella():
    b = person('crowd_umbrella'); legs(b); torso(b); head(b); hair(b)
    arm_down(b, 1)
    hand = Vector((-0.2, 1.22, 0.2))
    limb(b, (-0.215, 1.44, 0), (-0.27, 1.12, 0.1), 0.1, 'shirt')
    limb(b, (-0.27, 1.12, 0.1), hand, 0.085, 'shirt')
    part(b, box(hand + Vector((0, -0.04, 0)), (0.06, 0.06), hand + Vector((0, 0.04, 0)), (0.06, 0.06)), 'skin')
    top = Vector((hand.x * 0.6, 2.2, hand.z * 0.6))
    limb(b, hand + Vector((0, -0.25, 0)), top + Vector((0, 0.08, 0)), 0.02, 'pants')                # the shaft
    R, n = 0.62, 8
    rim = [top + Vector((R * math.cos(2 * math.pi * j / n), -0.22, R * math.sin(2 * math.pi * j / n))) for j in range(n)]
    lay = b.vcolors()
    tipv, rv = b.v(top + Vector((0, 0.06, 0))), [b.v(p) for p in rim]
    under = b.v(top + Vector((0, -0.12, 0)))
    for j in range(n):
        k = (j + 1) % n
        for vs, sh in (([rv[j], tipv, rv[k]], 1.0 if j % 2 else 0.9), ([rv[k], under, rv[j]], 0.6)):    # panels, and the underside
            f = b.face(vs, 'crowd')
            for l in f.loops: l[lay] = (1, sh, 1, 1)
    return b.finish('crowd_umbrella', models, MATS)


def crowd_far():
    b = person('crowd_far')
    part(b, box((0, 0.92, 0), (0.34, 0.19), (0, 0.0, 0.03), (0.3, 0.22)), 'pants')
    part(b, box((0, 0.9, 0), (0.42, 0.21), (0, 1.48, 0), (0.42, 0.17)), 'shirt')
    part(b, [Vector(p) for p in ((0, 1.48, 0), (0, 1.74, 0), (0.1, 1.6, 0), (-0.1, 1.6, 0), (0, 1.6, 0.1), (0, 1.6, -0.1))], 'skin', light=0.95)
    return b.finish('crowd_far', models, MATS)


made = [crowd_cap(), crowd_crossed(), crowd_hat(), crowd_umbrella(), crowd_far()]
for i, ob in enumerate(made):
    ob.location = (i * 1.2, -80, 0)
result = {o.name: tri_count(o) for o in made}
