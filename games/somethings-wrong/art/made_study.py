# The things of the study that no library had, made by us: props.py adds them to the downloaded ones.
# Like those they stand on their origin (on a wall: the middle of their back) and look towards -y here, +z in the game.
import bpy, math, os, random
from mathutils import Matrix, Vector
from building import BRASS, add, ball, boxes, grow_together, material, quads, tube

CASE = dict(high=2.3, deep=.34, first=.14, row=.352, rows=6, board=.028)  # of a bookcase
PEEP = dict(row=4, left=.02, right=.40)  # the gap between the books that someone looks through
DESK = dict(wide=1.7, deep=.8, high=.78, box=.46)  # box: how wide the drawers at each end are
SPINES = 16  # in spines.png


def wood(drawn, name):
    return material(name, picture=os.path.join(drawn, "wood.png"), rough=.4)


def turned(name, outline, mat, steps=32, uv=None):
    """A round thing from (radius, height) pairs, bottom to top."""
    points = [(r * math.cos(2 * math.pi * k / steps), r * math.sin(2 * math.pi * k / steps), z) for r, z in outline for k in range(steps + 1)]
    faces, uvs, n = [], [], steps + 1
    for j in range(len(outline) - 1):
        for k in range(steps):
            faces.append((j * n + k, j * n + k + 1, (j + 1) * n + k + 1, (j + 1) * n + k))
            uvs += [(a / steps, b / (len(outline) - 1)) for a, b in ((k, j), (k + 1, j), (k + 1, j + 1), (k, j + 1))]
    return add(name, points, faces, uvs, mat, smooth=True)


def bookcase(name, wide, seed, drawn, gap=None):
    """Open shelves full of old books. gap: a place that stays empty, see PEEP."""
    chance = random.Random(seed)
    x, y, high, board = wide / 2, CASE["deep"] / 2, CASE["high"], CASE["board"]
    parts = [((-x, -y, 0), (-x + .035, y, high)), ((x - .035, -y, 0), (x, y, high)), ((-x, y - .015, 0), (x, y, high)),
             ((-x - .03, -y - .03, high), (x + .03, y, high + .05)), ((-x - .015, -y - .015, 0), (x + .015, y, .10))]
    parts += [((-x, -y + .008, CASE["first"] + i * CASE["row"] - board), (x, y, CASE["first"] + i * CASE["row"])) for i in range(CASE["rows"])]
    case = boxes(name, parts, wood(drawn, "bookcase_wood"), tile=1.6)
    if gap:
        z = CASE["first"] + gap["row"] * CASE["row"]
        dark = quads("bookcase_dark", [[(gap["left"] - .04, y - .02, z), (gap["right"] + .04, y - .02, z), (gap["right"] + .04, y - .02, z + .33), (gap["left"] - .04, y - .02, z + .33)]],
                     material("bookcase_dark", (.006, .005, .005), 1), lambda p: (0, 0))
        dark.parent = case

    points, faces, uvs = [], [], []

    def book(x0, x1, z, tall, front, lean):
        spine, n = chance.randrange(SPINES), len(points)
        back = y - .03
        points.extend((a + lean * (b - z), c, b) for c in (front, back) for a, b in ((x0, z), (x1, z), (x1, z + tall), (x0, z + tall)))
        u0, u1 = spine / SPINES + .002, (spine + 1) / SPINES - .002
        edge = (u0 + .006, .04)
        for face, uv in [((0, 1, 2, 3), [(u0, 0), (u1, 0), (u1, 1), (u0, 1)]), ((1, 5, 6, 2), [edge] * 4), ((4, 0, 3, 7), [edge] * 4), ((3, 2, 6, 7), [edge] * 4)]:
            faces.append(tuple(n + i for i in face))
            uvs.extend(uv)

    for row in range(CASE["rows"]):
        z, at, end = CASE["first"] + row * CASE["row"], -x + .045, x - .045
        while at < end - .03:
            thick = chance.uniform(.026, .058)
            if gap and row == gap["row"] and at + thick > gap["left"] and at < gap["right"]:
                at = gap["right"]
                continue
            tall = chance.uniform(.21, .30)
            is_leaning = chance.random() < .05 and at + thick + .06 < end
            book(at, min(at + thick, end), z, tall, -y + chance.uniform(.02, .055), .16 if is_leaning else 0)
            at += thick + (.055 if is_leaning else .001)
            if chance.random() < .03:
                at += chance.uniform(.03, .08)
    add(name + "_books", points, faces, uvs, material("book_leather", picture=os.path.join(drawn, "spines.png"), rough=.62)).parent = case


def bookcases(drawn):
    bookcase("bookcase", 1.5, 3, drawn, PEEP)
    bookcase("side_bookcase", 1.4, 8, drawn)


def face_between_books(drawn):
    """Somebody's face, too close to the gap in the bookcase to be seen whole; the origin is that of the bookcase."""
    skin, hair = material("grey_skin", (.15, .15, .135), .5), material("lank_hair", (.006, .005, .005), .5)
    pit, white, iris = material("eye_pit", (.012, .007, .007), .8), material("eye_white", (.62, .60, .54), .1), material("iris", (.004, .004, .005), .05)
    flesh = [ball("face_between_books", at, size, skin, 16) for at, size in [
        ((0, .045, .035), (.076, .080, .100)), ((0, .020, -.055), (.046, .056, .062)),  # skull, jaw
        ((0, -.010, .041), (.058, .024, .011)), ((-.040, -.006, -.020), (.022, .022, .022)), ((.040, -.006, -.020), (.022, .022, .022)),  # brow, cheekbones
        ((0, -.028, -.066), (.021, .010, .006)), ((0, -.024, -.082), (.019, .012, .006)), ((0, -.018, -.104), (.020, .020, .014))]]  # lips, chin
    flesh.append(tube("nose", [(0, -.026, .042), (0, -.040, .008), (0, -.052, -.024), (0, -.034, -.034)], [.006, .0075, .0105, .008], skin))
    face = grow_together(flesh, .003, 4, .30)
    face.name = "face_between_books"
    parts = [ball("mouth", (0, -.0335, -.0745), (.017, .004, .0035), pit, 8), ball("hair", (0, .052, .068), (.092, .093, .108), hair, 16)]
    for side in (-1, 1):
        parts += [ball("eye_pit", (side * .031, -.0150, .018), (.0225, .013, .0165), pit, 10), ball("eye", (side * .031, -.0195, .017), (.0150, .0135, .0098), white, 12),
                  ball("iris", (side * .031, -.0300, .017), (.0092, .0034, .0092), iris, 8)]
        for i in range(8):  # strands beside the face
            x, y = side * (.056 + .006 * i), -.011 + .011 * i
            parts.append(tube("strand", [(x * .55, y + .010, .135), (x, y - .006, .075), (x * (1.12 + .05 * math.sin(i * 3)), y - .004, -.02), (x * (1.05 + .08 * math.sin(i * 5)), y + .004, -.16)], [.006, .0062, .0055, .003], hair, 6))
    for part in parts:
        part.parent = face
    place = Matrix.Translation(((PEEP["left"] + PEEP["right"]) / 2, -.020, CASE["first"] + PEEP["row"] * CASE["row"] + .160)) @ Matrix.Rotation(.29, 4, 'Z') @ Matrix.Rotation(.10, 4, 'Y') @ Matrix.Scale(1.42, 4)
    for part in [face, *parts]:  # turned to the player, who stands to the right
        part.data.transform(place @ part.matrix_basis)
        part.matrix_basis = Matrix()


def desk(drawn):
    """A writing desk with a leather top; one of its drawers is "drawer", with the desk's origin."""
    w, d, h, box = DESK["wide"] / 2, DESK["deep"] / 2, DESK["high"], DESK["box"]
    timber, brass = wood(drawn, "desk_wood"), material(*BRASS)
    parts = [((-w - .03, -d - .03, h - .045), (w + .03, d + .03, h)), ((-w, -d + .03, h - .17), (w, d, h - .045))]
    fronts, knobs = [], []
    for side in (-1, 1):
        a, b = sorted((side * w, side * (w - box)))
        parts += [((a, -d + .03, .07), (b, d, h - .045)), ((a - .015, -d + .015, 0), (b + .015, d + .015, .08))]
        for i in range(3):
            z = .115 + i * .198
            if (side, i) != (-1, 2):  # this one can open
                fronts.append(((a + .03, -d + .012, z), (b - .03, -d + .04, z + .175)))
                knobs.append(((a + b) / 2, z + .09))
    fronts.append(((-w + box + .04, -d + .012, h - .155), (w - box - .04, -d + .04, h - .06)))
    knobs.append((0, h - .108))
    body = boxes("desk", parts + fronts, timber, tile=1.6)
    leather = quads("desk_leather", [[(-w + .07, -d + .07, h + .002), (w - .07, -d + .07, h + .002), (w - .07, d - .07, h + .002), (-w + .07, d - .07, h + .002)]], material("desk_leather", (.05, .085, .055), .5), lambda p: (0, 0))
    for part in [leather, *(ball("desk_knob", (x, -d - .008, z), (.017, .017, .017), brass, 8) for x, z in knobs)]:
        part.parent = body

    a, b, z = -w + .03, -w + box - .03, .115 + 2 * .198
    deep, wall = .34, .012
    drawer = boxes("drawer", [((a, -d + .012, z), (b, -d + .04, z + .125)), ((a + .01, -d + .04, z + .01), (a + .01 + wall, -d + deep, z + .105)), ((b - .01 - wall, -d + .04, z + .01), (b - .01, -d + deep, z + .105)),
                              ((a + .01, -d + .04, z + .01), (b - .01, -d + deep, z + .02))], timber, bevel=.004, tile=1.6)
    ball("drawer_knob", ((a + b) / 2, -d - .008, z + .064), (.017, .017, .017), brass, 8).parent = drawer
    letters = boxes("letters", [((a + .06, -d + .07, z + .02), (a + .25, -d + .20, z + .075)), ((a + .13, -d + .13, z + .02), (a + .32, -d + .26, z + .092))], material("old_paper", (.62, .55, .40), .9), bevel=.002)
    letters.parent = drawer


def telephone(drawn):
    """A black telephone with a dial; "receiver" lies on it, its origin under its middle."""
    black, brass, paper = material("bakelite", (.012, .011, .011), .22), material(*BRASS), material("dial_paper", (.62, .56, .42), .7)
    body = turned("telephone", [(0, 0), (.108, 0), (.110, .012), (.098, .022), (.082, .050), (.056, .092), (.046, .112), (0, .114)], black, 28)
    for v in body.data.vertices:
        v.co.y *= .86
    face = Matrix.Translation((0, -.066, .058)) @ Matrix.Rotation(math.radians(58), 4, 'X')
    dial = turned("dial", [(.052, 0), (.052, .008), (.046, .012), (0, .012)], brass, 28)
    card = turned("dial_card", [(.020, .013), (0, .0135)], paper, 20)
    rounds = [ball("dial_hole", (.036 * math.cos(i * math.pi / 6 + .5), .036 * math.sin(i * math.pi / 6 + .5), .0125), (.0062, .0062, .0015), black, 6) for i in range(10)]
    for part in [dial, card, *rounds]:
        part.data.transform(face @ part.matrix_basis)
        part.matrix_basis = Matrix()
        part.parent = body
    for side in (-1, 1):
        boxes("fork", [((side * .052 - .008, -.028, .10), (side * .052 + .008, -.016, .150)), ((side * .052 - .008, .016, .10), (side * .052 + .008, .028, .150))], black, bevel=.003).parent = body
    handle = tube("receiver", [(-.085, 0, .040), (-.06, 0, .054), (0, 0, .060), (.06, 0, .054), (.085, 0, .040)], [.012, .012, .0125, .012, .012], black, 12)
    for side in (-1, 1):
        cup = turned("cup", [(0, 0), (.029, 0), (.031, .010), (.020, .034), (.011, .048)], black, 20)
        cup.data.transform(Matrix.Translation((side * .092, 0, 0)))
        cup.parent = handle


def globe(drawn):
    """An old globe on a turned stand."""
    timber, brass = wood(drawn, "globe_wood"), material(*BRASS)
    r, z = .25, .86
    stand = turned("globe", [(0, .10), (.030, .10), (.034, .16), (.020, .20), (.028, .30), (.036, .40), (.020, .47), (.030, .52), (.030, .56), (0, .56)], timber, 20)
    parts = []
    for i in range(3):
        a = i * 2 * math.pi / 3 + .5
        out = Vector((math.cos(a), math.sin(a), 0))
        parts.append(tube("globe_leg", [out * .02 + Vector((0, 0, .17)), out * .13 + Vector((0, 0, .13)), out * .22 + Vector((0, 0, .035)), out * .27 + Vector((0, 0, .02))], [.022, .02, .016, .020], timber))
    lean = Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.radians(23), 4, 'Y')
    turns = 24
    ring = tube("globe_ring", [(math.sin(a) * (r + .022), 0, math.cos(a) * (r + .022)) for a in (math.pi * i / turns for i in range(turns + 1))], [.009] * (turns + 1), brass, 8)
    earth = turned("globe_earth", [(r * math.sin(math.pi * i / 24), -r * math.cos(math.pi * i / 24)) for i in range(25)], material("globe_paper", picture=os.path.join(drawn, "globe.png"), rough=.42), 40)
    for part in (ring, earth):
        part.data.transform(lean)
    foot = tube("globe_foot", [(0, 0, .55), (.02, 0, z - r - .022)], [.012, .010], brass)
    for part in [*parts, ring, earth, foot]:
        part.parent = stand


def rigging(drawn):
    """Masts and sails for the hull of "ship", which is as long as the real one, 22 metres; its own are too thin to be seen from afar."""
    spar, cloth = material("spar", (.20, .12, .06), .6), material("sail", (.52, .46, .34), .85, both_sides=True)
    across = Vector((math.cos(.75), math.sin(.75), 0))  # the yards are turned, or a ship seen from the side would show no sails
    ahead = Vector((across.y, -across.x, 0))
    parts = [tube("bowsprit", [(9.5, 0, 6.2), (15.5, 0, 9.2)], [.26, .14], spar, 8)]
    for x, high, sails in [(6.2, 20, [(7.4, 5.6, 8.0), (13.4, 4.4, 6.2)]), (-.4, 23.5, [(7.6, 6.8, 9.4), (14.8, 5.4, 7.2)]), (-7, 17, [(9.4, 5.2, 6.4)])]:  # sails: low edge, height, width
        parts.append(tube("mast", [(x, 0, 4), (x, 0, high)], [.30, .16], spar, 8))
        for low, tall, wide in sails:
            foot = Vector((x, 0, low))
            points, faces, n = [], [], 9
            for j in range(n):
                v = j / (n - 1)
                half = wide / 2 * (1 - .22 * v)
                for i in range(n):
                    u = i / (n - 1) * 2 - 1
                    points.append(foot + across * (u * half) + ahead * (.35 + 1.3 * (1 - u * u) * math.sin(math.pi * (.15 + .7 * v))) + Vector((0, 0, tall * v + .5 * (1 - u * u) * (1 - v))))
            faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]
            parts.append(add("sail", points, faces, [(0, 0)] * (len(faces) * 4), cloth, smooth=True))
            top = foot + Vector((0, 0, tall)) + ahead * .3
            parts.append(tube("yard", [top - across * wide * .45, top + across * wide * .45], [.17, .17], spar, 8))
    parts.append(add("jib", [(14.6, 0, 9.2), (6.9, 0, 9.0), (6.6, 0, 18)], [(0, 1, 2)], [(0, 0)] * 3, cloth))
    for part in parts:
        part.parent = bpy.data.objects["ship"]


def family_photos(drawn):
    """The framed family, and the same photo with one more in it that lies before the first."""
    w, t = .84, .055
    x, z = w / 2, w / 2 * 1100 / 1260
    frame = boxes("family_photo", [((-x - t, -.035, -z - t), (-x, 0, z + t)), ((x, -.035, -z - t), (x + t, 0, z + t)), ((-x, -.035, z), (x, 0, z + t)), ((-x, -.035, -z - t), (x, 0, -z))], material("photo_frame", (.045, .028, .016), .35), bevel=.01)

    def photo(name, y):
        return quads(name, [[(-x, y, -z), (x, y, -z), (x, y, z), (-x, y, z)]], material(name, rough=.55, picture=os.path.join(drawn, name + ".png")), lambda p: (p[0] / w + .5, p[2] / z / 2 + .5))

    photo("family_photo_paper", -.010).parent = frame
    photo("family_photo_with_her", -.014)


MADE = [rigging, bookcases, face_between_books, desk, telephone, globe, family_photos]
