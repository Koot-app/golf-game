# Back 9 Tour — rebuild every model, export the GLBs to models/, render the previews, save the .blend.
# In Blender (Scripting tab, or the Blender MCP), run:
#   HERE = r'C:\path\to\Golf_game\tools\models\blender'; exec(open(HERE + r'\build_all.py', encoding='utf-8').read())
# Each step is its own file (golfer.py, pose.py, trees.py, grove.py, export.py, render.py), all authored in the
# game's coordinates; see ../README.md for how each part maps onto the game's code.
import bpy, os

REPO = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
PREV = os.path.join(REPO, 'tools', 'models', 'previews')
run = lambda f: exec(open(os.path.join(HERE, f), encoding='utf-8').read(), globals())

run('golfer.py')        # the parts (Golfer_Parts)
run('pose.py')          # the parts assembled at address (Golfer_Address)
run('trees.py')         # pine, fir, broadleaf, trunk (Tree_Models)
LAYOUT_N = 14
run('grove.py')         # the old cones beside the new trees (Trees_Preview)
run('props.py')         # flagstick, flag, tee marker, grass tuft, ball washer, bench (Prop_Models)
run('crowd.py')         # the gallery's spectators: cap, arms folded, sun hat, umbrella, and the far stand-in (Crowd_Models)
run('export.py')        # models/golfer.glb, trees.glb, props.glb, crowd.glb, golfer_showcase.glb
exported = result

shots = [
    ('golfer_three_quarter', ['Back9_Golfer', 'Golfer_Address'], (900, 1000), 50, 3, (3.0, -2.3, 1.35), (0.25, 0.0, 0.85)),
    ('golfer_face_on', ['Back9_Golfer', 'Golfer_Address'], (800, 1000), 50, 3, (4.2, 0.25, 1.0), (0.2, 0.0, 0.85)),
    ('golfer_head', ['Back9_Golfer', 'Golfer_Parts'], (600, 600), 85, 0.01, (0.75, 2.7, 1.06), (0, 3.0, 1.0)),
    ('trees_old_vs_new', ['Back9_Golfer', 'Golfer_Address', 'Back9_Trees', 'Trees_Preview'], (1400, 800), 32, 90, (0.0, -32.0, 6.0), (0.0, 30.0, 9.0)),
]
os.makedirs(PREV, exist_ok=True)
for name, SHOW, RES, LENS, GROUND, CAM, TARGET in shots:
    OUT = os.path.join(PREV, name + '.png')
    run('render.py')

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(REPO, 'tools', 'models', 'back9_models.blend'), compress=True)
result = {'exported': exported, 'previews': [s[0] for s in shots]}
