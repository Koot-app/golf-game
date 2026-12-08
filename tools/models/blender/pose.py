# The golfer assembled at address, posed with the game's own numbers (GOLFER, pose() at s = 0, a driver),
# for the preview and a static showcase model. Limbs are 8-sided tapered bones, as the game's would be.
import math
from mathutils import Vector, Matrix, Quaternion
exec(open(HERE + '/common.py', encoding='utf-8').read())

root = bpy.data.collections['Back9_Golfer']
show = collection('Golfer_Address', root)
clear_collection(show)
P = {o.name: o for o in bpy.data.collections['Golfer_Parts'].objects}
MATS = {k[3:]: m for k, m in bpy.data.materials.items() if k.startswith('b9_')}
MATS = {m.name[3:]: m for m in bpy.data.materials if m.name.startswith('b9_')}

V = lambda *a: Vector(a)
norm = lambda a: a.normalized()
D2R = math.pi / 180
G = dict(hip=0.1, sh=0.178, shDrop=0.05, spine=0.52, thigh=0.44, shin=0.44, arm=0.33, reach=0.65, give=0.045, grip=0.07, headUp=0.2)


def chestOf(bend, tilt, sh):
    S = norm(V(math.sin(bend * D2R), math.cos(bend * D2R), math.sin(tilt * D2R)))
    W0 = norm(V(0, 0, 1) - S * S.z)
    F0 = S.cross(W0)
    c, n = math.cos(sh * D2R), math.sin(sh * D2R)
    return S, W0 * c - F0 * n, F0 * c + W0 * n


def joint(a, b, l1, l2, pole):
    d = b - a; L = d.length; u = d / L; Lc = min(L, (l1 + l2) * 0.9995)
    x = (l1 * l1 - l2 * l2 + Lc * Lc) / (2 * Lc); h = math.sqrt(max(0, l1 * l1 - x * x))
    p = pole - u * pole.dot(u); p = p.normalized() if p.length > 1e-6 else V(0, 0, 1)
    return a + u * (x * L / Lc) + p * h


def place(src, name, M):
    ob = bpy.data.objects.new(name, src.data)        # (a linked copy: the part's own mesh)
    show.objects.link(ob)
    ob.matrix_world = CONV @ M @ CONV.inverted()
    return ob


def bone(name, a, b, r0, r1, mat, n=8):
    bb = Builder([mat])
    d = b - a; L = d.length
    rings = [[(r * math.cos(2 * math.pi * j / n), y, r * math.sin(2 * math.pi * j / n)) for j in range(n)] for r, y in ((r0, 0), (r1, L))]
    bb.loft(rings, mat)
    q = V(0, 1, 0).rotation_difference(d / L)
    M = Matrix.Translation(a) @ q.to_matrix().to_4x4()
    ob = bb.finish(name, show, MATS, M)
    return ob


def orb(name, p, r, mat):
    bb = Builder([mat]); bb.ellipsoid((0, 0, 0), (r, r, r), mat, seg=8, rings=5)
    return bb.finish(name, show, MATS, Matrix.Translation(p))


# ---- address, a driver (k = 1)
fw, bend0, tilt0 = 0.225, 33, 7
hang = norm(V(0.1, -0.95, 0.27)); reach0 = G['reach']
S, W, F = chestOf(bend0, tilt0, 0)
hips = V(-0.145, 0.965, 0)
yaw = -0.12; ax, ay = -0.22, 0.085
ankL = V(0.155 - 0.22 * math.cos(0.28), 0.085, -fw + 0.22 * math.sin(0.28))
ankT = V(0.155 + ax * math.cos(yaw), ay, fw - ax * math.sin(yaw))
Wh, Fh, up = V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)
legR = (G['thigh'] + G['shin']) * 0.997
for side, an in ((-1, ankL), (1, ankT)):
    x = hips.x + side * G['hip'] * Wh.x - an.x; z = hips.z + side * G['hip'] * Wh.z - an.z
    hips.y = min(hips.y, an.y + 0.03 + math.sqrt(max(0, legR * legR - x * x - z * z)))
neck = hips + S * G['spine']
shL = neck - W * G['sh'] - S * G['shDrop']; shT = neck + W * G['sh'] - S * G['shDrop']
handL = shL + hang * reach0
head = V(handL.x + 0.78, 0.03, -0.04)          # the clubhead behind the ball (a driver's lie)
Cd = norm(head - handL); Ln = (head - handL).length
armR = G['arm'] * 2 * 0.998
for _ in range(4):
    hT = handL + Cd * G['grip']; over = (hT - shT).length - armR - G['give']
    if over <= 1e-6: break
    handL = handL + norm(shT - hT) * over
    Cd = norm(head - handL); Ln = (head - handL).length
handT = handL + Cd * G['grip']
d = handT - shT
if d.length > armR: shT = shT + d * (min(G['give'], d.length - armR) / d.length)

hjL = hips - Wh * G['hip'] - up * 0.03; hjT = hips + Wh * G['hip'] - up * 0.03
knL = joint(hjL, ankL, G['thigh'], G['shin'], Fh * 0.75 + V(0.35, 0, 0.12))
knT = joint(hjT, ankT, G['thigh'], G['shin'], Fh * 0.75 + V(0.35, 0, -0.12))
for nm, a, j, b in (('L', hjL, knL, ankL), ('T', hjT, knT, ankT)):
    bone('thigh' + nm, a, j, 0.084, 0.062, 'pants'); orb('knee' + nm, j, 0.062, 'pants'); bone('shin' + nm, j, b, 0.06, 0.045, 'pants')

place(P['golfer_hips'], 'hips', game_basis(Fh, up, Wh, hips + up * 0.005))
place(P['golfer_belly'], 'belly', game_basis(F, S, W, hips + S * 0.17))
place(P['golfer_chest'], 'chest', game_basis(F, S, W, hips + S * (G['spine'] - 0.15)))
for nm, z, rot in (('L', -fw, 0.28), ('T', fw, yaw)):
    R = Matrix.Rotation(rot, 4, 'Y')
    X = (R @ V(1, 0, 0)); Z = (R @ V(0, 0, 1))
    place(P['golfer_shoe'], 'shoe' + nm, game_basis(X, up, Z, V(0.155, 0, z)))

eyes = neck + norm(S * 0.55 + up * 0.45) * G['headUp']
bone('neck', neck - S * 0.04, eyes, 0.046, 0.042, 'skin')
toBall = norm(head - eyes)
face = norm(toBall.lerp(V(1, 0, 0), 0.3)); axis = norm(eyes - neck); top = norm(axis - face * axis.dot(face))
place(P['golfer_head'], 'head', game_basis(face, top, face.cross(top), eyes))

dn = V(0, -1, 0); out = 0.5
elL = joint(shL, handL, G['arm'], G['arm'], dn * 0.7 - W * out - F * 0.3)
elT = joint(shT, handT, G['arm'], G['arm'], dn * 0.75 + W * out - F * 0.3)
qh = V(0, 1, 0).rotation_difference(Cd).to_matrix()
for nm, a, j, b, hm in (('L', shL, elL, handL, 'glove'), ('T', shT, elT, handT, 'skin')):
    orb('shoulder' + nm, a, 0.058, 'shirt')
    bone('sleeve' + nm, a, a.lerp(j, 0.52), 0.054, 0.049, 'shirt')
    bone('upper' + nm, a.lerp(j, 0.45), j, 0.043, 0.039, 'skin')
    orb('elbow' + nm, j, 0.04, 'skin')
    bone('fore' + nm, j, b, 0.039, 0.031, 'skin')
    h = place(P['golfer_hand'], 'hand' + nm, game_basis(qh.col[0], qh.col[1], qh.col[2], b))
    if hm == 'skin':           # the trail hand is bare: its own copy with the skin material
        h.data = h.data.copy(); h.data.materials[0] = MATS['skin']

butt = handL - Cd * 0.07
bone('grip', butt, butt + Cd * 0.27, 0.0125, 0.0105, 'grip', n=6)
bone('shaft', butt + Cd * 0.27, head, 0.0075, 0.0055, 'shaft', n=6)
# a driver head, low poly
bb = Builder(['club'])
bb.ellipsoid((0.01, 0.0, 0.05), (0.064, 0.035, 0.058), 'club', seg=10, rings=5)
bb.finish('driver', show, MATS, Matrix.Translation(head))
# the ball, teed
bb = Builder(['cap']); bb.ellipsoid((0, 0, 0), (0.0214, 0.0214, 0.0214), 'cap', seg=8, rings=6)
bb.finish('ball', show, MATS, Matrix.Translation(V(head.x + 0.012, 0.05, head.z - 0.035)))
result = {'objects': len(show.objects), 'tris': sum(tri_count(o) for o in show.objects), 'eyes': list(eyes), 'Ln': Ln}
