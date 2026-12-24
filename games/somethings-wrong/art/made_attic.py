# The things of the attic that no library had, made by us: props.py adds them to the downloaded ones.
# Like those they stand on their origin and look towards -y here, +z in the game; what hangs has its origin at its hook.
import bpy, math, os
from mathutils import Matrix, Vector
from building import BRASS, add, ball, boxes, grow_together, material, tube

SEAT = dict(half_wide=.40, deep=.36, high=.43, arm=.62, back=1.02)  # of the armchair under the sheet
FALLING = 60  # frames until a sheet lies still


def wood(drawn, name):
    return material(name, picture=os.path.join(drawn, "wood.png"), rough=.45)


def joined(name, parts):
    """The parts, hanging on the first one, which gets the name; it must not be scaled, or they would be too."""
    for part in parts[1:]:
        part.parent = parts[0]
    parts[0].name = name
    return parts[0]


def drape(name, bodies, profile, drawn, wide=2.1, held_at=None):
    """Lets a sheet fall over the bodies, by Blender's own cloth; returns it as it comes to lie.

    profile: how it is held over them before it falls, from the front hem to the back one: (y, z). Held flat, it would hang like a tent.
    held_at: a point it stays on, or it would slide off a head."""
    columns, rows = 56, 78
    line = [Vector(p) for p in profile]
    along = [0]
    for p, q in zip(line, line[1:]):
        along.append(along[-1] + (q - p).length)

    def held(at):
        i = next(i for i in range(1, len(line)) if at <= along[i] + 1e-6)
        return line[i - 1].lerp(line[i], (at - along[i - 1]) / (along[i] - along[i - 1]))

    ribs = [held(along[-1] * j / rows) for j in range(rows + 1)]
    points = [((i / columns - .5) * wide, y, z) for y, z in ribs for i in range(columns + 1)]
    faces = [(j * (columns + 1) + i, j * (columns + 1) + i + 1, (j + 1) * (columns + 1) + i + 1, (j + 1) * (columns + 1) + i) for j in range(rows) for i in range(columns)]
    corners = [((k % (columns + 1)) / columns * .75, (k // (columns + 1)) / rows) for face in faces for k in face]
    linen = bpy.data.materials.get("dust_sheet") or material("dust_sheet", picture=os.path.join(drawn, "dust_sheet.png"), rough=.95, both_sides=True)
    sheet = add(name, points, faces, corners, linen, smooth=True)
    ground = add("ground", [(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [(0, 1, 2, 3)], [(0, 0)] * 4, linen)
    for body in [*bodies, ground]:
        if "collision" not in body.modifiers:
            body.modifiers.new("collision", 'COLLISION')
        body.collision.thickness_outer, body.collision.cloth_friction = .015, 2
    cloth = sheet.modifiers.new("cloth", 'CLOTH')
    cloth.settings.quality, cloth.settings.mass = 6, .4
    cloth.settings.tension_stiffness = cloth.settings.compression_stiffness = 12
    cloth.settings.bending_stiffness, cloth.settings.air_damping = .25, 2
    cloth.settings.shrink_min = -.05  # a little too large, so that it sinks into the seat
    if held_at:
        pin = sheet.vertex_groups.new(name="pin")
        pin.add([v.index for v in sheet.data.vertices if (v.co - Vector(held_at)).length < .07], 1, 'ADD')
        cloth.settings.vertex_group_mass = "pin"
    cloth.collision_settings.distance_min, cloth.collision_settings.collision_quality = .015, 2
    cloth.point_cache.frame_end = FALLING
    for frame in range(1, FALLING + 1):
        bpy.context.scene.frame_set(frame)
    fallen = bpy.data.meshes.new_from_object(sheet.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    sheet.modifiers.clear()
    sheet.data = fallen
    bpy.data.objects.remove(ground)
    bpy.context.scene.frame_set(1)
    soft = sheet.modifiers.new("soft", 'SMOOTH')
    soft.factor, soft.iterations = .5, 3
    sheet.modifiers.new("fine", 'SUBSURF').levels = 1
    return sheet


def covered_chair(drawn):
    """An armchair under a sheet, and the same with somebody in it."""
    w, d, high, back, plain = SEAT["half_wide"], SEAT["deep"], SEAT["high"], SEAT["back"], material("under_the_sheet")
    chair = boxes("chair", [((-w, -d, .05), (w, d, high)), ((-w - .10, -d + .03, .05), (-w, d, SEAT["arm"])), ((w, -d + .03, .05), (w + .10, d, SEAT["arm"])),
                            ((-w - .04, d - .12, .05), (w + .04, d + .10, back))], plain, bevel=.045)
    over = SEAT["arm"] + .04
    drape("covered_chair", [chair], [(-d - .05, .04), (-d - .05, over), (d - .17, over), (d - .17, back + .04), (d + .15, back + .04), (d + .15, .04)], drawn)
    y = d - .30  # of the back that leans on the chair's
    body = [ball("body", at, size, plain) for at, size in [((0, y - .03, 1.36), (.088, .105, .128)), ((0, y, 1.19), (.055, .055, .10)), ((0, y, 1.03), (.215, .10, .10)), ((0, y, .82), (.16, .12, .26))]]
    for side in (-1, 1):
        body.append(tube("leg", [(side * .10, y, .52), (side * .13, -d - .02, .54), (side * .13, -d - .07, .10)], [.085, .072, .05], plain))
        body.append(tube("arm", [(side * .20, y, 1.03), (side * .33, y - .06, .80), (side * .43, y - .32, .68)], [.055, .045, .035], plain))
    drape("covered_someone", [chair, *body], [(-d - .15, .04), (-d - .15, .78), (y - .22, .84), (y - .16, 1.505), (y + .10, 1.505), (d + .15, 1.10), (d + .15, .04)], drawn, wide=2.5, held_at=(0, y - .03, 1.505))
    for thing in [chair, *body]:
        bpy.data.objects.remove(thing)


def doll(drawn):
    """A china doll sitting with her legs before her; one of her eyes is gone."""
    china, dress, lace, hair = material("china", (.70, .62, .53), .22), material("doll_dress", (.20, .045, .05), .9), material("doll_lace", (.60, .55, .44), .95), material("doll_hair", (.035, .018, .010), .55)
    black, red, blush = material("doll_black", (.004, .004, .004), .08), material("doll_mouth", (.30, .03, .03), .4), material("doll_blush", (.60, .33, .27), .5)
    skirt = ball("doll", (0, 0, 0), (1, 1, 1), dress, 28)
    for v in skirt.data.vertices:
        x, y, z = v.co
        fold = 1 + .06 * math.sin(math.atan2(y, x) * 11) * (1 - abs(z))
        v.co = (x * .155 * fold, y * .135 * fold - .03, max(0, (z + .55) * .10))
    parts = [skirt, tube("bodice", [(0, .02, .09), (0, .02, .17), (0, .022, .245), (0, .022, .275)], [.070, .062, .068, .040], dress, 20),
             tube("collar", [(0, .02, .266), (0, .02, .280)], [.066, .040], lace, 20), tube("neck", [(0, .02, .26), (0, .018, .31)], [.022, .022], china)]
    for side in (-1, 1):
        parts += [tube("doll_leg", [(side * .05, -.10, .035), (side * .06, -.20, .035), (side * .065, -.27, .034)], [.028, .024, .019], lace), ball("shoe", (side * .066, -.290, .048), (.020, .022, .040), black, 10),
                  tube("sleeve", [(side * .055, .02, .245), (side * .095, .005, .215), (side * .115, -.02, .165)], [.028, .036, .024], dress), tube("cuff", [(side * .113, -.018, .170), (side * .119, -.026, .155)], [.027, .030], lace),
                  tube("doll_arm", [(side * .115, -.02, .165), (side * .118, -.065, .115)], [.015, .013], china), ball("doll_hand", (side * .117, -.080, .102), (.015, .021, .013), china, 8)]
    head = [ball("skull", (0, 0, 0), (.074, .076, .086), china, 20), ball("cheek", (-.030, -.052, -.030), (.030, .024, .026), china, 12), ball("cheek", (.030, -.052, -.030), (.030, .024, .026), china, 12),
            ball("chin", (0, -.052, -.062), (.024, .022, .020), china, 12), ball("doll_nose", (0, -.080, -.012), (.008, .009, .010), china, 8)]
    face = [ball("lips", (0, -.0755, -.043), (.013, .005, .0065), red, 8)]
    for side in (-1, 1):
        face += [ball("doll_eye", (side * .030, -.0640, .010), (.0175, .0125, .0185), black, 12), ball("blush", (side * .041, -.0690, -.028), (.014, .0085, .012), blush, 8)]
    face.append(ball("glint", (.034, -.0762, .017), (.0035, .002, .0035), lace, 6))  # the other socket is empty: no light in it
    face += [tube("crack", [(-.034, -.074, .024), (-.026, -.0745, .042), (-.036, -.0655, .056), (-.028, -.061, .068)], [.0012, .0016, .0014, .0010], black, 5), tube("crack", [(-.044, -.0655, .006), (-.056, -.055, -.004), (-.058, -.054, -.022)], [.0014, .0013, .0008], black, 5)]
    locks = [ball("doll_hair", (0, .016, .016), (.083, .080, .087), hair, 20)]
    for i in range(11):  # ringlets, ear to ear behind her head
        a = -.25 + i * (math.pi + .5) / 10
        x, y = math.cos(a) * .078, math.sin(a) * .066 + .012
        locks.append(tube("ringlet", [(x, y, .03)] + [(x * 1.06 + .006 * math.cos(k * 1.9), y * 1.04 + .006 * math.sin(k * 1.9), .01 - k * .013) for k in range(9)], [.012] + [.0125] * 8 + [.006], hair, 7))
    bow = [ball("bow", (side * .034, -.012, .104), (.032, .012, .018), dress, 10) for side in (-1, 1)]
    lean = Matrix.Translation((0, .012, .375)) @ Matrix.Rotation(.20, 4, 'Y') @ Matrix.Rotation(.08, 4, 'X')
    for part in head + face + locks + bow:
        part.data.transform(lean @ part.matrix_basis)
        part.matrix_basis = Matrix()
    joined("doll", parts + head + face + locks + bow)


def birdcage(drawn):
    """An empty cage on a chain."""
    metal = material("cage_brass", (.42, .29, .12), .42, 1)
    r, floor, dome, bars = .165, -.86, -.50, 18
    parts = [tube("birdcage", [(0, 0, 0), (0, 0, dome + .175)], [.005, .005], metal, 6), ball("cage_knob", (0, 0, dome + .165), (.018, .018, .022), metal, 8)]
    for i in range(bars):
        a = 2 * math.pi * i / bars
        arc = [(math.cos(a) * r * math.cos(t), math.sin(a) * r * math.cos(t), dome + .155 * math.sin(t)) for t in (math.pi / 2 * k / 7 for k in range(8))]
        parts.append(tube("bar", [(math.cos(a) * r, math.sin(a) * r, floor), *arc], [.0030] * 9, metal, 5))
    for z, thick in [(floor, .009), (floor + .17, .004), (dome, .006)]:
        ring = [(math.cos(2 * math.pi * k / 32) * r, math.sin(2 * math.pi * k / 32) * r, z) for k in range(33)]
        parts.append(tube("cage_ring", ring, [thick] * 33, metal, 6))
    parts += [tube("cage_floor", [(0, 0, floor - .014), (0, 0, floor + .012)], [r + .012, r + .012], metal, 32), tube("perch", [(-r, 0, floor + .15), (r, 0, floor + .15)], [.005, .005], metal, 6)]
    joined("birdcage", parts)


def gramophone(drawn):
    """With a brass horn that looks over its right shoulder."""
    timber, brass, black = wood(drawn, "gramophone_wood"), material("horn_brass", (.62, .42, .17), .30, 1, both_sides=True), material("record", (.010, .010, .011), .25)
    box = boxes("gramophone", [((-.20, -.20, 0), (.20, .20, .035)), ((-.18, -.18, .035), (.18, .18, .165)), ((-.195, -.195, .165), (.195, .195, .19))], timber, tile=1.2)
    plate = tube("record_plate", [(0, -.01, .19), (0, -.01, .212)], [.150, .150], black, 36)
    label = tube("label", [(0, -.01, .212), (0, -.01, .2135)], [.048, .048], material("record_label", (.34, .05, .04), .7), 24)
    crank = tube("crank", [(.17, .02, .10), (.235, .02, .10), (.238, -.02, .055), (.238, -.035, .040), (.285, -.035, .040)], [.007, .007, .007, .007, .012], brass, 8)
    towards = Matrix.Rotation(math.radians(38), 4, 'Z')
    foot = Vector((0, .165, .19))
    steps, path, radii = 26, [], []
    for i in range(steps + 1):  # up from behind the plate, then over it and forwards
        t = i / steps
        a = math.pi * .62 * t ** 1.15
        path.append(foot + towards @ Vector((0, -.50 * (1 - math.cos(a)) * .72, .62 * math.sin(a) ** .92 if a < math.pi / 2 else .62 - .10 * (a - math.pi / 2) ** 2)))
        radii.append(.016 + .055 * t + .175 * t ** 5)
    horn = tube("horn", path, radii, brass, 36, is_open=True)
    arm = tube("tone_arm", [foot + Vector((0, 0, .05)), foot + Vector((.09, -.04, .065)), foot + Vector((.10, -.15, .06)), foot + Vector((.075, -.19, .035))], [.012, .011, .010, .010], brass, 8)
    head = ball("needle_head", foot + Vector((.075, -.195, .036)), (.022, .010, .022), brass, 10)
    joined("gramophone", [box, plate, label, crank, horn, arm, head])


def mirrors(drawn):
    """A standing mirror gone blind, and its glass with her in it that lies before the first."""
    timber, brass = wood(drawn, "mirror_wood"), material(*BRASS)
    a, b, z, steps = .27, .58, .84, 48
    oval = [(math.cos(2 * math.pi * k / steps), math.sin(2 * math.pi * k / steps)) for k in range(steps)]

    def glass(name, y):
        return add(name, [(x * a, y, z + v * b) for x, v in oval], [tuple(range(steps))], [(x / 2 + .5, v / 2 + .5) for x, v in oval], material(name, rough=.30, picture=os.path.join(drawn, name + ".png")))

    ring = tube("standing_mirror", [(x * (a + .012), 0, z + v * (b + .012)) for x, v in [*oval, oval[0]]], [.024] * (steps + 1), timber, 10)
    parts = [ring, glass("old_mirror", -.012), add("mirror_back", [(x * a, .004, z + v * b) for x, v in oval], [tuple(range(steps))[::-1]], [(0, 0)] * steps, material("mirror_back", (.02, .015, .01), 1))]
    for side in (-1, 1):
        x = side * (a + .075)
        parts += [tube("post", [(x, 0, .10), (x, 0, .16), (x, 0, .20), (x, 0, .55), (x, 0, .78), (x, 0, .80), (x, 0, .90), (x, 0, 1.02)], [.030, .030, .018, .022, .017, .027, .025, .014], timber, 14), ball("finial", (x, 0, 1.045), (.024, .024, .030), timber, 10),
                  ball("pin", (side * (a + .042), 0, z), (.018, .012, .012), brass, 8), tube("mirror_foot", [(x, -.24, .018), (x, -.12, .060), (x, 0, .11), (x, .12, .060), (x, .24, .018)], [.018, .022, .030, .022, .018], timber, 10)]
    parts.append(boxes("mirror_bar", [((-a - .075, -.014, .115), (a + .075, .014, .165))], timber, bevel=.005))
    joined("standing_mirror", parts)
    glass("old_mirror_with_her", -.016)


def hands_from_the_trunk(drawn):
    """Eight grey fingers that have come out under the lid; the origin is that of the trunk."""
    skin, nails = material("dead_skin", (.36, .37, .32), .55), material("dead_nails", (.05, .035, .035), .35)
    front, seam, whole = -.262, .424, []
    for side in (-1, 1):
        flesh = []
        for i, long in enumerate([.090, .112, .105, .078]):  # from the first finger outwards
            x = side * (.120 + i * .032)
            spread = side * (i - 1.2) * .008
            path = [(x, front + .06, seam + .004), (x, front - .002, seam + .010), (x + spread * .5, front - .021, seam + .004), (x + spread, front - .026, seam - long * .5), (x + spread * 1.3, front - .019, seam - long)]
            flesh.append(tube("finger", path, [.0145, .0145, .0155, .0130, .0085], skin))
            whole.append(ball("nail", (x + spread * 1.3, front - .0285, seam - long + .010), (.0068, .0038, .0125), nails, 6))
        flesh.append(tube("knuckles", [(side * .11, front + .035, seam + .004), (side * .222, front + .035, seam + .004)], [.013, .013], skin))
        whole.insert(0, grow_together(flesh, .003, 2, .25))
    joined("hands_from_the_trunk", whole)


MADE = [covered_chair, doll, birdcage, gramophone, mirrors, hands_from_the_trunk]
