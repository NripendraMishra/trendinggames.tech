# A room of the old bungalow without its furniture: walls, panels, window, door, curtains, carpet and the bulb.
# Usage: blender -b --factory-startup --python room.py -- <room> <folder of make_textures.py> <folder of fetch_props.py>
# (writes ../public/models/<room>.glb). Blender: x right, y into the room, z up, metres; in the game x right, -z into the room, y up.
import bpy, math, os, sys
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from building import add, boxes, material, quads
from catalogue import SURFACES

ROOMS = {
    "sitting-room": dict(
        half_width=3.0, height=3.5, panel_top=1.0, floor="old_wooden_floor_02",
        window=(-1.95, -.75, .72, 2.72),  # left, right, bottom, top
        door=(1.55, 2.55, 2.35), hinge=1,  # left, right, top; hinged on the right (1) or the left (-1)
        bulb=(.1, -.5, 2.5),
        wallpaper="wallpaper", wallpaper_repeat=1.25, curtain=(.125, .02, .021),
        carpet="carpet", carpet_at=(.1, -.15, 3.9, 2.6)),  # middle, width, depth
    "bedroom": dict(
        half_width=3.0, height=3.3, panel_top=.82, floor="old_wooden_floor_02",
        window=(.42, 1.58, .85, 2.6),
        door=(-2.62, -1.7, 2.25), hinge=-1,
        bulb=(-.25, -.35, 2.42),
        wallpaper="wallpaper_stripes", wallpaper_repeat=1.1, curtain=(.13, .075, .018),
        carpet="carpet_blue", carpet_at=(-.35, -.35, 2.9, 1.95)),
    "kitchen": dict(  # no panels but a painted wall, beams under the ceiling; no curtains, no carpet
        half_width=3.0, height=3.2, panel_top=0, floor="floor_tiles_06",
        window=(.9, 1.75, .98, 2.45),
        door=(-.75, .15, 2.2), hinge=1,
        bulb=(.1, -.1, 2.36),
        wallpaper="limewash", wallpaper_repeat=3.3,  # one picture from the floor to the ceiling
        beams=(2.0, .6, -.8, -2.2)),
    "study": dict(
        half_width=3.0, height=3.4, panel_top=1.18, floor="herringbone_parquet",
        window=(-.7, .42, .95, 2.7),
        door=(1.98, 2.84, 2.3), hinge=1,
        bulb=(.1, -.3, 2.46),
        wallpaper="wallpaper_trellis", wallpaper_repeat=1.45, curtain=(.075, .07, .028),
        carpet="carpet_green", carpet_at=(-.1, -.1, 3.3, 2.2)),
    "attic": dict(  # bare bricks under a sloping roof; height is that of the ridge
        half_width=3.0, height=3.7, panel_top=0, floor="old_planks_02",
        window=(-1.08, -.18, .82, 2.1),
        door=(.78, 1.54, 1.98), hinge=1,
        bulb=(0, -.35, 2.42),
        wallpaper="worn_brick_wall", wallpaper_repeat=1.7,
        roof=dict(low=1.32, boards="weathered_planks", rafters=(2.5, 1.55, .6, -.35, -1.3, -2.25, -3.2), tie=2.86)),  # low: its height at the side walls; tie: the beams across
}
ROOM, DRAWN, SOURCE = sys.argv[sys.argv.index("--") + 1:][:3]
OUT = os.path.join(HERE, "..", "public", "models", ROOM + ".glb")
SPEC = ROOMS[ROOM]
FRONT, BACK = -4.3, 2.6
THICK = .22            # of the back wall: how deep the window and the door sit


def tex(name):
    return os.path.join(DRAWN, name + ".png")


def surface(name, picture, rough):
    """A material out of one of our drawn pictures, or one of the downloaded surfaces."""
    if picture not in SURFACES:
        return material(name, picture=tex(picture), rough=rough)
    colour, normal, roughness = (os.path.join(SOURCE, "tex", f"{picture}_{kind}.jpg") for kind in ("Diffuse", "nor_gl", "Rough"))
    return material(name, picture=colour, normal=normal, roughness=roughness)


bpy.ops.wm.read_factory_settings(use_empty=True)
wood = material("dark_wood", picture=tex("wood"), rough=.38)
planks = surface("floor", SPEC["floor"], .8)
paper = surface("wallpaper", SPEC["wallpaper"], .86)
plaster = material("ceiling", (.42, .40, .34), .95)
brass = material("brass", (.62, .42, .17), .35, 1)
black = material("dark_beyond", (.004, .004, .005), 1)
garden = material("outside", (0, 0, 0), 1, picture=tex("outside"), glow=1)

W, F, B, H, P = SPEC["half_width"], FRONT, BACK, SPEC["height"], SPEC["panel_top"]
ROOF = SPEC.get("roof")
quads("floor", [[(-W, F, 0), (W, F, 0), (W, B + THICK, 0), (-W, B + THICK, 0)]], planks, lambda p: (p[0] / 2, p[1] / 2))


def sloping_roof(low, boards, rafters, tie):
    """Two slopes from the side walls to the ridge, the rafters under them and beams across at the height tie."""
    slope = math.atan2(H - low, W)
    long, reach = W / math.cos(slope), (H - tie) / math.tan(slope)
    out = .12  # past the side walls
    planks = surface("ceiling", boards, .8)
    for side in (-1, 1):
        end = (side * (W + out), low - out * math.tan(slope))
        corners = [(0, B + THICK, H), (end[0], B + THICK, end[1]), (end[0], F - .1, end[1]), (0, F - .1, H)]
        quads("ceiling", [corners if side > 0 else corners[::-1]], planks, lambda p: (p[1] / 2, abs(p[0]) / math.cos(slope) / 2))
        beams = boxes("rafters", [((-.05, side * y - .05, -.15), (long + .05, side * y + .05, 0)) for y in rafters], wood, tile=1.6)
        # first down along the right slope, then half a turn for the left one, which also turns y round
        beams.data.transform(Matrix.Translation((0, 0, H)) @ (Matrix.Rotation(math.pi, 4, 'Z') if side < 0 else Matrix()) @ Matrix.Rotation(slope, 4, 'Y'))
    boxes("beams", [((-.045, F, H - .24), (.045, B, H - .03))] + [((-reach - .05, y + .05, tie - .15), (reach + .05, y + .12, tie)) for y in rafters[1::2]], wood, tile=1.6)


if ROOF:
    sloping_roof(**ROOF)
else:
    quads("ceiling", [[(-W - .1, B + THICK, H), (W + .1, B + THICK, H), (W + .1, F - .1, H), (-W - .1, F - .1, H)]], plaster, lambda p: (p[0], p[1]))


def wall_back(x0, x1, z0, z1):
    return [(x0, B, z0), (x1, B, z0), (x1, B, z1), (x0, B, z1)]


l, r, low, top = SPEC["window"]
dl, dr, dtop = SPEC["door"]
r_ = SPEC["wallpaper_repeat"]  # metres
walls, x = [], -W
for x0, x1, z0, z1 in sorted([(l, r, low, top), (dl, dr, 0, dtop)]):
    walls += [wall_back(x, x0, 0, H + .1), wall_back(x0, x1, z1, H + .1)] + ([wall_back(x0, x1, 0, z0)] if z0 else [])
    x = x1
walls.append(wall_back(x, W, 0, H + .1))
quads("wall_back", walls, paper, lambda p: (p[0] / r_, p[2] / r_))
# its other face: without it the wall is as thin as paper, and the moon draws a white line along the top of the panels
quads("wall_outside", [[(x, y + THICK, z) for x, y, z in q] for q in walls], black, lambda p: (p[0], p[2]))
quads("wall_sides", [[(-W, F, 0), (-W, B, 0), (-W, B, H), (-W, F, H)], [(W, B, 0), (W, F, 0), (W, F, H), (W, B, H)],
                     [(W, F, 0), (-W, F, 0), (-W, F, H), (W, F, H)]], paper,
      lambda p: ((p[1] if abs(p[1] - F) > .01 or abs(abs(p[0]) - W) < .01 else p[0]) / r_, p[2] / r_))


def reveal(x0, x1, z0, z1):  # the sides of a hole in the back wall
    Y = B + THICK
    return [((x0 - .02, B, z0), (x0, Y, z1)), ((x1, B, z0), (x1 + .02, Y, z1)), ((x0, B, z1), (x1, Y, z1 + .02))]


# wood below the wallpaper, along the floor and the ceiling
out = .025
parts = []
for x0, x1 in [(-W, dl - .12), (dr + .12, W)] if P else []:
    parts += [((x0, B - out, 0), (x1, B, P)), ((x0, B - out - .035, P), (x1, B, P + .055)), ((x0, B - out - .02, 0), (x1, B, .17))]
    n = max(1, round((x1 - x0) / .55))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        parts.append(((max(x0, x - .045), B - out - .018, .17), (min(x1, x + .045), B, P)))
    parts += [((x0, B - out - .018, P - .1), (x1, B, P)), ((x0, B - out - .018, .17), (x1, B, .27))]
for s in (-1, 1) if P else []:
    a, b, c, d = sorted((s * W, s * (W - out))), sorted((s * W, s * (W - out - .035))), sorted((s * W, s * (W - out - .02))), sorted((s * W, s * (W - out - .018)))
    parts += [((a[0], F, 0), (a[1], B, P)), ((b[0], F, P), (b[1], B, P + .055)), ((c[0], F, 0), (c[1], B, .17)),
              ((d[0], F, P - .1), (d[1], B, P)), ((d[0], F, .17), (d[1], B, .27))]
    for i in range(14):
        y = F + (B - F) * i / 13
        parts.append(((d[0], max(F, y - .045), .17), (d[1], min(B, y + .045), P)))
    parts += [((sorted((s * W, s * (W - .1)))[0], F, H - .13), (sorted((s * W, s * (W - .1)))[1], B, H))]
if P:
    parts.append(((-W, B - .1, H - .13), (W, B, H)))
else:
    parts += [((-W, y - .09, H - .17), (W, y + .09, H)) for y in SPEC.get("beams", ())]
    parts += [((-W, B - .02, 0), (dl - .12, B, .12)), ((dr + .12, B - .02, 0), (W, B, .12)), ((-W, F, 0), (-W + .02, B, .12)), ((W - .02, F, 0), (W, B, .12))]
boxes("panels", parts, wood, bevel=.005, tile=1.6)

# round the window and the door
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

# the door: its origin on the hinge, so that the game can open it
side = SPEC["hinge"]
w, h = dr - dl - .01, dtop - .015


def across(a, b):  # from the hinge to the knob
    return min(-side * a, -side * b), max(-side * a, -side * b)


leaf = [((across(0, w)[0], 0, .01), (across(0, w)[1], .045, h))]
for a, b, z0, z1 in [(w - .12, w, .01, h), (0, .12, .01, h), (0, w, .01, .24), (0, w, h - .14, h), (0, w, .92, 1.08), (w / 2 - .05, w / 2 + .05, .01, h)]:
    leaf.append(((across(a, b)[0], -.016, z0), (across(a, b)[1], .061, z1)))
door = boxes("door", leaf, wood, tile=1.6)
door.location = (dr - .005 if side > 0 else dl + .005, B + .05, 0)
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=.034, location=(-side * (w - .06), -.065, 1.0))
knob = bpy.context.object
knob.name = "door_knob"
knob.data.shade_smooth()
knob.data.materials.append(brass)
knob.parent = door


def curtain(name, x0, x1, folds, tie, velvet):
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


if "curtain" in SPEC:
    velvet = material("curtain", SPEC["curtain"], .95, both_sides=True)
    curtain("curtain_left", l - .34, l + .36, 7, -1, velvet)
    curtain("curtain_right", r - .36, r + .34, 7, 1, velvet)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.018, depth=r - l + .95, location=((l + r) / 2, B - .16, top + .29), rotation=(0, math.pi / 2, 0))
    rod = bpy.context.object
    rod.name = "curtain_rod"
    rod.data.shade_smooth()
    rod.data.materials.append(brass)

if "carpet" in SPEC:
    carpet = material("carpet", picture=tex(SPEC["carpet"]), rough=.97)
    cx, cy, cw, cd = SPEC["carpet_at"]
    o = quads("carpet", [[(-cw / 2, -cd / 2, .012), (cw / 2, -cd / 2, .012), (cw / 2, cd / 2, .012), (-cw / 2, cd / 2, .012)]], carpet, lambda p: (p[0] / cw + .5, p[1] / cd + .5))
    o.location = (cx, cy, 0)

# the bulb on its wire: the origin is on the ceiling, so that it can swing
hook = bpy.data.objects.new("bulb", None)
bx, by, bz = SPEC["bulb"]
hook.location = (bx, by, H)
bpy.context.scene.collection.objects.link(hook)
drop = H - bz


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
