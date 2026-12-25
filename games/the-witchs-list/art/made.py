# The things of the store, the cellar and the child's room that no library had, made by us: props.py adds them to the downloaded ones.
# Like those they stand on their origin and look towards -y here, +z in the game. The shapes come from She Moves in the Dark.
import bpy, math, os, random, sys
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
PICTURES = os.path.join(HERE, "..", "public", "pictures")
sys.path.insert(0, os.path.join(HERE, "..", "..", "she-moves-in-the-dark", "art"))
from building import add, ball, boxes, grow_together, material, quads, tube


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


def rocking_horse():
    """Of wood, its paint worn off; the mane is wool."""
    paint, dark = material("horse_paint", (.46, .41, .33), .55), material("horse_dark", (.035, .028, .024), .8)
    red, timber = material("horse_red", (.20, .025, .02), .5), material("horse_wood", picture=picture("wood"), rough=.5)
    body = grow_together([
        ball("body", (0, .02, .58), (.115, .25, .125), paint), ball("chest", (0, -.17, .60), (.105, .11, .125), paint), ball("rump", (0, .20, .60), (.112, .12, .125), paint),
        tube("neck", [(0, -.17, .62), (0, -.25, .74), (0, -.30, .86)], [.095, .075, .058], paint, 14), ball("head", (0, -.36, .89), (.050, .105, .058), paint), ball("nose", (0, -.445, .855), (.040, .052, .042), paint),
        *[tube("leg", [(a * .07, y, .55), (a * .095, y + b * .06, .38), (a * .10, y + b * .11, .15)], [.055, .036, .026], paint, 12) for a in (-1, 1) for y, b in ((-.17, -1), (.19, 1))],
        *[tube("ear", [(a * .028, -.30, .93), (a * .036, -.295, .985)], [.020, .006], paint, 8) for a in (-1, 1)],
    ], voxel=.011, smooth=5, keep=.22)
    body.data.transform(body.matrix_world)
    body.matrix_world = Matrix()
    whole = [body]
    whole += [ball("horse_eye", (a * .046, -.385, .905), (.008, .013, .013), dark, 6) for a in (-1, 1)]
    whole += [tube("mane", [(.012 * (-1) ** i, -.335 + i * .022, .955 - i * .036), (.03 * (-1) ** i, -.285 + i * .024, .925 - i * .04), (.045 * (-1) ** i, -.26 + i * .024, .85 - i * .042)], [.020, .022, .007], dark, 7) for i in range(7)]
    whole.append(tube("tail", [(0, .305, .66), (0, .375, .64), (0, .405, .52), (0, .395, .38)], [.018, .030, .034, .008], dark, 9))
    whole.append(ball("saddle", (0, .02, .665), (.088, .125, .055), red))
    whole.append(tube("bridle", [(-.047, -.40, .875), (-.05, -.34, .87), (-.075, -.22, .77), (0, -.10, .745), (.075, -.22, .77), (.05, -.34, .87), (.047, -.40, .875)], [.006] * 7, red, 6))
    for a in (-1, 1):
        bow = [(a * .13, math.sin(t) * 1.15, 1.15 + .022 - math.cos(t) * 1.15) for t in [(-.46 + .92 * i / 14) for i in range(15)]]
        whole.append(tube("rocker", bow, [.022] * 15, red, 8))
        whole += [tube("stay", [(a * .10, y, .16), (a * .13, y * 1.02, 1.172 - math.sqrt(1.15 ** 2 - y ** 2))], [.020, .020], timber, 8) for y in (-.28, .30)]
    whole += [boxes("board", [((-.15, y - .035, z), (.15, y + .035, z + .018)) for y, z in ((-.42, .10), (.42, .10), (0, .035))], timber, bevel=.003)]
    whole.append(tube("handle", [(-.11, -.285, .80), (.11, -.285, .80)], [.011, .011], timber, 8))
    joined("rocking_horse", whole)


def doll_house():
    """Open in front: two floors and a loft, and little furniture. It is the house of the game: the lady stands upstairs."""
    w, d, h, t = .42, .17, .62, .014
    walls, inside = material("doll_house_walls", (.36, .30, .21), .7), material("doll_house_paper", (.16, .20, .15), .9)
    roof, timber, black = material("doll_house_roof", (.17, .045, .035), .7), material("doll_house_wood", picture=picture("wood"), rough=.6), material("doll_black", (.012, .011, .012), .8)
    shell = [((-w, -d, 0), (w, d, .03)), ((-w, -d + .01, .03), (-w + t, d, h)), ((w - t, -d + .01, .03), (w, d, h)), ((-w, d - t, .03), (w, d, h)), ((-w, -d + .01, h / 2), (w, d, h / 2 + t)), ((-w, -d + .01, h - t), (w, d, h)),
             ((-.07, -d + .02, .03), (-.07 + t, d, h)), ((.19, -d + .02, h / 2), (.19 + t, d, h))]
    whole = [boxes("doll_house", shell, walls, bevel=.002)]
    whole.append(quads("paper", [[(-w + t, d - t - .001, .03), (w - t, d - t - .001, .03), (w - t, d - t - .001, h - t), (-w + t, d - t - .001, h - t)]], inside, lambda p: (p[0], p[2])))
    top = h + .27
    slope = [[(-w - .05, -d - .04, h - .03), (w + .05, -d - .04, h - .03), (w + .05, 0, top), (-w - .05, 0, top)], [(w + .05, d + .03, h - .03), (-w - .05, d + .03, h - .03), (-w - .05, 0, top), (w + .05, 0, top)]]
    tiles = quads("roof", [q for i, q in enumerate(slope) if i] + [[(-w - .05, -d - .04, h - .03), (-w * .35, -d - .04, h - .03), (-w * .35, 0, top), (-w - .05, 0, top)], [(w * .35, -d - .04, h - .03), (w + .05, -d - .04, h - .03), (w + .05, 0, top), (w * .35, 0, top)]], roof, lambda p: (p[0], p[2]))
    thick = tiles.modifiers.new("thick", 'SOLIDIFY')
    thick.thickness = .012
    whole.append(tiles)
    ends = add("gable", [(-w, -d, h), (-w, d, h), (-w, 0, top - .02), (w, d, h), (w, -d, h), (w, 0, top - .02)], [(1, 0, 2), (4, 3, 5)], [(0, 0)] * 6, walls)
    whole.append(ends)
    whole.append(boxes("chimney", [((.24, .02, h + .1), (.31, .09, top + .07))], walls, bevel=.002))
    low, high = .03, h / 2 + t
    little = [((-.34, .02, low), (-.18, .12, low + .012 + .09)), ((-.36, .11, low), (-.16, .135, low + .17)), ((.05, -.04, low + .085), (.27, .08, low + .10)), ((.31, .05, low), (.39, .14, low + .22)),
              ((-.36, -.02, high), (-.16, .13, high + .055)), ((-.375, -.03, high), (-.36, .14, high + .13)), ((.24, .06, high), (.37, .14, high + .15))]
    little += [((x, y, low), (x + .012, y + .012, low + .085)) for x in (.055, .253) for y in (-.035, .063)]
    whole.append(boxes("little_furniture", little, timber, bevel=.001))
    whole.append(tube("lady", [(.06, .02, high), (.06, .02, high + .05), (.06, .02, high + .13), (.06, .02, high + .16)], [.040, .030, .014, .012], black, 10))
    whole.append(ball("lady_head", (.06, .015, high + .178), (.017, .017, .020), material("lady_face", (.55, .52, .47), .7), 8))
    joined("doll_house", whole)


def doll_bed():
    """For a doll of half a metre; there is a hollow in the pillow, and nobody in it."""
    w, d, timber, linen = .19, .34, material("doll_bed_wood", picture=picture("wood"), rough=.55), material("doll_linen", (.40, .36, .28), .95)
    frame = [((-w, y - .012, .02), (w, y + .012, z)) for y, z in ((-d, .24), (d, .36))] + [((a * w - .01, -d, .09), (a * w + .01, d, .15)) for a in (-1, 1)] + [((-w, -d, .09), (w, d, .105))]
    posts = [tube("post", [(a * w, y, 0), (a * w, y, z)], [.014, .014], timber, 8) for a in (-1, 1) for y, z in ((-d, .27), (d, .40))]
    steps, points, faces, uvs = 14, [], [], []
    for j in range(steps + 1):
        for i in range(steps + 1):
            x, y = (i / steps * 2 - 1) * (w - .012), (j / steps * 2 - 1) * (d - .015)
            z = .165 + .012 * noise.noise(Vector((x * 14, y * 14, 2))) + (.045 * math.exp(-((y - .25) / .07) ** 2) - .05 * math.exp(-((y - .25) / .055) ** 2 - (x / .07) ** 2) if y > .1 else 0)
            z += .028 * math.exp(-((y + .02) / .05) ** 2) * (1 - .5 * i / steps)  # the blanket, thrown back
            points.append((x, y, z if 0 < i < steps and 0 < j < steps else .11))
    for j in range(steps):
        for i in range(steps):
            faces.append(tuple(b * (steps + 1) + a for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))))
            uvs += [(0, 0)] * 4
    joined("doll_bed", [boxes("doll_bed", frame, timber, bevel=.004, tile=.8), *posts, add("bedding", points, faces, uvs, linen, smooth=True)])


def blocks():
    """Five wooden bricks, a tower that fell."""
    paints = [material("brick_" + name, colour, .7) for name, colour in (("red", (.24, .05, .035)), ("blue", (.06, .11, .19)), ("yellow", (.36, .24, .07)), ("wood", (.30, .20, .11)))]
    whole = []
    for i, (x, y, z, turn) in enumerate([(-.05, 0, 0, .2), (.03, .012, 0, .6), (-.008, .008, .07, -.3), (.17, -.07, 0, 1.1), (-.18, -.05, 0, -.5)]):
        half = .035
        brick = boxes("blocks", [((-half, -half, 0), (half, half, 2 * half))], paints[i % 4], bevel=.004)
        brick.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z'))
        whole.append(brick)
    joined("blocks", whole)


def drawings():
    """Three sheets on the wall, one over the other's edge. The origin is the middle of their backs."""
    paper = material("drawings", picture=picture("drawings"), rough=.95)
    sheets, size = [(-.36, .02, .05), (.0, -.05, -.04), (.38, .03, .07)], .16
    points, uvs = [], []
    for i, (x, z, lean) in enumerate(sheets):
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            points.append((x + size * (a * math.cos(lean) - b * math.sin(lean)), -.004 - .002 * i - (.012 if (a, b) == (1, -1) else 0), z + size * (a * math.sin(lean) + b * math.cos(lean))))
            uvs.append(((i + (a + 1) / 2) / 3, (b + 1) / 2))
    add("drawings", points, [tuple(range(i, i + 4)) for i in (0, 4, 8)], uvs, paper)


MADE = {"store": [larder, wine_rack, sack, pillar, reading_table, cobweb], "child": [rocking_horse, doll_house, doll_bed, blocks, drawings]}
