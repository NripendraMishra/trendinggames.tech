# Builds the cricketer: an MPFB body with a game skeleton, plus kit made from the body's own surface, and the bat.
# Usage: blender -b --python player.py -- <out.blend>      (MPFB and its CC0 asset pack must be installed)
# He faces -Y, his left is +X. The game shows or hides the parts: a batter wears the helmet, pads and gloves, the rest a cap.
import bpy, bmesh, math, sys
from mathutils import Matrix, Vector, noise
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.assetservice import AssetService

OUT = sys.argv[sys.argv.index("--") + 1]
BUILD = {"gender": 1.0, "age": 0.5, "muscle": 0.66, "weight": 0.5, "proportions": 0.7, "height": 0.52,
         "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.3, "caucasian": 0.4, "african": 0.3}}
SKIN = "young_asian_male"

for thing in list(bpy.data.objects):
    bpy.data.objects.remove(thing)


def material(name, colour, roughness=0.8, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return m


def add(name, mesh, *materials):
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    for m in materials:
        mesh.materials.append(m)
    return thing


def follow(thing, bone=None):
    """Hang a thing on the skeleton; with a bone, the whole of it moves with that bone."""
    if bone:
        thing.vertex_groups.new(name=bone).add(range(len(thing.data.vertices)), 1, "REPLACE")
    thing.parent = rig
    thing.modifiers.new("Armature", "ARMATURE").object = rig
    for face in thing.data.polygons:
        face.use_smooth = True


# ---------------------------------------------------------------- the body
body = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
                                 feet_on_ground=True, scale=0.1, macro_detail_dict=BUILD)
HumanService.add_builtin_rig(body, "game_engine", import_weights=True)
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
rig.name = "Player"


def asset(folder, label, kind):
    path = AssetService.get_asset_list(folder)[label]["full_path"]
    bpy.context.view_layer.objects.active = body
    return HumanService.add_mhclo_asset(path, body, asset_type=kind, subdiv_levels=0, material_type="GAMEENGINE",
                                        set_up_rigging=True, interpolate_weights=True, import_subrig=False, import_weights=True)




def skin_file(name):
    from bl_ext.blender_org.mpfb.services.locationservice import LocationService
    import glob
    return glob.glob(LocationService.get_user_data("skins") + "/" + name + "/*.mhmat")[0]


HumanService.set_character_skin(skin_file(SKIN), body, skin_type="GAMEENGINE")
asset("eyes", "Low-poly", "Eyes").name = "Eyes"
asset("eyebrows", "Eyebrow002", "Eyebrows").name = "Eyebrows"
asset("hair", "Short04", "Hair").name = "Hair"
asset("clothes", "Shoes01", "Clothes").name = "Shoes"
for child in body.children:
    child.location = (0, 0, 0)  # MPFB offsets them twice otherwise

joint = {b.name: b.head_local.copy() for b in rig.data.bones}
tip = {b.name: b.tail_local.copy() for b in rig.data.bones}

# The body's surface as it stands, helper layers included, with nothing masked and no bone moved.
for m in body.modifiers:
    m.show_viewport = False
bpy.context.view_layer.update()
SURFACE = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get()))
GROUPS = [g.name for g in body.vertex_groups]
BONES = {b.name for b in rig.data.bones}


def patch(name, group, keep, m):
    """A copy of the body's surface: the faces of one vertex group whose corners all pass keep(co)."""
    bm = bmesh.new()
    bm.from_mesh(SURFACE)
    weights = bm.verts.layers.deform.active
    number = GROUPS.index(group)
    bad = [v for v in bm.verts if number not in v[weights] or not keep(v.co)]
    bmesh.ops.delete(bm, geom=bad, context="VERTS")
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.clear()
    thing = add(name, mesh, m)
    for g in GROUPS:
        thing.vertex_groups.new(name=g)
    for f in mesh.polygons:
        f.material_index = 0
    return thing


def apply(thing, kind, **settings):
    m = thing.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(m, key, value)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.modifier_apply(modifier=m.name)


def tidy(thing):
    """Only bone weights stay."""
    for g in list(thing.vertex_groups):
        if g.name not in BONES:
            thing.vertex_groups.remove(g)


def push(thing, amount):
    """Move every point out along its normal by amount(co, normal) metres."""
    mesh = thing.data
    normals = [n.vector.copy() for n in mesh.vertex_normals]
    for v, n in zip(mesh.vertices, normals):
        v.co += n * amount(v.co.copy(), n)
    mesh.update()


def cut(thing, point, normal, where):
    """Trim straight across: drops what lies on the normal's side of a plane, among the faces where(co) picks."""
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    faces = [f for f in bm.faces if where(f.calc_center_median())]
    geom = list({g for f in faces for g in (f, *f.edges, *f.verts)})
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=point, plane_no=normal)
    gone = [f for f in bm.faces if where(f.calc_center_median()) and (f.calc_center_median() - Vector(point)).dot(Vector(normal)) > 0]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(thing.data)
    bm.free()


def hem(thing, depth):
    """Turn the open edges inwards, so the cloth looks thick."""
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    bm.normal_update()
    normal = {v: v.normal.copy() for v in bm.verts}
    edges = [e for e in bm.edges if e.is_boundary]
    source = {v.co.copy().freeze(): normal[v] for e in edges for v in e.verts}
    made = bmesh.ops.extrude_edge_only(bm, edges=edges)["geom"]
    for v in made:
        if isinstance(v, bmesh.types.BMVert):
            v.co -= source[v.co.copy().freeze()] * depth
    bm.to_mesh(thing.data)
    bm.free()


def bump(value, centre, width):
    return math.exp(-((value - centre) / width) ** 2)


def folds(co, stretch, size):
    """Creases: ridges of noise, longer along the axes with a small stretch."""
    p = Vector((co.x * stretch[0], co.y * stretch[1], co.z * stretch[2])) / size
    return (1 - abs(noise.noise(p)) * 2.4) * 0.6 + noise.noise(p * 2.1) * 0.4


CLOTH = material("Shirt", (0.05, 0.16, 0.5), 0.85)
CLOTH_LOW = material("Trousers", (0.05, 0.16, 0.5), 0.85)
WHITE = material("Pads", (0.86, 0.86, 0.84), 0.55)
GLOVE = material("Gloves", (0.86, 0.86, 0.84), 0.6)
SHELL = material("Helmet", (0.03, 0.1, 0.36), 0.32)
STEEL = material("Grille", (0.25, 0.26, 0.28), 0.35, 0.9)
FELT = material("Cap", (0.05, 0.16, 0.5), 0.9)
SHOE = material("Shoes", (0.9, 0.9, 0.9), 0.5)

waist = joint["spine_01"].z - 0.01
knee, ankle = joint["calf_l"].z, joint["foot_l"].z
arm = {s: (joint["upperarm_" + s], joint["lowerarm_" + s]) for s in "lr"}


def along_arm(co):
    a, b = arm["l" if co.x > 0 else "r"]
    return (co - a).dot(b - a) / (b - a).length_squared


# ---------------------------------------------------------------- shirt and trousers
def is_arm(co):
    below = joint["upperarm_l"].z - co.z
    return below > -0.09 and abs(co.x) > joint["upperarm_l"].x - 0.01 + 0.35 * max(0, below)


shirt = patch("Shirt", "helper-tights", lambda co: co.z > waist - 0.14 and not (is_arm(co) and along_arm(co) > 1.15), CLOTH)
apply(shirt, "SUBSURF", levels=2)
for side in "lr":
    a, b = arm[side]
    sign = 1 if side == "l" else -1
    cut(shirt, a.lerp(b, 0.8), (b - a).normalized(), lambda co: is_arm(co) and co.x * sign > 0)
cut(shirt, (0, 0, waist - 0.05), (0, 0, -1), lambda co: not is_arm(co))
cut(shirt, (0, -0.02, joint["neck_01"].z - 0.012), (0, -0.5, 1), lambda co: co.z > joint["neck_01"].z - 0.12 and abs(co.x) < 0.12)


def shirt_room(co, n):
    if is_arm(co):
        t = along_arm(co)
        return 0.008 + 0.016 * max(0, t) + 0.009 * folds(co, (1, 1, 0.6), 0.07)
    blouse = 0.02 * bump(co.z, waist + 0.07, 0.07)  # tucked in, so it hangs over the belt
    belly = 0.012 * (1 - bump(co.z, joint["neck_01"].z - 0.06, 0.16))
    crease = 0.011 * folds(co, (1, 1, 0.5), 0.14) * (1 - bump(co.z, joint["neck_01"].z, 0.1))
    return 0.007 + blouse + belly + crease


push(shirt, shirt_room)
hem(shirt, 0.012)
tidy(shirt)

trousers = patch("Trousers", "helper-tights", lambda co: co.z < waist + 0.12 and not is_arm(co) or co.z < waist - 0.2 and abs(co.x) < 0.3, CLOTH_LOW)
apply(trousers, "SUBSURF", levels=2)
cut(trousers, (0, 0, waist + 0.01), (0, 0, 1), lambda co: True)
cut(trousers, (0, 0, ankle - 0.005), (0, 0, -1), lambda co: True)


def trouser_room(co, n):
    down = max(0, min(1, (waist - co.z) / (waist - ankle)))
    wrinkle = 0.009 + 0.008 * bump(co.z, knee, 0.12) + 0.01 * bump(co.z, ankle + 0.06, 0.08)
    seat = 0.6 if co.z > waist - 0.12 else 1
    return 0.009 + 0.02 * down + wrinkle * seat * folds(co, (0.7, 0.7, 1.5), 0.1)


push(trousers, trouser_room)
hem(trousers, 0.012)
tidy(trousers)

# ---------------------------------------------------------------- skin: only what the kit leaves bare
def is_bare(co):
    return co.z > joint["neck_01"].z - 0.1 and abs(co.x) < 0.14 or is_arm(co) and along_arm(co) > 0.55


skin = patch("Skin", "body", is_bare, body.data.materials[0])
tidy(skin)

# ---------------------------------------------------------------- shapes made from a grid
def grid(name, rows, columns, at, m, closed=False, thickness=0.0):
    """A sheet: at(u, v) gives the place, u and v running 0 to 1; closed joins the last column to the first."""
    count = columns if closed else columns + 1
    points = [at(c / columns, r / rows) for r in range(rows + 1) for c in range(count)]
    faces = [(r * count + c, r * count + (c + 1) % count, (r + 1) * count + (c + 1) % count, (r + 1) * count + c)
             for r in range(rows) for c in range(columns)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    thing = add(name, mesh, m)
    if thickness:
        apply(thing, "SOLIDIFY", thickness=thickness, offset=-1)
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(thing.data)
    bm.free()
    return thing


def tube(name, points, radius, m, sides=6):
    """A round bar through the points."""
    rings = []
    for i, p in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        side = way.cross(Vector((0, 0, 1)) if abs(way.z) < 0.9 else Vector((1, 0, 0))).normalized()
        up = side.cross(way)
        rings.append((p, side, up))

    def at(u, v):
        p, side, up = rings[round(v * (len(points) - 1))]
        return p + (side * math.cos(u * math.tau) + up * math.sin(u * math.tau)) * radius
    return grid(name, len(points) - 1, sides, at, m, closed=True)


def join(name, things):
    bpy.ops.object.select_all(action="DESELECT")
    for t in things:
        t.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    bpy.ops.object.join()
    things[0].name = things[0].data.name = name
    return things[0]


# ---------------------------------------------------------------- pads
def pad(side):
    top, bottom = joint["calf_" + side], joint["foot_" + side]
    down = (bottom - top).normalized()
    front = (Vector((0, -1, 0)) - down * -down.y).normalized()
    across = down.cross(front)
    length = (bottom - top).length
    reach = 0.19  # above the knee

    def at(u, v):
        s = -reach + v * (length + reach - 0.015)
        turn = (u - 0.5) * math.radians(205)
        calf = 0.074 + 0.012 * bump(s, length * 0.35, 0.13) + (0.02 if s < 0 else 0.02 * math.exp(-s / 0.05))
        canes = 0.007 * abs(math.sin((u - 0.5) * math.pi * 7))
        if s < -0.07:
            canes *= 0.4  # the top flap is plain
        rolls = sum(0.016 * bump(s, k, 0.024) for k in (-0.05, 0.0, 0.05))
        if abs(s) < 0.085:
            canes = 0
        flare = 0.012 * bump(s, length, 0.05)
        ends = 0.022 * (bump(v, 0, 0.03) + bump(v, 1, 0.02))
        r = calf + 0.022 + canes + rolls + flare - ends
        wide = 1.12
        centre = top + down * s - front * 0.006
        return centre + front * (math.cos(turn) * r) + across * (math.sin(turn) * r * wide)

    shell = grid("pad", 44, 42, at, WHITE, thickness=0.02)
    straps = [grid("strap", 1, 20, lambda u, v, s=s: top + down * (s + 0.03 * v)
                   + front * (math.cos(math.radians(95 + 170 * u)) * 0.083) + across * (math.sin(math.radians(95 + 170 * u)) * 0.092),
                   WHITE, thickness=0.004) for s in (0.07, 0.19, 0.31)]
    whole = join("Pad_" + side, [shell, *straps])
    follow(whole, "calf_" + side)


pad("l")
pad("r")

# ---------------------------------------------------------------- head: helmet and cap
scalp = [v.co for v in skin.data.vertices if v.co.z > joint["head"].z + 0.04]
low, high = (Vector(f(c[k] for c in scalp) for k in range(3)) for f in (min, max))
centre = Vector((0, (low.y + high.y) / 2 + 0.008, high.z - 0.1))
size = Vector(((high.x - low.x) / 2, (high.y - low.y) / 2, high.z - centre.z))
print("HEAD", centre, size)


def dome(room, lowest):
    """A shell round the skull; lowest(turn) is how far down it goes, turn 0 = the face, 180 = the nape."""
    def at(u, v):
        turn = u * math.tau
        down = v * lowest(math.degrees(min(turn, math.tau - turn)))
        flat = math.sin(down)
        return centre + Vector((math.sin(turn) * flat * (size.x + room), -math.cos(turn) * flat * (size.y + room), math.cos(down) * (size.z + room)))
    return at


def ease(x, a, b):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


helmet = grid("shell", 22, 56, dome(0.026, lambda t: math.radians(72 + 62 * ease(t, 42, 72) - 14 * ease(t, 110, 160))), SHELL, closed=True, thickness=0.012)


def visor(reach, room, drop):
    def at(u, v):
        turn = math.radians((u - 0.5) * 128)
        r = 1 + v * reach / (size.y + room) * math.cos(turn) ** 0.7
        return centre + Vector((math.sin(turn) * (size.x + room) * (1 + (r - 1) * 0.35), -math.cos(turn) * (size.y + room) * r,
                                size.z * 0.3 - drop * v * math.cos(turn) - 0.012 * math.sin(turn) ** 2))
    return at


peak = grid("peak", 6, 26, visor(0.062, 0.024, 0.012), SHELL, thickness=0.006)
bars = []
for i, z in enumerate((-0.005, -0.032, -0.059, -0.086, -0.113)):
    bend = 0.055 - 0.004 * abs(i - 2)
    bars.append(tube("bar", [centre + Vector((math.sin(t) * (size.x + 0.034), -math.cos(t) * (size.y + 0.03) - bend * math.cos(t), z))
                             for t in (math.radians(a) for a in range(-84, 85, 12))], 0.0032, STEEL))
for x in (-0.055, 0.055):
    bars.append(tube("bar", [centre + Vector((x, -(size.y + 0.03 + 0.05) * math.cos(math.asin(x / (size.x + 0.034))), z)) for z in (0.0, -0.04, -0.08, -0.115)], 0.0032, STEEL))
follow(join("Helmet", [helmet, peak, *bars]), "head")

crown = grid("crown", 12, 40, dome(0.012, lambda t: math.radians(76 + 8 * ease(t, 60, 150))), FELT, closed=True, thickness=0.004)
brim = grid("brim", 6, 26, visor(0.07, 0.01, 0.022), FELT, thickness=0.004)
follow(join("Cap", [crown, brim]), "head")

# ---------------------------------------------------------------- gloves
def beyond_wrist(co, slack=0.0):
    wrist, elbow = joint["hand_l"], joint["lowerarm_l"]
    way = (wrist - elbow).normalized()
    return abs(co.x) > 0.3 and (Vector((abs(co.x), co.y, co.z)) - wrist).dot(way) > slack


gloves = patch("glove", "body", lambda co: beyond_wrist(co, -0.05), GLOVE)
push(gloves, lambda co, n: 0.007)
tidy(gloves)
pieces = [gloves]
for side in "lr":
    wrist, elbow = joint["hand_" + side], joint["lowerarm_" + side]
    way = (elbow - wrist).normalized()
    knuckles = (joint["index_01_" + side] + joint["pinky_01_" + side]) / 2
    spread = (joint["index_01_" + side] - joint["pinky_01_" + side]).normalized()
    along = (knuckles - wrist).normalized()
    back = spread.cross(along).normalized()
    if back.z < 0 and abs(back.z) > 0.2 or back.x * (1 if side == "l" else -1) < 0:
        back = -back  # the back of the hand looks out and up in the rest pose
    ring = way.cross(back).normalized()
    cuff = grid("cuff", 4, 20, lambda u, v: wrist + way * (0.005 + 0.075 * v) + (back * math.cos(u * math.tau) * 0.92 + ring * math.sin(u * math.tau)) * (0.042 + 0.008 * v), GLOVE, closed=True, thickness=0.008)
    cuff.vertex_groups.new(name="lowerarm_" + side).add(range(len(cuff.data.vertices)), 1, "REPLACE")
    pieces.append(cuff)
    for finger in ("index", "middle", "ring", "pinky"):
        for k in (1, 2, 3):
            bone = f"{finger}_0{k}_{side}"
            a, b = joint[bone], tip[bone]
            lift = back * (0.014 if k == 1 else 0.012)
            line = [a.lerp(b, t) + lift for t in (0.02, 0.2, 0.5, 0.8, 0.98)]
            roll = tube("roll", line, 0.0125, GLOVE, sides=8)
            for r, shrink in enumerate((0.55, 0.92, 1, 0.92, 0.55)):
                for c in range(8):
                    v = roll.data.vertices[r * 8 + c]
                    v.co = line[r] + (v.co - line[r]) * shrink
            roll.vertex_groups.new(name=bone).add(range(len(roll.data.vertices)), 1, "REPLACE")
            pieces.append(roll)
follow(join("Gloves", pieces))

# ---------------------------------------------------------------- the bat: a bone of its own, so that a shot moves it and both hands hold it
# The bone starts between the hands and points at the bat's toe; the face looks along the bone's z axis.
GRIP_TO_SHOULDER, BLADE, TOP = 0.14, 0.56, 0.17
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
bone = rig.data.edit_bones.new("bat")
bone.head, bone.tail = (0, -0.6, 1.0), (0, -0.6, 0.3)
bone.parent = rig.data.edit_bones["Root"]
bone.align_roll(Vector((0, -1, 0)))
bpy.ops.object.mode_set(mode="OBJECT")
grip = Vector((0, -0.6, 1.0))
WILLOW = material("Bat", (0.72, 0.53, 0.3), 0.55)
RUBBER = material("Grip", (0.7, 0.06, 0.05), 0.8)


def blade(u, v):
    """Cross-sections from the shoulders to the toe: a flat face, a ridge behind it that swells low down."""
    s = v * BLADE
    half = 0.054 * ease(v, -0.03, 0.05) * (1 - 0.3 * ease(v, 0.965, 1.0))
    swell = 0.018 + 0.034 * bump(v, 0.72, 0.3)
    corners = [(-1, 0.012), (-0.97, 0.0145), (0, 0.0165), (0.97, 0.0145), (1, 0.012), (1, 0.0), (0.93, -0.006), (0.4, -swell * 0.5), (0, -swell), (-0.4, -swell * 0.5), (-0.93, -0.006), (-1, 0.0)]
    x, y = corners[round(u * len(corners)) % len(corners)]
    return grip + Vector((x * half, -y, -(GRIP_TO_SHOULDER + s)))


wood = grid("blade", 40, 12, blade, WILLOW, closed=True)
bm = bmesh.new()
bm.from_mesh(wood.data)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(wood.data)
bm.free()
handle = tube("handle", [grip + Vector((0, 0, TOP - i * (TOP + GRIP_TO_SHOULDER + 0.03) / 24)) for i in range(25)], 0.0165, RUBBER, sides=12)
knob = tube("knob", [grip + Vector((0, 0, TOP + d)) for d in (0.002, 0.0, -0.01, -0.016)], 0.02, RUBBER, sides=12)
bat = join("Bat", [wood, handle, knob])
follow(bat, "bat")
apply_edges = bat.modifiers.new("Edges", "EDGE_SPLIT")
apply_edges.split_angle = math.radians(38)



def lighten(thing, ratio):
    apply(thing, "DECIMATE", ratio=ratio)


def lay_flat(thing):
    """Texture places seen straight from the front (left half) and the back (right half): 0.9 m wide, from the ankles to the neck."""
    mesh = thing.data
    for layer in list(mesh.uv_layers):
        mesh.uv_layers.remove(layer)
    uv = mesh.uv_layers.new(name="UVMap").data
    for face in mesh.polygons:
        is_back = face.normal.y > 0
        for i in face.loop_indices:
            co = mesh.vertices[mesh.loops[i].vertex_index].co
            across = 0.25 + co.x / 0.9 * 0.5 * (-1 if is_back else 1)
            uv[i].uv = (across + (0.5 if is_back else 0), co.z / 1.6)


for thing, ratio in ((shirt, 0.17), (trousers, 0.16), (skin, 0.3), (bpy.data.objects["Shoes"], 0.5), (bpy.data.objects["Cap"], 0.5), (bpy.data.objects["Pad_l"], 0.42), (bpy.data.objects["Pad_r"], 0.42), (bpy.data.objects["Gloves"], 0.42), (bpy.data.objects["Helmet"], 0.5)):
    lighten(thing, ratio)
for thing in (shirt, trousers, skin):
    follow(thing)
lay_flat(shirt)
lay_flat(trousers)
shoes = bpy.data.objects["Shoes"]
shoes.data.materials.clear()
shoes.data.materials.append(SHOE)
for name in ("Eyes", "Eyebrows", "Hair", "Shoes"):
    thing = bpy.data.objects[name]
    thing.parent = rig
    if thing.data.shape_keys:
        thing.shape_key_clear()
    for m in list(thing.modifiers):
        if m.type != "ARMATURE":
            thing.modifiers.remove(m)
    print("PART", name, len(thing.data.vertices), [m.type for m in thing.modifiers])
bpy.data.objects.remove(body, do_unlink=True)
print("COUNT", {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"})
bpy.ops.wm.save_as_mainfile(filepath=OUT)
