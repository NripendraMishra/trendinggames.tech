# The things of the kitchen that no library had, made by us: props.py adds them to the downloaded ones.
# Like those they stand on their origin (on a wall: the middle of their back) and look towards -y here, +z in the game.
import bpy, math, os
from mathutils import Vector
from building import BRASS, add, boxes, material, quads

WIDTH, DEPTH, TOP = 1.7, .72, .8       # of the hearth
MOUTHS = (-.42, .42)                   # the middles of its two fire holes
MOUTH = dict(half=.21, low=.13, side=.17, deep=.5)  # half as wide, its floor, the height of its straight sides, how deep
HOOD = dict(low=1.86, high=3.2, lip=.15)
STEEL = ("steel", (.72, .72, .72), .46, 1)


def tube(name, path, radii, mat, sides=10):
    """A round bar along points; its ends are closed."""
    path = [Vector(p) for p in path]
    points, faces = [], []
    for i, (p, r) in enumerate(zip(path, radii)):
        along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        across = along.cross(Vector((0, 1, 0)) if abs(along.y) < .8 else Vector((1, 0, 0))).normalized()
        other = along.cross(across)
        points += [p + r * (across * math.cos(2 * math.pi * k / sides) + other * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    for i in range(len(path) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            faces.append((i * sides + k, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + k))
    faces += [tuple(range(sides))[::-1], tuple(range(len(points) - sides, len(points)))]
    corners = sum(len(f) for f in faces)
    return add(name, points, faces, [(k % 7 / 7, k % 5 / 5) for k in range(corners)], mat, smooth=True)


def ball(name, at, size, mat, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=rings * 2, ring_count=rings, radius=1, location=at)
    o = bpy.context.object
    o.name, o.scale = name, size
    o.data.shade_smooth()
    o.data.materials.append(mat)
    return o


def arch(steps=14):
    """The edge of a fire hole from its left foot to its right one: (x, z)."""
    h, foot = MOUTH["half"], MOUTH["low"] + MOUTH["side"]
    return [(-h, MOUTH["low"])] + [(-h * math.cos(math.pi * i / steps), foot + h * .8 * math.sin(math.pi * i / steps)) for i in range(steps + 1)] + [(h, MOUTH["low"])]


def hole(name, middle, mat, inset=0.0):
    """The walls of a fire hole: the arch pushed into the hearth, its floor and its end."""
    front = -DEPTH / 2 + inset
    k, back = 1 - inset / MOUTH["half"], MOUTH["deep"] - DEPTH / 2 - inset
    line = [(middle + x * k, MOUTH["low"] + inset + (z - MOUTH["low"]) * k) for x, z in arch()]
    ring = line + [line[0]]
    walls = [[(x1, front, z1), (x0, front, z0), (x0, back, z0), (x1, back, z1)] for (x0, z0), (x1, z1) in zip(ring, ring[1:])]
    walls += [[(x0, back, MOUTH["low"] + inset), (x1, back, MOUTH["low"] + inset), (x1, back, z1), (x0, back, z0)] for (x0, z0), (x1, z1) in zip(line, line[1:]) if x1 > x0]
    return quads(name, walls, mat, lambda p: (p[0], (p[2] - MOUTH["low"]) / (MOUTH["side"] + MOUTH["half"])))


def hearth(drawn):
    """The chulha: a plastered block with two fire holes, a stone slab, and the hood above it with a rail of ladles."""
    plaster = material("hearth_plaster", picture=os.path.join(drawn, "soot.png"), rough=.95)
    black = material("soot_black", (.012, .010, .009), 1)
    wood = material("hearth_wood", picture=os.path.join(drawn, "wood.png"), rough=.5)
    stone = material("slab", (.045, .043, .042), .42)
    x, y = WIDTH / 2, DEPTH / 2
    front, edges = [], [-x] + [m + a for m in MOUTHS for a, _ in arch()[1:-1]] + [x]
    over = {round(m + a, 5): z for m in MOUTHS for a, z in arch()[1:-1]}

    def under(at):  # how high the front is open at this place
        return over.get(round(at, 5), 0)

    for x0, x1 in zip(edges, edges[1:]):
        is_wall = not any(m - MOUTH["half"] < (x0 + x1) / 2 < m + MOUTH["half"] for m in MOUTHS)
        z0, z1 = (0, 0) if is_wall else (under(x0), under(x1))
        front.append([(x0, -y, z0), (x1, -y, z1), (x1, -y, TOP), (x0, -y, TOP)])
        if not is_wall:
            front.append([(x0, -y, 0), (x1, -y, 0), (x1, -y, MOUTH["low"]), (x0, -y, MOUTH["low"])])
    sides = [[(-x, y, 0), (-x, -y, 0), (-x, -y, TOP), (-x, y, TOP)], [(x, -y, 0), (x, y, 0), (x, y, TOP), (x, -y, TOP)]]

    clay = material("hearth_clay", picture=os.path.join(drawn, "hearth.png"), rough=.95)
    case = quads("hearth", front + sides, clay, lambda p: ((p[0] + x + (p[1] + y) * (1 if p[0] > 0 else -1)) / WIDTH, p[2] / TOP))
    parts = [hole("hearth_hole", m, black) for m in MOUTHS]
    parts.append(boxes("hearth_slab", [((-x - .03, -y - .04, TOP), (x + .03, y, TOP + .05))], stone, bevel=.012))

    low, high, lip = HOOD["low"], HOOD["high"], HOOD["lip"]
    a, b, d = x + .04, .42, .30  # half as wide below and above, how deep above
    f, g = -y - .06, y - d
    slope = [[(-a, f, low + lip), (a, f, low + lip), (b, g, high), (-b, g, high)], [(a, f, low + lip), (a, y, low + lip), (b, y, high), (b, g, high)],
             [(-a, y, low + lip), (-a, f, low + lip), (-b, g, high), (-b, y, high)]]
    parts.append(quads("hood", slope, plaster, lambda p: (p[0] * .5 + p[1] * .5, (p[2] - low - lip) / (high - low - lip) * .96 + .02)))
    parts.append(quads("hood_inside", [[(-a, y, low + .02), (a, y, low + .02), (a, f, low + .02), (-a, f, low + .02)]], black, lambda p: (p[0], p[1])))
    parts.append(boxes("hood_beam", [((-a - .02, f - .05, low), (a + .02, f + .05, low + lip)), ((-a - .02, f, low), (-a + .06, y, low + lip)), ((a - .06, f, low), (a + .02, y, low + lip))], wood, tile=1.6))

    brass, steel = material(*BRASS), material(*STEEL)
    rail = f - .085
    parts.append(tube("rail", [(-a + .1, rail, low + .045), (a - .1, rail, low + .045)], [.009, .009], brass))
    for at, long, kind in [(-.62, .34, "ladle"), (-.40, .30, "skimmer"), (-.18, .36, "ladle"), (.42, .31, "slice"), (.66, .35, "ladle")]:
        z = low + .04
        parts.append(tube(kind, [(at, rail - .012, z + .02), (at, rail - .02, z), (at, rail - .016, z - long)], [.005, .006, .007], steel, 8))
        if kind == "slice":
            parts.append(boxes(kind, [((at - .035, rail - .02, z - long - .10), (at + .035, rail - .012, z - long))], steel, bevel=.003))
        else:
            parts.append(ball(kind, (at, rail - .03, z - long - .03), (.048, .034 if kind == "ladle" else .008, .046), steel))
    logs = material("log", (.075, .048, .03), 1)
    for n, (dx, dz, turn) in enumerate([(-.09, .05, .10), (.02, .045, -.06), (.10, .05, -.16), (-.03, .115, .03)]):  # firewood in the left hole
        m = MOUTHS[0] + dx
        parts.append(tube("firewood", [(m + turn * t + .006 * math.sin(n + t * 9), -y - .30 + t * .6, MOUTH["low"] + dz) for t in (0, .3, .6, 1)], [.034, .037, .035, .036], logs, 9))
    for part in parts:
        part.parent = case


def fire(drawn):
    """Embers that fill the right hole of the hearth; the origin is that of the hearth."""
    shine = hole("fire", MOUTHS[1], material("fire_shine", rough=1, picture=os.path.join(drawn, "embers.png"), glow=.9), inset=.012)
    coals = [material(f"coal_{i}", (.03, .01, .006), 1) for i in range(3)]
    for m, colour, glow in zip(coals, [(1, .10, .008), (1, .22, .02), (.4, .03, .004)], [.7, 1.5, .25]):
        s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        s.inputs['Emission Color'].default_value, s.inputs['Emission Strength'].default_value = (*colour, 1), glow
    for i in range(90):
        a, r = i * 2.39996, .17 * math.sqrt((i + .5) / 90)
        high = .085 * (1 - (r / .19) ** 2)
        size = .017 + .008 * math.sin(i * 7.3)
        lump = ball("coal", (MOUTHS[1] + r * math.cos(a), -.18 + r * math.sin(a) * .95, MOUTH["low"] + .02 + high), (size * 1.2, size, size * .85), coals[(i * 5) % 7 % 3], 4)
        lump.rotation_euler = (i, i * 2, i * 3)
        lump.parent = shine


def knife(drawn):
    """A kitchen knife with its point down; the origin is the point."""
    outline = [(0, 0), (.022, .05), (.031, .12), (.033, .235), (-.022, .235), (-.022, .06), (-.012, .015)]
    thick = .0022
    points = [(x, -thick, z) for x, z in outline] + [(x, thick, z) for x, z in outline]
    n = len(outline)
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
    blade = add("knife", points, faces, [(0, 0)] * sum(len(f) for f in faces), material(*STEEL))
    handle = boxes("knife_handle", [((-.022, -.011, .235), (.012, .011, .365))], material("knife_wood", (.07, .032, .016), .5), bevel=.007)
    rivets = [ball("knife_rivet", (-.005, 0, z), (.005, .0125, .005), material(*BRASS), 6) for z in (.265, .335)]
    for part in [handle, *rivets]:
        part.parent = blade


def someone_in_the_tub(drawn):
    """Two pale hands on the rim of the tub and wet hair between them; the origin is that of the tub."""
    skin = material("drowned_skin", (.40, .43, .38), .5)
    nails = material("nails", (.06, .04, .045), .35)
    hair = material("wet_hair", (.012, .010, .010), .42)
    rim, top, surface = .30, .352, .288  # the radius and the height of the tub's edge, and of the water
    whole = []

    def place(around, r, z):
        return Vector((math.sin(around) * r, -math.cos(around) * r, top + z))

    for side in (-1, 1):
        flesh = []
        wrist = place(side * .50, rim - .135, -.085)
        for i, long in enumerate([.058, .072, .066, .046]):  # from the first finger outwards
            around = side * (.34 + i * .104)
            knuckle = place(side * (.38 + i * .086), rim - .050, .020)
            path = [wrist, wrist.lerp(knuckle, .6) + Vector((0, 0, .012)), knuckle, place(around, rim - .012, .030), place(around, rim + .020, .018), place(around, rim + .031, .010 - long * .5), place(around, rim + .029, .006 - long)]
            flesh.append(tube("finger", path, [.016, .014, .0125, .0098, .0100, .0088, .0062], skin))
            whole.append(ball("nail", place(around, rim + .0365, .015 - long), (.0052, .0042, .0105), nails, 6))
        thumb = side * .20
        flesh.append(tube("thumb", [wrist, place(side * .33, rim - .085, -.020), place(thumb + side * .05, rim - .045, .004), place(thumb, rim - .020, .016)], [.018, .015, .0125, .009], skin))
        flesh.append(tube("wrist", [wrist, place(side * .52, rim - .17, -.20)], [.024, .023], skin))
        bpy.ops.object.select_all(action='DESELECT')
        for part in flesh:
            part.select_set(True)
        bpy.context.view_layer.objects.active = flesh[0]
        bpy.ops.object.join()
        hand = bpy.context.object
        for kind, values in [('REMESH', dict(mode='VOXEL', voxel_size=.0028, use_smooth_shade=True)), ('SMOOTH', dict(factor=.5, iterations=3)), ('DECIMATE', dict(ratio=.16))]:
            m = hand.modifiers.new(kind, kind)
            for key, value in values.items():
                setattr(m, key, value)
            bpy.ops.object.modifier_apply(modifier=m.name)
        whole.append(hand)

    head = ball("someone_in_the_tub", (0, 0, 0), (1, 1, 1), hair, 40)
    for v in head.data.vertices:  # the crown, its wet strands falling from a parting
        c = v.co.copy()
        a = math.atan2(c.y, c.x)
        strands = .5 * abs(math.sin(a * 13 + 2 * math.sin(a * 3))) + .5 * abs(math.sin(a * 31 + c.z * 2))
        k = .93 + .12 * strands * (1 - max(0, c.z) ** 3)
        parting = .10 * math.exp(-(c.x / .07) ** 2) * max(0, c.z)
        v.co = (c.x * .084 * k, c.y * .100 * k + .02, surface - .012 + c.z * (.108 - .06 * parting))
    for i in range(64):  # and floating on the water round it
        a = i * 2 * math.pi / 64
        long = .035 + .055 * (.5 + .5 * math.sin(i * 5.1))
        path = [(math.cos(a + bend) * (.080 + long * t), math.sin(a + bend) * (.094 + long * t) + .02, surface + .005 * (1 - t)) for t, bend in ((0, 0), (.35, .10 * math.sin(i * 2.3)), (.7, .26 * math.sin(i * 1.7)), (1, .40 * math.sin(i * 1.7 + .5)))]
        whole.append(tube("strand", path, [.006, .005, .0035, .001], hair, 5))
    for part in whole:
        part.parent = head


def water(drawn):
    """Dark water in the tub."""
    steps, r, z = 40, .275, .285
    ring = [(r * math.cos(2 * math.pi * k / steps), r * math.sin(2 * math.pi * k / steps), z) for k in range(steps)]
    add("tub_water", ring, [tuple(range(steps))], [(0, 0)] * steps, material("water", (.008, .010, .009), .06)).parent = bpy.data.objects["tub"]


def shelf(drawn):
    """A plank on two brackets."""
    wood = material("shelf_wood", picture=os.path.join(drawn, "wood.png"), rough=.6)
    parts = [((-.62, -.25, -.032), (.62, 0, 0)), ((-.62, -.02, -.12), (.62, 0, -.032))]
    for x in (-.45, .45):
        parts += [((x - .02, -.21, -.06), (x + .02, 0, -.032)), ((x - .02, -.03, -.24), (x + .02, 0, -.03))]
    boxes("shelf", parts, wood, tile=1.6)


MADE = [hearth, fire, knife, someone_in_the_tub, water, shelf]
