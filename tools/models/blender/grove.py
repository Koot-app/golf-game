# A preview grove: the new trees placed as the game places them (canopy scale (0.3 h, h, 0.3 h), trunk (0.25,
# 0.33 h, 0.25)), next to the game's old cone trees for comparison, with the golfer for scale.
import math, random
from mathutils import Vector, Matrix
exec(open(HERE + '/common.py', encoding='utf-8').read())

root = bpy.data.collections['Back9_Trees']
grove = collection('Trees_Preview', root)
clear_collection(grove)
M = {o.name: o for o in bpy.data.collections['Tree_Models'].objects}

# the game's old tree, for the comparison: a 7-sided cone over a 6-sided trunk
old_leaf = material('preview_old_leaf', 0x2c5d2e); old_bark = material('preview_old_bark', 0x4a3626)
bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=1, depth=0.72, location=(0, 0, 0.28 + 0.36))
oc = bpy.context.active_object; oc.name = 'old_cone'; oc.data.materials.append(old_leaf)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.9, depth=1, location=(0, 0, 0.5))
ot = bpy.context.active_object; ot.name = 'old_trunk'; ot.data.materials.append(old_bark)
for o in (oc, ot):
    o.data.transform(Matrix.Translation(o.location)); o.location = (0, 0, 0)     # (the pivot at the ground, as the game's)
    for c in o.users_collection: c.objects.unlink(o)
    grove.objects.link(o); o.hide_render = True; o.hide_viewport = True
    for p in o.data.polygons: p.use_smooth = False

rnd = random.Random(5)
tints = {}
def tinted(base, k):
    key = (base.name, k)
    if key not in tints:
        m = base.copy(); m.name = f'{base.name}_v{k}'
        nt = m.node_tree
        mix = next((n for n in nt.nodes if n.type == 'MIX'), None)
        sock = mix.inputs[6] if mix else next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']
        c = list(sock.default_value)
        f = [0.82, 1.0, 1.15, 0.92][k]
        sock.default_value = (c[0] * f * (1.1 if k == 2 else 1), c[1] * f, c[2] * f * 0.9, 1)
        tints[key] = m
    return tints[key]

def plant(src, trunk_src, x, gz, h0, k):
    r = h0 * 0.3
    ob = bpy.data.objects.new(src.name + '_i', src.data); grove.objects.link(ob)
    ob.location = (x, -gz, 0); ob.scale = (r, r, h0)
    ob.material_slots[0].link = 'OBJECT'; ob.material_slots[0].material = tinted(src.data.materials[0], k)
    t = bpy.data.objects.new(trunk_src.name + '_i', trunk_src.data); grove.objects.link(t)
    t.location = (x, -gz, 0); t.scale = (0.25, 0.25, h0 * 0.33)
    t.hide_render = False; ob.hide_render = False; t.hide_viewport = False; ob.hide_viewport = False

# left: the old cones; right: the new mix
spots = []
for i in range(LAYOUT_N):
    spots.append((rnd.uniform(-1, 1), rnd.uniform(0, 1), 10 + rnd.random() * 12, rnd.randrange(4)))
for sx, sz, h0, k in spots:
    plant(oc, ot, -14 + sx * 11, -18 - sz * 30, h0, k)
kinds = ['tree_pine', 'tree_fir', 'tree_broadleaf']
for i, (sx, sz, h0, k) in enumerate(spots):
    plant(M[kinds[i % 3]], M['tree_trunk'], 14 + sx * 11, -18 - sz * 30, h0, k)
result = {'trees': len(grove.objects) // 2}
