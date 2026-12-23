# Writes the models of the game: player.glb (close up, with all moves) and player-far.glb (the same man, lighter, no moves).
# Usage: blender -b moves.blend --python export.py -- <folder>
import bpy, os, sys

FOLDER = sys.argv[sys.argv.index("--") + 1]
PICTURE = 1024  # the largest side of a texture
FAR = 0.17  # how much of each part is left far away
FAR_CAP = 0.55  # a cap falls to pieces sooner
NOT_FAR = {"Hair", "Eyes", "Eyebrows", "Helmet", "Bat", "Pad_l", "Pad_r", "Gloves"}

rig = bpy.data.objects["Player"]
parts = [o for o in bpy.data.objects if o.type == "MESH"]
for image in bpy.data.images:
    if image.size[0] > PICTURE:
        image.scale(PICTURE, round(PICTURE * image.size[1] / image.size[0]))
for thing in list(bpy.data.objects):
    if thing.type not in ("MESH", "ARMATURE"):
        bpy.data.objects.remove(thing)
rig.animation_data.action = None
for bone in rig.pose.bones:
    bone.matrix_basis.identity()


def write(name, has_moves):
    path = os.path.join(FOLDER, name)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_image_format="WEBP", export_image_quality=82, export_yup=True,
                              export_apply=False, export_animations=has_moves, export_animation_mode="ACTIONS", export_force_sampling=True,
                              export_optimize_animation_size=True, export_morph=False, export_all_influences=False)
    triangles = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print("WROTE", name, os.path.getsize(path) // 1024, "KB", triangles, "triangles", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"})


for part in parts:  # the exporter does not run modifiers on a skinned mesh
    for m in list(part.modifiers):
        if m.type == "EDGE_SPLIT":
            bpy.context.view_layer.objects.active = part
            bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)
            bpy.ops.object.modifier_apply(modifier=m.name)
write("player.glb", True)
for part in parts:
    if part.name in NOT_FAR:
        bpy.data.objects.remove(part, do_unlink=True)
        continue
    m = part.modifiers.new("Light", "DECIMATE")
    m.ratio = FAR_CAP if part.name == "Cap" else FAR
    bpy.context.view_layer.objects.active = part
    bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)
    bpy.ops.object.modifier_apply(modifier=m.name)
write("player-far.glb", False)
