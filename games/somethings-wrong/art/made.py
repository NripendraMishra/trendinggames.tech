# The things no library had, made by us: props.py adds them to the downloaded ones of a room.
# Like those they stand on their origin (on a wall: the middle of their back) and look towards -y here, +z in the game.
import bpy, math, os
from building import add, boxes, material, quads

BRASS = ("brass", (.62, .42, .17), .35, 1)


def knob(at, parent, radius=.022):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=radius, location=at)
    o = bpy.context.object
    o.name = parent.name + "_knob"
    o.data.shade_smooth()
    o.data.materials.append(material(*BRASS))
    o.parent = parent


def wardrobe(drawn):
    """Two doors; the right one is "wardrobe_door", its origin on its hinge. A pale nightgown hangs behind it."""
    w, d, h, t = 1.34, .58, 2.12, .03
    wood = material("wardrobe_wood", picture=os.path.join(drawn, "wood.png"), rough=.36)
    x, y = w / 2, d / 2
    body = [((-x, -y, .1), (-x + t, y, h)), ((x - t, -y, .1), (x, y, h)), ((-x, y - t, .1), (x, y, h)), ((-x, -y, .1), (x, y, .16)), ((-x, -y, h - .1), (x, y, h)),
            ((-.02, -y + .025, .16), (.02, y, h - .1)), ((-x - .03, -y - .03, 0), (x + .03, y, .1)), ((-x - .03, -y - .03, h), (x + .03, y, h + .04)), ((-x - .06, -y - .06, h + .04), (x + .06, y, h + .09))]
    low, high = .165, h - .105

    def door(x0, x1):
        f = -y
        leaf = [((x0, f + .006, low), (x1, f + .024, high))]
        for a, b, z0, z1 in [(x0, x0 + .09, low, high), (x1 - .09, x1, low, high), (x0, x1, low, low + .11), (x0, x1, high - .11, high), (x0, x1, 1.0, 1.1)]:
            leaf.append(((a, f - .008, z0), (b, f + .028, z1)))
        return leaf

    case = boxes("wardrobe", body + door(-x + .004, -.004), wood, tile=1.6)
    knob((-.05, -y - .03, 1.05), case)
    hinge = (x - .004, -y, 0)
    leaf = boxes("wardrobe_door", [tuple((a - hinge[0], b - hinge[1], c) for a, b, c in box) for box in door(.004, x - .004)], wood, tile=1.6)
    leaf.location = hinge
    leaf.parent = case
    knob((-x + .055, -.03, 1.05), leaf)
    inside = nightgown()
    inside.location, inside.parent = (x / 2 + .09, -.14, 0), case  # near the front, or nobody would see it


def nightgown():
    steps, rows = 48, 26
    shape = [(1.86, .03, .03), (1.82, .12, .035), (1.76, .19, .05), (1.55, .15, .06), (1.35, .14, .06), (.9, .19, .09), (.42, .25, .12)]

    def at(z):
        for (z0, a0, b0), (z1, a1, b1) in zip(shape, shape[1:]):
            if z >= z1:
                k = (z0 - z) / (z0 - z1)
                return a0 + (a1 - a0) * k, b0 + (b1 - b0) * k
        return shape[-1][1:]

    points, faces = [], []
    for j in range(rows + 1):
        z = 1.86 - 1.44 * j / rows
        a, b = at(z)
        for k in range(steps):
            turn = 2 * math.pi * k / steps
            fold = 1 + .13 * (j / rows) * math.sin(9 * turn + .6 * math.sin(j * .3))
            points.append((a * fold * math.cos(turn), b * fold * math.sin(turn), z))
    for j in range(rows):
        for k in range(steps):
            n = (k + 1) % steps
            faces.append((j * steps + k, (j + 1) * steps + k, (j + 1) * steps + n, j * steps + n))
    return add("nightgown", points, faces, [(0, 0)] * (len(faces) * 4), material("linen", (.58, .54, .46), .9, both_sides=True), smooth=True)


def someone(drawn):
    """A body under the bed sheet, lying along x with the head at +x; the origin is on the mattress."""
    columns, rows = 90, 44
    length, width = 1.62, .86
    # where along the body, how high, how long, how wide
    bumps = [(.095, .265, .065, .16), (.30, .19, .15, .17), (.50, .25, .12, .21), (.66, .23, .12, .19), (.79, .31, .085, .27), (.94, .33, .06, .125)]
    points, faces = [], []
    for j in range(rows + 1):
        for i in range(columns + 1):
            u, v = i / columns, (j / rows - .5) * width
            z = max(high * math.exp(-((u - at) / long) ** 4 * .7) * math.exp(-(abs(v) / wide) ** 3) for at, high, long, wide in bumps)
            z = .6 * z + .4 * sum(high * .62 * math.exp(-((u - at) / long / 1.5) ** 2) * math.exp(-(v / wide) ** 2) for at, high, long, wide in bumps)
            z += .006 * math.sin(u * 46 + v * 22) * math.exp(-(v / .2) ** 2) + .005 * math.sin(v * 60 + u * 15)
            edge = min(u, 1 - u, .5 - abs(v / width)) / .10
            points.append(((u - .5) * length, v, z * min(1, edge) - .03 * max(0, 1 - edge)))
    for j in range(rows):
        for i in range(columns):
            a = j * (columns + 1) + i
            faces.append((a, a + 1, a + columns + 2, a + columns + 1))
    add("someone", points, faces, [(0, 0)] * (len(faces) * 4), material("sheet", (.60, .58, .55), .95), smooth=True)


def silhouette(drawn):
    """Her cut-paper portrait in a dark frame."""
    w, h, t = .60, .75, .06
    x, z = w / 2, h / 2
    wood = material("frame_wood", (.035, .022, .015), .35)
    frame = boxes("silhouette", [((-x - t, -.035, -z - t), (-x, 0, z + t)), ((x, -.035, -z - t), (x + t, 0, z + t)), ((-x, -.035, z), (x, 0, z + t)), ((-x, -.035, -z - t), (x, 0, -z))], wood, bevel=.01)
    gold = material(*BRASS)
    inner = boxes("silhouette_inner", [((-x, -.028, -z), (-x + .012, 0, z)), ((x - .012, -.028, -z), (x, 0, z)), ((-x, -.028, z - .012), (x, 0, z)), ((-x, -.028, -z), (x, 0, -z + .012))], gold, bevel=.003)
    paper = quads("silhouette_paper", [[(-x, -.012, -z), (x, -.012, -z), (x, -.012, z), (-x, -.012, z)]], material("silhouette_paper", rough=.8, picture=os.path.join(drawn, "silhouette.png")),
                  lambda p: (p[0] / w + .5, p[2] / h + .5))
    inner.parent = paper.parent = frame


MADE = {"bedroom": [wardrobe, someone, silhouette]}
