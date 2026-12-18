# The photo for the old newspaper: the car that hit Naina. It is the player's own: dark red, one lamp broken, and the same
# nimbu-mirchi hangs in its windscreen. make_news.py prints the page.
# Usage: blender -b --factory-startup --python news_photo.py -- <folder>
import math, os, sys
import bmesh, bpy
from mathutils import Vector

folder = sys.argv[sys.argv.index("--") + 1]
here = os.path.dirname(os.path.abspath(__file__))
props = {"__file__": os.path.join(here, "props.py"), "__name__": "props"}
exec(open(props["__file__"], encoding="utf8").read().split("# one of them by name")[0], props)
box, cylinder, mat = props["box"], props["cylinder"], props["mat"]
props["export"] = lambda *_: None  # only the car is wanted, not a new tunnel.glb
props["tunnel"]()
for o in list(bpy.data.objects):
    if o.type == 'MESH' and not o.name.startswith("Wreck"):
        bpy.data.objects.remove(o)
mesh = bmesh.new()  # the bonnet that stands open in the tunnel would hide the windscreen
mesh.from_mesh(bpy.data.objects["Wreck"].data)
for start in list(mesh.verts):
    if not start.is_valid:
        continue
    piece, todo = {start}, [start]
    while todo:
        for edge in todo.pop().link_edges:
            for v in edge.verts:
                if v not in piece:
                    piece.add(v)
                    todo.append(v)
    if min(v.co.y for v in piece) < -1.5 and min(v.co.z for v in piece) > .95:
        bmesh.ops.delete(mesh, geom=list(piece), context='VERTS')
mesh.to_mesh(bpy.data.objects["Wreck"].data)
shine = lambda m: next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
paint = bpy.data.materials["WreckPaint"]
shine(paint)["Base Color"].default_value = (.36, .03, .022, 1)
shine(paint)["Roughness"].default_value = .35
shine(bpy.data.materials["WreckRust"])["Base Color"].default_value = (.30, .025, .02, 1)  # not rusted yet
shine(bpy.data.materials["WreckLamp"])["Base Color"].default_value = (.9, .88, .8, 1)

yellow, green = mat("Lemon", (.85, .75, .12), .5), mat("Chilli", (.10, .28, .06), .4)
hang = Vector((0, -.80, 1.43))  # before the dark windscreen, large enough to be seen in print
cylinder("Thread", .006, .12, hang + Vector((0, 0, .02)), mat("Thread", (.7, .7, .6)), sides=6)
for k in range(5):
    cylinder("Chilli", .024, .17, hang + Vector(((k - 2) * .04, -.01, -.1)), green, rot=(0, (k - 2) * .16, 0), r2=.004, sides=8)
lemon = cylinder("Lemon", .07, .11, hang + Vector((0, -.03, -.22)), yellow, sides=16, bevel=.03)
box("Plate", (.52, .02, .12), (0, -2.26, .40), mat("PlateWhite", (.8, .8, .75)), .004, rot=(0, .05, 0))
text = bpy.data.curves.new("Number", 'FONT')
text.body, text.size, text.align_x, text.align_y = "GHAT 1313", .085, 'CENTER', 'CENTER'
number = bpy.data.objects.new("Number", text)
bpy.context.scene.collection.objects.link(number)
number.data.materials.append(mat("PlateInk", (.01, .01, .01)))
number.location, number.rotation_euler = (0, -2.275, .40), (math.pi / 2, .05, 0)
# the near lamp is smashed: a black hole in its ring
cylinder("Smashed", .115, .05, (.56, -2.135, .7), mat("Hole", (.004, .004, .004), 1), rot=(math.pi / 2, 0, 0), sides=9)
box("Road", (40, 40, .02), (0, 0, -.03), mat("Road", (.06, .06, .062), .95), 0)

scene = bpy.context.scene


def aim(o, at, to):
    scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o


flash = bpy.data.lights.new("flash", 'AREA')
flash.energy, flash.size = 420, .4
aim(bpy.data.objects.new("flash", flash), (.9, -6, 2.3), (0, 0, .8))
lens = bpy.data.cameras.new("press")
lens.lens = 48
scene.camera = aim(bpy.data.objects.new("press", lens), (1.35, -5, 1.55), (.02, -.9, .86))
world = scene.world or bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.02, .02, .022, 1)
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 900, 640, 100
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = os.path.join(folder, "news_photo.png")
bpy.ops.render.render(write_still=True)
