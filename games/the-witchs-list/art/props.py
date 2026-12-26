# Makes the downloaded furniture light enough for the web and puts it into one file, every thing as an object of its own.
# Usage: blender -b --factory-startup --python props.py -- <room> <folder of the downloaded models>, then shrink_models.mjs, split_sets.py and measure_props.mjs
# (writes ../public/models/<room>-props.glb; the rooms are in catalogue.py, what no library had in made.py). For "chain" and "loot" (made_chain.py, made_loot.py), one
# more folder: that of the unpacked files of She Moves in the Dark (see catalogue.py).
# A thing on the floor or a table has its origin under its middle; one on a wall in the middle of its back; one on the ceiling at its top.
# All of them look towards -y here, +z in the game.
import bpy, bmesh, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from catalogue import HANGS, HANGS_FROM_CEILING, ROOMS, STANDS
import made, made_chain, made_loot

MADE = {**made.MADE, **made_chain.MADE, **made_loot.MADE}
ROOM, SOURCE = sys.argv[sys.argv.index("--") + 1:][:2]
OUT = os.path.join(HERE, "..", "public", "models", ROOM + "-props.glb")

def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


def bring(name, model, budget, picture, placed, part):
    before, images = set(bpy.data.objects), set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SOURCE, model, model + ".gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH' and "_flame" not in o.name]  # nothing burns in this house but the candle
    if part:
        meshes = [o for o in meshes if part in o.name] or meshes
    for o in meshes:
        if "_door" in o.name:  # some come with their doors open
            o.rotation_mode, o.rotation_euler = 'XYZ', (0, 0, 0)
        if o.data.shape_keys:
            o.shape_key_clear()
        for leaf in ("door_left", "door_right"):  # of the main door: with a material of its own a part stays apart, so that it can open
            if leaf in o.name:
                o.data.materials[0] = o.data.materials[0].copy()
                o.data.materials[0].name = leaf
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

    points = [v.co for v in thing.data.vertices]
    low = Vector(map(min, zip(*points)))
    high = Vector(map(max, zip(*points)))
    middle = (low + high) / 2
    origin = {STANDS: Vector((middle.x, middle.y, low.z)), HANGS: Vector((middle.x, high.y, middle.z)), HANGS_FROM_CEILING: Vector((middle.x, middle.y, high.z))}[placed]
    thing.data.transform(Matrix.Translation(-origin))
    for image in set(bpy.data.images) - images:
        if max(image.size) > picture:
            image.scale(picture, picture)
    size = high - low
    print("PROP", name, count, "->", triangles(thing.data), "size", [round(s, 2) for s in size])


bpy.ops.wm.read_factory_settings(use_empty=True)
for name, spec in ROOMS.get(ROOM, {}).items():
    bring(name, *spec)
for make in MADE.get(ROOM, []):
    make()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_apply=True, export_image_format='WEBP', export_image_quality=80)
print("MADE", round(os.path.getsize(OUT) / 1e6, 2), "MB")
