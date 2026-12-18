# The animals of the ghat road: a wild dog (dhole) and a kakar, the small deer that barks. Each one skinned mesh on a few
# bones with its actions: "Run" (a gallop) and "Stand".
# Usage: blender -b --factory-startup --python animals.py      (writes ../public/models/dog.glb and kakar.glb)
# Blender space: x right, y forward, z up, metres.
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models")

# line: the body from rump to nose, (y, z, radius sideways, radius up). legs: from the body down, (x, y, z, radius)
DOG = dict(
    name="dog",
    line=[(-.44, .56, .075, .09), (-.28, .56, .09, .105), (-.05, .54, .085, .10), (.18, .55, .105, .14), (.32, .61, .085, .115), (.43, .70, .07, .085), (.53, .76, .075, .075), (.63, .735, .045, .05), (.74, .71, .03, .034), (.78, .705, .018, .02)],
    tail=[(-.40, .57, .03), (-.47, .56, .03), (-.58, .48, .042), (-.70, .36, .05), (-.80, .27, .014)],
    front=[(.07, .23, .50, .062), (.08, .19, .33, .036), (.082, .22, .14, .022), (.082, .22, .05, .022), (.082, .27, .022, .026)],
    back=[(.065, -.36, .52, .085), (.078, -.27, .33, .048), (.08, -.43, .18, .021), (.08, -.41, .05, .021), (.08, -.36, .022, .026)],
    jaw=[(.56, .70, .035), (.66, .655, .022), (.725, .64, .013)],
    ears=((.045, .50, .81), (.062, .485, .905), .026), eyes=((.037, .605, .775), .0115),
    back_colour=(.085, .035, .017), belly=(.22, .13, .08), legs=(.07, .03, .016), fur=.55, eye=(1, .78, .25),
)
KAKAR = dict(
    name="kakar",
    line=[(-.50, .80, .08, .10), (-.34, .83, .12, .14), (-.05, .79, .125, .15), (.22, .80, .115, .155), (.36, .92, .07, .10), (.46, 1.07, .052, .07), (.54, 1.19, .06, .065), (.64, 1.165, .042, .046), (.75, 1.125, .028, .032), (.785, 1.115, .016, .018)],
    tail=[(-.44, .84, .03), (-.54, .82, .032), (-.61, .77, .035), (-.65, .69, .012)],
    front=[(.075, .26, .72, .062), (.08, .23, .48, .030), (.08, .255, .24, .017), (.08, .255, .06, .016), (.08, .28, .02, .021)],
    back=[(.075, -.40, .74, .10), (.085, -.29, .50, .046), (.085, -.47, .30, .020), (.085, -.45, .06, .016), (.085, -.42, .02, .021)],
    jaw=None,
    ears=((.05, .50, 1.235), (.105, .475, 1.33), .027), eyes=((.052, .60, 1.19), .0125),
    back_colour=(.20, .075, .028), belly=(.42, .31, .22), legs=(.09, .035, .016), fur=.35, eye=(.75, 1, .6),
)


def smooth(a, b, x):
    k = max(0, min(1, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def material(name, colour, rough, vertex=False, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    s.inputs['Base Color'].default_value = (*colour, 1)
    s.inputs['Roughness'].default_value = rough
    if vertex:
        v = m.node_tree.nodes.new('ShaderNodeVertexColor')
        v.layer_name = "Col"
        m.node_tree.links.new(v.outputs['Color'], s.inputs['Base Color'])
    if glow:
        s.inputs['Emission Color'].default_value = (*colour, 1)
        s.inputs['Emission Strength'].default_value = glow
    return m


def limb(bm, points, sides=10):
    """A tube through (centre, radius sideways, radius up) along the line, its ends closed."""
    rings = []
    for i, (c, rx, ru) in enumerate(points):
        a, b = points[max(0, i - 1)][0], points[min(len(points) - 1, i + 1)][0]
        way = (b - a).normalized()
        side = Vector((1, 0, 0))
        up = side.cross(way).normalized()
        rings.append([bm.verts.new(c + side * rx * math.cos(q) + up * ru * math.sin(q)) for q in (2 * math.pi * k / sides for k in range(sides))])
    for r, s in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r[k], r[(k + 1) % sides], s[(k + 1) % sides], s[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def dense(points, per=5):
    """Catmull-Rom through tuples."""
    out = []
    n = len(points) - 1
    for i in range(n * per + 1):
        t = i / per
        k = min(int(t), n - 1)
        u = t - k
        p = [points[max(0, min(n, k + d))] for d in (-1, 0, 1, 2)]
        out.append(tuple(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3) for a, b, c, d in zip(*p)))
    return out


def body(spec):
    bm = bmesh.new()
    limb(bm, [(Vector((0, y, z)), rx, ru) for y, z, rx, ru in dense(spec["line"])], 16)
    limb(bm, [(Vector((0, y, z)), r, r) for y, z, r in dense(spec["tail"], 4)], 8)
    for leg in (spec["front"], spec["back"]):
        for sign in (1, -1):
            limb(bm, [(Vector((sign * x, y, z)), max(r, .012), max(r, .012)) for x, y, z, r in dense(leg, 4)], 9)
    if spec["jaw"]:
        limb(bm, [(Vector((0, y, z)), r, r * .6) for y, z, r in dense(spec["jaw"], 3)], 8)
    me = bpy.data.meshes.new(spec["name"])
    bm.to_mesh(me)
    o = bpy.data.objects.new(spec["name"], me)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    m = o.modifiers.new("one skin", 'REMESH')  # the limbs grow together
    m.mode, m.voxel_size = 'VOXEL', .0125
    o.modifiers.new("soft", 'SMOOTH').iterations = 3
    d = o.modifiers.new("fewer", 'DECIMATE')
    d.ratio = .42
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth()
    layer = o.data.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT')
    middle = spec["line"][2][1]
    for v, c in zip(o.data.vertices, layer.data):
        p = v.co
        k = mix(spec["belly"], spec["back_colour"], smooth(-.6, .35, v.normal.z + .5 * noise.noise(p * 9)))
        k = mix(k, spec["legs"], 1 - smooth(middle * .45, middle * .85, p.z))
        streak = 1 + spec["fur"] * noise.noise(Vector((p.x * 60, p.y * 14, p.z * 34)))
        k = tuple(x * streak for x in k)
        if p.y > spec["line"][-2][0] + .015:
            k = (.01, .008, .008)  # the nose
        elif spec["jaw"] and p.y > .60 and p.z < .70:
            k = mix(k, (.10, .006, .005), .85)  # a bloody muzzle
        c.color = (*k, 1)
    o.data.materials.append(material("Fur", (1, 1, 1), .85, vertex=True))
    return o


def add_part(target, mesh_of, mat):
    bm = bmesh.new()
    mesh_of(bm)
    me = bpy.data.meshes.new("part")
    bm.to_mesh(me)
    me.materials.append(mat)
    o = bpy.data.objects.new("part", me)
    bpy.context.scene.collection.objects.link(o)
    layer = me.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT')
    for c in layer.data:
        c.color = (*mat.node_tree.nodes["Principled BSDF"].inputs['Base Color'].default_value[:3], 1)
    target.append(o)


def details(spec):
    parts = []
    dark = material("Dark", mix(spec["back_colour"], (.01, .01, .01), .4), .8)
    root, tip, wide = spec["ears"]

    def ears(bm):
        for s in (1, -1):
            a, b = Vector((s * root[0], *root[1:])), Vector((s * tip[0], *tip[1:]))
            q = (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=wide, radius2=.004, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ q @ Matrix.Scale(.45, 4, (0, 1, 0)))
    add_part(parts, ears, dark)

    def eyes(bm):
        (x, y, z), r = spec["eyes"]
        for s in (1, -1):
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation((s * x, y, z)))
    add_part(parts, eyes, material("Eyes", spec["eye"], .3, glow=1))
    if spec["jaw"]:
        def teeth(bm):
            for s in (1, -1):
                for y, size in ((.735, .03), (.70, .018), (.675, .018), (.65, .016)):
                    for z, way in ((.69, -1), (.655, 1)):
                        x = s * (.012 if y > .72 else .022)
                        turn = Matrix.Rotation(math.pi, 4, 'X') if way < 0 else Matrix()
                        bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=.0055, radius2=.0005, depth=size, matrix=Matrix.Translation((x, y, z + way * size * .3)) @ turn)
        add_part(parts, teeth, material("Teeth", (.75, .68, .5), .4))
    else:
        def antlers(bm):
            for s in (1, -1):
                for a, b, r in (((.03, .52, 1.24), (.055, .46, 1.40), .011), ((.055, .46, 1.40), (.035, .42, 1.48), .008), ((.04, .50, 1.29), (.05, .55, 1.34), .006)):
                    a, b = Vector((s * a[0], *a[1:])), Vector((s * b[0], *b[1:]))
                    bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=r, radius2=r * .6, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
        add_part(parts, antlers, material("Horn", (.16, .11, .07), .6))
    return parts


def rigged(spec, skin, parts):
    line = [Vector((0, y, z)) for y, z, _, _ in spec["line"]]
    chain = {"hips": (line[2], line[0], None), "chest": (line[2], line[4], "hips"), "neck": (line[4], line[5], "chest"), "head": (line[5], line[-1], "neck"),
             "tail": (Vector((0, *spec["tail"][0][:2])), Vector((0, *spec["tail"][-1][:2])), "hips")}
    for leg, parent in (("front", "chest"), ("back", "hips")):
        for side, sign in (("r", 1), ("l", -1)):
            p = [Vector((sign * x, y, z)) for x, y, z, _ in spec[leg]]
            chain[f"{leg}_upper_{side}"] = (p[0], p[1], parent)
            chain[f"{leg}_lower_{side}"] = (p[1], p[2], f"{leg}_upper_{side}")
            chain[f"{leg}_foot_{side}"] = (p[2], p[4], f"{leg}_lower_{side}")
    rig = bpy.data.objects.new("Rig", bpy.data.armatures.new("Rig"))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (a, b, parent) in chain.items():
        bone = rig.data.edit_bones.new(name)
        bone.head, bone.tail = a, b
        if parent:
            bone.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')

    def off(p, a, b):
        t = max(0, min(1, (p - a).dot(b - a) / (b - a).length_squared))
        return (p - a - (b - a) * t).length

    groups = {name: skin.vertex_groups.new(name=name) for name in chain}
    for v in skin.data.vertices:
        near = sorted((off(v.co, a, b) * (1.5 if "upper" in name else 1), name) for name, (a, b, _) in chain.items()
                      if not (name[-2:] == "_r" and v.co.x < -.005 or name[-2:] == "_l" and v.co.x > .005))[:3]
        weights = [1 / max(d, .004) ** 4 for d, _ in near]
        for w, (_, name) in zip(weights, near):
            groups[name].add([v.index], w / sum(weights), 'REPLACE')
    for o in parts:
        o.vertex_groups.new(name="head").add(range(len(o.data.vertices)), 1, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    for o in (*parts, skin):
        o.select_set(True)
    bpy.context.view_layer.objects.active = skin
    bpy.ops.object.join()
    skin.parent = rig
    skin.modifiers.new("rig", 'ARMATURE').object = rig
    return rig


def animate(rig):
    pose = rig.pose.bones
    for b in pose:
        b.rotation_mode = 'QUATERNION'

    def turn(name, x=0, y=0, z=0):
        rest = rig.data.bones[name].matrix_local.to_3x3()
        q = Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X')
        pose[name].rotation_quaternion = (rest.inverted() @ q @ rest).to_quaternion()

    def rise(metres):
        pose["hips"].location = rig.data.bones["hips"].matrix_local.to_3x3().inverted() @ Vector((0, 0, metres))

    wave = lambda t, offset=0: math.sin(2 * math.pi * (t + offset))

    def run(t):  # a gallop: both front legs nearly together, then both back legs; the back folds and stretches
        rise(.06 * wave(t, .1))
        turn("hips", x=-11 * wave(t))
        turn("chest", x=20 * wave(t))
        turn("neck", x=-13 * wave(t, .05))
        turn("head", x=-6 * wave(t, .1))
        turn("tail", x=-24 + 12 * wave(t, .3))
        for side, late in (("r", 0), ("l", .09)):
            turn(f"front_upper_{side}", x=46 * wave(t, .25 - late))
            turn(f"front_lower_{side}", x=-58 * max(0, wave(t, .02 - late)))
            turn(f"front_foot_{side}", x=-46 * max(0, wave(t, .95 - late)))
            turn(f"back_upper_{side}", x=44 * wave(t, .72 - late))
            turn(f"back_lower_{side}", x=-44 * max(0, wave(t, .5 - late)))
            turn(f"back_foot_{side}", x=40 * max(0, wave(t, .45 - late)))

    def stand(t):  # head low, ready
        rise(-.015 + .004 * wave(t))
        turn("neck", x=-26 + 1.5 * wave(t))
        turn("head", x=16)
        turn("tail", x=10 + 5 * wave(t, .2))

    for name, frames, pose_at in (("Run", 11, run), ("Stand", 48, stand)):
        for b in pose:
            b.rotation_quaternion = (1, 0, 0, 0)
            b.location = (0, 0, 0)
        rig.animation_data_create()
        rig.animation_data.action = bpy.data.actions.new(name)
        rig.animation_data.action.use_fake_user = True
        for frame in range(frames + 1):
            pose_at(frame / frames)
            for b in pose:
                b.keyframe_insert("rotation_quaternion", frame=frame)
            pose["hips"].keyframe_insert("location", frame=frame)


for spec in (DOG, KAKAR):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    skin = body(spec)
    rig = rigged(spec, skin, details(spec))
    animate(rig)
    path = os.path.join(OUT, spec["name"] + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='ACTIONS',
                              export_vertex_color='ACTIVE', export_skins=True, export_optimize_animation_size=True)
    print("MADE", spec["name"], round(os.path.getsize(path) / 1e3), "KB", sum(len(p.vertices) - 2 for p in skin.data.polygons), "tris")
