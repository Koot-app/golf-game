# Back 9 Tour — shared helpers for the Blender model builds.
# Everything is authored in the GAME's own space (three.js: +Y up, the golfer's +X toward the ball / where he looks)
# and converted to Blender's Z-up at the end (to_blender). The glTF exporter's +Y-up conversion turns it back, so
# the exported GLB's coordinates are exactly the game's.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

# game (x, y, z) -> Blender (x, -z, y)
CONV = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexcol(h):
    return tuple(srgb_to_lin(((h >> s) & 255) / 255) for s in (16, 8, 0)) + (1.0,)


def material(name, hex_color, vcol=False, rough=0.9, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = hexcol(hex_color)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    for n in [n for n in nt.nodes if n.type in ('VERTEX_COLOR', 'MIX')]:
        nt.nodes.remove(n)
    if vcol:      # base colour x the mesh's colour attribute (the glTF exporter writes COLOR_0 and keeps the factor)
        vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs[6].default_value = hexcol(hex_color)
        nt.links.new(vc.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    return m


def collection(name, parent=None):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


def clear_collection(c):
    for o in list(c.objects):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me and me.users == 0 and isinstance(me, bpy.types.Mesh):
            bpy.data.meshes.remove(me)
    for ch in list(c.children):
        clear_collection(ch)
        bpy.data.collections.remove(ch)


class Builder:
    """A bmesh in game space, with a material slot list."""

    def __init__(self, mats):
        self.bm = bmesh.new()
        self.mats = mats                       # list of material names, index = slot
        self.col = None

    def slot(self, name):
        return self.mats.index(name)

    def vcolors(self):
        if self.col is None:
            self.col = self.bm.loops.layers.color.new('Col')
        return self.col

    def face(self, verts, mat, shade=None):
        f = self.bm.faces.new(verts)
        f.material_index = self.slot(mat)
        if shade is not None:
            lay = self.vcolors()
            for l in f.loops:
                s = shade(l.vert.co) if callable(shade) else shade
                l[lay] = s if len(s) == 4 else (*s, 1.0)
        return f

    def v(self, p):
        return self.bm.verts.new(Vector(p))

    # rings: list of rings (each a list of points, same count), joined around; caps with a fan to a centre point
    def loft(self, rings, mat, closed=True, cap0=True, cap1=True, mats=None, shade=None):
        R = [[self.v(p) for p in r] for r in rings]
        n = len(R[0])
        for i in range(len(R) - 1):
            m = mats[i] if mats else mat
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                self.face([R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]], m, shade)
        for ring, flip, do in ((R[0], True, cap0), (R[-1], False, cap1)):
            if not do:
                continue
            c = sum((v.co for v in ring), Vector()) / n
            cv = self.v(c)
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                self.face([ring[k], ring[j], cv] if flip else [ring[j], ring[k], cv], mat, shade)
        return R

    # an ellipsoid with its poles on Y (latitudes lat0..lat1 degrees), optionally only where keep(face centre)
    def ellipsoid(self, c, r, mat, seg=10, rings=7, lat0=-90, lat1=90, keep=None, jitter=0.0, rnd=None, shade=None, rot=None):
        rnd = rnd or random.Random(1)
        pts = []
        lats = [lat0 + (lat1 - lat0) * i / rings for i in range(rings + 1)]
        bottom_pole = lat0 <= -89.9
        top_pole = lat1 >= 89.9
        grid = []
        for i, la in enumerate(lats):
            if (i == 0 and bottom_pole) or (i == rings and top_pole):
                p = Vector((0, r[1] * math.sin(math.radians(la)), 0))
                if rot: p = rot @ p
                grid.append([self.v(Vector(c) + p)])
                continue
            row = []
            for j in range(seg):
                lo = 2 * math.pi * j / seg + (math.pi / seg if i % 2 else 0) * 0
                cl = math.cos(math.radians(la))
                jj = 1 + (rnd.uniform(-jitter, jitter) if jitter else 0)
                p = Vector((r[0] * cl * math.cos(lo) * jj, r[1] * math.sin(math.radians(la)) * (1 + (rnd.uniform(-jitter, jitter) if jitter else 0) * 0.5), r[2] * cl * math.sin(lo) * jj))
                if rot: p = rot @ p
                row.append(self.v(Vector(c) + p))
            grid.append(row)
        made = []
        for i in range(len(grid) - 1):
            a, b = grid[i], grid[i + 1]
            for j in range(seg):
                k = (j + 1) % seg
                if len(a) == 1:
                    vs = [a[0], b[k], b[j]]
                elif len(b) == 1:
                    vs = [a[j], a[k], b[0]]
                else:
                    vs = [a[j], a[k], b[k], b[j]]
                if keep is not None:
                    cen = sum((v.co for v in vs), Vector()) / len(vs)
                    if not keep(cen):
                        continue
                made.append(self.face(vs, mat, shade))
        return made

    # a convex lump from a point list (convex hull)
    def hull(self, pts, mat, shade=None):
        tmp = bmesh.new()
        vs = [tmp.verts.new(Vector(p)) for p in pts]
        bmesh.ops.convex_hull(tmp, input=vs)
        m = {}
        for v in tmp.verts:
            m[v] = self.v(v.co)
        for f in tmp.faces:
            self.face([m[v] for v in f.verts], mat, shade)
        tmp.free()

    def finish(self, name, coll, mats_by_name, game_matrix=None):
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if not v.link_faces], dist=0)
        for v in [v for v in bm.verts if not v.link_faces]:
            bm.verts.remove(v)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.transform(CONV)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for f in me.polygons:
            f.use_smooth = False                     # low poly: flat facets
        for n in self.mats:
            me.materials.append(mats_by_name[n])
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)
        if game_matrix is not None:
            ob.matrix_world = CONV @ game_matrix @ CONV.inverted()
        return ob


def game_basis(X, Y, Z, p, s=(1, 1, 1)):
    """A game-space transform from axis vectors (the game's turn()) and a position (the game's at())."""
    return Matrix((
        (X[0] * s[0], Y[0] * s[1], Z[0] * s[2], p[0]),
        (X[1] * s[0], Y[1] * s[1], Z[1] * s[2], p[1]),
        (X[2] * s[0], Y[2] * s[1], Z[2] * s[2], p[2]),
        (0, 0, 0, 1)))


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)
