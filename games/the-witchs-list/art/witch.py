# The witch: an old living woman, bent, in a brown dress and a torn shawl, a candle in one hand, the other one on her stick.
# Usage: blender -b --factory-startup --python witch.py     (writes ../public/models/witch.glb; then comes shrink_models.mjs)
# She stands on her origin and looks towards -y here, +z in the game. Her head is made by witch_head.py, her hands by the tools of hands.py.
import bmesh, bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hands
import witch_head
import witch_skin
from witch_skin import clouds, noise, smooth

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", "witch.glb")
OLD = hands.MAN | {'gender': 0., 'age': 1., 'muscle': .3, 'weight': .0, 'race': {'asian': .35, 'caucasian': .65, 'african': 0.}}
STEPS = 72  # round her
EYES = {"at": (0, -.30, 1.40), "nods": 6, "leans": -7}  # degrees: down, and to her side
# From the hem up: height, middle (to the back), half width, half depth, how far she is bent there (degrees), how deep the folds are
DRESS = [(0, .06, .35, .35, 0, .07), (.3, .07, .30, .30, 0, .06), (.6, .08, .245, .24, 0, .05), (.85, .09, .19, .18, 5, .035), (.94, .088, .158, .145, 9, .012), (1.05, .085, .168, .137, 15, 0),
         (1.17, .062, .19, .13, 27, 0), (1.265, .01, .198, .118, 45, 0), (1.31, -.06, .17, .10, 62, 0), (1.312, -.125, .115, .078, 72, 0), (1.29, -.185, .060, .058, 60, 0), (1.325, -.215, .046, .047, 40, .03)]
CANDLE = {"at": Vector((-.15, -.56, 1.06)), "turn": 14}  # her fist round it, and where that points (degrees from straight ahead)
STICK = {"at": Vector((.27, -.36, .90)), "turn": -10}
SHAWL = {"wide": 1.75, "long": 1.35, "front": -.355, "above": 1.62, "steps": 84}  # metres; steps: across it
CLASP = {"at": (0, -.165, 1.135), "from": .40}  # on her chest; so far from the middle of the shawl's front edge are the points that meet there


def material(name, picture, rough, tilt=None, is_open=False):
    m = witch_head.sister.material(name, rough, image=picture, tilt=tilt, two_sided=is_open, shine=.25)
    if is_open:  # holes and fringes
        nodes = m.node_tree.nodes
        node, shader = (next(n for n in nodes if n.type == kind) for kind in ('TEX_IMAGE', 'BSDF_PRINCIPLED'))
        m.node_tree.links.new(node.outputs['Alpha'], shader.inputs['Alpha'])
    return m


def cloth_pictures(name, size, colour, weave, tatters=None):
    """Coarse wool, faded and dirty. tatters: how far its edges are eaten away and frayed, as a share; None: nothing is see-through."""
    y, x = np.mgrid[0:size, 0:size] / size
    p = np.stack([x.ravel() * 40, y.ravel() * 40, np.zeros(size * size)], 1)
    thread = (np.sin(x * weave * math.pi * 2) * np.sin(y * weave * math.pi * 2)).ravel()
    old = clouds(p, .10, 1, 4)
    shade = (1 + .30 * old + .07 * thread + .12 * noise(p, 3, 5)) * (1 - .45 * smooth(.15, .7, clouds(p, .16, 8, 3)))
    pixels = np.array(colour) * shade[:, None]
    solid = np.ones(size * size)
    if tatters:
        stripes = smooth(.5, .7, np.sin(y.ravel() * 26)) * smooth(.80, .82, np.maximum(y.ravel(), 1 - y.ravel()))
        pixels = pixels * (1 - .55 * stripes)[:, None]
        edge = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)).ravel()
        hood = (np.abs(x - .5) < .30).ravel() & (y < .30).ravel()  # whole round her face
        along = np.where(np.minimum(x, 1 - x) < np.minimum(y, 1 - y), y, x).ravel()
        threads = smooth(-.2, .5, np.sin(along * 260 + 5 * noise(p, .5, 15))) * (.5 + .5 * noise(p, .9, 19))
        eaten = tatters * (.25 + .9 * np.abs(clouds(p, .55, 11, 3)) + .75 * threads) * (1 + .8 * noise(p * (1, 1, 0), 2.6, 13))
        solid = (edge > np.where(hood, .15, 1) * eaten) & ~((clouds(p, .32, 17, 3) > .55) & (edge < .30) & ~hood)
    depth = (.5 * thread + 1.2 * noise(p, 1.2, 21)).reshape(size, size)
    slope = lambda axis: (np.roll(depth, -1, axis) - np.roll(depth, 1, axis)) * .55
    n = np.stack([-slope(1), -slope(0), np.ones_like(depth)], -1)
    image = witch_head.sister.picture(name, pixels.reshape(size, size, 3), True)
    if tatters:
        flat = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(flat)
        flat[3::4] = solid
        image.pixels.foreach_set(flat)
        image.pack()
    return image, witch_head.sister.picture(name + "_tilt", n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5, False)


def add(name, points, faces, uvs, mat):
    """uvs: one for each corner of each face."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(p) for p in points], [], faces)
    mesh.uv_layers.new(name="uv").data.foreach_set('uv', np.array([uv for face in uvs for uv in face], np.float32).ravel())
    mesh.materials.append(mat)
    mesh.shade_smooth()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def tube(name, rows, mat, repeat, around=STEPS):
    """rows: from end to end, (middle, across, over, wrinkle(angle)) of a ring."""
    points = [m + a * math.cos(t) * w(t) + o * math.sin(t) * w(t) for m, a, o, w in rows for t in np.linspace(0, 2 * math.pi, around, endpoint=False)]
    faces, uvs = [], []
    for j in range(len(rows) - 1):
        for k in range(around):
            n = (k + 1) % around
            faces.append((j * around + k, j * around + n, (j + 1) * around + n, (j + 1) * around + k))
            uvs.append([(a / around * repeat[0], b / (len(rows) - 1) * repeat[1]) for a, b in ((k, j), (k + 1, j), (k + 1, j + 1), (k, j + 1))])
    return add(name, points, faces, uvs, mat)


def dress(mat):
    rows = []
    for t in np.linspace(0, len(DRESS) - 1, 90):
        z, y, wide, deep, bent, fold = [float(np.interp(t, range(len(DRESS)), column)) for column in zip(*DRESS)]
        bent = math.radians(bent)
        folds = lambda a, d=fold, z=z: 1 + d * (math.sin(15 * a + .8 * math.sin(3 * a)) + .5 * math.sin(24 * a + 2 + z * 2)) + (.012 * math.sin(a * 5 + z * 34) if d < .02 else 0)
        rows.append((Vector((0, y, z)), Vector((wide, 0, 0)), Vector((0, deep * math.cos(bent), deep * math.sin(bent))), folds))
    return tube("dress", rows, mat, (5, 5))


def sleeve(name, path, mat):
    """path: (place, thickness) from the shoulder to the wrist; wide and in folds towards the hand."""
    places = np.array([p for p, _ in path])
    ts = np.linspace(0, len(path) - 1, 40)
    middle = np.stack([np.interp(ts, range(len(path)), places[:, i]) for i in range(3)], 1)
    for _ in range(6):  # no sharp elbow
        middle[1:-1] = (middle[:-2] + 2 * middle[1:-1] + middle[2:]) / 4
    thick = np.interp(ts, range(len(path)), [w for _, w in path])
    rows = []
    for i, (m, w) in enumerate(zip(middle, thick)):
        along = Vector(middle[min(i + 1, 39)] - middle[max(i - 1, 0)]).normalized()
        across = along.cross(Vector((0, 0, 1))).normalized()
        rows.append((Vector(m), across * w, across.cross(along) * w, lambda a, i=i: 1 + .05 * math.sin(i * 1.3 + 2 * math.sin(a + i * .2)) + .05 * (i / 40) * math.sin(7 * a)))
    rows.append((rows[-1][0], rows[-1][1] * .8, rows[-1][2] * .8, rows[-1][3]))  # the cuff turns in
    rows.append((Vector(middle[-6]), rows[-6][1] * .75, rows[-6][2] * .75, rows[-6][3]))
    return tube(name, rows, mat, (1.5, 2), 32)


def nails(name, places, mat):
    """Long, yellow, bent a little."""
    parts = []
    for f in (*hands.FINGERS, "thumb"):
        tip, before = places[f"{f}_tip"], places[f"{f}_3"]
        along = (tip - before).normalized()
        side = along.orthogonal().normalized()
        up = along.cross(side)
        rows = [(tip - along * .006 + along * .020 * t, side * .0048 * (1 - .75 * t ** 2), up * .0038 * (1 - .7 * t), lambda a: 1) for t in np.linspace(0, 1, 6)]
        parts.append(tube(name, rows, mat, (1, 1), 8))
    return parts


def posed(side, pose, skin, horn):
    """One of her hands. Returns [hand, nails], and what hands.bend tells."""
    body, rig = hands.human(OLD)
    bent = hands.bend(rig, side, pose)
    shape = hands.cut(body, *bent[4:], "hand_" + side, skin)
    for o in [body, *body.children_recursive, rig]:
        if o.name in bpy.data.objects and o != shape:
            bpy.data.objects.remove(o)
    return [shape, *nails("nail", bent[0], horn)], bent


def hand(side, held, skin, horn):
    """A fist round something upright. Returns its parts and the wrist, where they belong."""
    parts, (places, ahead, up, _, wrist, elbow) = posed(side, hands.GRIP, skin, horn)
    middle = sum((hands.circle([places[f"{f}_{i}"] for i in (1, 2, 3, "tip")], up)[0] for f in hands.FINGERS), Vector()) / 4
    hands.settle(parts, middle, ahead, up)
    where = Matrix.Translation(held["at"]) @ Matrix.Rotation(math.pi + math.radians(held["turn"]), 4, 'Z')
    turned = Matrix((ahead.cross(up), ahead, up))
    for o in parts:
        o.data.transform(where)
    around(parts[0])
    return parts, where @ (turned @ (wrist - middle)), where @ (turned @ (wrist + (elbow - wrist).normalized() * .12 - middle))


def palm(wrist, inside, skin, horn):
    """Her right hand, open, the palm up: for what one gives her. On the same arm as her fist."""
    parts, (_, ahead, _, out, own_wrist, _) = posed("r", hands.OPEN, skin, horn)
    hands.settle(parts, own_wrist, ahead, out)
    along = wrist - inside
    where = Matrix.Translation(wrist) @ Matrix.Rotation(math.atan2(-along.x, along.y), 4, 'Z')
    for o in parts:
        o.data.transform(where)
    around(parts[0])
    return parts


def joined(name, parts):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = name
    return parts[0]


def around(o):
    """Uvs as if it were wound round an upright stick: good enough for spots."""
    mesh = o.data
    middle = sum((v.co for v in mesh.vertices), Vector()) / len(mesh.vertices)
    layer = mesh.uv_layers.new(name="uv").data
    for p in mesh.polygons:
        for l in p.loop_indices:
            v = mesh.vertices[mesh.loops[l].vertex_index].co - middle
            layer[l].uv = (v.x * 6 + v.y * 5, v.z * 5 + v.y * 3)


def rope(rope_mat):
    """A rope round her waist, knotted, and a pouch on it."""
    z, y, wide, deep = .955, .088, .168, .156
    ring = lambda a, drop=0, more=0: Vector((math.cos(a) * (wide + more), y + math.sin(a) * (deep + more), z - drop + .012 * math.sin(a)))
    twist = lambda i: lambda a: 1 + .16 * math.sin(3 * a + i * .9)
    parts = []
    for path, thick in (([ring(a) for a in np.linspace(-math.pi / 2, 1.5 * math.pi, 90)], .0095),
                        ([ring(-1.35) + Vector((.012 * t * math.sin(t * 5), -.012 - .05 * t, -.34 * t)) for t in np.linspace(0, 1, 36)], .008),
                        ([ring(-1.30) + Vector((.05 * t, -.012 - .045 * t, -.26 * t)) for t in np.linspace(0, 1, 30)], .008)):
        rows = []
        for i, at in enumerate(path):
            along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            across = along.cross(Vector((.3, .2, .93))).normalized()
            rows.append((at, across * thick, along.cross(across) * thick, twist(i)))
        parts.append(tube("rope", rows, rope_mat, (1, 1), 9))
    knot = ring(-1.33) + Vector((0, -.012, 0))
    parts.append(tube("rope", [(knot + Vector((0, 0, h)), Vector((r, 0, 0)), Vector((0, r, 0)), lambda a: 1) for h, r in ((-.02, .004), (-.014, .016), (0, .021), (.014, .016), (.02, .004))], rope_mat, (1, 1), 12))
    at = ring(-2.15, more=.045)
    parts.append(tube("rope", [(at + Vector((0, 0, h)), Vector((r, 0, 0)), Vector((0, r * .8, 0)), lambda a, h=h: 1 + .06 * math.sin(6 * a + h * 40)) for h, r in ((.0, .024), (-.02, .016), (-.035, .028), (-.075, .046), (-.11, .047), (-.135, .032), (-.142, .004))], rope_mat, (1, 1), 24))
    return parts


def stick(mat):
    """A branch, crooked, with a knot at its top."""
    rnd = random.Random(3)
    x, y, z = STICK["at"]
    rows = []
    for t in np.linspace(0, 1, 46):
        height = t * (z + .17)
        wide = .0105 + .0045 * t + .016 * math.exp(-((t - .985) / .03) ** 2) + .004 * max(0, math.sin(t * 31)) ** 8
        bend = .010 * math.sin(t * 9) * (1 - math.exp(-((height - z) / .12) ** 2))
        rows.append((Vector((x + bend + (1 - height / z) * .03, y + bend * .7 - (1 - height / z) * .05, height)), Vector((wide, 0, 0)), Vector((0, wide, 0)), lambda a, t=t: 1 + .10 * math.sin(3 * a + t * 20)))
    rows.append((rows[-1][0] + Vector((0, 0, .008)), rows[-1][1] * .5, rows[-1][2] * .5, rows[-1][3]))
    return tube("stick", rows, mat, (1, 6), 14)


def shawl(under, mat):
    """A square of wool that falls on her from above: Blender's cloth lays it."""
    n, m = SHAWL["steps"], round(SHAWL["steps"] * SHAWL["long"] / SHAWL["wide"])
    points = [((i / n - .5) * SHAWL["wide"], SHAWL["front"] + j / m * SHAWL["long"], SHAWL["above"]) for j in range(m + 1) for i in range(n + 1)]
    corner = lambda i, j: j * (n + 1) + i
    faces = [(corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)) for j in range(m) for i in range(n)]
    uvs = [[(a / n, b / m) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))] for j in range(m) for i in range(n)]
    o = add("shawl", points, faces, uvs, mat)
    held = o.vertex_groups.new(name="held")
    brow = [corner(i, 0) for i in range(n // 2 - 3, n // 2 + 4)]
    aside = round(CLASP["from"] / SHAWL["wide"] * n)
    clasp = [corner(n // 2 + way * aside + i, j) for way in (-1, 1) for i in (-1, 0, 1) for j in (0, 1)]
    held.add(brow + clasp, 1, 'REPLACE')
    for thing in under:
        thing.modifiers.new("hit", 'COLLISION')
        thing.collision.thickness_outer, thing.collision.cloth_friction = .013, 25
    fall = o.modifiers.new("fall", 'CLOTH')
    s = fall.settings
    s.quality, s.mass, s.air_damping, s.tension_stiffness, s.compression_stiffness, s.shear_stiffness, s.bending_stiffness = 7, .35, 2, 20, 20, 8, .25
    s.vertex_group_mass, s.pin_stiffness = "held", 1
    fall.collision_settings.collision_quality, fall.collision_settings.distance_min = 4, .006
    fall.collision_settings.use_self_collision, fall.collision_settings.self_distance_min = True, .005
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, 78
    fall.point_cache.frame_end = 78
    # first its middle comes down onto her forehead, then the two sides meet on her chest
    o.shape_key_add(name="Basis")
    lower = SHAWL["above"] - (EYES["at"][2] + .092)
    for name, first, last in (("down", 1, 14), ("close", 14, 48)):
        key = o.shape_key_add(name=name, from_mix=False)
        for v, was in zip(key.data, points):
            v.co = Vector(was) - Vector((0, 0, lower))
        if name == "close":
            key.relative_key = o.data.shape_keys.key_blocks["down"]
            for v in clasp:
                key.data[v].co = Vector(CLASP["at"]) + Vector((math.copysign(.014, points[v][0]), 0, 0)) + (Vector(points[v]) - Vector((math.copysign(CLASP["from"], points[v][0]), SHAWL["front"], SHAWL["above"]))) * .4
        for value, frame in ((0, first), (1, last)):
            key.value = value
            key.keyframe_insert("value", frame=frame)
    for frame in range(1, 79):
        scene.frame_set(frame)
    laid = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    crumpled = bmesh.new()  # where it lies on her arms: under one flame that would be black stripes
    crumpled.from_mesh(laid)
    for _ in range(6):
        bmesh.ops.smooth_vert(crumpled, verts=[v for v in crumpled.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    crumpled.to_mesh(laid)
    crumpled.free()
    laid.shade_smooth()
    laid.name = "shawl"
    done = bpy.data.objects.new("shawl", laid)
    scene.collection.objects.link(done)
    for thing in under:
        thing.modifiers.remove(thing.modifiers["hit"])
    return done


def make(head_file=None):
    """Makes "head", "hair", "body" and "shawl", what moves by itself, and her right hand twice: "fist" round the candle, and "palm", open. Returns the first four. head_file: a head made before, for trying things out."""
    if head_file:
        with bpy.data.libraries.load(head_file) as (there, here):
            here.objects = ["head", "hair"]
        head, hair = here.objects
        for o in (head, hair):
            bpy.context.scene.collection.objects.link(o)
    else:
        head, hair = witch_head.make_head()
    head.data.shape_keys.key_blocks["laugh"].value = 0
    place = Matrix.Translation(EYES["at"]) @ Matrix.Rotation(math.radians(EYES["nods"]), 4, 'X') @ Matrix.Rotation(math.radians(EYES["leans"]), 4, 'Y')
    for o in (head, hair):
        o.data.transform(place, shape_keys=True)
    wool = material("dress", *(lambda c, t: (c, .95, t))(*cloth_pictures("dress", 512, (.075, .045, .03), 40)))
    red = material("shawl", *(lambda c, t: (c, .95, t))(*cloth_pictures("shawl", 1024, (.136, .036, .028), 60, .075)), is_open=True)
    skin = material("hand", witch_head.sister.picture("hand", witch_skin.paint_hand(256), True), .6)
    horn, bark, hemp = (witch_head.sister.material(name, rough, colour) for name, rough, colour in (("nail", .4, (.30, .22, .11)), ("bark", .8, (.055, .032, .018)), ("hemp", .95, (.16, .11, .06))))
    right, wrist_r, inside_r = hand("r", CANDLE, skin, horn)
    left, wrist_l, inside_l = hand("l", STICK, skin, horn)
    sleeves = [sleeve("sleeve_r", [((-.15, .01, 1.27), .062), ((-.23, -.03, 1.14), .060), ((-.25, -.12, 1.02), .056), (inside_r, .050), (wrist_r + (inside_r - wrist_r) * .1, .062)], wool),
               sleeve("sleeve_l", [((.15, .01, 1.27), .062), ((.25, .0, 1.12), .060), ((.29, -.06, .98), .056), (inside_l, .050), (wrist_l + (inside_l - wrist_l) * .1, .060)], wool)]
    gown = dress(wool)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=32, ring_count=20)  # her head with its hair, as the shawl feels it
    skull = bpy.context.object
    skull.data.transform(place @ Matrix.Translation((0, .088, .02)) @ Matrix.Diagonal((.098, .118, .132, 1)))
    over = shawl([gown, *sleeves, skull], red)
    bpy.data.objects.remove(skull)
    joined("fist", right)
    joined("palm", palm(wrist_r, inside_r, skin, horn))
    return head, hair, joined("body", [gown, *sleeves, *left, stick(bark), *rope(hemp)]), over


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make()
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_apply=False, export_image_format='WEBP', export_image_quality=80)
    print("MADE", round(os.path.getsize(OUT) / 1e3), "kB", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons), "triangles")
