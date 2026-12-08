# Models (Blender → GLB)

Low-poly models for the golfer and the trees, built from scripts in Blender 5.3 and exported as GLB to `models/`.
This file describes how each one maps onto the game's code.

## How the game uses them

`index.html` loads `models/golfer.glb`, `models/trees.glb`, `models/props.glb` and `models/crowd.glb` at the top of its main script. It
reads them with `loadGLB()`, a few lines of its own: the content security policy doesn't allow three's GLTFLoader from
the CDN.

- **Fallback.** If a file fails or takes longer than 8 s, `MODELS.golfer`, `MODELS.trees`, `MODELS.props` or
  `MODELS.crowd` is null. The game then draws the old figure, the cone trees, a plain pole and flag (no washer, bench
  or grass tufts), and the old body-and-head spectators.
- **Arcade.** `tools/arcade/build.js` copies golfer, trees and props into `arcade/models/`. The arcade has no gallery,
  so it neither loads nor copies `crowd.glb`. Rebuild the arcade after re-exporting.
- **Tests.** `tools/test/models.js` checks that the models load and are used; `tools/test/gallery.js` checks the crowd.

| File | What's in it | Triangles |
|---|---|---|
| `models/golfer.glb` | `golfer_head`, `golfer_chest`, `golfer_belly`, `golfer_hips` (belt included), `golfer_shoe`, `golfer_hand` | 544 · 270 · 144 · 180 · 278 · 96 |
| `models/trees.glb` | `tree_pine`, `tree_fir`, `tree_broadleaf`, `tree_trunk` | 128 · 140 · 200 · 42 |
| `models/props.glb` | `prop_pole`, `prop_flag`, `prop_marker`, `prop_tuft`, `prop_washer`, `prop_bench` | 90 · 30 · 80 · 7 · 60 · 156 |
| `models/crowd.glb` | `crowd_cap`, `crowd_crossed`, `crowd_hat`, `crowd_umbrella`, `crowd_far` | 176 · 188 · 206 · 210 · 32 |
| `models/golfer_showcase.glb` | the whole golfer at address with a driver, posed as one static model (for menus or a showcase) | 2,750 |

Every model is authored in the game's own coordinates, with +Y up. glTF's axes are the game's axes, so nothing needs
rotating. All faces are flat-shaded, and each colour is a material named `b9_<key>`, matching the keys in `GOLFER.col`.

## Golfer parts → `golfer()` in index.html

Each part sits at its real size (scale 1) in the frame the game already turns it in:

| Part | Replaces | Frame (origin, axes) |
|---|---|---|
| `golfer_head` | `P.head`'s skull/hair/dome/brim | at `eyes`, +X where he looks, +Y up the head (as `turn(P.head, face, top, …)`) |
| `golfer_chest` | `CHEST` lathe ×(0.6,1,1) | +X out of the chest, +Y up the spine, +Z across: `turn(ch.F, ch.S, ch.W)` |
| `golfer_belly` | `BELLY` lathe ×(0.7,1,1) | same as the chest |
| `golfer_hips` | `P.hips` + `P.belt` | at `hips + up·0.005`, `turn(Fh, up, Wh)`. The belt is built in, so `P.belt` can go |
| `golfer_shoe` | `shoe()`'s sole + capsule | origin at the toe's tip, heel toward −X, as `shoe()` |
| `golfer_hand` | the hand orb | +Y along the grip (the `qS` quaternion). Use `at(A.hand, b, 1)` instead of the orb's scale |

- **Shirt colour:** put the shared `M.shirt` material on every `b9_shirt` primitive, and `pose()` keeps swapping
  career cyan and arcade yellow.
- **Hand material:** the lead hand takes `M.glove` and the trail hand `M.skin`.
- **Limbs:** the limb bones can stay as they are in code. `CylinderGeometry(r1, r0, 1, 8)` with `flatShading: true`
  matches the new parts.

## Trees → `buildHole()`

These use the same unit space as the current `cone` and `trunkGeo`, so the instance matrices don't change:

- **Canopy:** radius 1 at `TREE.base` (0.28), top at y = 1. Instances are scaled `(0.3 h, h, 0.3 h)`.
- **Trunk:** radius 1 at the ground, height 1. Instances are scaled `(TREE.trunkR, h·(TREE.base + 0.05), TREE.trunkR)`.

**Colours.** Each tree carries a `COLOR_0` attribute: light on top, dark on the undersides. It multiplies the material
colour and the per-tree `setColorAt` colour. Set `vertexColors: true` on the leaf material. The new trees come out a
little darker than the cones, because the shading only darkens. Raise the material colour (or the instance lightness)
to taste.

**Mixing kinds.** Each kind has its own `InstancedMesh` and see-through ghost: `holeTreeMesh[kind]` and
`holeTreeGhost[kind]`. Every tree records its `kind`, `slot` and `yaw`.

- **Which kind.** The kind is chosen from a hash of the tree's position, so no tree moves. The mix is about 40% pine,
  30% fir and 30% broadleaf.
- **Specimens.** A hole's specimen trees stay pines, so they keep the cone they were designed with.

**Collision.** The pine and fir keep the old cone collision. The broadleaf uses its own measured crown outline
(`TREE.broad` in `treePart`). The tree-cut report on Hawthorne came out the same as before, to within a percent.

**Brightness.** The leaf and trunk colours are lifted (×1.6 and ×1.5) to make up for the darkening the model shading adds.

## Props → `PROPS` in index.html

Each prop is made at a unit size and scaled where it's used:

- **Flagstick** (`prop_pole`): radius 1, height 1, its foot at the origin. White with red bands under the flag. Scaled
  `(0.03, 2.6, 0.03)` on the hole and `(0.006, 2.1, 0.006)` on the green (3× thicker when chipping).
- **Flag** (`prop_flag`): 1 long, 1 high, hung from x = 0. The game squashes it to its shape (`flagGeo(aspect)`), then
  scales it evenly. A vertex shader (`flagMaterial`) waves it by the wind and droops it in a calm, and `animateFlags`
  turns it each frame so its free end points downwind.
- **Tee markers** (`prop_marker`): 0.17 m across, sitting on the ground.
- **Ball washer and bench** (`prop_washer`, `prop_bench`): placed beside the tee by `PROP_TEE`, coloured by their
  materials.
- **Grass tufts** (`prop_tuft`): about 0.3 m tall. One `InstancedMesh` a hole (`TUFT`, in `buildHole`), up to 4,500
  of them along the rough beside the corridor and over the fescue, each coloured by the ground it stands in. Hidden in
  the green views.

The pole, flag, markers and tufts carry `COLOR_0` (light and shade) that multiplies the game's colour.

## Crowd → `FIGS` and `buildGallery()` in index.html

The gallery's spectators (tour only: the Blackwater Championship, and every invitational once you've won it). Each
stands at the origin, about 1.74 m tall, facing +Z; the game turns each one to face the play in front of them.

- **Kinds.** `crowd_cap` (arms at the sides), `crowd_crossed` (arms folded, hair), `crowd_hat` (sun hat, hands behind
  the back), `crowd_umbrella` (a golf umbrella up). `FIGS.weights` sets the mix: 37 · 28 · 27 · 8%.
- **The far stand-in.** `crowd_far` is legs, a body and a head (32 triangles). `galleryLOD` draws everyone more than
  `FIGS.near` (70 m) from the camera, or behind it, as the stand-in, and re-sorts the people when the camera moves 6 m
  or turns. On the 5th (2,204 people) the crowd draws about 108k triangles; the old figures drew 203k.
- **Colours.** `COLOR_0` doesn't colour the figure. Its red and blue say which of the person's own five colours a face
  takes: skin 0,0 · shirt 1,0 · trousers 0,1 · cap, hat or umbrella 1,1 · hair 1,1 with alpha 0. Its green is the
  shading (a little darker low down). `crowdMaterial()` paints them from five per-person instance attributes.
- **Chipping.** The chip view draws its own ground round the green with the course sunk below it. The people that ground
  covers are raised onto it (`galleryChipLift`); before, the whole ring round the green was hidden under it.

## Rebuilding

Open Blender with the MCP add-on (or the Scripting tab) and run:

```python
HERE = r'C:\path\to\Golf_game\tools\models\blender'
exec(open(HERE + r'\build_all.py', encoding='utf-8').read())
```

The run rebuilds every model, re-exports `models/*.glb`, re-renders `previews/*.png`, and saves
`back9_models.blend`. The sizes, colours and shapes are at the top of `golfer.py`, `trees.py`, `props.py` and
`crowd.py`.

## Viewer

`viewer.html` shows the GLBs in the game's three.js (r160) and lighting. It has old/new tree buttons and a
career/arcade shirt switch. Serve the repo root and open `/tools/models/viewer.html`, for example with:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\5.3\python\bin\python.exe' -m http.server 8765 --directory .
```
