# Back 9 Tour — the golfer's parts, low poly, built to the game's own sizes (index.html, GOLFER / golfer()).
# Each part is its own object, at the size it is in the game (scale 1), in the frame the game turns it in:
#   golfer_head   +X where he's looking, +Y up the head          (P.head: a Group, placed at `eyes`)
#   golfer_chest  +X out of the chest, +Y up the spine, +Z across (P.chest: turn(ch.F, ch.S, ch.W))
#   golfer_belly  same frame as the chest                        (P.belly)
#   golfer_hips   +X forward, +Y up, +Z across, belt included     (P.hips + P.belt: turn(Fh, up, Wh))
#   golfer_shoe   origin at the toe's tip, heel toward −X         (shoe(): the group)
#   golfer_hand   +Y along the grip                              (A.hand: qS, Y onto the shaft)
# Materials are named after the game's GOLFER.col keys, so the code can swap the shirt colour as it does now.
import math, random
from mathutils import Vector, Matrix
exec(open(HERE + '/common.py', encoding='utf-8').read())

COL = dict(shirt=0x35e0ff, pants=0x2f4a6b, skin=0xf2bf95, shoe=0xf4f6f8, sole=0x14202e, cap=0xffffff, hair=0x3a2a1c,
           glove=0xf4f6f8, belt=0x14202e, shaft=0xc9d1da, grip=0x1c1f24, trim=0xf4f6f8, accent=0x2f4a6b, eye=0x1a1410,
           buckle=0xc9a64a, club=0x1b2230, logo=0x14202e)
MATS = {k: material('b9_' + k, v, rough=0.35 if k in ('buckle', 'shaft', 'club') else 0.9, metal=0.6 if k in ('buckle', 'shaft') else 0.0)
        for k, v in COL.items()}
for k, m in MATS.items():
    m.name = 'b9_' + k

root = collection('Back9_Golfer')
clear_collection(root)
parts = collection('Golfer_Parts', root)


def ring(y, rx, rz, n=12, cx=0.0, cz=0.0, front_flat=0.0, back=1.0):
    """An elliptical ring at height y; front_flat flattens the front (+X) a little, back scales the −X half."""
    out = []
    for j in range(n):
        a = 2 * math.pi * j / n
        x = rx * math.cos(a)
        if x > 0: x *= (1 - front_flat * max(0, math.cos(a)) ** 4)
        else: x *= back
        out.append((cx + x, y, cz + rz * math.sin(a)))
    return out


# ------------------------------------------------------------------ HEAD
def build_head():
    b = Builder(['skin', 'hair', 'cap', 'eye', 'logo'])
    # skull: a little jaw and a flatter face
    def skull_keep(c): return True
    b.ellipsoid((0, 0, 0), (0.098, 0.108, 0.092), 'skin', seg=12, rings=8)
    for v in b.bm.verts:
        x, y, z = v.co
        if y < -0.03:                                  # a narrower jaw and chin
            k = 1 - 0.22 * min(1, (-0.03 - y) / 0.08)
            v.co.z *= k
            if x < 0: v.co.x *= 0.85 + 0.15 * k
        if x > 0.07 and abs(z) < 0.05 and -0.02 < y < 0.05:
            v.co.x -= 0.006                            # brow / eye sockets set back a touch
    # nose and ears
    b.hull([(0.084, 0.008, 0.009), (0.084, 0.008, -0.009), (0.088, -0.036, 0.017), (0.088, -0.036, -0.017), (0.121, -0.03, 0), (0.108, 0.0, 0)], 'skin')
    for s in (-1, 1):
        b.ellipsoid((-0.006, -0.004, s * 0.091), (0.018, 0.027, 0.011), 'skin', seg=6, rings=4)
        b.ellipsoid((0.088, -0.002, s * 0.031), (0.007, 0.010, 0.010), 'eye', seg=6, rings=3)
        # brows: a dark ridge over each eye
        b.hull([(0.087, 0.014, s * 0.018), (0.087, 0.014, s * 0.045), (0.092, 0.019, s * 0.02), (0.09, 0.019, s * 0.043), (0.084, 0.019, s * 0.03)], 'hair')
    # a mouth line
    b.hull([(0.09, -0.062, -0.016), (0.09, -0.062, 0.016), (0.093, -0.066, -0.012), (0.093, -0.066, 0.012), (0.088, -0.066, 0)], 'logo')
    # hair: the back and sides, below the cap
    b.ellipsoid((-0.008, -0.004, 0), (0.102, 0.106, 0.097), 'hair', seg=12, rings=8,
                keep=lambda c: c.x < 0.035 - (0.03 if c.y < -0.02 else 0) and -0.085 < c.y < 0.035 and not (c.x > 0.0 and c.y < -0.035))
    # cap: crown in 6 panels, a button, the brim
    b.ellipsoid((0.004, 0.012, 0), (0.108, 0.106, 0.104), 'cap', seg=12, rings=5, lat0=12, lat1=90)
    b.ellipsoid((0.004, 0.118, 0), (0.012, 0.007, 0.012), 'cap', seg=6, rings=2, lat0=0, lat1=90)
    # a small front logo patch, set just off the crown
    lp = lambda a, la, r: Vector((0.004 + r * 0.108 * math.cos(la) * math.cos(a), 0.012 + r * 0.106 * math.sin(la), r * 0.104 * math.cos(la) * math.sin(a)))
    b.hull([lp(a, la, r) for la, a in ((0.34, -0.2), (0.34, 0.2), (0.56, 0.17), (0.56, -0.17)) for r in (0.985, 1.02)], 'logo')
    # brim: a curved bill, thin, dipping at the tip
    N = 9
    top, bot = [], []
    for i in range(N):
        a = -1.2 + 2.4 * i / (N - 1)
        # inner edge: on the crown's front; outer: out ahead of it
        inner = Vector((0.004 + 0.104 * math.cos(a) * 0.96, 0, 0.1 * math.sin(a)))
        outer = Vector((0.07 + 0.12 * math.cos(a), 0, 0.092 * math.sin(a)))
        for p in (inner, outer):
            dip = -0.16 * max(0, p.x - 0.09) - 0.10 * p.z * p.z / 0.01 * 0.1
            p.y = 0.032 + dip
        top.append((inner, outer))
    T = [[b.v(p + Vector((0, 0.004, 0))) for p in pr] for pr in top]
    B = [[b.v(p - Vector((0, 0.004, 0))) for p in pr] for pr in top]
    for i in range(N - 1):
        b.face([T[i][0], T[i + 1][0], T[i + 1][1], T[i][1]], 'cap')       # top
        b.face([B[i][1], B[i + 1][1], B[i + 1][0], B[i][0]], 'logo')      # the dark underside of the bill
        b.face([T[i][1], T[i + 1][1], B[i + 1][1], B[i][1]], 'cap')       # the rim
    b.face([T[0][0], T[0][1], B[0][1], B[0][0]], 'cap'); b.face([T[-1][1], T[-1][0], B[-1][0], B[-1][1]], 'cap')
    return b.finish('golfer_head', parts, MATS)


# ------------------------------------------------------------------ CHEST (a polo: collar and placket)
CHEST = [[0, -0.2], [0.09, -0.196], [0.128, -0.16], [0.142, -0.09], [0.158, -0.02], [0.172, 0.05], [0.176, 0.09], [0.166, 0.12], [0.13, 0.14], [0.07, 0.15], [0, 0.152]]
BELLY = [[0, -0.17], [0.09, -0.166], [0.126, -0.12], [0.133, -0.04], [0.136, 0.04], [0.14, 0.12], [0.12, 0.18], [0, 0.2]]


def lathe_body(b, prof, depth, mat, n=12, front_flat=0.25, back=1.0):
    rings = [ring(y, r * depth, r, n, front_flat=front_flat, back=back) for r, y in prof[1:-1]]
    rings_v = b.loft(rings, mat, cap0=False, cap1=False)
    # close the ends at the profile's own end points
    for rr, (r, y), flip in ((rings_v[0], prof[0], True), (rings_v[-1], prof[-1], False)):
        c = b.v((0, y, 0))
        for j in range(n):
            k = (j + 1) % n
            b.face([rr[k], rr[j], c] if flip else [rr[j], rr[k], c], mat)
    return rings_v


def build_chest():
    b = Builder(['shirt', 'trim'])
    lathe_body(b, CHEST, 0.6, 'shirt', n=12, front_flat=0.3, back=1.05)
    # the placket: a strip down the front, following the chest's front surface
    def front_x(y):
        for (r0, y0), (r1, y1) in zip(CHEST, CHEST[1:]):
            if y0 <= y <= y1:
                t = (y - y0) / (y1 - y0); r = r0 + (r1 - r0) * t
                return r * 0.6 * (1 - 0.3) + 0.004
        return 0
    ys = [0.0, 0.05, 0.09, 0.115]
    L = [b.v((front_x(y), y, -0.016)) for y in ys]
    R = [b.v((front_x(y), y, 0.016)) for y in ys]
    for i in range(len(ys) - 1):
        b.face([L[i], R[i], R[i + 1], L[i + 1]], 'trim')
    # the collar: a folded band round the neck, open at the front
    n = 12
    lo, hi, fold = [], [], []
    for j in range(n + 1):
        a = -math.pi * 0.82 + 2 * math.pi * 0.82 * j / n + math.pi      # from one side of the front opening round the back
        c, s = math.cos(a), math.sin(a)
        lo.append((0.064 * c, 0.118, 0.085 * s))
        hi.append((0.052 * c, 0.172, 0.064 * s))
        fold.append((0.076 * c, 0.132, 0.098 * s))
    LO = [b.v(p) for p in lo]; HI = [b.v(p) for p in hi]; FO = [b.v(p) for p in fold]
    for j in range(n):
        b.face([LO[j], LO[j + 1], HI[j + 1], HI[j]], 'shirt')     # the stand
        b.face([HI[j], HI[j + 1], FO[j + 1], FO[j]], 'shirt')     # the fold-over
    return b.finish('golfer_chest', parts, MATS)


def build_belly():
    b = Builder(['shirt'])
    lathe_body(b, BELLY, 0.7, 'shirt', n=12, front_flat=0.0, back=1.0)
    return b.finish('golfer_belly', parts, MATS)


# ------------------------------------------------------------------ HIPS + BELT
def build_hips():
    b = Builder(['pants', 'belt', 'buckle'])
    # the pelvis, a rounded block in the old orb's size (0.118, 0.116, 0.166), the seat a little fuller
    rows = [(-0.116, 0.35), (-0.095, 0.72), (-0.06, 0.93), (-0.015, 1.0), (0.03, 0.98), (0.064, 0.92)]
    rings = [ring(y, 0.118 * k, 0.166 * k, 12, front_flat=0.2, back=1.08) for y, k in rows]
    b.loft(rings, 'pants', cap0=True, cap1=True)
    # belt: a band, and a buckle at the front
    lo = ring(0.062, 0.112, 0.155, 12, front_flat=0.2, back=1.08)
    hi = ring(0.094, 0.106, 0.148, 12, front_flat=0.2, back=1.08)
    LO = [b.v(p) for p in lo]; HI = [b.v(p) for p in hi]
    for j in range(12):
        k = (j + 1) % 12
        b.face([LO[j], LO[k], HI[k], HI[j]], 'belt')
    fx = 0.112 * (1 - 0.2) + 0.006
    b.hull([(fx - 0.006, 0.066, -0.019), (fx - 0.006, 0.066, 0.019), (fx - 0.006, 0.091, -0.019), (fx - 0.006, 0.091, 0.019),
            (fx + 0.004, 0.068, -0.016), (fx + 0.004, 0.068, 0.016), (fx + 0.004, 0.089, -0.016), (fx + 0.004, 0.089, 0.016)], 'buckle')
    return b.finish('golfer_hips', parts, MATS)


# ------------------------------------------------------------------ SHOE (a saddle shoe; origin at the toe's tip)
def build_shoe():
    b = Builder(['shoe', 'sole', 'accent'])
    # stations along the foot: x, half-width, height of the upper above the sole
    ST = [(-0.004, 0.02, 0.016), (-0.022, 0.04, 0.032), (-0.055, 0.05, 0.043), (-0.1, 0.051, 0.054),
          (-0.145, 0.047, 0.066), (-0.19, 0.044, 0.08), (-0.228, 0.043, 0.083), (-0.256, 0.038, 0.07), (-0.27, 0.026, 0.052)]
    Y0 = 0.022
    def section(x, w, h):
        pts = []
        for i in range(7):                                  # the upper's arch, then flat along the bottom
            a = math.pi * i / 6
            pts.append((x, Y0 + h * math.sin(a) ** 0.85, w * math.cos(a) * (1.04 if 0 < i < 6 else 1)))
        pts.append((x, Y0, -w * 0.5)); pts.append((x, Y0, w * 0.5))
        return pts
    rings = [section(*s) for s in ST]
    mats = ['shoe', 'shoe', 'shoe', 'accent', 'accent', 'shoe', 'accent', 'shoe']   # the saddle over the instep, a heel tab
    b.loft(rings, 'shoe', mats=mats)
    # the sole: the footprint, a little wider, 0.024 thick, the toe sprung up
    outline = []
    for x, w, h in ST:
        outline.append((x, w + 0.005))
    top, bot = [], []
    for side in (1, -1):
        seq = outline if side == 1 else outline[::-1]
        for x, w in seq:
            spring = 0.008 * max(0, (x + 0.05) / 0.05)
            top.append((x + (0.003 if x > -0.01 else 0) - (0.003 if x < -0.265 else 0), Y0 + 0.001 + spring, side * w))
            bot.append((x + (0.003 if x > -0.01 else 0) - (0.003 if x < -0.265 else 0), 0.0 + spring, side * (w - 0.002)))
    T = [b.v(p) for p in top]; Bv = [b.v(p) for p in bot]
    n = len(T)
    for j in range(n):
        k = (j + 1) % n
        b.face([Bv[j], Bv[k], T[k], T[j]], 'sole')
    b.face(T[::-1], 'sole'); b.face(Bv, 'sole')
    # laces: four bars across the top of the instep
    for x in (-0.115, -0.135, -0.155, -0.175):
        for s in ST:
            pass
        h = Y0 + 0.054 + (0.066 - 0.054) * (-(x + 0.1) / 0.045) if x > -0.145 else Y0 + 0.066 + (0.08 - 0.066) * (-(x + 0.145) / 0.045)
        b.hull([(x - 0.004, h - 0.003, -0.018), (x + 0.004, h - 0.003, -0.018), (x - 0.004, h - 0.003, 0.018), (x + 0.004, h - 0.003, 0.018),
                (x - 0.003, h + 0.004, -0.016), (x + 0.003, h + 0.004, -0.016), (x - 0.003, h + 0.004, 0.016), (x + 0.003, h + 0.004, 0.016)], 'shoe')
    return b.finish('golfer_shoe', parts, MATS)


# ------------------------------------------------------------------ HAND (a closed fist round the grip; +Y along the grip)
def build_hand():
    b = Builder(['glove'])
    # a squarish fist: wider across the knuckles (+X), a cuff ring toward the butt of the club (+Y is toward the head)
    rows = [(-0.05, 0.55), (-0.038, 0.9), (-0.012, 1.0), (0.018, 1.0), (0.04, 0.82), (0.05, 0.45)]
    rings = []
    for y, k in rows:
        rr = []
        for j in range(8):
            a = 2 * math.pi * j / 8 + math.pi / 8
            sq = 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.35         # a little square
            rr.append((0.043 * k * math.cos(a) * sq, y, 0.038 * k * math.sin(a) * sq))
        rings.append(rr)
    b.loft(rings, 'glove')
    return b.finish('golfer_hand', parts, MATS)


head = build_head(); chest = build_chest(); belly = build_belly(); hips = build_hips(); shoe = build_shoe(); hand = build_hand()
# lay the parts out side by side in the parts collection for a look
for i, ob in enumerate((head, chest, belly, hips, shoe, hand)):
    ob.location = (0, 3.0 + i * 0.5, 1.0)
result = {ob.name: tri_count(ob) for ob in (head, chest, belly, hips, shoe, hand)}
