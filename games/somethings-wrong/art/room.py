# The sitting room of the old bungalow without its furniture: walls, panels, window, door, curtains, carpet and the bulb.
# Usage: blender -b --factory-startup --python room.py -- <folder of make_textures.py> <folder of fetch_props.py>
# (writes ../public/models/room.glb). Blender: x right, y into the room, z up, metres; in the game x right, -z into the room, y up.
import bpy, math, os, sys

DRAWN, SOURCE = sys.argv[sys.argv.index("--") + 1:][:2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", "room.glb")

HALF_WIDTH, FRONT, BACK, HEIGHT = 3.0, -4.3, 2.6, 3.5
THICK = .22            # of the back wall: how deep the window and the door sit
PANEL_TOP = 1.0        # the wood below the wallpaper
WINDOW = (-1.95, -.75, .72, 2.72)   # left, right, bottom, top
DOOR = (1.55, 2.55, 0, 2.35)
BULB = (.1, -.5, 2.5)
WALLPAPER_REPEAT = 1.25  # metres


def material(name, colour=(1, 1, 1), rough=.8, metal=0, picture=None, normal=None, roughness=None, glow=0, both_sides=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not both_sides
    nodes, links = m.node_tree.nodes, m.node_tree.links
    s = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    s.inputs['Base Color'].default_value = (*colour, 1)
    s.inputs['Roughness'].default_value = rough
    s.inputs['Metallic'].default_value = metal

    def image(path, is_colour):
        n = nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(path)
        if not is_colour:
            n.image.colorspace_settings.name = 'Non-Color'
        return n

    if picture:
        n = image(picture, True)
        links.new(n.outputs['Color'], s.inputs['Base Color'])
        if glow:
            links.new(n.outputs['Color'], s.inputs['Emission Color'])
    elif glow:
        s.inputs['Emission Color'].default_value = (*colour, 1)
    s.inputs['Emission Strength'].default_value = glow
    if normal:
        n = nodes.new('ShaderNodeNormalMap')
        links.new(image(normal, False).outputs['Color'], n.inputs['Color'])
        links.new(n.outputs['Normal'], s.inputs['Normal'])
    if roughness:
        n = nodes.new('ShaderNodeSeparateColor')
        links.new(image(roughness, False).outputs['Color'], n.inputs['Color'])
        links.new(n.outputs['Green'], s.inputs['Roughness'])
    return m


def add(name, points, faces, uvs, mat, smooth=False):
    """uvs: one (u, v) for every corner of every face, in order."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    layer = mesh.uv_layers.new(name="uv")
    for loop, uv in zip(layer.data, uvs):
        loop.uv = uv
    mesh.materials.append(mat)
    if smooth:
        mesh.shade_smooth()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def quads(name, list_of_quads, mat, uv):
    points = [p for q in list_of_quads for p in q]
    faces = [tuple(range(i, i + 4)) for i in range(0, len(points), 4)]
    return add(name, points, faces, [uv(p) for p in points], mat)


def boxes(name, list_of_boxes, mat, bevel=.006, tile=1.0, turn=None):
    """Boxes given by two corners each, as one object; the wood's grain follows the longest side."""
    points, faces, uvs = [], [], []
    for (x0, y0, z0), (x1, y1, z1) in list_of_boxes:
        n = len(points)
        points += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        sides = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)]
        size = (x1 - x0, y1 - y0, z1 - z0)
        grain = size.index(max(size))
        for side in sides:
            corners = [points[n + i] for i in side]
            flat = next(a for a in range(3) if len({c[a] for c in corners}) == 1)
            along = grain if grain != flat else (flat + 1) % 3
            across = 3 - flat - along
            uvs += [(c[across] / tile + n * .137, c[along] / tile + n * .071) for c in corners]
            faces.append(tuple(n + i for i in side))
    o = add(name, points, faces, uvs, mat)
    if bevel:
        m = o.modifiers.new("bevel", 'BEVEL')
        m.width, m.segments = bevel, 2
        m.harden_normals = True
    return o


def tex(name):
    return os.path.join(DRAWN, name + ".png")


def floor_tex(kind):
    return os.path.join(SOURCE, "tex", f"old_wooden_floor_02_{kind}.jpg")


bpy.ops.wm.read_factory_settings(use_empty=True)
wood = material("dark_wood", picture=tex("wood"), rough=.38)
planks = material("floor", picture=floor_tex("Diffuse"), normal=floor_tex("nor_gl"), roughness=floor_tex("Rough"))
paper = material("wallpaper", picture=tex("wallpaper"), rough=.86)
plaster = material("ceiling", (.42, .40, .34), .95)
velvet = material("curtain", (.125, .02, .021), .95, both_sides=True)
brass = material("brass", (.62, .42, .17), .35, 1)
black = material("dark_beyond", (.004, .004, .005), 1)
garden = material("outside", (0, 0, 0), 1, picture=tex("outside"), glow=1)

W, F, B, H, P = HALF_WIDTH, FRONT, BACK, HEIGHT, PANEL_TOP
quads("floor", [[(-W, F, 0), (W, F, 0), (W, B + THICK, 0), (-W, B + THICK, 0)]], planks, lambda p: (p[0] / 2, p[1] / 2))
quads("ceiling", [[(-W - .1, B + THICK, H), (W + .1, B + THICK, H), (W + .1, F - .1, H), (-W - .1, F - .1, H)]], plaster, lambda p: (p[0], p[1]))


def wall_back(x0, x1, z0, z1):
    return [(x0, B, z0), (x1, B, z0), (x1, B, z1), (x0, B, z1)]


l, r, low, top = WINDOW
dl, dr, _, dtop = DOOR
r_ = WALLPAPER_REPEAT
quads("wall_back", [wall_back(-W, l, 0, H + .1), wall_back(l, r, 0, low), wall_back(l, r, top, H + .1), wall_back(r, dl, 0, H + .1),
                    wall_back(dl, dr, dtop, H + .1), wall_back(dr, W, 0, H + .1)], paper, lambda p: (p[0] / r_, p[2] / r_))
quads("wall_sides", [[(-W, F, 0), (-W, B, 0), (-W, B, H), (-W, F, H)], [(W, B, 0), (W, F, 0), (W, F, H), (W, B, H)],
                     [(W, F, 0), (-W, F, 0), (-W, F, H), (W, F, H)]], paper,
      lambda p: ((p[1] if abs(p[1] - F) > .01 or abs(abs(p[0]) - W) < .01 else p[0]) / r_, p[2] / r_))


def reveal(x0, x1, z0, z1):  # the sides of a hole in the back wall
    Y = B + THICK
    return [((x0 - .02, B, z0), (x0, Y, z1)), ((x1, B, z0), (x1 + .02, Y, z1)), ((x0, B, z1), (x1, Y, z1 + .02))]


# wood below the wallpaper, round the window and the door, along the floor and the ceiling
out = .025
parts = []
for x0, x1 in [(-W, dl - .12), (dr + .12, W)]:
    parts += [((x0, B - out, 0), (x1, B, P)), ((x0, B - out - .035, P), (x1, B, P + .055)), ((x0, B - out - .02, 0), (x1, B, .17))]
    n = max(1, round((x1 - x0) / .55))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        parts.append(((max(x0, x - .045), B - out - .018, .17), (min(x1, x + .045), B, P)))
    parts += [((x0, B - out - .018, P - .1), (x1, B, P)), ((x0, B - out - .018, .17), (x1, B, .27))]
for s in (-1, 1):
    a, b, c, d = sorted((s * W, s * (W - out))), sorted((s * W, s * (W - out - .035))), sorted((s * W, s * (W - out - .02))), sorted((s * W, s * (W - out - .018)))
    parts += [((a[0], F, 0), (a[1], B, P)), ((b[0], F, P), (b[1], B, P + .055)), ((c[0], F, 0), (c[1], B, .17)),
              ((d[0], F, P - .1), (d[1], B, P)), ((d[0], F, .17), (d[1], B, .27))]
    for i in range(14):
        y = F + (B - F) * i / 13
        parts.append(((d[0], max(F, y - .045), .17), (d[1], min(B, y + .045), P)))
    parts += [((sorted((s * W, s * (W - .1)))[0], F, H - .13), (sorted((s * W, s * (W - .1)))[1], B, H))]
parts.append(((-W, B - .1, H - .13), (W, B, H)))
boxes("panels", parts, wood, bevel=.005, tile=1.6)

t = .13
frame = reveal(l, r, low, top) + reveal(dl, dr, 0, dtop)
frame += [((l - t, B - .05, low - .02), (l, B, top + t)), ((r, B - .05, low - .02), (r + t, B, top + t)), ((l, B - .05, top), (r, B, top + t)),
          ((l - t - .04, B - .12, low - .07), (r + t + .04, B + THICK, low - .015))]
frame += [((dl - t, B - .05, 0), (dl, B, dtop + t)), ((dr, B - .05, 0), (dr + t, B, dtop + t)), ((dl, B - .05, dtop), (dr, B, dtop + t)),
          ((dl - t - .04, B - .08, dtop + t), (dr + t + .04, B, dtop + t + .05))]
boxes("frames", frame, wood, tile=1.6)

y0, y1 = B + THICK * .55, B + THICK * .55 + .045
bars = [((l, y0, low), (l + .06, y1, top)), ((r - .06, y0, low), (r, y1, top)), ((l, y0, low), (r, y1, low + .07)), ((l, y0, top - .06), (r, y1, top)),
        (((l + r) / 2 - .035, y0, low), ((l + r) / 2 + .035, y1, top))]
for i in (1, 2, 3):
    z = low + (top - low) * i / 4
    bars.append(((l, y0 + .01, z - .015), (r, y1 - .01, z + .015)))
boxes("window_bars", bars, wood, bevel=.004, tile=1.6)
quads("garden", [[(l - 2.2, B + 2.6, -.9), (r + 2.2, B + 2.6, -.9), (r + 2.2, B + 2.6, 5.2), (l - 2.2, B + 2.6, 5.2)]], garden,
      lambda p: ((p[0] - l + 2.2) / (r - l + 4.4), (p[2] + .9) / 6.1))

# the dark passage behind the door
D = B + THICK
quads("passage", [[(dl - .6, D + 2, 0), (dr + .6, D + 2, 0), (dr + .6, D + 2, 3), (dl - .6, D + 2, 3)],
                  [(dl - .6, D, 0), (dl - .6, D + 2, 0), (dl - .6, D + 2, 3), (dl - .6, D, 3)],
                  [(dr + .6, D + 2, 0), (dr + .6, D, 0), (dr + .6, D, 3), (dr + .6, D + 2, 3)],
                  [(dl - .6, D, 0), (dr + .6, D, 0), (dr + .6, D + 2, 0), (dl - .6, D + 2, 0)]], black, lambda p: (p[0], p[2]))

# the door: hinged on the right, its origin on the hinge, so the game can open it
w, h = dr - dl - .01, dtop - .015
leaf = [((-w, 0, .01), (0, .045, h))]
for x0, x1, z0, z1 in [(-w, -w + .12, .01, h), (-.12, 0, .01, h), (-w, 0, .01, .24), (-w, 0, h - .14, h), (-w, 0, .92, 1.08), (-w / 2 - .05, -w / 2 + .05, .01, h)]:
    leaf.append(((x0, -.016, z0), (x1, .061, z1)))
door = boxes("door", leaf, wood, tile=1.6)
door.location = (dr - .005, B + .05, 0)
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=.034, location=(-w + .06, -.065, 1.0))
knob = bpy.context.object
knob.name = "door_knob"
knob.data.shade_smooth()
knob.data.materials.append(brass)
knob.parent = door


def curtain(name, x0, x1, folds, tie):
    """Falls from the rod; tied back towards its outer side when tie is -1 or 1."""
    columns, rows = folds * 8, 28
    z_top, z_low = top + .27, .06
    points, uvs, faces = [], [], []
    for j in range(rows + 1):
        v = j / rows
        z = z_top + (z_low - z_top) * v
        narrow = 1 - .62 * math.exp(-((z - 1.12) / .42) ** 2) if tie else 1
        outer = x0 if tie < 0 else x1
        for i in range(columns + 1):
            u = i / columns
            x = outer + (x0 + (x1 - x0) * u - outer) * narrow
            depth = .045 * (1 + .25 * math.sin(i * .9)) * (.55 + .45 * v) * (.7 if narrow < .7 else 1)
            points.append((x, B - .16 + depth * math.sin(u * folds * 2 * math.pi + .5 * math.sin(v * 3)), z))
    for j in range(rows):
        for i in range(columns):
            a = j * (columns + 1) + i
            faces.append((a, a + columns + 1, a + columns + 2, a + 1))
            uvs += [(0, 0)] * 4
    return add(name, points, faces, uvs, velvet, smooth=True)


curtain("curtain_left", l - .34, l + .36, 7, -1)
curtain("curtain_right", r - .36, r + .34, 7, 1)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.018, depth=r - l + .95, location=((l + r) / 2, B - .16, top + .29), rotation=(0, math.pi / 2, 0))
rod = bpy.context.object
rod.name = "curtain_rod"
rod.data.shade_smooth()
rod.data.materials.append(brass)

carpet = material("carpet", picture=tex("carpet"), rough=.97)
cx, cy, cw, cd = .1, -.15, 3.9, 2.6
o = quads("carpet", [[(-cw / 2, -cd / 2, .012), (cw / 2, -cd / 2, .012), (cw / 2, cd / 2, .012), (-cw / 2, cd / 2, .012)]], carpet, lambda p: (p[0] / cw + .5, p[1] / cd + .5))
o.location = (cx, cy, 0)

# the bulb on its wire: the origin is on the ceiling, so that it can swing
hook = bpy.data.objects.new("bulb", None)
hook.location = (BULB[0], BULB[1], H)
bpy.context.scene.collection.objects.link(hook)
drop = H - BULB[2]


def turned(name, outline, mat, steps=24):
    """A round thing from (radius, height) pairs, top to bottom."""
    points = [(rad * math.cos(2 * math.pi * k / steps), rad * math.sin(2 * math.pi * k / steps), z) for rad, z in outline for k in range(steps)]
    faces = [(j * steps + k, (j + 1) * steps + k, (j + 1) * steps + (k + 1) % steps, j * steps + (k + 1) % steps) for j in range(len(outline) - 1) for k in range(steps)]
    thing = add(name, points, faces, [(0, 0)] * (len(faces) * 4), mat, smooth=True)
    thing.parent = hook
    return thing


bakelite = material("bakelite", (.02, .016, .013), .4)
glass = material("bulb_glass", (1, .62, .27), .3, glow=1)
turned("bulb_rose", [(.0, 0), (.055, 0), (.05, -.03), (.0, -.045)], bakelite)
turned("bulb_wire", [(.004, 0), (.004, -drop + .12)], bakelite, 8)
turned("bulb_holder", [(.0, -drop + .13), (.014, -drop + .125), (.022, -drop + .10), (.024, -drop + .045), (.0, -drop + .045)], bakelite)
turned("bulb_glass", [(.013, -drop + .05), (.016, -drop + .035), (.029, -drop + .008), (.033, -drop - .012), (.028, -drop - .034), (.014, -drop - .047), (.0, -drop - .05)], glass)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_apply=True, export_image_format='WEBP', export_image_quality=82)
print("MADE", round(os.path.getsize(OUT) / 1e6, 2), "MB", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), "faces before bevels")
