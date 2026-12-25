# Takes single things out of a file of She Moves in the Dark (not packed, see catalogue.py). Then shrink_models.mjs, split_sets.py and measure_props.mjs.
# Usage: blender -b --factory-startup --python pick.py -- <room>-props.glb <name> [<name> ...]     (writes ../public/models/<room>-props.glb)
# A door that stands ajar is shut, and what hangs behind it (UNSEEN) goes. What has more triangles than HEAVIEST gets fewer.
import bpy, os, sys

SOURCE, *NAMES = sys.argv[sys.argv.index("--") + 1:]
UNSEEN = "nightgown"
HEAVIEST = 12000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", os.path.basename(SOURCE))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SOURCE)
for o in list(bpy.data.objects):
    root = o
    while root.parent:
        root = root.parent
    if root.name not in NAMES or o.name.startswith(UNSEEN):
        bpy.data.objects.remove(o)
for o in bpy.data.objects:
    print("PICKED", o.name, [round(s, 2) for s in o.dimensions], "of", o.parent and o.parent.name)
    if "door" in o.name:
        o.rotation_mode, o.rotation_euler = 'XYZ', (0, 0, 0)
for o in bpy.data.objects:
    count = sum(len(p.vertices) - 2 for p in o.data.polygons) if o.type == 'MESH' else 0
    if count > HEAVIEST:
        o.modifiers.new("lighter", 'DECIMATE').ratio = HEAVIEST / count
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_animations=False, export_image_format='WEBP', export_image_quality=80)
print("MADE", round(os.path.getsize(OUT) / 1e6, 2), "MB")
