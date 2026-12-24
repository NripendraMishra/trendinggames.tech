# Makes the downloaded furniture light enough for the web and puts it into one file, every thing as an object of its own.
# Usage: blender -b --factory-startup --python props.py -- <room> <folder of fetch_props.py> <folder of make_textures.py>
# (afterwards: shrink_pictures.py, then shrink_models.mjs)
# (writes ../public/models/<room>-props.glb; the rooms are in catalogue.py, what we made ourselves in made_<room>.py)
# A thing on the floor or a table has its origin under its middle; one on a wall has it in the middle of its back.
# All of them look towards -y here, +z in the game.
import bpy, bmesh, importlib.util, os, sys
from math import pi
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from catalogue import HANGS_BY_HANDLE, ROOMS, STANDS

ROOM, SOURCE, DRAWN = sys.argv[sys.argv.index("--") + 1:][:3]
OUT = os.path.join(HERE, "..", "public", "models", ROOM + "-props.glb")

def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


def bring(name, model, budget, picture, placed, part):
    before, images = set(bpy.data.objects), set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SOURCE, model, model + ".gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH' and "_flame" not in o.name]  # nothing burns in this house but the bulb
    if part:
        meshes = [o for o in meshes if part in o.name] or meshes
    for o in meshes:
        if "_door" in o.name:  # the cabinet comes with its doors open
            o.rotation_mode, o.rotation_euler = 'XYZ', (0, 0, 0)
        if o.data.shape_keys:
            o.shape_key_clear()
    bpy.context.view_layer.update()
    for o in meshes:
        o.data.transform(o.matrix_world)
        o.parent, o.matrix_world = None, Matrix()
    for o in [o for o in new if o not in meshes]:
        bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    thing = bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    thing.name = thing.data.name = name

    flames = {i for i, m in enumerate(thing.data.materials) if "flame" in m.name}
    if flames:
        mesh = bmesh.new()
        mesh.from_mesh(thing.data)
        bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if f.material_index in flames], context='FACES')
        mesh.to_mesh(thing.data)
        mesh.free()

    count = triangles(thing.data)
    if count > budget:
        m = thing.modifiers.new("lighter", 'DECIMATE')
        m.ratio = budget / count
        bpy.ops.object.modifier_apply(modifier=m.name)

    if placed == HANGS_BY_HANDLE:
        thing.data.transform(Matrix.Rotation(pi / 2, 4, 'X'))
    points = [v.co for v in thing.data.vertices]
    low = Vector(map(min, zip(*points)))
    high = Vector(map(max, zip(*points)))
    middle = (low + high) / 2
    origin = Vector((middle.x, middle.y, low.z)) if placed == STANDS else Vector((middle.x, high.y, middle.z))
    thing.data.transform(Matrix.Translation(-origin))
    for image in set(bpy.data.images) - images:
        if max(image.size) > picture:
            image.scale(picture, picture)
    size = high - low
    print("PROP", name, count, "->", triangles(thing.data), "size", [round(s, 2) for s in size])


bpy.ops.wm.read_factory_settings(use_empty=True)
for name, spec in ROOMS[ROOM].items():
    bring(name, *spec)
if importlib.util.find_spec("made_" + ROOM):
    for make in importlib.import_module("made_" + ROOM).MADE:
        make(DRAWN)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_apply=True, export_image_format='WEBP', export_image_quality=80)
print("MADE", round(os.path.getsize(OUT) / 1e6, 2), "MB")
