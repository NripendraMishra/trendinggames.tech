# Makes the downloaded furniture light enough for the web and puts it into one file, every thing as an object of its own.
# Usage: blender -b --factory-startup --python props.py -- <folder of fetch_props.py>     (writes ../public/models/props.glb)
# A thing on the floor or a table has its origin under its middle; one on a wall has it in the middle of its back.
# All of them look towards -y here, +z in the game.
import bpy, bmesh, os, sys
from mathutils import Matrix, Vector

SOURCE = sys.argv[sys.argv.index("--") + 1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", "props.glb")

# name: (model, most triangles, picture size, hangs on a wall, only the parts with this in their name)
PROPS = {
    "sofa": ("Sofa_01", 5000, 1024, False, ""),
    "armchair": ("ArmChair_01", 6000, 1024, False, ""),
    "rocking_chair": ("Rockingchair_01", 7000, 1024, False, ""),
    "cabinet": ("GothicCabinet_01", 9000, 1024, False, ""),
    "console": ("ClassicConsole_01", 7600, 1024, False, ""),
    "coffee_table": ("gothic_coffee_table", 8000, 1024, False, ""),
    "tall_table": ("side_table_tall_01", 4000, 512, False, ""),
    "grandfather_clock": ("vintage_grandfather_clock_01", 9000, 1024, False, ""),
    "mantel_clock": ("mantel_clock_01", 6000, 512, False, ""),
    "oil_lamp": ("vintage_oil_lamp", 5000, 512, False, ""),
    "candelabra": ("brass_candleholders", 9000, 512, False, "_03"),
    "vase": ("antique_ceramic_vase_01", 3500, 512, False, ""),
    "books": ("book_encyclopedia_set_01", 6000, 512, False, ""),
    "bust": ("marble_bust_01", 7000, 512, False, ""),
    "horse": ("horse_statue_01", 7000, 512, False, ""),
    "bull": ("bull_head", 6000, 512, False, ""),
    "photo": ("standing_picture_frame_01", 1700, 512, False, ""),
    "mirror": ("ornate_mirror_01", 5000, 512, True, ""),
    "painting_wide": ("fancy_picture_frame_01", 1000, 1024, True, ""),
    "painting_tall": ("fancy_picture_frame_02", 7000, 1024, True, ""),
    "oval_photo": ("hanging_picture_frame_03", 5000, 512, True, ""),
}


def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


def bring(name, model, budget, picture, on_wall, part):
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

    points = [v.co for v in thing.data.vertices]
    low = Vector(map(min, zip(*points)))
    high = Vector(map(max, zip(*points)))
    middle = (low + high) / 2
    origin = Vector((middle.x, high.y, middle.z)) if on_wall else Vector((middle.x, middle.y, low.z))
    thing.data.transform(Matrix.Translation(-origin))
    for image in set(bpy.data.images) - images:
        if max(image.size) > picture:
            image.scale(picture, picture)
    size = high - low
    print("PROP", name, count, "->", triangles(thing.data), "size", [round(s, 2) for s in size])


bpy.ops.wm.read_factory_settings(use_empty=True)
for name, spec in PROPS.items():
    bring(name, *spec)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_image_format='WEBP', export_image_quality=80)
print("MADE", round(os.path.getsize(OUT) / 1e6, 2), "MB")
