# Export the GLBs the game loads (each part at its own origin, in the game's coordinates) and the preview renders.
import bpy, os

def export(objs, path, vcol):
    keep = {o: o.location.copy() for o in objs}
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if o.name not in ('ball',):
            o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    zero = vcol != 'SHOWCASE'
    if zero:
        for o in objs: o.location = (0, 0, 0)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials='EXPORT',
                              export_vertex_color='NAME' if vcol is True else 'NONE', export_vertex_color_name='Col',
                              export_all_vertex_colors=False)
    for o, l in keep.items(): o.location = l
    return os.path.getsize(path)

# make sure everything exported is visible to the view layer
for c in bpy.data.collections: c.hide_render = False
for lc in bpy.context.view_layer.layer_collection.children: lc.exclude = False

parts = [bpy.data.objects[n] for n in ('golfer_head', 'golfer_chest', 'golfer_belly', 'golfer_hips', 'golfer_shoe', 'golfer_hand')]
trees = [bpy.data.objects[n] for n in ('tree_pine', 'tree_fir', 'tree_broadleaf', 'tree_trunk')]
showcase = list(bpy.data.collections['Golfer_Address'].objects)
props = [bpy.data.objects[n] for n in ('prop_pole', 'prop_flag', 'prop_marker', 'prop_tuft', 'prop_washer', 'prop_bench')]
crowd = [bpy.data.objects[n] for n in ('crowd_cap', 'crowd_crossed', 'crowd_hat', 'crowd_umbrella', 'crowd_far')]
sizes = {
    'golfer.glb': export(parts, os.path.join(REPO, 'models', 'golfer.glb'), False),
    'trees.glb': export(trees, os.path.join(REPO, 'models', 'trees.glb'), True),
    'props.glb': export(props, os.path.join(REPO, 'models', 'props.glb'), True),
    'crowd.glb': export(crowd, os.path.join(REPO, 'models', 'crowd.glb'), True),
    'golfer_showcase.glb': export(showcase, os.path.join(REPO, 'models', 'golfer_showcase.glb'), 'SHOWCASE'),
}
result = sizes
