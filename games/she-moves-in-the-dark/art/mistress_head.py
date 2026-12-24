# Her head under the veil: an old dead woman's, with a shape key "scream" that tears the mouth open.
# From MPFB's free (CC0) human: the Blender extension MPFB and its asset pack must be installed. old_skin.py paints the skin.
import addon_utils, glob, math, os, random
from concurrent.futures import ThreadPoolExecutor
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import old_skin

SIZE = 2048  # of the skin's pictures
NECK = .14  # share of their height
AROUND = 10  # points round a tooth
TOOTH_ROWS = 7  # from the gum to the edge
# "*" stands for both sides
REST = {"head-age-incr": 1, "head-fat-decr": .8, "*-cheek-volume-decr": 1, "*-cheek-inner-decr": .9, "*-cheek-bones-incr": .8, "forehead-temple-decr": .9,
        "*-eye-bag-incr": .9, "*-eye-push1-in": .5, "*-eye-push2-in": .5, "*-eye-height2-incr": .4, "chin-prominent-incr": .6, "chin-height-incr": .5,
        "nose-hump-incr": .6, "nose-point-down": .5, "nose-scale-vert-incr": .3, "nose-width2-decr": .4, "mouth-upperlip-volume-decr": 1,
        "mouth-lowerlip-volume-decr": 1, "mouth-angles-down": .7, "mouth-laugh-lines-in": .9, "neck-scale-horiz-decr": .5}
SCREAM = {"jawOpen": 1.6, "mouthStretch*": .5, "mouthLowerDown*": .5, "mouthUpperUp*": .5, "noseSneer*": .8, "eyeWide*": 1, "browInnerUp": .7,
          "cheekSquint*": .3, "mouthFunnel": .35}
MACRO = {'gender': 0., 'age': 1., 'muscle': .25, 'weight': .05, 'proportions': .5, 'height': .5, 'cupsize': .2, 'firmness': .1,
         'race': {'asian': .3, 'caucasian': .7, 'african': 0.}}


def both_sides(shapes, left, right):
    return {name.replace("*", side): share for name, share in shapes.items() for side in ((left, right) if "*" in name else ("",))}


def human():
    """Returns her rest and scream places (metres), the faces of her head as (vertices, uvs), and the named groups."""
    bpy.context.preferences.use_preferences_save = False  # MPFB is switched on for this run only
    addon_utils.enable("bl_ext.blender_org.mpfb", default_set=True)
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService
    body = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=.1, macro_detail_dict=MACRO)
    rest_shapes, scream_shapes = both_sides(REST, "l", "r"), both_sides(SCREAM, "Left", "Right")
    for name in (*rest_shapes, *scream_shapes):
        path = TargetService.target_full_path(name)
        if not path:
            raise SystemExit(f"MPFB has no shape called {name}: is its asset pack installed?")
        TargetService.load_target(body, path, weight=0, name=name)
    keys = body.data.shape_keys.key_blocks

    def places(key):
        out = np.empty(len(body.data.vertices) * 3)
        key.data.foreach_get('co', out)
        return out.reshape(-1, 3)

    basis = places(keys['Basis'])
    moved = lambda shapes: sum(share * (places(keys[name]) - basis) for name, share in shapes.items())
    rest = basis + moved({key.name: key.value for key in keys if key.name.startswith('$')}) + moved(rest_shapes)
    scream = rest + moved(scream_shapes)
    names = {g.index: g.name for g in body.vertex_groups}
    groups = {name: [] for name in names.values()}
    for v in body.data.vertices:
        for g in v.groups:
            groups[names[g.group]].append(v.index)
    neck = rest[groups['joint-neck']].mean(0)
    is_shoulder = lambda p: p[2] < neck[2] - .012 or (p[2] < neck[2] + .035 and abs(p[0]) > .062)
    skin, uv = set(groups['body']), body.data.uv_layers[0].data
    faces = [(tuple(p.vertices), [tuple(uv[l].uv) for l in p.loop_indices]) for p in body.data.polygons
             if skin.issuperset(p.vertices) and not any(is_shoulder(rest[v]) for v in p.vertices)]
    for o in [body, *body.children]:
        bpy.data.objects.remove(o)
    return rest, scream, faces, groups


def finer(points, faces):
    """Once rounder. Returns places, faces, uvs: the same numbers for the same faces, whatever the places are."""
    used = sorted({v for vertices, _ in faces for v in vertices})
    number = {v: i for i, v in enumerate(used)}
    mesh = bpy.data.meshes.new("rough")
    mesh.from_pydata([tuple(points[v]) for v in used], [], [[number[v] for v in vertices] for vertices, _ in faces])
    for loop, uv in zip(mesh.uv_layers.new(name="uv").data, [uv for _, uvs in faces for uv in uvs]):
        loop.uv = uv
    o = bpy.data.objects.new("rough", mesh)
    bpy.context.scene.collection.objects.link(o)
    o.modifiers.new("round", 'SUBSURF').levels = 1
    done = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    places = np.array([v.co[:] for v in done.vertices])
    corners = [tuple(p.vertices) for p in done.polygons]
    uvs = [[tuple(done.uv_layers[0].data[l].uv) for l in p.loop_indices] for p in done.polygons]
    bpy.data.objects.remove(o)
    return places, corners, uvs


def wide_face(uv):
    """MPFB's face is a small part of its picture. Here the face gets most of the picture, the scalp and the neck what is left."""
    def stretch(values, first, last, middle, half):
        at = np.linspace(first, last, 400)
        room = np.cumsum(1 + 9 * np.exp(-((at - middle) / half) ** 4))
        return np.interp(values, at, .01 + .98 * (room - room[0]) / (room[-1] - room[0]))
    return np.stack([stretch(uv[..., 0], .63, 1, .875, .075), stretch(uv[..., 1], .14, .83, .485, .105) * (1 - NECK)], -1)


def round_neck(places, corners):
    """The neck, which is on the body's island at MPFB: unrolled into the strip that wide_face leaves free. Returns the uvs of each face."""
    bottom, top = places[:, 2].min(), places[:, 2].max()
    out = []
    for face in corners:
        p = places[list(face)]
        turn = np.arctan2(p[:, 0], .02 - p[:, 1]) / (2 * math.pi)  # 0 is under the chin, the seam at the back
        if np.ptp(turn) > .5:
            turn = np.where(turn < 0, turn + 1, turn)
        out.append(np.stack([.05 + .6 * (turn + .5), 1 - NECK + .01 + (NECK - .02) * ((p[:, 2] - bottom) / (top - bottom)).clip(0, 1)], -1))
    return out


def picture(name, pixels, is_colour):
    h, w = pixels.shape[:2]
    if is_colour:
        pixels = np.where(pixels < .0031308, pixels * 12.92, 1.055 * np.maximum(pixels, 1e-6) ** (1 / 2.4) - .055)
    image = bpy.data.images.new(name, w, h)
    if not is_colour:
        image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(np.dstack([pixels, np.ones((h, w))]).clip(0, 1).astype(np.float32).ravel())
    image.pack()
    return image


def material(name, rough, colour=None, image=None, tilt=None, two_sided=False, shine=.5):
    """shine 0: the inside of a mouth, where the room's light must not be mirrored."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not two_sided
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Specular IOR Level'].default_value = shine
    if colour:
        shader.inputs['Base Color'].default_value = (*colour, 1)
    if image:
        node = nodes.new('ShaderNodeTexImage')
        node.image = image
        links.new(node.outputs['Color'], shader.inputs['Base Color'])
    if tilt:
        node, bump = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeNormalMap')
        node.image = tilt
        links.new(node.outputs['Color'], bump.inputs['Color'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    return m


def free_skin():
    """The old woman's skin that comes with MPFB, linear, row 0 at the bottom."""
    [path] = glob.glob(os.path.join(bpy.utils.user_resource('EXTENSIONS'), ".user", "blender_org", "mpfb", "data", "skins", "old_caucasian_female", "*.png"))
    image = bpy.data.images.load(path)
    w, h = image.size
    pixels = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(h, w, 4)[..., :3].clip(.004, 1) ** 2.2


def paint(places, corners, old_uvs, uvs, eyes_middle, mouth_z):
    """The skin's colour and tilt pictures. old_uvs: on the free skin's own picture."""
    triangles = np.array([(i, j, k) for i, (_, *rest) in enumerate(corners) for j, k in zip(range(1, len(rest)), range(2, len(rest) + 1))])
    corner = np.array([[corners[f][0], corners[f][j], corners[f][k]] for f, j, k in triangles])
    of_triangles = lambda uv: np.array([[uv[f][0], uv[f][j], uv[f][k]] for f, j, k in triangles])
    owner, weight = old_skin.places_on_picture(SIZE, of_triangles(uvs), triangles)
    known = owner >= 0
    here = lambda values: (values[owner[known]] * weight[known][:, :, None]).sum(1)
    p = here((places[corner] - eyes_middle) * 100)
    u, v = here(of_triangles(old_uvs)).T
    skin = free_skin()
    photo = skin[(v * skin.shape[0]).astype(int).clip(0, skin.shape[0] - 1), (u * skin.shape[1]).astype(int).clip(0, skin.shape[1] - 1)]
    photo /= np.median(photo.mean(1))

    def some(part):
        depth = old_skin.wrinkles(p[part], mouth_z)
        return depth, old_skin.colours(p[part], depth, photo[part], mouth_z)

    with ThreadPoolExecutor(8) as pool:
        done = list(pool.map(some, np.array_split(np.arange(len(p)), 32)))
    depth, colour = (np.concatenate(piece) for piece in zip(*done))
    whole_colour, whole_place, whole_depth = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))
    whole_colour[known], whole_place[known], whole_depth[known] = colour, p, depth
    return old_skin.spread(whole_colour, known), old_skin.spread(old_skin.normals(whole_depth, whole_place, known), known)


class Parts:
    """Collects pieces with their rest and scream places into one mesh."""

    def __init__(self):
        self.rest, self.scream, self.faces, self.uvs, self.kinds, self.materials = [], [], [], [], [], []

    def add(self, rest, scream, faces, uvs, kinds, materials):
        first, kind = sum(map(len, self.rest)), len(self.materials)
        self.rest.append(np.asarray(rest))
        self.scream.append(np.asarray(scream))
        self.faces += [tuple(first + v for v in face) for face in faces]
        self.uvs += [uv for face in uvs for uv in face]
        self.kinds += [kind + k for k in (kinds if kinds is not None else [0] * len(faces))]
        self.materials += materials

    def build(self, name, shift):
        mesh = bpy.data.meshes.new(name)
        rest, scream = np.concatenate(self.rest) + shift, np.concatenate(self.scream) + shift
        mesh.from_pydata([tuple(p) for p in rest], [], self.faces)
        mesh.uv_layers.new(name="uv").data.foreach_set('uv', np.array(self.uvs, np.float32).ravel())
        for m in self.materials:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', self.kinds)
        mesh.shade_smooth()
        o = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(o)
        if not np.array_equal(rest, scream):
            o.shape_key_add(name="Basis")
            o.shape_key_add(name="scream", from_mix=False).data.foreach_set('co', scream.astype(np.float32).ravel())
        return o


def tube(rows):
    """rows: (middle, across, over) from end to end. Returns places, AROUND for every row, and faces, closed at the ends."""
    around = AROUND
    points = [m + a * math.cos(2 * math.pi * k / around) + o * math.sin(2 * math.pi * k / around) for m, a, o in rows for k in range(around)]
    faces = [(j * around + k, j * around + (k + 1) % around, (j + 1) * around + (k + 1) % around, (j + 1) * around + k) for j in range(len(rows) - 1) for k in range(around)]
    last = (len(rows) - 1) * around
    return points, faces + [tuple(reversed(range(around))), tuple(range(last, last + around))]


def jaw_turn(rest, scream, chin):
    """How the jaw moves, as one stiff piece: { place: place }."""
    a, b = rest[chin], scream[chin]
    u, _, vt = np.linalg.svd((a - a.mean(0)).T @ (b - b.mean(0)))
    turn = (u @ np.diag((1, 1, np.sign(np.linalg.det(u @ vt)))) @ vt)
    return lambda p: (np.asarray(p) - a.mean(0)) @ turn + b.mean(0)


def add_teeth(parts, lips_front, mouth_z, jaw):
    """Few, long and crooked, with the gums gone back. Upper ones stay with the skull, lower ones go with the jaw.
    While her mouth is closed they are short, or they would not fit in it."""
    rnd = random.Random(4)
    enamel, gum = material("teeth", .45, image=picture("tooth", old_skin.paint_tooth(128), True), shine=.3), material("gum", .8, (.035, .008, .008), shine=0)
    middle = np.array((0, lips_front + .038, 0))
    for is_upper in (True, False):
        way = -1 if is_upper else 1
        root = mouth_z + (.0060 if is_upper else -.0125)
        size = 1 if is_upper else .84  # of the arch: the lower one lies behind the upper one
        arc = lambda a: middle + np.array((math.sin(a) * .0225 * size, -math.cos(a) * .029 * size, 0))
        gums = [(arc(a) + (0, 0, root), np.array((math.sin(a), -math.cos(a), 0)) * .0042, np.array((0, 0, .0062))) for a in np.linspace(-1.5, 1.5, 22)]
        pieces = [(tube(gums), gum)]
        for a in np.linspace(-1.05, 1.05, 9 if is_upper else 8):
            if rnd.random() < (.12 if is_upper else .3):
                continue
            a += rnd.uniform(-.05, .05)
            long, thick, lean = rnd.uniform(.012, .021), rnd.uniform(.0026, .0038), rnd.uniform(-.22, .22)
            across, out = np.array((math.cos(a), math.sin(a), 0)), np.array((math.sin(a), -math.cos(a), 0))
            rows = []
            for t in np.linspace(0, 1, TOOTH_ROWS):
                width = thick * (.72 + .45 * math.sin(math.pi * min(1, t * .8 + .1))) * (1 if t < .95 else .55)
                rows.append((arc(a) + across * lean * long * t + out * .0015 * t + (0, 0, root + way * long * t), across * width, out * width * .62 * (1 - .45 * t)))
            pieces.append((tube(rows), enamel))
        for (points, faces), what in pieces:
            points = np.array(points)
            short = points.copy()
            short[:, 2] = root + (points[:, 2] - root) * .35
            faces = faces if is_upper else [tuple(reversed(f)) for f in faces]
            parts.add(short, points if is_upper else jaw(points), faces, [[(v % AROUND / AROUND, v // AROUND / (TOOTH_ROWS - 1)) for v in f] for f in faces], None, [what])


def add_eyes(parts, middles, radius):
    ball = material("eyes", .12, image=picture("eye", old_skin.paint_eye(256), True))
    for middle, look in zip(middles, ((.10, -.02), (-.04, .05))):  # they do not look the same way
        rows, around = 16, 24
        points = [(math.sin(a) * math.cos(b), -math.cos(a), math.sin(a) * math.sin(b)) for a in np.linspace(.001, math.pi * .62, rows) for b in np.linspace(0, 2 * math.pi, around, endpoint=False)]
        faces = [(j * around + k, (j + 1) * around + k, (j + 1) * around + (k + 1) % around, j * around + (k + 1) % around) for j in range(rows - 1) for k in range(around)]
        flat = [(.5 + (x - look[0]) * .5, .5 + (z - look[1]) * .5) for x, _, z in points]
        places = middle + radius * np.array(points)
        parts.add(places, places, faces, [[flat[v] for v in f] for f in faces], None, [ball])


def add_hair(parts, places, corners, eyes_middle):
    """Thin white hair, parted in the middle and fallen out in places: ribbons that lie on the skull and hang down, a few across the face."""
    rnd = random.Random(12)
    skull = BVHTree.FromPolygons([Vector(p) for p in places], corners)
    crown = Vector(eyes_middle + np.array((0, .055, .035)))
    axis = crown + Vector((0, .01, 0))
    points, faces, uvs = [], [], []

    def ribbon(turn, high, length, wide, aside, wave):
        """turn: where round the head it grows (0: over the face), aside: how much it is combed to its side."""
        hit, out, _, _ = skull.ray_cast(crown, Vector((math.sin(turn) * math.cos(high), -math.cos(turn) * math.cos(high), math.sin(high))))
        if not hit:
            return
        at, first, steps, phase, lies = hit + out * .0015, len(points), 26, rnd.uniform(0, 6), rnd.uniform(.002, .009)
        shade = rnd.random()
        way = Vector((math.copysign(aside, turn), 0, -.4)).normalized()
        for i in range(steps):
            t = i / (steps - 1)
            from_axis = Vector((at.x - axis.x, at.y - axis.y, 0))
            across = Vector((-from_axis.y, from_axis.x, 0)).normalized()
            here = at + across * wave * math.sin(phase + t * 11) * t
            half = across * wide * (1 - .85 * t)
            points.extend((here - half, here + half))
            if i:
                n = first + 2 * i
                faces.append((n - 2, n - 1, n + 1, n))
                uvs.append([(shade, t - 1 / steps)] * 2 + [(shade, t)] * 2)
            way = (way + Vector((0, 0, -.38)) - from_axis * (4 if from_axis.length > .084 else 0)).normalized()
            at = at + way * length / steps
            near, up, _, far = skull.find_nearest(at)
            if near and far < .05 and (at - near).dot(up) < lies:  # it lies on the skin, not in it
                at = near + up * lies

    for _ in range(135):
        turn = rnd.choice((-1, 1)) * rnd.uniform(.08, math.pi)
        high, length, wave = rnd.uniform(.35, 1.4) if abs(turn) > .9 else rnd.uniform(.72, 1.4), rnd.uniform(.24, .44), rnd.uniform(.002, .010)
        for _ in range(rnd.randint(3, 8)):
            ribbon(turn + rnd.gauss(0, .06), high + rnd.gauss(0, .05), length * rnd.uniform(.7, 1.1), rnd.uniform(.0006, .0016), 1.3, wave * rnd.uniform(.5, 1.5))
    for _ in range(15):  # across the face
        ribbon(rnd.uniform(-.55, .55), rnd.uniform(.95, 1.2), rnd.uniform(.16, .30), rnd.uniform(.0004, .0009), rnd.uniform(.0, .35), rnd.uniform(.003, .009))
    points = np.array([tuple(p) for p in points])
    parts.add(points, points, faces, uvs, None, [material("hair", .6, image=picture("hair", old_skin.paint_hair(64), True), two_sided=True)])


def tuck_in(places, open_places, neck):
    """Under the chin: what is left of the shoulders goes into the collar, and the neck goes on down in it."""
    above = places[:, 2] - neck[2]
    is_neck = (above < .045) & (places[:, 1] > neck[1] - .06)
    widest = np.interp(above, (.015, .045), (.044, .068))
    deeper = np.interp(above, (-.012, .008), (.06, 0))
    for points in (places, open_places):
        from_neck = points[:, :2] - neck[:2]
        fits = np.minimum(1, widest / np.maximum(np.hypot(*from_neck.T), 1e-6))
        points[is_neck, :2] = neck[:2] + from_neck[is_neck] * fits[is_neck, None]
        points[is_neck, 2] -= deeper[is_neck]


def make_head(eyes_at):
    """eyes_at: where the middle between her eyes belongs. Returns the objects "head", with the shape key "scream", and "hair"."""
    rest, scream, faces, groups = human()
    eye_groups = [groups['helper-l-eye'], groups['helper-r-eye']]
    middles = [rest[g].mean(0) for g in eye_groups]
    radius = np.ptp(rest[eye_groups[0]][:, 0]) / 2
    eyes_middle = np.mean(middles, axis=0)
    lips = rest[groups['lips']]
    mouth_z, lips_front = lips[:, 2].mean(), lips[:, 1].min()
    places, corners, uvs = finer(rest, faces)
    open_places, _, _ = finer(scream, faces)

    tuck_in(places, open_places, rest[groups['joint-neck']].mean(0))

    # On MPFB's picture the face is one island, the neck belongs to the body's, and what is left is the inside of the mouth and the nose.
    is_face = [min(u for u, _ in uv) > .63 and .14 < uv[0][1] < .83 for uv in uvs]
    is_skin = [face or min(v for _, v in uv) > .5 for face, uv in zip(is_face, uvs)]
    neck = iter(round_neck(places, [c for c, face, skin in zip(corners, is_face, is_skin) if skin and not face]))
    new_uvs = [wide_face(np.array(uv)) if face else next(neck) if skin else np.zeros((len(uv), 2)) for uv, face, skin in zip(uvs, is_face, is_skin)]
    only_skin = lambda values: [value for value, skin in zip(values, is_skin) if skin]
    colour, tilt = paint(places, only_skin(corners), only_skin(uvs), only_skin(new_uvs), eyes_middle, (mouth_z - eyes_middle[2]) * 100)
    parts = Parts()
    parts.add(places, open_places, corners, [[tuple(p) for p in uv] for uv in new_uvs], [0 if skin else 1 for skin in is_skin],
              [material("face", .52, image=picture("face", colour, True), tilt=picture("face_tilt", tilt, False)), material("mouth", 1, (.010, .003, .003), shine=0)])
    chin = [v for v, p in enumerate(places) if abs(p[0]) < .025 and p[2] < mouth_z - .022 and p[1] < lips_front + .02]
    add_teeth(parts, lips_front, mouth_z, jaw_turn(places, open_places, chin))
    add_eyes(parts, middles, radius)
    hair = Parts()
    add_hair(hair, places, corners, eyes_middle)
    return [piece.build(name, np.array(eyes_at) - eyes_middle) for piece, name in ((parts, "head"), (hair, "hair"))]
