# The thief's hands: the right one round a candlestick, the left one with a match between finger and thumb.
# From MPFB's free (CC0) human: the Blender extension MPFB must be installed.
# Usage: blender -b --factory-startup --python hands.py [-- <picture to look at>]     (writes ../public/models/hands.glb)
# In the game each hand points ahead (-z) with the thumb up. Origin: right hand, the middle of the stick in its fist (the stick is
# upright); left hand, where the match is held.
import addon_utils, bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "models", "hands.glb")
MAN = {'gender': 1., 'age': .5, 'muscle': .55, 'weight': .4, 'proportions': .5, 'height': .5, 'cupsize': .5, 'firmness': .5,
       'race': {'asian': .6, 'caucasian': .4, 'african': 0.}}
FINGERS = ("index", "middle", "ring", "pinky")
ARM = .06  # metres of forearm that are kept: the sleeve hides the rest
SLEEVE = {"starts": .015, "ends": .34, "steps": 30, "round": 28}
# degrees a joint bends, from the knuckle to the tip; thumb: where each of its bones points (ahead, up, out of the palm)
GRIP = {"index": (58, 78, 42), "middle": (64, 82, 45), "ring": (68, 82, 45), "pinky": (70, 80, 45), "thumb": ((.68, .3, .62), (.93, -.2, .22), (.82, -.5, -.2))}
PINCH = {"index": (32, 32, 12), "middle": (58, 66, 35), "ring": (66, 74, 40), "pinky": (68, 76, 40), "thumb": ((.4, .35, .85), (.72, .02, .7), (.8, -.4, .42))}
OPEN = {"index": (10, 18, 12), "middle": (12, 22, 14), "ring": (17, 26, 16), "pinky": (24, 28, 18), "thumb": ((.55, .7, .45), (.8, .5, .35), (.9, .3, .3))}  # for the witch, see witch.py


def material(name, colour, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    s.inputs['Base Color'].default_value = (*colour, 1)
    s.inputs['Roughness'].default_value = rough
    return m


def human(who=MAN):
    bpy.context.preferences.use_preferences_save = False  # MPFB is switched on for this run only
    addon_utils.enable("bl_ext.blender_org.mpfb", default_set=True)
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    body = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=.1, macro_detail_dict=who)
    rig = HumanService.add_builtin_rig(body, "game_engine", import_weights=True)
    bpy.context.view_layer.update()
    return body, rig


def bend(rig, side, pose):
    """Turns the joints; returns where they are then, in the house's metres."""
    s = "_" + side
    bones = rig.pose.bones
    head = lambda name: rig.matrix_world @ bones[name + s].head
    tail = lambda name: rig.matrix_world @ bones[name + s].tail
    ahead = (head("middle_01") - head("hand")).normalized()
    up = head("index_01") - head("pinky_01")
    up = (up - ahead * up.dot(ahead)).normalized()
    palm = ahead.cross(up) if side == "l" else up.cross(ahead)  # out of the palm

    def turn(name, axis, degrees):
        bone = bones[name + s]
        at = rig.matrix_world @ bone.head
        world = Matrix.Translation(at) @ Matrix.Rotation(math.radians(degrees), 4, axis) @ Matrix.Translation(-at) @ rig.matrix_world @ bone.matrix
        bone.matrix = rig.matrix_world.inverted() @ world
        bpy.context.view_layer.update()

    for finger in FINGERS:
        for i, degrees in enumerate(pose[finger]):
            name = f"{finger}_0{i + 1}"
            along = (tail(name) - head(name)).normalized()
            axis = along.cross(palm) if i == 0 else axis
            turn(name, axis.normalized(), degrees)
    for i, (a, u, p) in enumerate(pose["thumb"]):
        name = f"thumb_0{i + 1}"
        along, wanted = (tail(name) - head(name)).normalized(), (ahead * a + up * u + palm * p).normalized()
        turn(name, along.cross(wanted).normalized(), math.degrees(along.angle(wanted)))
    show = lambda v: [round(v.dot(d) * 100, 1) for d in (ahead, up, palm)]
    print(side, "FROM THE THUMB'S ROOT to the index's tip", show(tail("index_03") - head("thumb_01")), "to its own", show(tail("thumb_03") - head("thumb_01")),
          "bones", [round((tail(f"thumb_0{i}") - head(f"thumb_0{i}")).length * 100, 1) for i in (1, 2, 3)])
    places = {f"{f}_{i}": head(f"{f}_0{i}") for f in (*FINGERS, "thumb") for i in (1, 2, 3)}
    places |= {f"{f}_tip": tail(f"{f}_03") for f in (*FINGERS, "thumb")}
    return places, ahead, up, palm, head("hand"), head("lowerarm")


def circle(points, across):
    """The middle and radius of the circle through points, seen along across."""
    a = points[1] - points[0]
    a = (a - across * a.dot(across)).normalized()
    b = across.cross(a)
    flat = np.array([((p - points[0]).dot(a), (p - points[0]).dot(b)) for p in points])
    x, y, c = np.linalg.lstsq(np.c_[2 * flat, np.ones(len(flat))], (flat ** 2).sum(1), rcond=None)[0]
    return points[0] + a * x + b * y, math.sqrt(c + x * x + y * y)


def cut(body, wrist, elbow, name, skin):
    """The hand and a little of the forearm as a mesh of their own."""
    shape = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh = bmesh.new()
    mesh.from_mesh(shape)
    mesh.transform(body.matrix_world)
    arm = (elbow - wrist).normalized()
    sign = 1 if wrist.x > 0 else -1
    away = [v for v in mesh.verts if (v.co - wrist).dot(arm) > ARM or v.co.x * sign < .2 or v.co.z < wrist.z - .3]
    bmesh.ops.delete(mesh, geom=away, context='VERTS')
    todo, whole = set(mesh.verts), []  # helpers of MPFB float about: keep the largest piece only
    while todo:
        piece, queue = set(), [todo.pop()]
        while queue:
            v = queue.pop()
            piece.add(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in todo:
                    todo.discard(w)
                    queue.append(w)
        whole.append(piece)
    keep = max(whole, key=len)
    bmesh.ops.delete(mesh, geom=[v for v in mesh.verts if v not in keep], context='VERTS')
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    out = bpy.data.meshes.new(name)
    mesh.to_mesh(out)
    out.materials.clear()
    out.materials.append(skin)
    for p in out.polygons:
        p.material_index, p.use_smooth = 0, True
    while out.uv_layers:
        out.uv_layers.remove(out.uv_layers[0])
    while out.color_attributes:
        out.color_attributes.remove(out.color_attributes[0])
    out.validate()
    hand = bpy.data.objects.new(name, out)
    bpy.context.scene.collection.objects.link(hand)
    m = hand.modifiers.new("rounder", 'SUBSURF')
    m.levels = 1
    return hand


def sleeve(name, wrist, elbow, cloth):
    """A coat's sleeve with a turned-back cuff and a few folds."""
    arm = (elbow - wrist).normalized()
    a = arm.orthogonal().normalized()
    b = arm.cross(a)
    points, faces, n = [], [], SLEEVE["round"]
    rows = [(SLEEVE["starts"] + .012, .036), (SLEEVE["starts"], .038), (SLEEVE["starts"] - .001, .043), (SLEEVE["starts"] + .03, .0445), (SLEEVE["starts"] + .06, .045), (SLEEVE["starts"] + .062, .0415)]
    for i in range(1, SLEEVE["steps"]):
        share = i / (SLEEVE["steps"] - 1)
        rows.append((SLEEVE["starts"] + .062 + share * (SLEEVE["ends"] - SLEEVE["starts"] - .062), .0415 + .016 * share))
    for r, (far, wide) in enumerate(rows):
        for k in range(n):
            t = 2 * math.pi * k / n
            fold = 0 if r < 6 else .0022 * math.sin(far * 190 + 2.2 * math.sin(t + 1)) * (.5 + .5 * math.sin(t * 2 + far * 20)) + .0015 * math.sin(3 * t + far * 60)
            points.append(wrist + arm * far + (a * math.cos(t) + b * math.sin(t)) * (wide + fold))
    for r in range(len(rows) - 1):
        for k in range(n):
            faces.append((r * n + k, r * n + (k + 1) % n, (r + 1) * n + (k + 1) % n, (r + 1) * n + k))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(cloth)
    mesh.shade_smooth()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def settle(things, origin, ahead, up):
    """origin to 0, ahead to +y, up to +z (in the game: -z and +y)."""
    up = (up - ahead * up.dot(ahead)).normalized()
    turned = Matrix((ahead.cross(up), ahead, up)).to_4x4()
    for o in things:
        o.data.transform(turned @ Matrix.Translation(-origin))
        o.data.update()


if __name__ == "__main__":  # witch.py takes the tools above
    bpy.ops.wm.read_factory_settings(use_empty=True)
    skin, cloth = material("skin", (.36, .17, .095), .6), material("sleeve", (.022, .024, .03), .93)
    body, rig = human()
    right = bend(rig, "r", GRIP)
    left = bend(rig, "l", PINCH)
    made = []
    for side, name, (places, ahead, up, palm, wrist, elbow) in (("r", "right_hand", right), ("l", "left_hand", left)):
        things = [cut(body, wrist, elbow, name, skin), sleeve(name.replace("hand", "sleeve"), wrist, elbow, cloth)]
        if side == "r":
            middles = [circle([places[f"{f}_{i}"] for i in (1, 2, 3, "tip")], up) for f in FINGERS]
            origin = sum((m for m, _ in middles), Vector()) / 4
            print("ROOM IN THE FIST", [round(r * 100, 2) for _, r in middles], "cm from the middle to the bones")
        else:
            origin = (places["index_tip"] + places["thumb_tip"]) / 2
            print("GAP OF THE PINCH", round((places["index_tip"] - places["thumb_tip"]).length * 100, 2), "cm between the bones")
        settle(things, origin, ahead, up)
        print(name, "wrist", [round(c, 3) for c in Matrix((ahead.cross(up), ahead, up)) @ (wrist - origin)], "elbow", [round(c, 3) for c in Matrix((ahead.cross(up), ahead, up)) @ (elbow - origin)])
        made += things
    for o in [body, rig]:
        bpy.data.objects.remove(o)
    for o in list(bpy.data.objects):
        if o not in made:
            bpy.data.objects.remove(o)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_apply=True)
    print("MADE", round(os.path.getsize(OUT) / 1e3), "kB")

    if "--" in sys.argv:  # both hands, each from three sides, to look at
        picture = sys.argv[sys.argv.index("--") + 1]
        scene = bpy.context.scene
        bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=.25)
        world = scene.world = bpy.data.worlds.new("w")
        world.use_nodes = True
        next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.5, .5, .5, 1)
        lamp = bpy.data.objects.new("lamp", bpy.data.lights.new("lamp", 'POINT'))
        lamp.data.energy, lamp.location = 5, (.1, -.4, .6)
        scene.collection.objects.link(lamp)
        eye = scene.camera = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
        eye.data.type, eye.data.ortho_scale = 'ORTHO', .3
        scene.collection.objects.link(eye)
        scene.render.resolution_x = scene.render.resolution_y = 500
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = 24
        scene.view_settings.exposure = 1.5
        for h in ("right", "left"):
            for o in made:
                o.hide_render = h not in o.name
            for view, off in (("behind", (0, -1, .35)), ("palm", (-1, 0, 0)), ("back", (1, 0, 0)), ("ahead", (0, 1, .1))):
                if h == "left" and view in ("palm", "back"):
                    off = (-off[0], 0, 0)
                eye.location = Vector(off)
                eye.rotation_euler = (-Vector(off)).to_track_quat('-Z', 'Y').to_euler()
                scene.render.filepath = f"{picture}-{h}-{view}.png"
                bpy.ops.render.render(write_still=True)
