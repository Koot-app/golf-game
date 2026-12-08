# Preview renders: a studio with a sun, a soft sky and a ground disc; only the named collections are shown.
import bpy, math
from mathutils import Vector

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = RES
sc.render.film_transparent = False
sc.view_settings.view_transform = 'Standard'
for o in ('Cube', 'Light'):
    if o in bpy.data.objects:
        bpy.data.objects[o].hide_render = True; bpy.data.objects[o].hide_viewport = True

stage = bpy.data.collections.get('Preview_Stage') or bpy.data.collections.new('Preview_Stage')
if stage.name not in sc.collection.children: sc.collection.children.link(stage)
w = sc.world or bpy.data.worlds.new('World'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (0.55, 0.7, 0.85, 1); bg.inputs[1].default_value = 0.9
sun = bpy.data.objects.get('PreviewSun')
if sun is None:
    sun = bpy.data.objects.new('PreviewSun', bpy.data.lights.new('PreviewSun', 'SUN')); stage.objects.link(sun)
sun.data.energy = 3.2; sun.data.angle = math.radians(8)
sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(140))
ground = bpy.data.objects.get('PreviewGround')
if ground is None:
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1, fill_type='NGON')
    ground = bpy.context.active_object; ground.name = 'PreviewGround'
    for c in ground.users_collection: c.objects.unlink(ground)
    stage.objects.link(ground)
    gm = bpy.data.materials.get('preview_grass') or bpy.data.materials.new('preview_grass'); gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.11, 0.3, 0.07, 1)
    gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    ground.data.materials.append(gm)
ground.scale = (GROUND, GROUND, 1)
cam = bpy.data.objects.get('PreviewCam')
if cam is None:
    cam = bpy.data.objects.new('PreviewCam', bpy.data.cameras.new('PreviewCam')); stage.objects.link(cam)
sc.camera = cam
cam.data.lens = LENS
cam.location = Vector(CAM)
d = Vector(TARGET) - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

for c in bpy.data.collections:
    c.hide_render = not (c.name in SHOW or c.name == 'Preview_Stage')
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
result = {'out': OUT}
