# Naina's photo for the LAPATA posters in the tunnel: alive, and then as the posters change her, one step at a time.
# Usage: blender -b <blend> --python poster_faces.py -- <folder> <name> [mouth 0-1] [strands 0/1] [tilt in degrees]
# The living face comes from naina.blend as it was before naina_dread.py, the others from naina.blend itself.
# make_textures.py's poster part then prints them (python make_posters.py <folder>).
import bpy, math, sys
from mathutils import Vector

folder, name, *rest = sys.argv[sys.argv.index("--") + 1:]
mouth, strands, tilt = [float(v) for v in rest] + [0, 0, 0][len(rest):]
scene = bpy.context.scene
body = bpy.data.objects["Naina_Body"]
rig = bpy.data.objects["Naina_Body.rig"]
rig.data.pose_position = 'REST'
body.data.shape_keys.key_blocks["MouthOpen"].value = mouth
if "Naina_Strands" in bpy.data.objects:
    bpy.data.objects["Naina_Strands"].hide_render = not strands
for light in [o for o in bpy.data.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(light)

eyes = bpy.data.objects["Naina_Body.high-poly"]
corners = [eyes.matrix_world @ Vector(c) for c in eyes.bound_box]
face = sum(corners, Vector()) / 8 + Vector((0, 0, -.045))


def add(kind, data, at, aim):
    o = bpy.data.objects.new(kind, data)
    scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (aim - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o


flash = bpy.data.lights.new("flash", 'AREA')  # a photo studio's one lamp, a little to the side
flash.energy, flash.size = 14, .5
add("flash", flash, face + Vector((.45, -1.1, .45)), face)
fill = bpy.data.lights.new("fill", 'AREA')
fill.energy, fill.size = 4, 1
add("fill", fill, face + Vector((-.8, -1, 0)), face)
lens = bpy.data.cameras.new("photo")
lens.lens = 85
camera = add("photo", lens, face + Vector((0, -1.15, .02)), face)
camera.rotation_euler.rotate_axis('Z', math.radians(tilt))
scene.camera = camera
world = scene.world or bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
back = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
back.inputs[0].default_value = (.35, .35, .35, 1)
back.inputs[1].default_value = .7
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 512, 600, 100
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = f"{folder}/{name}.png"
bpy.ops.render.render(write_still=True)
