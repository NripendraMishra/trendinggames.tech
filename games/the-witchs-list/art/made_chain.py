# The things of the chain of clues: the key, the four things on the witch's list, what they lie in. Made by us, but for the skull (opengameart.org,
# "Human Skull" by CDmir, CC0) and the doll and the clock, which come whole from She Moves in the Dark: see props.py for the folders.
# They look towards -y here, +z in the game, like all others. See rooms/*.js for where they lie.
import bmesh, bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector, noise

from made import joined, picture
from building import BRASS, add, ball, boxes, grow_together, material, quads, tube

BONE = ("bone", (.42, .34, .22), .7)


def folder(number):
    return sys.argv[sys.argv.index("--") + 1:][number]


def ring_of(name, middle, radius, thick, mat, steps=20, wide=1, turned=None):
    """A closed ring, upright and facing -y unless it is turned."""
    path = [Vector((math.cos(2 * math.pi * k / steps) * radius * wide, 0, math.sin(2 * math.pi * k / steps) * radius)) for k in range(steps + 1)]
    return tube(name, [Vector(middle) + (turned @ p if turned else p) for p in path], [thick] * (steps + 1), mat, 8, is_open=True)


def key_parts(iron):
    """Lies along x, on z = 0, 13 cm long: a big old one."""
    lie, z = Matrix.Rotation(math.radians(90), 3, 'X'), .007
    whole = [ring_of("key", (-.045, dy, z), .0135, .0036, iron, turned=lie) for dy in (-.0115, .0115)] + [ring_of("key", (-.063, 0, z), .0125, .0036, iron, turned=lie)]
    whole.append(tube("shank", [(-.036, 0, z), (-.030, 0, z), (-.028, 0, z), (-.022, 0, z), (-.020, 0, z), (.052, 0, z), (.056, 0, z)], [.0046, .0072, .0072, .0072, .0044, .0044, .0030], iron, 10))
    whole.append(boxes("bit", [((.026, -.030, z - .0022), (.032, 0, z + .0022)), ((.036, -.034, z - .0022), (.041, 0, z + .0022)), ((.044, -.030, z - .0022), (.049, 0, z + .0022)), ((.026, -.014, z - .0022), (.049, 0, z + .0022))], iron, bevel=.0007))
    return whole


def key():
    joined("key", key_parts(material("key_iron", (.50, .33, .14), .42, 1)))


def diary():
    """Shut, with brass on its corners and a clasp; lies with its back to the left."""
    w, d, h = .078, .108, .036
    leather, paper, brass = material("diary_leather", (.13, .016, .020), .5), material("diary_paper", (.50, .42, .29), .95), material(*BRASS)
    whole = [boxes("diary", [((-w, -d, 0), (w, d, .0045)), ((-w, -d, h - .0045), (w, d, h)), ((-w - .003, -d, 0), (-w + .004, d, h))], leather, bevel=.0018)]
    whole.append(boxes("pages", [((-w + .003, -d + .005, .0045), (w - .005, d - .005, h - .0045))], paper, bevel=0))
    metal = [((a * w - (.022 if a > 0 else 0), b * d - (.022 if b > 0 else 0), h - .001), (a * w + (.022 if a < 0 else 0), b * d + (.022 if b < 0 else 0), h + .0012)) for a in (-1, 1) for b in (-1, 1)]
    metal += [((w - .020, -.013, h - .001), (w + .003, .013, h + .002)), ((w + .0005, -.013, .006), (w + .003, .013, h + .002))]
    whole.append(boxes("clasp", metal, brass, bevel=.0008))
    whole.append(ball("clasp_knob", (w - .013, 0, h + .003), (.004, .004, .003), brass, 6))
    outline = [ring_of("oval", (-.004, 0, h + .0002), .040, .0011, brass, 28, .66, Matrix.Rotation(math.radians(90), 3, 'X'))]
    joined("diary", whole + outline)


def comb():
    """Of horn with a silver back, a tooth is missing; it lies on a drawing by her daughter."""
    horn, silver = material("comb_horn", (.40, .25, .11), .55), material("comb_silver", (.60, .57, .50), .45, .6)
    sheet, lean = material("comb_drawing", picture=picture("drawings"), rough=.95), .22
    chance = random.Random(3)
    size, steps, points, faces, uvs = .125, 8, [], [], []
    for j in range(steps + 1):
        for i in range(steps + 1):
            u, v = i / steps, j / steps
            x, y = (u * 2 - 1) * size, (v * 2 - 1) * size
            points.append((x * math.cos(lean) - y * math.sin(lean), x * math.sin(lean) + y * math.cos(lean), .001 + .010 * max(0, u + v - 1.35) ** 1.5 * 2 + .008 * max(0, .5 - u - v)))
    for j in range(steps):
        for i in range(steps):
            corners = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            faces.append(tuple(b * (steps + 1) + a for a, b in corners))
            uvs += [((1 + a / steps) / 3, b / steps) for a, b in corners]
    paper = add("comb", points, faces, uvs, sheet, smooth=True)
    sheet.use_backface_culling = False
    z, half, turn = .008, .075, Matrix.Rotation(-.35, 4, 'Z')
    teeth = [((-half + .008 + i * .0098, -.056 + chance.uniform(0, .003), z - .0018), (-half + .0142 + i * .0098, .004, z + .0018)) for i in range(14) if i != 10]
    parts = [boxes("teeth", teeth + [((-half, -.050, z - .002), (-half + .004, .012, z + .002)), ((half - .006, -.050, z - .002), (half, .012, z + .002)), ((-half, .002, z - .002), (half, .014, z + .002))], horn, bevel=.0006)]
    back = [(x, .012 + .013 * math.cos(x / half * math.pi / 2), z) for x in [half * (i / 8 - 1) for i in range(17)]]
    parts.append(tube("comb_back", back, [.004 + .0035 * math.cos(p[0] / half * math.pi / 2) for p in back], silver, 10))
    parts += [ball("comb_pearl", (x, .013 + .013 * math.cos(x / half * math.pi / 2), z + .0055), (.0034, .0034, .0024), material("comb_pearl", (.60, .55, .46), .25), 6) for x in (-.044, -.022, 0, .022, .044)]
    for part in parts:
        part.data.transform(turn @ part.matrix_basis)
        part.matrix_basis = Matrix()
    joined("comb", [paper, *parts])


def ring():
    """Gold with a dark red stone; larger than a real one, or nobody would see it. Stands on z = 0, its stone up."""
    gold = material("ring_gold", (.75, .47, .14), .22, 1)
    whole = [ring_of("ring", (0, 0, .013), .0125, .0021, gold, 24), tube("setting", [(0, 0, .0245), (0, 0, .0275), (0, 0, .0295)], [.0035, .0062, .0070], gold, 12)]
    joined("ring", whole + [ball("ruby", (0, 0, .0300), (.0060, .0060, .0042), material("ruby", (.22, .002, .008), .08), 8)])


def whole_from(file, name):
    """A thing of She Moves in the Dark, not packed yet."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(folder(2), file + "-props.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    keep = next(o for o in new if o.name.split(".")[0] == name and not o.parent)
    for o in new:
        if o is not keep and o not in keep.children_recursive:
            bpy.data.objects.remove(o)
    return keep


def doll():
    """There is a cut in her dress, sewn up again, and the key of the cellar looks out of it."""
    whole = whole_from("attic", "doll")
    thread = material("doll_thread", (.012, .010, .010), .9)
    stitches = [tube("stitch", [(.000 + i * .0085, -.0530, .185 + (.012 if i % 2 else 0)), (.004 + i * .0085, -.0545, .197 - (.012 if i % 2 else 0))], [.0011, .0011], thread, 5) for i in range(-4, 5)]
    metal = key_parts(material("key_iron", (.50, .33, .14), .42, 1))
    at = Matrix.Translation((.012, -.0520, .168)) @ Matrix.Rotation(math.radians(98), 4, 'Y') @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Scale(.8, 4)
    for part in metal:
        part.data.transform(at)
    for part in stitches + metal:
        part.parent = whole


def clock():
    """Its door can be opened: the case, with a pendulum inside, and the door, whose origin is its lowest hinge."""
    case = whole_from("sitting-room", "grandfather_clock")
    case.name = case.data.name = "clock"
    half, low, high, hinge = .180, .440, 1.445, Vector((.178, -.112, 0))
    is_door = lambda f: all(abs(v.co.x) <= half and low <= v.co.z <= high and v.co.y < -.100 for v in f.verts)
    door = case.copy()
    door.data = case.data.copy()
    door.name = door.data.name = "clock_door"
    bpy.context.scene.collection.objects.link(door)
    for o, goes in ((case, is_door), (door, lambda f: not is_door(f))):
        mesh = bmesh.new()
        mesh.from_mesh(o.data)
        bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if goes(f)], context='FACES')
        mesh.to_mesh(o.data)
        mesh.free()
    door.data.transform(Matrix.Translation(-hinge))
    box = [v.co for v in door.data.vertices]
    print("CLOCK DOOR", len(door.data.polygons), [round(f(c[i] for c in box), 3) for f in (min, max) for i in range(3)])
    timber, brass = material("clock_inside", (.060, .036, .022), .9), material(*BRASS)
    leaf = boxes("leaf", [((-half - hinge.x + .006, .008, low + .010), (-.004, .018, high - .012))], material("clock_door_wood", picture=picture("wood"), rough=.5), bevel=.002, tile=.7)
    leaf.parent = door
    x, front, back, z0, z1 = .170, -.100, .100, .455, 1.430
    inside = [[(-x, back, z0), (x, back, z0), (x, back, z1), (-x, back, z1)], [(-x, front, z0), (-x, back, z0), (-x, back, z1), (-x, front, z1)], [(x, back, z0), (x, front, z0), (x, front, z1), (x, back, z1)],
              [(-x, front, z0), (x, front, z0), (x, back, z0), (-x, back, z0)], [(-x, back, z1), (x, back, z1), (x, front, z1), (-x, front, z1)]]
    parts = [quads("inside", inside, timber, lambda p: (p[0], p[2])), tube("rod", [(.05, .05, z1), (.05, .05, .72)], [.004, .004], brass, 8), tube("bob", [(.05, .058, .68), (.05, .052, .68), (.05, .040, .68)], [.052, .056, .050], brass, 20)]
    parts.append(tube("hook", [(-.085, .098, 1.215), (-.085, .030, 1.210), (-.085, .020, 1.218)], [.003, .003, .003], brass, 6))
    for part in parts:
        part.parent = case


def hand(wrist, ahead, up, side, bone):
    """The bones of a hand that lies flat. wrist, ahead, up: vectors; side: 1 when the thumb is to the left of ahead."""
    ahead, up = Vector(ahead).normalized(), Vector(up).normalized()
    left = up.cross(ahead) * side
    at = lambda a, l, u=0: Vector(wrist) + ahead * a + left * l + up * u
    whole = [ball("wrist", at(.010 + .011 * (i // 4), (i % 4 - 1.5) * .0115, .002), (.0082, .0082, .0072), bone, 5) for i in range(8)]
    knob = lambda points, r: [tube("bone", [a, a.lerp(b, .18), a.lerp(b, .5), a.lerp(b, .84), b], [r * 1.25, r * .95, r * .72, r * .92, r * 1.2], bone, 7) for a, b in zip(points, points[1:])]
    for i, (spread, palm, joints) in enumerate([(.62, .062, (.040, .024, .019)), (.12, .066, (.046, .029, .020)), (-.30, .060, (.042, .027, .020)), (-.80, .052, (.034, .021, .017))]):
        out = .10 * spread
        points = [at(.028, .017 - i * .0115, .004), at(.030 + palm, .030 - i * .019 + out * .10, .012)]
        a, l = .036 + palm, .030 - i * .019 + out * .10
        for k, long in enumerate(joints):
            a, l = a + long * (1 - .10 * k), l + long * out * .8
            points.append(at(a, l, .012 - .006 * (k + 1)))
        whole += knob(points[:2], .0052) + knob([points[1] + ahead * .005, *points[2:]], .0045)
    whole += knob([at(.014, .024, .002), at(.046, .046, .004)], .0056) + knob([at(.050, .049, .004), at(.080, .062, .000), at(.104, .068, -.004)], .0050)
    return whole


def coffin():
    """A crate of planks, its lid pushed aside. She lies in it, her head to the left, in the dress that she still wears."""
    chance = random.Random(8)
    x, y, h, t = .92, .30, .42, .022
    timber = material("coffin_wood", picture=picture("weathered_planks_diffuse"), rough=.95)
    dress, bone, lace = material("coffin_dress", (.030, .026, .031), .62), material(*BONE), material("coffin_lace", (.30, .26, .19), .95)
    parts = [((-x, -y, .0), (x, y, .03))]
    for z0, z1 in ((.03, .155), (.163, .288), (.296, h)):
        parts += [((-x, -y, z0), (x, -y + t, z1)), ((-x, y - t, z0), (x, y, z1)), ((-x, -y + t, z0), (-x + t, y - t, z1)), ((x - t, -y + t, z0), (x, y - t, z1))]
    parts += [((a * .62 - .035, b * y - .012, 0), (a * .62 + .035, b * y + .012, h - .01)) for a in (-1, 1) for b in (-1, 1)]
    whole = [boxes("coffin", parts, timber, bevel=.003, tile=1.2)]
    lid = boxes("lid", [((-.62, -.325 + i * .165, 0), (.62, -.168 + i * .165, .022)) for i in range(4)] + [((a - .035, -.325, .022), (a + .035, .327, .040)) for a in (-.42, .42)], timber, bevel=.003, tile=1.2)
    lid.data.transform(Matrix.Translation((.62, .07, h + .004)) @ Matrix.Rotation(-.16, 4, 'Z') @ Matrix.Translation((.0, 0, 0)))
    whole.append(lid)

    def height(px, py):
        """Of the dress over what is left of her."""
        across = max(0, 1 - (py / .245) ** 2)
        body = .105 * math.exp(-((px + .30) / .17) ** 2) + .075 * math.exp(-((px - .02) / .20) ** 2) + .05
        folds = .010 * math.sin(py * 52 + 2.2 * math.sin(px * 7)) * min(1, max(0, (px + .28) * 5)) + .012 * noise.noise(Vector((px * 13, py * 13, 5)))
        return .075 + body * across ** .6 + folds * (.4 + .6 * across)

    nx, ny, points, faces, uvs = 70, 24, [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            px, py = -.52 + (1.40) * i / nx, (j / ny * 2 - 1) * (y - t)
            points.append((px, py, height(px, py) if i else .04))
    for j in range(ny):
        for i in range(nx):
            faces.append(tuple(b * (nx + 1) + a for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))))
            uvs += [(0, 0)] * 4
    whole.append(add("dress", points, faces, uvs, dress, smooth=True))
    linen = [((-x + t, -y + t, .03), (-.50, y - t, .075))]
    whole.append(boxes("pillow", linen, lace, bevel=.02))

    top = lambda px, py, more=0: Vector((px, py, height(px, py) + more))
    hands = {1: (Vector((-.115, -.115, 0)), Vector((-.235, -.035, 0))), -1: (Vector((-.085, .150, 0)), Vector((-.180, .060, 0)))}  # elbow side, wrist
    for side, (elbow, wrist) in hands.items():
        shoulder = Vector((-.405, -side * .185, 0))
        out = Vector((-.10, -side * .235, 0))
        sleeve = [top(shoulder.x, shoulder.y, .010), top(*(shoulder.lerp(out, .5)).xy, .018), top(out.x, out.y, .026), top(*(out.lerp(wrist, .45)).xy, .020)]
        whole.append(tube("sleeve", sleeve, [.052, .048, .046, .037], dress, 14, is_open=True))
        whole.append(ring_of("cuff", sleeve[-1], .034, .006, lace, 14, turned=(wrist - out).to_track_quat('Y', 'Z').to_matrix()))
        lift = .022 if side == 1 else .010
        for aside in (-.010, .010):
            across = Vector((-(wrist - out).y, (wrist - out).x, 0)).normalized() * aside
            a, b = top(*(out.lerp(wrist, .30)).xy, .022) + across, top(wrist.x, wrist.y, lift) + across * .8
            whole.append(tube("forearm", [a, a.lerp(b, .5), a.lerp(b, .9), b], [.0068, .0060, .0072, .0092], bone, 8))
        ahead = Vector((-.8, side * .55, 0)) if side == 1 else Vector((-.72, -.62, 0))
        at = top(wrist.x, wrist.y, lift)
        ahead.z = (top(*(wrist + ahead.normalized() * .12).xy, lift - .006).z - at.z) / .12 * ahead.length
        whole += hand(at, ahead, (0, 0, 1), side, bone)

    for wide, thick in ((.050, .010), (.066, .012), (.083, .011)):  # a ruff that has fallen flat
        path = [Vector((-.500 + wide * 1.05 * math.sin(k / 14 * math.pi), -wide * 1.25 * math.cos(k / 14 * math.pi), 0)) for k in range(15)]
        whole.append(tube("collar", [Vector((p.x, p.y, max(.085, height(p.x, p.y)) + .006 + .004 * (-1) ** k)) for k, p in enumerate(path)], [thick] * 15, lace, 8))
    whole.append(ball("brooch", (-.440, -.006, height(-.44, 0) + .004), (.011, .015, .006), material("brooch", (.50, .42, .33), .3), 8))
    for i in range(5):  # the bones of her neck
        whole.append(ball("neck", (-.535 + i * .017, 0, .118 + .004 * i), (.0085, .017, .015), bone, 6))
    hair = material("coffin_hair", (.10, .085, .070), .8)
    for i in range(44):
        side = 1 if i % 2 else -1
        a, long = chance.uniform(.02, .09), chance.uniform(.14, .30)
        at = Vector((-.80 + chance.uniform(0, .09), side * a, .135 + chance.uniform(0, .05)))
        path = [at, Vector((-.72 + chance.uniform(-.02, .03), side * (.098 + chance.uniform(0, .03)), .105 + chance.uniform(0, .02)))]
        end = Vector((path[1].x + long, side * chance.uniform(.12, .22), 0))
        path += [Vector((*(path[1].lerp(end, k)).xy, max(.085, height(path[1].x + long * k, side * .17) if path[1].x + long * k > -.5 else .085) + .012)) for k in (.4, 1)]
        whole.append(tube("hair", path, [.002, .0045, .004, .001], hair, 5))
    paper = material("coffin_letter", (.44, .37, .25), .95)
    n, a, b, c = 6, Vector((-.385, -.150)), Vector((.085, -.045)), Vector((.050, .100))
    spots = [a + b * (i / n) + c * (j / n) for j in range(n + 1) for i in range(n + 1)]
    faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    whole.append(add("letter", [top(p.x, p.y, .007) for p in spots], faces, [(0, 0)] * 4 * len(faces), paper, smooth=True))
    paper.use_backface_culling = False
    whole.append(skull_lying())
    joined("coffin", whole)


def skull_lying():
    """Face up, her head to the left, and a little towards whoever looks."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(folder(1), "human_skull", "skull-Low4K.fbx"))
    skull = next(o for o in bpy.data.objects if o not in before)
    for paint in list(skull.data.color_attributes):  # nothing uses it
        skull.data.color_attributes.remove(paint)
    skull.data.transform(Matrix.Translation((-.720, -.004, .168)) @ Matrix.Rotation(math.radians(16), 4, 'X') @ Matrix.Rotation(math.radians(90), 4, 'Z') @ Matrix.Rotation(math.radians(-82), 4, 'X') @ Matrix.Scale(.074, 4) @ skull.matrix_world)
    skull.matrix_world = Matrix()
    paint = bpy.data.images.load(os.path.join(folder(1), "human_skull", "Skull-Low.png"))
    paint.scale(512, 512)
    dots = np.array(paint.pixels[:]).reshape(-1, 4)
    grey = dots[:, :3].mean(axis=1, keepdims=True)
    dots[:, :3] = (grey + (dots[:, :3] - grey) * .45) ** 1.35 * np.array([.62, .58, .49])  # a hundred years in a cellar
    paint.pixels[:] = dots.ravel()
    paint.pack()
    old = material("skull", rough=.7)
    n = old.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = paint
    old.node_tree.links.new(n.outputs['Color'], next(s for s in old.node_tree.nodes if s.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    skull.data.materials.clear()
    skull.data.materials.append(old)
    return skull


def writing(language):
    """By a child on the wallpaper, see pictures.py. The origin is the middle of its back."""
    chalk, x, z = material("writing", rough=1), .62, .31
    image = chalk.node_tree.nodes.new('ShaderNodeTexImage')
    image.image = bpy.data.images.load(picture("writing_" + language))
    shader = next(n for n in chalk.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    chalk.node_tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
    chalk.node_tree.links.new(image.outputs['Alpha'], shader.inputs['Alpha'])
    quads(language, [[(-x, -.004, -z), (x, -.004, -z), (x, -.004, z), (-x, -.004, z)]], chalk, lambda p: ((p[0] + x) / 2 / x, (p[2] + z) / 2 / z))


MADE = {"chain": [key, diary, comb, ring, doll, clock, coffin], "writing": [lambda name=name: writing(name) for name in ("english", "hinglish", "spanish")]}
