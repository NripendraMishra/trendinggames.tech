# The mistress of the house: gown, veil, hair and face of She Moves in the Dark, with new arms that can reach out (shape key "reach").
# Usage: blender -b --factory-startup --python mistress.py -- <her model there, not packed>     (writes ../public/models/mistress.glb)
# Not packed: as ../../she-moves-in-the-dark/art/mistress.py writes it. She looks towards -y here, +z in the game.
import bpy, math, os, sys

SOURCE = sys.argv[sys.argv.index("--") + 1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", "mistress.glb")
TILT_SIZE = 1024  # pixels: the bumps of the face; the whole picture is four times as large and looks the same

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SOURCE, merge_vertices=False)
figure = bpy.data.objects["figure"]
cloth, skin = bpy.data.materials["gown"], bpy.data.materials["skin"]


def only(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def keep_the_gown():
    """The old arms hang for ever: all loose parts go but the largest one."""
    only(figure)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.mesh.separate(type='LOOSE')
    bpy.ops.object.mode_set(mode='OBJECT')
    parts = sorted(bpy.context.selected_objects, key=lambda o: len(o.data.vertices))
    for o in parts[:-1]:
        bpy.data.objects.remove(o)
    parts[-1].name = "gown"
    return parts[-1]


def tube(path, is_closed):
    """A round limb through (x, y, z, thickness) points, as a mesh."""
    curve = bpy.data.curves.new("limb", 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u, curve.use_fill_caps = '3D', 1, 3, 6, is_closed
    curve.twist_mode = 'Z_UP'
    line = curve.splines.new('BEZIER')
    line.bezier_points.add(len(path) - 1)
    for point, (x, y, z, thick) in zip(line.bezier_points, path):
        point.co, point.radius = (x, y, z), thick
        point.handle_left_type = point.handle_right_type = 'AUTO'
    o = bpy.data.objects.new("limb", curve)
    bpy.context.scene.collection.objects.link(o)
    only(o)
    bpy.ops.object.convert(target='MESH')
    return o


def limb(hanging, reaching, mat, is_closed=True):
    """The same limb twice, the second time as the shape key."""
    o, there = tube(hanging, is_closed), tube(reaching, is_closed)
    assert len(o.data.vertices) == len(there.data.vertices)
    o.shape_key_add(name="Basis")
    key = o.shape_key_add(name="reach", from_mix=False)
    for point, v in zip(key.data, there.data.vertices):
        point.co = v.co
    bpy.data.objects.remove(there)
    o.data.materials.append(mat)
    o.data.shade_smooth()
    return o


def arm(s):
    """s: her side, -1 or 1. Every limb is given twice: as it hangs, and as it reaches."""
    parts = [limb([(s * .125, 0, 1.49, .05), (s * .185, .005, 1.42, .06), (s * .235, .03, 1.17, .042), (s * .25, -.03, .93, .034), (s * .251, -.036, .905, .040)],
                  [(s * .125, 0, 1.49, .05), (s * .19, -.05, 1.44, .058), (s * .235, -.21, 1.31, .044), (s * .195, -.36, 1.33, .040), (s * .19, -.385, 1.335, .047)], cloth, is_closed=False)]
    # the forearm comes out of the sleeve as she reaches, and it is too long
    parts.append(limb([(s * .245, 0, 1.05, .021), (s * .249, -.025, .95, .018), (s * .252, -.04, .875, .017), (s * .254, -.05, .82, .026), (s * .254, -.054, .795, .018)],
                      [(s * .215, -.29, 1.32, .024), (s * .185, -.42, 1.345, .021), (s * .165, -.55, 1.385, .016), (s * .157, -.615, 1.39, .025), (s * .155, -.645, 1.385, .018)], skin))
    for i, (length, curl) in enumerate(((.125, .012), (.15, -.004), (.145, .026), (.115, .046))):  # curl: how far the tip hangs as she reaches, no two alike
        y, fan = -.085 + i * .0215, i - 1.5
        x, out = s * (.156 + fan * .017), s * fan * .030
        parts.append(limb([(s * .252, -.045 + fan * .006, .875, .011), (s * .254, y * .9 - .006, .835, .0115), (s * .254, y * .8 - .012, .81, .010)],
                          [(s * (.163 + fan * .006), -.565, 1.388, .011), (s * (.158 + fan * .012), -.60, 1.398, .0115), (x, -.63, 1.398, .010)], skin))  # the bones of the back of her hand
        parts.append(limb(
            [(s * .254, y * .8 - .012, .815, .0098), (s * (.260 + .003 * i), y, .815 - length * .36, .0078), (s * (.261 + .003 * i), y, .815 - length * .46, .0092), (s * .256, y - .004, .815 - length * .75, .0068), (s * .250, y - .007, .815 - length, .0012)],
            [(x, -.625, 1.398, .0098), (x + out * .5, -.625 - length * .34, 1.424 - curl * .1, .0078), (x + out * .7, -.625 - length * .46, 1.426 - curl * .2, .0092), (x + out * 1.1, -.625 - length * .8, 1.405 - curl * .8, .0068), (x + out * 1.2, -.625 - length, 1.372 - curl * 1.3, .0012)], skin))
    parts.append(limb([(s * .243, -.07, .865, .0095), (s * .232, -.096, .825, .008), (s * .23, -.103, .785, .0015)],
                      [(s * .143, -.575, 1.378, .0095), (s * .100, -.62, 1.372, .009), (s * .078, -.668, 1.340, .0015)], skin))
    return parts


next(n for n in skin.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.17, .155, .13, 1)  # by candle light the old pale one was white
gown = keep_the_gown()
arms = arm(-1) + arm(1)
bpy.ops.object.select_all(action='DESELECT')
for o in arms:
    o.select_set(True)
bpy.context.view_layer.objects.active = arms[0]
bpy.ops.object.join()
arms[0].name = arms[0].data.name = "arms"
for image in bpy.data.images:
    if image.name.startswith("face_tilt"):
        image.scale(TILT_SIZE, TILT_SIZE)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_image_format='WEBP', export_image_quality=78)
print("MADE", round(os.path.getsize(OUT) / 1e3), "kB", [o.name for o in bpy.data.objects], "keys", [k.name for k in arms[0].data.shape_keys.key_blocks])
