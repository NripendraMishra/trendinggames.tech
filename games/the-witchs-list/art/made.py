# The things of the store and the cellar that no library had, made by us: props.py adds them to the downloaded ones.
# Like those they stand on their origin and look towards -y here, +z in the game. The shapes come from She Moves in the Dark.
import bpy, math, os, random, sys
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
PICTURES = os.path.join(HERE, "..", "public", "pictures")
sys.path.insert(0, os.path.join(HERE, "..", "..", "she-moves-in-the-dark", "art"))
from building import add, boxes, material, quads, tube


def picture(name):
    return os.path.join(PICTURES, name + ".webp")


def joined(name, parts):
    for part in parts[1:]:
        part.parent = parts[0]
    parts[0].name = parts[0].data.name = name


def larder():
    """A tall cupboard of planks with cracks between them: from inside one sees out (nook-view.js draws the same two doors)."""
    w, d, h = .66, .32, 2.14
    timber, iron = material("larder_wood", picture=picture("wood"), rough=.75), material("larder_iron", (.05, .045, .04), .55, .8)
    case = [((-w, -d + .03, 0), (-w + .035, d, h)), ((w - .035, -d + .03, 0), (w, d, h)), ((-w, d - .02, 0), (w, d, h)), ((-w, -d + .03, 0), (w, d, .10)),
            ((-w - .035, -d - .02, h), (w + .035, d, h + .05)), ((-w, -d, h - .09), (w, -d + .05, h)), ((-w, -d, 0), (w, -d + .05, .10))]
    dark = quads("larder_dark", [[(-w + .03, -d + .07, .1), (w - .03, -d + .07, .1), (w - .03, -d + .07, h - .05), (-w + .03, -d + .07, h - .05)]], material("larder_dark", (.004, .004, .004), 1), lambda p: (0, 0))
    doors, bands = [], []
    for side in (-1, 1):
        at = .008
        for wide in (.13, .16, .12, .15):
            a, b = sorted((side * at, side * (at + wide)))
            doors.append(((a, -d - .004, .11), (b, -d + .022, h - .1)))
            at += wide + .012
        for z in (.36, 1.72):
            a, b = sorted((side * .12, side * (w - .01)))
            bands.append(((a, -d - .012, z), (b, -d - .002, z + .045)))
    latch = [((-.05, -d - .02, 1.08), (.05, -d - .004, 1.115)), ((-.075, -d - .034, 1.03), (-.05, -d - .006, 1.16))]
    joined("larder", [boxes("larder", case, timber, tile=1.3), dark, boxes("larder_doors", doors, timber, bevel=.004, tile=.9), boxes("larder_bands", bands + latch, iron, bevel=.002)])


def wine_rack():
    """Bottles behind a lattice; some are missing."""
    chance = random.Random(4)
    w, d, h, columns, rows = .80, .17, 1.90, 9, 11
    timber = material("rack_wood", picture=picture("wood"), rough=.8)
    glass, wax = material("bottle", (.012, .022, .012), .16), [material("wax_red", (.20, .02, .015), .5), material("wax_black", (.02, .018, .016), .5)]
    parts = [((-w, -d, 0), (-w + .04, d, h)), ((w - .04, -d, 0), (w, d, h)), ((-w - .02, -d - .02, h), (w + .02, d, h + .04)), ((-w, -d, 0), (w, d, .08)), ((-w, d - .012, 0), (w, d, h))]
    wide, high = (2 * w - .08) / columns, (h - .10) / rows
    parts += [((-w, -d + .01, .08 + j * high - .01), (w, d, .08 + j * high + .004)) for j in range(1, rows)]
    parts += [((-w + .04 + i * wide - .007, -d + .012, .08), (-w + .04 + i * wide + .007, d, h)) for i in range(1, columns)]
    all_parts = [boxes("wine_rack", parts, timber, bevel=0, tile=1.1)]
    for j in range(rows):
        for i in range(columns):
            if chance.random() < .3:
                continue
            x, z = -w + .04 + (i + .5) * wide, .08 + j * high + .044
            out = chance.uniform(-.05, .015)  # how far it stands out
            if chance.random() < .55:  # the neck to the front
                all_parts.append(tube("bottle", [(x, d - .03, z), (x, -.04 + out, z), (x, -.075 + out, z), (x, -.16 + out, z)], [.036, .036, .014, .013], glass, 8))
                all_parts.append(tube("wax", [(x, -.12 + out, z), (x, -.166 + out, z)], [.0155, .0155], chance.choice(wax), 8))
            else:
                all_parts.append(tube("bottle", [(x, d - .03, z), (x, -.12 + out, z), (x, -.128 + out, z)], [.036, .036, .030], glass, 8))
    joined("wine_rack", all_parts)


def sack():
    """Full of grain, tied at the top, and sunk together."""
    burlap = material("burlap", picture=picture("sacking"), rough=1)
    outline = [(.0, .0), (.21, .0), (.275, .05), (.30, .16), (.29, .30), (.255, .43), (.18, .53), (.085, .585), (.052, .615), (.075, .66), (.115, .715)]
    steps, points, faces, uvs = 26, [], [], []
    for j, (r, z) in enumerate(outline):
        for k in range(steps + 1):
            a = 2 * math.pi * (k % steps) / steps
            fold = 1 + .035 * math.sin(a * 7 + z * 5) * min(1, z * 3) + (.16 * math.sin(a * 6) if z > .58 else 0)
            lump = 1 + .16 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, z * 3 + 4)))
            points.append((math.cos(a) * r * fold * lump + .06 * z * z, math.sin(a) * r * fold * lump * .84, z))
    n = steps + 1
    for j in range(len(outline) - 1):
        for k in range(steps):
            faces.append((j * n + k, j * n + k + 1, (j + 1) * n + k + 1, (j + 1) * n + k))
            uvs += [(a / steps * 2, outline[b][1] * 1.4) for a, b in ((k, j), (k + 1, j), (k + 1, j + 1), (k, j + 1))]
    body = add("sack", points, faces, uvs, burlap, smooth=True)
    ring = [(math.cos(2 * math.pi * k / 14) * .058 + .023, math.sin(2 * math.pi * k / 14) * .050, .614) for k in range(15)]
    joined("sack", [body, tube("string", ring, [.007] * 15, material("string", (.30, .22, .12), .9), 5)])


def pillar():
    """Of brick; it carries the ceiling of the cellar, 2.5 metres high."""
    x, h = .26, 2.5
    brick = material("pillar_brick", picture=picture("castle_brick_07_diffuse"), normal=picture("castle_brick_07_nor_gl"), rough=.92)

    def block(half, low, high):
        corners = [(-half, -half), (half, -half), (half, half), (-half, half)]
        sides = [[(*corners[i], low), (*corners[(i + 1) % 4], low), (*corners[(i + 1) % 4], high), (*corners[i], high)] for i in range(4)]
        uv = [(u / 1.9, z / 1.9) for i in range(4) for u, z in ((i * 2 * half, low), ((i + 1) * 2 * half, low), ((i + 1) * 2 * half, high), (i * 2 * half, high))]
        flat = [[(*c, z) for c in (corners if z == high else corners[::-1])] for z in (low, high) if 0 < z < h]
        points = [p for q in sides + flat for p in q]
        uv += [(p[0] / 1.9, p[1] / 1.9) for q in flat for p in q]
        return add("pillar", points, [tuple(range(i, i + 4)) for i in range(0, len(points), 4)], uv, brick)

    joined("pillar", [block(x, 0, h), block(x + .05, 0, .22), block(x + .06, h - .24, h)])


def reading_table():
    """Long, with turned legs and green leather; there is room under it for someone on their knees."""
    x, y, h, leg = 1.05, .52, .80, .09
    timber, leather, brass = material("table_wood", picture=picture("wood"), rough=.4), material("table_leather", (.035, .062, .04), .5), material("table_brass", (.62, .42, .17), .35, 1)
    parts = [((-x, -y, h - .045), (x, y, h)), ((-x + .07, -y + .06, h - .15), (x - .07, -y + .09, h - .045)), ((-x + .07, y - .09, h - .15), (x - .07, y - .06, h - .045)),
             ((-x + .07, -y + .06, h - .15), (-x + .10, y - .06, h - .045)), ((x - .10, -y + .06, h - .15), (x - .07, y - .06, h - .045))]
    parts += [((a * (x - .09) - .045, b * (y - .08) - .045, h - .20), (a * (x - .09) + .045, b * (y - .08) + .045, h - .045)) for a in (-1, 1) for b in (-1, 1)]
    whole = [boxes("reading_table", parts, timber, tile=1.6), quads("leather", [[(-x + .09, -y + .09, h + .002), (x - .09, -y + .09, h + .002), (x - .09, y - .09, h + .002), (-x + .09, y - .09, h + .002)]], leather, lambda p: (0, 0))]
    for a in (-1, 1):
        for b in (-1, 1):
            at = lambda z: (a * (x - leg), b * (y - .08), z)
            whole.append(tube("leg", [at(z) for z in (0, .05, .09, .13, .30, .46, .52, .56, .61)], [.026, .034, .034, .022, .032, .040, .026, .042, .042], timber, 12))
        whole.append(tube("table_knob", [(a * .4, -y + .062, h - .098), (a * .4, -y + .035, h - .098)], [.010, .017], brass, 8))
    joined("reading_table", whole)


def cobweb():
    """For a corner under the ceiling: it hangs from two walls. The origin is the corner; it reaches along +x and -y."""
    web = material("cobweb", rough=1, both_sides=True)
    nodes, links = web.node_tree.nodes, web.node_tree.links
    image = nodes.new('ShaderNodeTexImage')
    image.image = bpy.data.images.load(picture("cobweb"))
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    links.new(image.outputs['Color'], shader.inputs['Base Color'])
    links.new(image.outputs['Alpha'], shader.inputs['Alpha'])
    steps, size, points, faces, uvs = 6, .8, [], [], []
    for j in range(steps + 1):
        for i in range(steps + 1):
            u, v = i / steps, j / steps
            points.append((u * size, -v * size, -.42 * size * (1 - (1 - u) * (1 - v)) - .10 * math.sin(math.pi * u) * math.sin(math.pi * v)))
    for j in range(steps):
        for i in range(steps):
            corners = ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))
            faces.append(tuple(b * (steps + 1) + a for a, b in corners))
            uvs += [(a / steps, 1 - b / steps) for a, b in corners]
    add("cobweb", points, faces, uvs, web, smooth=True)


MADE = {"store": [larder, wine_rack, sack, pillar, reading_table, cobweb]}
