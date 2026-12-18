# The car's inside, the deodars, rocks, parapet, crash barrier and milestone.
# Usage: blender -b --factory-startup --python props.py      (writes ../public/models/*.glb; add -- cockpit for one)
# Blender space: x right, y forward, z up, metres. In the game that is x right, -z forward, y up.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models")
os.makedirs(OUT, exist_ok=True)
DRIVER_X = 0.35


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, colour, rough=.8, metal=0, glow=None):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    s.inputs['Base Color'].default_value = (*colour, 1)
    s.inputs['Roughness'].default_value = rough
    s.inputs['Metallic'].default_value = metal
    if glow:
        s.inputs['Emission Color'].default_value = (*colour, 1)
        s.inputs['Emission Strength'].default_value = glow
    return m


def link(name, mesh, material, parent=None):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    if material:
        mesh.materials.append(material)
    o.parent = parent
    return o


def finish(o, bevel=0, segments=2, subdivide=0, angle=35):
    if bevel:
        m = o.modifiers.new("bevel", 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit = bevel, segments, 'ANGLE', math.radians(30)
    if subdivide:
        o.modifiers.new("sub", 'SUBSURF').levels = subdivide
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    return o


def box(name, size, at, material, bevel=.008, rot=(0, 0, 0), parent=None, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    o = finish(link(name, me, material, parent), bevel, segments)
    o.location, o.rotation_euler = at, rot
    return o


def cylinder(name, r, depth, at, material, rot=(0, 0, 0), parent=None, r2=None, sides=28, bevel=0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    o = finish(link(name, me, material, parent), bevel)
    o.location, o.rotation_euler = at, rot
    return o


def extrude(name, profile, x0, x1, material, bend=None, steps=24, parent=None, bevel=0):
    """A (y, z) outline drawn along x. bend(x, y, z) -> (x, y, z) shapes it."""
    n, verts, faces = len(profile), [], []
    for i in range(steps + 1):
        x = x0 + (x1 - x0) * i / steps
        verts += [bend(x, y, z) if bend else (x, y, z) for y, z in profile]
    for i in range(steps):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    faces += [tuple(range(n - 1, -1, -1)), tuple(range(steps * n, steps * n + n))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    return finish(link(name, me, material, parent), bevel, angle=40)


def tube(name, points, r, material, parent=None, cyclic=False, sides=3):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = '3D', r, sides, 6
    s = c.splines.new('NURBS' if not cyclic else 'POLY')
    s.points.add(len(points) - 1)
    for p, co in zip(s.points, points):
        p.co = (*co, 1)
    s.use_endpoint_u, s.order_u, s.use_cyclic_u = True, 3, cyclic
    o = bpy.data.objects.new(name, c)
    bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active
    o.data.materials.clear()
    o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    o.parent = parent
    return o


def empty(name, at, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = at, rot
    return o


def join(objects, name):
    """One mesh per moving part: fewer draw calls."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    objects[0].name = name
    return objects[0]


def export(name, colours=False):
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_animations=False,
                              export_vertex_color='ACTIVE' if colours else 'NONE')
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print("MADE", name, round(os.path.getsize(path) / 1e3), "KB", tris, "tris")


# ---------------------------------------------------------------- the car's inside
def cockpit():
    clear()
    vinyl = mat("Vinyl", (.028, .025, .023), .62)
    soft = mat("SoftTrim", (.085, .072, .058), .85)
    black = mat("BlackPlastic", (.012, .012, .013), .42)
    chrome = mat("Chrome", (.55, .55, .56), .22, 1)
    paint = mat("Paint", (.30, .035, .028), .32, .35)
    lining = mat("RoofLining", (.16, .145, .12), .95)
    leather = mat("WheelRim", (.018, .016, .015), .5)
    fixed = []

    # dashboard: a rounded top that falls towards the knees, bowed away from the driver in the middle
    top = [(.50, .90), (.72, .955), (.86, .965), (.98, .95), (1.06, .90), (1.04, .60), (.62, .50), (.50, .62), (.47, .80)]
    bow = lambda x, y, z: (x, y - .05 * (x / .78) ** 2, z - .012 * (x / .78) ** 2)
    fixed.append(extrude("Dash", top, -.80, .80, vinyl, bow, bevel=.012))
    fixed.append(extrude("DashStrip", [(.462, .80), (.478, .865), (.492, .865), (.48, .80)], -.79, .79, soft, bow, bevel=.003))
    # hood over the dials
    hood = [(.50 + .0, .90), (.52, .985), (.60, 1.028), (.74, 1.02), (.84, .96), (.84, .90)]
    arch = lambda x, y, z: (x, y, .90 + (z - .90) * max(.02, 1 - abs((x - DRIVER_X) / .205) ** 3.2))
    fixed.append(extrude("DialHood", hood, DRIVER_X - .205, DRIVER_X + .205, vinyl, arch, steps=28))
    fixed.append(box("DialPanel", (.34, .012, .098), (DRIVER_X, .512, .935), black, .004, (math.radians(-18), 0, 0)))
    # centre stack: radio, vents, switches, gear lever
    fixed.append(box("Stack", (.25, .10, .30), (-.02, .50, .72), black, .012, (math.radians(-8), 0, 0)))
    for x in (-.085, .045):
        fixed.append(box("VentRim", (.115, .02, .062), (x, .452, .835), chrome, .006, (math.radians(-8), 0, 0)))
        fixed.append(box("VentHole", (.103, .02, .050), (x, .449, .835), black, .003, (math.radians(-8), 0, 0)))
        for k in range(4):
            fixed.append(box("VentSlat", (.10, .012, .0035), (x, .441, .816 + .0125 * k), vinyl, .001, (math.radians(22), 0, 0)))
    fixed.append(box("Radio", (.185, .02, .058), (-.02, .440, .762), black, .004, (math.radians(-8), 0, 0)))
    for x in (-.098, .058):
        fixed.append(cylinder("RadioKnob", .0125, .02, (x, .426, .762), chrome, (math.radians(82), 0, 0), bevel=.002))
    for k in range(3):
        fixed.append(cylinder("HeatKnob", .017, .022, (-.085 + .065 * k, .425, .69), vinyl, (math.radians(82), 0, 0), bevel=.003))
    fixed.append(tube("GearStick", [(-.03, .22, .42), (-.03, .24, .56), (-.03, .20, .66)], .008, chrome))
    fixed.append(finish(sphere("GearKnob", .026, (-.03, .197, .675), black)))
    # passenger side: glovebox and grab handle; side vents
    fixed.append(box("Glovebox", (.42, .02, .13), (-.49, .455, .715), vinyl, .01, (math.radians(-6), 0, 0)))
    fixed.append(box("GloveLatch", (.05, .012, .016), (-.49, .442, .755), chrome, .003))
    fixed.append(tube("GrabBar", [(-.64, .47, .835), (-.63, .425, .84), (-.35, .425, .84), (-.34, .47, .835)], .009, black))
    for x in (-.70, .70):
        fixed.append(cylinder("SideVent", .036, .02, (x, .46, .885), chrome, (math.radians(80), 0, 0), bevel=.003))
        fixed.append(cylinder("SideVentHole", .030, .022, (x, .457, .885), black, (math.radians(80), 0, 0)))

    # windscreen frame, roof, sun visors
    for s in (-1, 1):
        # the right pillar is only half a metre from the driver's eye: thin, or it hides Naina
        fixed.append(extrude_beam("Pillar", (s * .80, .98, .93), (s * .64, .36, 1.50), .058 if s < 0 else .036, .03, lining))
        fixed.append(box("Visor", (.36, .13, .016), (s * .34, .30, 1.485), lining, .006, (math.radians(-14), 0, 0)))
    header = [(.44, 1.475), (.40, 1.50), (.10, 1.545), (-1.2, 1.56), (-1.2, 1.60), (.10, 1.59), (.46, 1.52)]
    crown = lambda x, y, z: (x, y - .06 * (x / .7) ** 2, z - .045 * (x / .7) ** 2)
    fixed.append(extrude("Roof", header, -.72, .72, lining, crown))
    fixed.append(tube("WindscreenSeal", [(-.79, 1.0, .925), (-.4, 1.05, .945), (0, 1.06, .95), (.4, 1.05, .945), (.79, 1.0, .925)], .012, black))
    # doors: panel, armrest, sill, window frame, winder
    for s in (-1, 1):
        fixed.append(box("DoorPanel", (.05, 1.75, .56), (s * .84, .02, .60), soft, .015))
        fixed.append(box("DoorSill", (.075, 1.75, .035), (s * .825, .02, .885), vinyl, .012))
        fixed.append(box("Armrest", (.075, .42, .05), (s * .79, .08, .68), vinyl, .018))
        fixed.append(extrude_beam("WindowRail", (s * .66, .34, 1.51), (s * .66, -.85, 1.53), .04, .05, lining))
        fixed.append(extrude_beam("DoorPost", (s * .83, -.35, .88), (s * .67, -.40, 1.53), .09, .035, lining))
        fixed.append(cylinder("WinderHub", .02, .03, (s * .80, .32, .66), chrome, (0, math.radians(90), 0)))
        fixed.append(tube("Winder", [(s * .78, .32, .66), (s * .775, .36, .70), (s * .75, .37, .71)], .006, chrome))
    # front seats
    for x in (-.37, .37):
        fixed.append(box("SeatBase", (.50, .50, .15), (x, -.18, .42), soft, .05, (math.radians(6), 0, 0), segments=3))
        fixed.append(box("SeatBack", (.48, .13, .62), (x, -.50, .78), soft, .05, (math.radians(-14), 0, 0), segments=3))
        fixed.append(box("Headrest", (.25, .09, .15), (x, -.60, 1.20), soft, .035, segments=3))
    # the back: a bench, the shelf behind it and the frame of the rear window
    fixed.append(box("BenchBase", (1.36, .50, .15), (0, -1.02, .42), soft, .05, (math.radians(6), 0, 0), segments=3))
    fixed.append(box("BenchBack", (1.36, .14, .60), (0, -1.34, .76), soft, .05, (math.radians(-14), 0, 0), segments=3))
    fixed.append(box("Shelf", (1.50, .34, .03), (0, -1.60, .97), vinyl, .01))
    fixed.append(box("BackPanel", (1.60, .04, .70), (0, -1.74, .62), soft, .01))
    for s in (-1, 1):
        fixed.append(extrude_beam("BackPillar", (s * .74, -1.74, .95), (s * .66, -1.18, 1.54), .16, .04, lining))
        fixed.append(box("BackSide", (.05, .95, .62), (s * .84, -1.30, .64), soft, .015))
    # bonnet: crowned, with a raised spine; seen over the dashboard. Wipers and side mirrors.
    n, verts, faces = 16, [], []
    for i in range(n + 1):
        y = 1.12 + 1.02 * i / n
        for j in range(n + 1):
            u = j / n * 2 - 1
            z = .865 - .085 * (i / n) ** 1.8 - .075 * abs(u) ** 3.2 + .018 * math.exp(-(abs(u) - .34) ** 2 / .004)
            verts.append((u * (.80 - .07 * (i / n) ** 2), y, z))
    faces = [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(n) for j in range(n)]
    me = bpy.data.meshes.new("Bonnet")
    me.from_pydata(verts, [], faces)
    fixed.append(finish(link("Bonnet", me, paint), angle=60))
    for x in (-.45, .18):
        fixed.append(tube("WiperArm", [(x, 1.10, .905), (x + .20, 1.04, .955), (x + .42, 1.03, .960)], .005, black))
    for s in (-1, 1):
        fixed.append(box("SideMirror", (.19, .07, .12), (s * 1.0, .86, .99), paint, .03, segments=3))
        fixed.append(box("SideMirrorGlass", (.16, .006, .095), (s * 1.0, .822, .99), chrome, .004))
    join(fixed, "Cabin")

    # the steering wheel turns about its own y axis; the game turns the node "SteeringWheel"
    wheel = empty("SteeringWheel", (DRIVER_X, .345, .885), (math.radians(-24), 0, 0))
    parts = [tube("Rim", [(.178 * math.cos(a), 0, .178 * math.sin(a)) for a in [2 * math.pi * k / 56 for k in range(56)]], .0135, leather, cyclic=True, sides=4)]
    for a in (0, 180, 270):
        r = math.radians(a)
        parts.append(extrude_beam("Spoke", (.04 * math.cos(r), .022, .04 * math.sin(r)), (.172 * math.cos(r), 0, .172 * math.sin(r)), .030, .010, black))
    parts.append(cylinder("Horn", .052, .034, (0, .012, 0), vinyl, (math.radians(90), 0, 0), bevel=.008))
    parts.append(cylinder("HornBadge", .017, .006, (0, -.007, 0), chrome, (math.radians(90), 0, 0), bevel=.001))
    join(parts, "Wheel").parent = wheel
    column = cylinder("Column", .032, .30, (DRIVER_X, .49, .82), black, (math.radians(66), 0, 0))

    # places the game fills in: dial faces, radio screen, mirror glass
    empty("DialLeft", (DRIVER_X - .078, .5035, .937), (math.radians(-18), 0, 0))
    empty("DialRight", (DRIVER_X + .078, .5035, .937), (math.radians(-18), 0, 0))
    empty("RadioScreen", (-.02, .4285, .764), (math.radians(-8), 0, 0))
    empty("MirrorGlass", (.07, .42, 1.37))
    tube("MirrorStem", [(.07, .47, 1.50), (.07, .455, 1.43), (.07, .44, 1.375)], .008, black)

    # nimbu-mirchi on a thread under the mirror: it swings, so it is its own node with the pivot on top
    charm = empty("Charm", (.07, .435, 1.33))
    thread = mat("Thread", (.5, .45, .38), .9)
    lemon = mat("Lemon", (.62, .48, .05), .5)
    chilli = mat("Chilli", (.035, .16, .025), .35)
    stem = mat("ChilliStem", (.05, .07, .02), .7)
    hang = [tube("String", [(0, 0, 0), (0, 0, -.06), (0, 0, -.145)], .0011, thread)]
    fruit = sphere("Nimbu", .0165, (0, 0, -.152), lemon)
    fruit.scale = (1, 1, 1.18)
    hang.append(finish(fruit))
    for k in range(7):
        a = k * 2.4
        z = -.062 - .011 * k
        dx, dy = math.cos(a), math.sin(a)
        hang.append(tube("Mirchi", [(0, 0, z), (dx * .014, dy * .014, z - .004), (dx * .026, dy * .026, z - .018), (dx * .029, dy * .029, z - .038)], .0032, chilli))
        hang.append(cylinder("MirchiCap", .0038, .006, (dx * .004, dy * .004, z), stem, sides=8))
    join(hang, "CharmMesh").parent = charm
    export("cockpit")


def sphere(name, r, at, material, sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    o = link(name, me, material)
    o.location = at
    return o


def extrude_beam(name, a, b, width, thick, material):
    a, b = Vector(a), Vector(b)
    o = box(name, (width, thick, (b - a).length), (0, 0, 0), material, min(width, thick) * .3)
    o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    o.location = (a + b) / 2
    return o


# ---------------------------------------------------------------- the roadside
def deodars():
    """Tall Himalayan cedars: tiers of level, slightly drooping branches. Cards use textures/deodar_branch.webp."""
    clear()
    bark = mat("Bark", (.10, .075, .055), .95)
    leaf = mat("Needles", (.5, .6, .5), .9)
    leaf.use_backface_culling = False
    for variant in range(3):
        rnd = random.Random(11 + variant)
        height = (17, 14, 20)[variant]
        widest = (4.4, 4.0, 4.6)[variant]
        rings, sides = 9, 8
        verts, faces = [], []
        lean = [(rnd.uniform(-.12, .12), rnd.uniform(-.12, .12)) for _ in range(rings + 1)]
        lean[0] = (0, 0)
        for i in range(rings + 1):
            t = i / rings
            r = .34 * (1 - t) ** .8 + .02 + (.16 if i == 0 else 0)
            for j in range(sides):
                a = 2 * math.pi * j / sides
                verts.append((lean[i][0] + r * math.cos(a), lean[i][1] + r * math.sin(a), height * t - (.6 if i == 0 else 0)))
        faces = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(rings) for j in range(sides)]
        me = bpy.data.meshes.new("Trunk")
        me.from_pydata(verts, [], faces)
        trunk = finish(link(f"Trunk{variant}", me, bark), angle=80)

        verts, faces, uvs, normals = [], [], [], []
        z = height * rnd.uniform(.14, .2)
        turn = 0
        while z < height * .985:
            t = z / height
            reach = widest * (1 - t) ** .72 * (1 if t > .3 else .55 + 1.5 * t) + .35
            count = 5 if t < .8 else 4
            for k in range(count):
                a = turn + 2 * math.pi * k / count + rnd.uniform(-.3, .3)
                l, w = reach * rnd.uniform(.78, 1.12), reach * rnd.uniform(.36, .48)
                droop, tilt = rnd.uniform(.10, .24), rnd.uniform(-.25, .25)
                out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
                start, seg = len(verts), 2
                for i in range(seg + 1):
                    u = i / seg
                    p = out * (l * u) + Vector((0, 0, z + l * (.10 * u - droop * u * u * 1.6)))
                    for v in (-1, 0, 1):
                        verts.append(p + side * (w * v) + Vector((0, 0, -abs(v) * w * .28 + v * tilt * w)))
                        uvs.append((u, .5 + .5 * v))
                        normals.append((out * (.55 * u + .15) + Vector((0, 0, .8)) + side * (.25 * v)).normalized())
                for i in range(seg):
                    for v in range(2):
                        q = start + i * 3 + v
                        faces.append((q, q + 3, q + 4, q + 1))
            turn += .9
            z += height * .030 * (1.25 - .5 * t)
        me = bpy.data.meshes.new("Needles")
        me.from_pydata([tuple(v) for v in verts], [], faces)
        layer = me.uv_layers.new(name="UVMap")
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
        for p in me.polygons:
            p.use_smooth = True
        me.normals_split_custom_set_from_vertices([tuple(n) for n in normals])
        link(f"Needles{variant}", me, leaf)
    export("deodars")


def rocks():
    clear()
    stone = mat("Stone", (.4, .38, .35), .95)
    for variant in range(4):
        o = sphere(f"Rock{variant}", 1, (0, 0, 0), stone, 2)  # about 500 stand along the road: 320 triangles each
        seed = Vector((variant * 7.3, 2.1, 5.5))
        squash = [(1, .8, .7), (.8, 1, .55), (1, 1, .95), (1.2, .7, .5)][variant]
        for v in o.data.vertices:
            n = v.co.normalized()
            # flat broken faces: distance to the nearest of the Voronoi cells
            cell = noise.voronoi(n * 1.15 + seed)[0]
            r = .72 + .45 * (cell[1] - cell[0]) + .10 * noise.fractal(n * 3 + seed, 1, 2, 4)
            v.co = Vector((n.x * squash[0], n.y * squash[1], n.z * squash[2])) * r
        finish(o, angle=50)
    export("rocks")


def roadside():
    clear()
    white = mat("ParapetPaint", (.62, .60, .55), .9)
    black = mat("ParapetBlack", (.03, .03, .03), .85)
    steel = mat("Galvanised", (.42, .43, .44), .45, .8)
    post = mat("Post", (.30, .30, .31), .6, .7)
    yellow = mat("MilestoneYellow", (.62, .40, .03), .85)

    def chip(o, seed, amount=.02):  # crumbled edges
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=3, use_grid_fill=True)
        for v in bm.verts:
            v.co += noise.noise_vector(v.co * 4 + Vector((seed, 0, 0))) * amount
            edge = noise.noise(v.co * 2.2 + Vector((seed * 3, 1, 4)))
            if v.co.z > .25 and edge > .15:
                v.co.z -= (edge - .15) * amount * 9
        bm.to_mesh(o.data)
        bm.free()
        return finish(o, angle=32)

    for k in range(3):  # 2 m parapet blocks, painted in black and white bands
        parts = []
        for i in range(4):
            parts.append(box("Band", (.34, .50, .74), (0, -.75 + .5 * i, .32), white if i % 2 else black, 0))
        bpy.context.view_layer.update()
        block = join(parts, f"Parapet{k}")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bm = bmesh.new()
        bm.from_mesh(block.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002)
        bm.to_mesh(block.data)
        bm.free()
        chip(block, 3 + k * 5)

    # W-beam barrier, 4 m, and the same one torn open where a car went through
    wave = [(.00, .0), (.035, .04), (.035, .10), (.0, .14), (.0, .17), (.035, .21), (.035, .27), (.0, .31)]
    outline = wave + [(x - .006, z) for x, z in reversed(wave)]
    for name, bend in (("Barrier", None), ("BarrierTorn", lambda t: (max(0, t - .25) ** 1.8 * 1.9, -max(0, t - .25) ** 2 * .9))):
        verts, n, steps = [], len(outline), 24
        for i in range(steps + 1):
            t = i / steps
            dx, dz = bend(t) if bend else (0, 0)
            twist = Matrix.Rotation((t - .25) * 1.5 if bend and t > .25 else 0, 2)
            for x, z in outline:
                p = twist @ Vector((x, z - .155))
                verts.append((p.x + dx, -2 + 4 * t - dx * .35, .62 + p.y + dz))
        faces = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(steps) for j in range(n)]
        me = bpy.data.meshes.new(name)
        me.from_pydata(verts, [], faces)
        parts = [finish(link(name, me, steel), angle=30)]
        for y in ((-1.5,) if bend else (-1.5, .5)):
            parts.append(box("BarrierPost", (.10, .12, 1.3), (.10, y, .25), post, .01))
        join(parts, name)

    # kilometre stone: white with a rounded yellow top
    outline = [(-.22, -.2), (.22, -.2), (.22, .55)] + [(.22 * math.cos(a), .55 + .22 * math.sin(a)) for a in [math.pi * k / 14 for k in range(1, 14)]] + [(-.22, .55)]
    me = bpy.data.meshes.new("Milestone")
    n = len(outline)
    me.from_pydata([(x, y, z) for y in (-.08, .08) for x, z in outline], [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, 0, .5), plane_no=(0, 0, 1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    stone = link("Milestone", me, white)
    me.materials.append(yellow)
    for p in me.polygons:
        p.material_index = 1 if p.center.z > .5 else 0
    finish(stone, .012)
    export("roadside")


def fallen():
    """A dead deodar snapped off short: it stands upright here, root at the origin, and the game lays it over the road."""
    clear()
    bark = mat("DeadBark", (.13, .10, .078), .95)
    wood = mat("Splinters", (.42, .29, .17), .85)
    rnd = random.Random(4)
    height, rings, sides = 10, 30, 12
    radius = lambda t: .40 - .16 * t
    verts = []
    for i in range(rings + 1):
        t = i / rings
        bend = (.10 * math.sin(t * 5), .07 * math.sin(t * 7 + 1))
        for j in range(sides):
            a = 2 * math.pi * j / sides
            ridge = 1 + .13 * noise.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, t * 3))) + (.07 if j % 2 else -.05)
            r = radius(t) * ridge
            snapped = rnd.uniform(-.35, .25) if i == rings else 0
            verts.append((bend[0] + r * math.cos(a), bend[1] + r * math.sin(a), height * t + snapped))
    faces = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(rings) for j in range(sides)]
    verts.append((.10 * math.sin(5), .07 * math.sin(8), height - .45))
    top = rings * sides
    faces += [(top + j, top + (j + 1) % sides, len(verts) - 1) for j in range(sides)]
    me = bpy.data.meshes.new("Log")
    me.from_pydata(verts, [], faces)
    log = link("Log", me, bark)
    me.materials.append(wood)
    for p in list(me.polygons)[-sides:]:
        p.material_index = 1
    finish(log, angle=50)
    parts = [log]
    for k in range(26):  # dead branches, most of them broken off short
        t = rnd.uniform(.3, .97)
        a = rnd.uniform(0, 2 * math.pi)
        length = rnd.choice((.25, .4, .7, 1.1, 1.5))
        at = Vector((.10 * math.sin(t * 5), .07 * math.sin(t * 7 + 1), height * t))
        out = Vector((math.cos(a), math.sin(a), rnd.uniform(.1, .6))).normalized()
        start = at + out * radius(t) * .7
        elbow = start + out * length * .6
        end = elbow + (out + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(-.3, .5)))) * length * .5
        for a0, a1, r0, r1 in ((start, elbow, .05, .035), (elbow, end, .035, .012)):
            parts.append(cylinder(f"Twig{k}", r0, (a1 - a0).length, (a0 + a1) / 2, bark, rot=(a1 - a0).to_track_quat('Z', 'Y').to_euler(), r2=r1, sides=6))
    join(parts, "Fallen")
    export("fallen")


def tunnel():
    """The old tunnel's mouth, its lamps and the car that never came out. The game builds the walls (tunnel.js) and must
    use the same opening: its half width, the height at which the arch springs, and how far it rises."""
    clear()
    half, spring, rise = 4.45, 2.4, 3.2
    stone = mat("Stone", (.35, .33, .30), .85)
    plaque = mat("Plaque", (.5, .47, .4), .8)

    def arch(k, n, out=0):
        a = math.pi * k / n
        return (-math.cos(a) * (half + out), spring + math.sin(a) * (rise + out))
    n = 24
    inner = [(-half, -.6)] + [arch(k, n) for k in range(n + 1)] + [(half, -.6)]
    wide, top = 11, 8.6
    outer = [(-wide, -.6)] + [(-wide + 2 * wide * k / n, top) for k in range(n + 1)] + [(wide, -.6)]
    verts = [(x, 0, z) for x, z in inner] + [(x, 0, z) for x, z in outer] + [(x, 1.2, z) for x, z in inner]
    m = len(inner)
    faces = []
    for k in range(m - 1):
        faces += [(k, k + 1, m + k + 1, m + k), (k + 1, k, 2 * m + k, 2 * m + k + 1)]
    me = bpy.data.meshes.new("Face")
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    for f in bm.faces:  # the front looks at the oncoming car (-y), the inside at the opening's middle
        f.normal_update()
        at = f.calc_center_median()
        wanted = Vector((0, -1, 0)) if abs(at.y) < .01 else Vector((-at.x, 0, 2 - at.z))
        if f.normal.dot(wanted) < 0:
            f.normal_flip()
    bm.to_mesh(me)
    parts = [finish(link("Face", me, stone), angle=20)]
    rnd = random.Random(5)
    for k in range(17):  # the arch's own stones, the middle one the largest
        a = math.pi * (k + .5) / 17
        tall = 1.05 if k == 8 else .72
        x, z = -math.cos(a) * (half + tall / 2 - .04), spring + math.sin(a) * (rise + tall / 2 - .04)
        tilt = math.atan2(math.cos(a) * rise, math.sin(a) * half)
        parts.append(box("Wedge", (.72, .34 + rnd.uniform(0, .1), tall), (x, -.06, z), stone, .03, rot=(0, -tilt, 0)))
    for side in (-1, 1):
        for k in range(6):
            parts.append(box("Jamb", (.62 + .22 * (k % 2), .36, .46), (side * (half + .28 + .11 * (k % 2)), -.06, .1 + .48 * k), stone, .03))
        parts.append(box("Buttress", (1.1, .8, 8.2), (side * 7.6, -.25, 3.9), stone, .05))
    parts.append(box("Cornice", (2 * wide, .75, .4), (0, -.15, top), stone, .05))
    parts.append(box("Coping", (2 * wide, .5, .7), (0, .05, top + .5), stone, .05))
    join(parts, "Portal")
    box("Plate", (3, .12, .95), (0, -.12, 7.35), plaque, .02)

    # the lamp: it hangs from the crown, its origin there
    iron = mat("LampIron", (.05, .05, .05), .6, .6)
    glass = mat("LampGlass", (1, .74, .4), .3, 0, 1)
    cord = cylinder("Cord", .012, .7, (0, 0, -.35), iron, sides=5)
    shade = cylinder("Shade", .2, .14, (0, 0, -.72), iron, r2=.05, sides=14)
    join([cord, shade], "LampHolder")
    o = cylinder("LampBulb", .055, .13, (0, 0, -.83), glass, r2=.035, sides=10)

    # the old car, its front towards -y: it faces whoever comes
    paint = mat("WreckPaint", (.20, .19, .16), .75, .1)
    rust = mat("WreckRust", (.16, .07, .03), .95)
    dark = mat("WreckDark", (.012, .012, .014), .5)
    chrome = mat("WreckChrome", (.28, .27, .25), .5, .8)
    lamp = mat("WreckLamp", (.5, .46, .36), .2)

    def dented(name, outline, width, material, narrow, seed):
        """narrow: share of the width lost per metre above .95."""
        def bend(x, y, z):
            x *= 1 - narrow * max(0, z - .95) - .05 * max(0, abs(y) - 1.3) ** 2
            push = noise.noise_vector(Vector((x * 1.7 + seed, y * 1.7, z * 1.7))) * .05
            return (x + push.x, y + push.y, z + push.z * .7)
        return extrude(name, outline, -width / 2, width / 2, material, bend, steps=14, bevel=.02)
    body = dented("Body", [(-2.1, .35), (-2.13, .62), (-2.0, .86), (-1.6, .98), (-.85, 1.04), (-.4, 1.06), (.3, 1.06), (1.2, 1.04), (1.7, .98), (2.05, .82), (2.1, .55), (2.05, .33), (1.6, .28), (.9, .26), (0, .26), (-.9, .26), (-1.6, .28)], 1.62, paint, .05, 1)
    for p in body.data.polygons:
        if noise.noise(p.center * 1.9 + Vector((4, 0, 0))) > .12 or p.center.z < .36:
            if len(body.data.materials) < 2:
                body.data.materials.append(rust)
            p.material_index = 1
    cabin = dented("Cabin", [(-.82, 1.0), (-.42, 1.44), (.1, 1.52), (.75, 1.48), (1.3, 1.0)], 1.5, paint, .3, 7)
    parts = [body, cabin]
    # the openings: black, with one jagged piece of windscreen left
    for x0, x1, z0, z1 in ((-.6, -.03, 1.06, 1.4), (.03, .6, 1.06, 1.4)):
        parts.append(box("Screen", (x1 - x0, .03, .46), ((x0 + x1) / 2, -.66, 1.23), dark, 0, rot=(-.74, 0, 0)))
    for side in (-1, 1):
        for y in (-.18, .52):
            parts.append(box("Window", (.03, .56, .28), (side * .715, y, 1.24), dark, 0, rot=(0, -side * .24, 0)))
        for y in (-1.35, 1.35):
            parts.append(cylinder("Arch", .36, .1, (side * .78, y, .34), dark, rot=(0, math.pi / 2, 0), sides=20))
            flat = .05 if y < 0 else 0
            parts.append(cylinder("Tyre", .30, .17, (side * .75, y, .27 - flat), dark, rot=(side * .08, math.pi / 2, 0), sides=20, bevel=.03))
            parts.append(cylinder("Hub", .15, .18, (side * .76, y, .27 - flat), rust, rot=(0, math.pi / 2, 0), sides=12))
        parts.append(cylinder("Ring", .13, .08, (side * .56, -2.08, .7), chrome, rot=(math.pi / 2, 0, 0), sides=18, bevel=.01))
    for k in range(5):
        parts.append(box("Grille", (.66, .03, .022), (0, -2.12, .52 + .06 * k), chrome, 0, rot=(0, .03 * k, 0)))
    parts.append(box("Bumper", (1.6, .08, .12), (.05, -2.2, .36), chrome, .02, rot=(0, .07, .04)))
    parts.append(box("Bonnet", (1.2, 1.05, .03), (.02, -1.2, 1.2), rust, .01, rot=(-.3, .05, 0)))  # sprung open a little
    wreck = join(parts, "Wreck")
    lamps = join([cylinder("L", .1, .05, (s * .56, -2.12, .7), lamp, rot=(math.pi / 2, 0, 0), sides=16) for s in (-1, 1)], "WreckLamps")
    lamps.parent = wreck
    export("tunnel")


def bridge():
    """An old iron bridge in panels of 10 m: origin in the middle of the deck where the panel begins, going on towards +y."""
    clear()
    random.seed(5)
    LONG, SIDE, TOP = 10, 4.4, 3.7  # metres: a panel, the truss from the middle, its height
    iron = mat("BridgeIron", (.085, .06, .045), .8, .35)
    rust = mat("BridgeRust", (.20, .075, .03), .95)
    woods = [mat("BridgeWood" + str(k), colour, .9) for k, colour in enumerate(((.085, .065, .047), (.062, .049, .037), (.11, .086, .062)))]

    def settle(o):
        """The first beam's own place and turn must not stay with the whole."""
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)

    def beam(a, b, width, thick, material):
        return extrude_beam("Beam", Vector(a), Vector(b), width, thick, material)

    def plank(y, shift=0, tilt=0, turn=0, length=2 * SIDE - .1, x=0):
        return box("Plank", (length, .41, .07), (x, y, -.035 + shift), random.choice(woods), 0, rot=(tilt, 0, turn))

    def truss(parts, side):
        x = side * SIDE
        parts.append(beam((x, 0, .05), (x, LONG, .05), .2, .34, iron))
        parts.append(beam((x, 0, TOP), (x, LONG, TOP), .2, .26, iron))
        for y in (0, LONG / 2):
            parts.append(beam((x, y, 0), (x, y, TOP), .18, .18, iron if y else rust))
        for y0, y1 in ((0, LONG / 2), (LONG, LONG / 2)):
            parts.append(beam((x, y0, .1), (x, y1, TOP), .12, .07, rust if y0 else iron))
            parts.append(box("Plate", (.24, .5, .5), (x, y1, TOP - .12), rust, 0))
        for z in (.55, 1.0):
            parts.append(beam((x - side * .12, 0, z), (x - side * .12, LONG, z), .05, .05, rust))

    parts = []
    for side in (-1, 1):
        truss(parts, side)
    for k in range(22):
        parts.append(plank(.227 + k * LONG / 22, random.uniform(-.012, .008), random.uniform(-.02, .02), random.uniform(-.008, .008)))
    parts.append(beam((-SIDE, 0, -.28), (SIDE, 0, -.28), .25, .36, iron))
    parts.append(beam((-SIDE, 0, TOP), (SIDE, 0, TOP), .16, .16, iron))
    parts.append(beam((-SIDE, 0, TOP), (SIDE, LONG / 2, TOP), .08, .08, rust))
    parts.append(beam((SIDE, LONG / 2, TOP), (-SIDE, LONG, TOP), .08, .08, rust))
    settle(join(parts, "BridgePanel"))

    # where it came down: the last planks stick out, snapped; the irons are bent into the gorge
    parts = [beam((-SIDE, 0, -.28), (SIDE, 0, -.28), .25, .36, iron), beam((-SIDE, 0, TOP), (SIDE, .4, TOP - .5), .16, .16, rust)]
    for k in range(5):
        left, right = random.uniform(.2, 1) * SIDE, random.uniform(.1, .9) * SIDE
        if k == 0:
            left = right = SIDE
        parts.append(plank(.23 + k * .455, -.02 * k * k, -.05 * k, random.uniform(-.07, .07) * k, left + right, (right - left) / 2))
    for side in (-1, 1):
        for z, reach, drop, wide in ((.05, 3.4, 2.6, .2), (TOP, 2.6, 2.2, .18), (.55, 2.4, 1.1, .05), (1.0, 3.2, .7, .05)):
            last = Vector((side * SIDE, 0, z))
            for t in (.35, .7, 1):
                to = Vector((side * (SIDE + (.5 if side > 0 else -.35) * t * t), reach * t, z - drop * t ** 2.2))
                parts.append(beam(last, to, wide, wide, rust if wide < .1 or t == 1 else iron))
                last = to
        parts.append(beam((side * SIDE, 0, 0), (side * (SIDE + .1), -.1, TOP), .18, .18, rust))
    # planks that hang on by one nail
    for x, y, tilt, turn in ((-2.6, 2.0, -1.2, .5), (1.4, 2.5, -1.35, -.3), (3.3, 1.5, -.9, .9)):
        parts.append(box("Hanging", (.38, 2.2, .06), (x, y + .3, -1.05), random.choice(woods), 0, rot=(tilt, 0, turn)))
    settle(join(parts, "BridgeBroken"))
    export("bridge")


def town():
    """The left hill station: three shops, the hotel, the petrol station. Each one's front faces -y, its origin on the
    ground in the middle of the front. The game paints the signboards (townscape.js)."""
    clear()
    random.seed(11)
    walls = [mat("TownWall" + str(k), colour, .95) for k, colour in enumerate(((.21, .23, .20), (.27, .20, .15), (.17, .20, .25)))]
    stain = mat("TownStain", (.07, .07, .06), .95)
    wood = mat("TownWood", (.085, .05, .03), .85)
    tin = mat("TownTin", (.15, .07, .05), .7, .4)
    steel = mat("TownShutter", (.19, .20, .20), .55, .5)
    dark = mat("TownDark", (.008, .009, .011), .3)
    board = mat("TownBoard", (.12, .10, .07), .8)
    concrete = mat("TownConcrete", (.26, .25, .23), .9)
    red = mat("PumpRed", (.33, .025, .015), .5)
    cream = mat("PumpCream", (.40, .37, .29), .6)
    rubber = mat("PumpRubber", (.012, .012, .012), .6)

    def settle(o):
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        return o

    def window(parts, x, z, w, h, y=0, isBoarded=False):
        parts.append(box("Hole", (w, .06, h), (x, y - .01, z), dark, 0))
        for dx in (-w / 2, 0, w / 2):
            parts.append(box("Frame", (.07, .12, h + .1), (x + dx, y - .04, z), wood, 0))
        for dz in (-h / 2, h * .2, h / 2):
            parts.append(box("Frame", (w + .12, .12, .07), (x, y - .04, z + dz), wood, 0))
        parts.append(box("Sill", (w + .3, .26, .08), (x, y - .1, z - h / 2 - .07), concrete, 0))
        if isBoarded:
            for k in range(3):
                parts.append(box("Nailed", (w + .35, .04, .19), (x, y - .13, z - h * .3 + k * h * .3), wood, 0, rot=(0, random.uniform(-.16, .16), 0)))

    def roof(parts, width, z, deep, over=.7, rise=.9):
        """Tin sheets, falling towards the road, some of them slipped."""
        slope = math.atan2(rise, deep + over)
        long = math.hypot(rise, deep + over)
        n = round(width / .9)
        for k in range(n):
            x = -width / 2 + width * (k + .5) / n
            slip = random.choice((0, 0, 0, .12, .3))
            parts.append(box("Sheet", (width / n - .015, long, .035), (x, (deep - over) / 2 - slip, z + rise / 2 - slip * slope + random.uniform(0, .03)), tin, 0, rot=(slope, random.uniform(-.02, .02), 0)))
        parts.append(box("Fascia", (width, .06, .2), (0, -over + .04, z - .07), wood, 0))

    WIDE, DEEP = 6, 5
    for k in range(3):
        wall, parts = walls[k], []
        tall = (3.1, 5.9, 5.5)[k]
        open_w = (4.4, 4.2, 2.4)[k]  # the shutter's
        at = (0, 0, -1.4)[k]
        parts.append(box("Upper", (WIDE - .06, DEEP, tall - 2.6), (0, DEEP / 2, 2.6 + (tall - 2.6) / 2), wall, 0))
        left, right = at - open_w / 2, at + open_w / 2
        for a, b in ((-WIDE / 2 + .03, left), (right, WIDE / 2 - .03)):
            parts.append(box("Pier", (b - a, DEEP, 2.6), ((a + b) / 2, DEEP / 2, 1.3), wall, 0))
            parts.append(box("Damp", (b - a + .01, .03, .5 + random.random() * .4), ((a + b) / 2, -.005, .3), stain, 0))
        parts.append(box("Inside", (open_w, .1, 2.6), (at, .9, 1.3), dark, 0))
        parts.append(box("Step", (WIDE - .3, .9, .28), (0, -.4, .02), concrete, .02))
        parts.append(box("Box", (open_w + .3, .4, .38), (at, -.12, 2.62), steel, .02))
        parts.append(box("Board", (WIDE - .7, .1, .8), (0, -.36, 3.2 if k else 3.0), board, 0))
        if k == 1:  # rooms above, with a balcony
            for x in (-1.7, 1.7):
                window(parts, x, 4.75, 1.1, 1.3, isBoarded=x > 0)
            parts.append(box("Balcony", (WIDE - .3, 1, .12), (0, -.5, 3.78), wood, 0))
            for n in range(15):
                parts.append(box("Rail", (.05, .05, .8), (-2.75 + n * 5.5 / 14, -.95, 4.2), wood, 0, rot=(0, random.uniform(-.05, .05), 0)))
            parts.append(box("Rail", (5.7, .07, .07), (0, -.95, 4.6), wood, 0, rot=(0, .015, 0)))
        if k == 2:
            parts.append(box("Door", (1.1, .08, 2.1), (1.4, -.02, 1.05), wood, 0))
            window(parts, -1.4, 4.4, 1.5, 1.2)
            window(parts, 1.5, 4.4, 1.1, 1.2, isBoarded=True)
        roof(parts, WIDE + .1, tall, DEEP)
        if k == 0:  # an awning that has come down at one end
            parts.append(box("Awning", (WIDE - .4, 1.5, .04), (0, -.95, 2.45), tin, 0, rot=(.28, .1, 0)))
            parts.append(box("Stick", (.06, .06, 2.4), (-2.6, -1.6, 1.1), wood, 0, rot=(0, .12, 0)))
        settle(join(parts, f"Shop{k}"))
        slats = [box("Slat", (open_w - .06, .035, .115), (at, .03 + (.012 if n % 2 else 0), .07 + n * .122), steel, 0) for n in range(21)]
        slats.append(box("Bar", (open_w - .02, .08, .1), (at, .02, .04), stain, 0))
        settle(join(slats, f"Shutter{k}"))

    # the hotel: three floors of rooms, a porch, a tower at one end. The game lights the windows: it must know where they are
    parts = []
    wall, long = walls[1], 22
    parts.append(box("Block", (long, 9, 10.2), (0, 4.5, 5.1), wall, 0))
    for z in (.5, 3.5, 6.8, 10.1):
        parts.append(box("Ledge", (long + .3, .35, .2), (0, -.02, z), concrete, 0))
    for x in (-11, -3.7, 3.7, 11):
        parts.append(box("Pier", (.5, .3, 10.2), (x, -.05, 5.1), concrete, 0))
    for z in (5.1, 8.4):
        for n in range(6):
            window(parts, -9.2 + n * 3.68, z, 1.5, 1.9, isBoarded=(n, z) in ((1, 5.1), (4, 8.4)))
    for n in (0, 1, 4, 5):
        window(parts, -9.2 + n * 3.68, 1.95, 1.5, 1.7, isBoarded=n in (1, 5))
    parts.append(box("Doorway", (2.6, .1, 2.9), (0, -.03, 1.45), dark, 0))
    parts.append(box("Leaf", (1.2, .07, 2.8), (-1.45, -.55, 1.45), wood, 0, rot=(0, .05, 1.1)))  # one door hangs open
    for x in (-2.4, 2.4):
        parts.append(cylinder("Pillar", .17, 3.3, (x, -2.4, 1.65), concrete, sides=12))
    parts.append(box("Porch", (5.8, 3, .25), (0, -1.4, 3.35), concrete, .02))
    parts.append(box("Steps", (5.4, 1.6, .3), (0, -1.1, .05), concrete, .02))
    parts.append(box("Board", (9.4, .16, 1.25), (0, -.25, 11.1), board, 0))
    for x in (-4, 4):
        parts.append(box("Stay", (.1, .1, 1.4), (x, -.1, 10.8), wood, 0))
    for k in range(9):
        parts.append(box("Damp", (random.uniform(.3, 1), .02, random.uniform(1, 3.4)), (random.uniform(-10.5, 10.5), -.012, random.uniform(5, 9)), stain, 0))
    roof(parts, long + .6, 10.2, 9, .9, 2.4)
    parts.append(box("Tower", (3.8, 3.8, 13.4), (9.4, 1.6, 6.7), walls[0], 0))
    window(parts, 9.4, 11.9, 1.2, 1.7, y=-.32)
    tip = cylinder("Spire", 3, 3, (9.4, 1.6, 14.9), tin, rot=(0, 0, math.pi / 4), r2=.05, sides=4)
    parts.append(tip)
    settle(join(parts, "Hotel"))

    # the petrol station: the canopy over the cars' way, the island with two pumps, the little office behind
    parts = [box("Roof", (11, 7.4, .5), (0, 1.2, 4.6), cream, .03), box("Band", (11.04, 7.44, .2), (0, 1.2, 4.6), red, 0)]
    for x in (-3.6, 3.6):
        parts.append(box("Pillar", (.34, .34, 4.5), (x, 2.2, 2.25), cream, .02))
    parts.append(box("Island", (9, 1.3, .2), (0, 2.2, .06), concrete, .04))
    parts.append(box("Office", (6, 3.4, 3), (0, 6.4, 1.5), walls[2], 0))
    window(parts, -1.2, 1.6, 2, 1.2, y=4.68)
    parts.append(box("Door", (1, .08, 2.1), (1.8, 4.66, 1.05), wood, 0))
    parts.append(box("Tube", (2.2, .3, .08), (0, 1.2, 4.32), concrete, 0))
    for x in (-4.6, -4.05, 4.9):
        parts.append(cylinder("Drum", .29, .88, (x, 4.2 + random.uniform(-.2, .2), .44), tin if x < 4 else red, sides=16))
    settle(join(parts, "Station"))
    box("StationTube", (1.9, .07, .07), (0, 1.2, 4.25), mat("TubeLight", (.8, .95, 1), .3, 0, 1), 0)

    parts = [box("Case", (.78, .5, 1.5), (0, 0, .91), red, .04), box("Head", (.84, .54, .42), (0, 0, 1.82), cream, .05)]
    parts.append(box("Glass", (.58, .04, .3), (0, -.265, 1.36), dark, 0))
    parts.append(box("Plate", (.6, .03, .34), (0, -.255, .72), cream, 0))
    parts.append(box("Holster", (.12, .2, .3), (.43, -.05, 1.2), rubber, .01))
    parts.append(tube("Hose", [(.45, -.08, 1.6), (.62, -.2, 1.0), (.58, -.3, .42), (.5, -.3, .5), (.46, -.14, 1.1)], .022, rubber))
    settle(join(parts, "Pump"))

    # a handcart, left in the road with one wheel off: it lies on that axle. It runs along y
    parts = [box("Plank", (.2, 2, .04), (-.5 + .2 * k, random.uniform(-.05, .05), .82), wood, 0) for k in range(6)]
    for x in (-.58, .58):
        parts.append(box("Beam", (.08, 2.1, .1), (x, 0, .76), wood, 0))
        for y in (-.95, 0, .95):
            parts.append(box("Post", (.05, .05, .3), (x, y, .98), wood, 0))
        parts.append(box("Rail", (.04, 2, .05), (x, 0, 1.1), tin, 0))
    for x, y in ((-.64, -.62), (-.64, .62), (.64, .62)):
        parts.append(cylinder("Tyre", .33, .05, (x, y, .36), rubber, rot=(0, math.pi / 2, 0), sides=20))
        parts.append(cylinder("Hub", .25, .06, (x, y, .36), steel, rot=(0, math.pi / 2, 0), sides=10))
        parts.append(box("Leg", (.05, .05, .42), (x * .93, y, .56), steel, 0))
    for y in (-.62, .62):
        parts.append(box("Axle", (1.2, .05, .05), (0, y, .38), steel, 0))
    parts.append(box("Handle", (1.1, .05, .05), (0, 1.25, .95), tin, 0))
    for k in range(5):
        parts.append(box("Crate", (.42, .34, .26), (random.uniform(-.3, .3), random.uniform(-.7, .6), .98), random.choice((board, wood, tin)), .01, rot=(0, 0, random.uniform(-.6, .6))))
    cart = join(parts, "Cart")
    cart.rotation_euler = (-.1, .16, 0)
    cart.location.z = -.02
    settle(cart)
    export("town")


def keepsakes():
    """Naina's five things, each about its middle and larger than life: they must be known at a glance, from a moving car."""
    clear()
    silver = mat("silver", (.78, .8, .84), .28, .9)
    ring = [(math.cos(a) * .2, math.sin(a) * .2 * .86, math.sin(a * 2) * .012) for a in [i * math.tau / 48 for i in range(48)]]
    parts = [tube("chain", ring, .011, silver, cyclic=True), tube("chain2", [(x * .93, y * .93, z - .012) for x, y, z in ring], .007, silver, cyclic=True)]
    for x, y, z in ring[::3]:  # the little bells
        parts.append(sphere("bell", .019, (x * 1.03, y * 1.03, z - .04), silver, 2))
        parts.append(cylinder("hook", .004, .03, (x * 1.02, y * 1.02, z - .018), silver, sides=6))
    payal = join(parts, "Payal")
    payal.rotation_euler = (math.radians(58), 0, 0)  # tipped towards whoever comes
    cloth = mat("chunri", (.62, .02, .035), .75)
    gold = mat("gota", (.85, .55, .14), .35, .6)
    long, tall, across, up = 1.5, .62, 44, 16
    verts, faces = [], []
    for j in range(up + 1):
        for i in range(across + 1):
            u, v = i / across, j / up
            wave = math.sin(u * 9 + v * 1.4) * .09 * (.25 + u) + math.sin(u * 17 - v * 3) * .025 * u
            verts.append(((u - .5) * long, wave, (v - .5) * tall * (.42 + .58 * min(1, u * 1.8)) - .28 * u * u + .1 + .03 * math.sin(u * 11)))
    for j in range(up):
        for i in range(across):
            k = j * (across + 1) + i
            faces.append((k, k + 1, k + across + 2, k + across + 1))
    me = bpy.data.meshes.new("Chunri")
    me.from_pydata(verts, [], faces)
    chunri = link("Chunri", me, cloth)
    me.materials.append(gold)
    for n, p in enumerate(me.polygons):
        i, j = n % across, n // across
        p.material_index = int(j in (0, up - 1) or i >= across - 2 or (i % 6 == 3 and j % 4 == 2))
        p.use_smooth = True
    paper = mat("paper", (1, 1, 1), .85)
    for n, (name, wide, high) in enumerate((("Ticket", .5, .3), ("Chitthi", .4, .5), ("Photo", .4, .5))):
        bm = bmesh.new()
        layer = bm.loops.layers.uv.new("UVMap")
        grid = [[bm.verts.new(((i / 8 - .5) * wide, .05 * math.cos(i / 8 * math.pi) ** 2 * (.4 + j / 8) * wide, (j / 8 - .5) * high)) for i in range(9)] for j in range(9)]
        for j in range(8):
            for i in range(8):
                f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                f.smooth = True
                for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[layer].uv = ((n + a / 8) / 3, b / 8)  # each its third of keepsakes.webp
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        link(name, me, paper)
    export("keepsakes")


def home():
    """The driver's house in the hills. Its front faces -y, the origin is on the ground in the middle of the front wall.
    The door is a node of its own, about its hinge; the window panes have their own material: both change in the game."""
    clear()
    random.seed(5)
    stone = mat("HomeStone", (.24, .23, .21), .95)
    wall = mat("HomeWall", (.50, .46, .37), .95)
    band = mat("HomeBand", (.30, .10, .055), .95)
    slate = mat("HomeSlate", (.075, .085, .10), .7)
    wood = mat("HomeWood", (.12, .06, .03), .8)
    blue = mat("HomeBlue", (.05, .20, .30), .6)
    brass = mat("HomeBrass", (.6, .42, .16), .35, .9)
    clay = mat("HomeClay", (.34, .13, .06), .9)
    leaf = mat("HomeLeaf", (.05, .13, .03), .8)
    flower = mat("HomeFlower", (.75, .27, .02), .7)
    pane = mat("HomePane", (1, .62, .25), .5)
    W, D, H, FLOOR, PORCH = 8.4, 4.8, 2.75, .38, 1.9
    parts = [box("Plinth", (W + .5, D + PORCH + .3, FLOOR + .3), (0, (D - PORCH) / 2, FLOOR / 2 - .15), stone, .03)]
    parts.append(box("Walls", (W, D, H), (0, D / 2, FLOOR + H / 2), wall, .01))
    parts.append(box("Band", (W + .03, D + .03, .85), (0, D / 2, FLOOR + .425), band, .01))
    for k, wide in enumerate((1.9, 1.5)):  # up to the porch
        parts.append(box("Step", (wide, .34, .2), (0, -PORCH - .18 - .3 * k, FLOOR - .16 - .16 * k), stone, .02))
    # the doorway and two windows
    parts.append(box("Doorway", (1.14, .05, 2.08), (0, -.005, FLOOR + 1.04), mat("HomeDark", (.012, .01, .008), .9), 0))
    for x in (-.62, .62):
        parts.append(box("Jamb", (.12, .16, 2.2), (x, -.03, FLOOR + 1.1), blue, .01))
    parts.append(box("Lintel", (1.5, .2, .14), (0, -.04, FLOOR + 2.2), blue, .01))
    for x in (-2.5, 2.5):
        parts.append(box("Pane", (1.2, .05, 1.1), (x, -.01, FLOOR + 1.5), pane, 0))
        for dx in (-.64, 0, .64):
            parts.append(box("Frame", (.08, .13, 1.26), (x + dx, -.03, FLOOR + 1.5), blue, .006))
        for dz in (-.6, .1, .6):
            parts.append(box("Frame", (1.36, .13, .08), (x, -.03, FLOOR + 1.5 + dz), blue, .006))
        parts.append(box("Sill", (1.5, .26, .07), (x, -.1, FLOOR + .86), stone, .01))
        for side in (-1, 1):  # the shutters stand open
            parts.append(box("Shutter", (.5, .04, 1.2), (x + side * .93, -.07, FLOOR + 1.5), blue, .006, rot=(0, 0, side * .12)))
    # the gable roof comes down over the porch in front
    ridge_y, ridge_z = D / 2, FLOOR + H + 1.75
    for front in (-1, 1):
        reach = D / 2 + (PORCH + .35 if front < 0 else .45)
        fall = 1.75 + (.22 * (PORCH + .35) if front < 0 else .25)
        angle, long = math.atan2(fall, reach), math.hypot(fall, reach)
        rows, across = (9 if front < 0 else 7), 15
        for j in range(rows):
            d = long * (j + .5) / rows
            for i in range(across):
                x = (i - (across - 1) / 2) * (W + 1) / across + (.14 if j % 2 else -.14)
                parts.append(box("Slate", ((W + 1) / across - .02, long / rows + .09, .035), (x, ridge_y + front * d * math.cos(angle), ridge_z - d * math.sin(angle) + random.uniform(0, .025)), slate, 0, rot=(-front * angle + front * .03, 0, random.uniform(-.03, .03))))
    parts.append(box("Ridge", (W + 1.1, .3, .12), (0, ridge_y, ridge_z + .03), slate, .02))
    me = bpy.data.meshes.new("Gable")  # the wall up to the ridge, at both ends
    verts = [(s * W / 2, y, z) for s in (-1, 1) for y, z in ((0, FLOOR + H), (D, FLOOR + H), (D / 2, ridge_z - .08))]
    me.from_pydata(verts, [], [(0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4)])
    parts.append(link("Gable", me, wall))
    # the porch: posts, beam, a rail on both sides of the steps
    for x in (-4.1, -1.45, 1.45, 4.1):
        parts.append(box("Post", (.15, .15, H - .32), (x, -PORCH + .2, FLOOR + (H - .32) / 2), wood, .02))
        parts.append(box("Capital", (.5, .17, .13), (x, -PORCH + .2, FLOOR + H - .38), wood, .03))
    parts.append(box("Beam", (W + .3, .18, .17), (0, -PORCH + .2, FLOOR + H - .24), wood, .02))
    for s in (-1, 1):
        for z in (.35, .78):
            parts.append(box("Rail", (2.6, .06, .07), (s * 2.78, -PORCH + .2, FLOOR + z), blue, .01))
        for k in range(9):
            parts.append(box("Bar", (.045, .045, .45), (s * (1.65 + k * .28), -PORCH + .2, FLOOR + .56), blue, 0))
    # marigolds over the door, a brass lamp beside it
    for x in (-.5, -.25, 0, .25, .5):
        for k in range(2 + int(4 * abs(x))):
            parts.append(finish(sphere("Marigold", .045, (x, -.17, FLOOR + 2.1 - k * .085), flower, 1)))
    parts.append(cylinder("Pot", .13, .2, (.95, -.5, FLOOR + .1), brass, r2=.09, sides=16))
    parts.append(cylinder("PotNeck", .06, .08, (.95, -.5, FLOOR + .23), brass, r2=.1, sides=16))
    # firewood under the left window, the tulsi in the yard, a low wall to the road with a gap for the path
    for j in range(5):
        for i in range(9 - j % 2):
            parts.append(cylinder("Log", .07, .55, (-3.5 + i * .145 + (j % 2) * .07, -.32, FLOOR + .08 + j * .125), wood, (math.radians(90), 0, random.uniform(-.05, .05)), sides=7))
    parts.append(box("TulsiBase", (.8, .8, .25), (2.7, -3.9, .12), stone, .03))
    parts.append(box("TulsiStand", (.5, .5, .75), (2.7, -3.9, .6), band, .03))
    parts.append(box("TulsiTop", (.62, .62, .1), (2.7, -3.9, 1.0), wall, .02))
    for k in range(26):
        a, r = k * 2.4, .05 + .009 * k
        parts.append(box("Leaf", (.13, .1, .02), (2.7 + r * math.cos(a), -3.9 + r * math.sin(a), 1.12 + .016 * k * (1 if k % 3 else .5)), leaf, 0, rot=(random.uniform(-.8, .8), random.uniform(-.8, .8), a)))
    for s in (-1, 1):
        x = 1.3
        while x < 7.4:
            wide = random.uniform(.45, .8)
            for z, tall in ((.14, .36), (.46, .3)):
                parts.append(box("WallStone", (wide, .42, tall), (s * (x + wide / 2), -5.7 + random.uniform(-.04, .04), z + random.uniform(0, .03)), stone, .05, rot=(0, random.uniform(-.04, .04), random.uniform(-.06, .06))))
            x += wide + .02
    for k in range(5):  # flat stones, from the gap to the steps
        parts.append(box("PathStone", (random.uniform(.8, 1.1), .6, .08), (random.uniform(-.1, .1), -5.6 + k * .72, .02), stone, .03, rot=(0, 0, random.uniform(-.2, .2))))
    house = join(parts, "Home")
    house.data.transform(house.matrix_world)
    house.matrix_world = Matrix.Identity(4)

    planks = [box("Plank", (.255, .05, 2.02), (.14 + k * .262, 0, 1.01), blue, .006) for k in range(4)]
    for z in (.4, 1.6):
        planks.append(box("Ledge", (.98, .04, .12), (.53, -.035, z), wood, .006))
    planks.append(tube("Ring", [(.9 + .05 * math.cos(a), -.06, 1.02 + .05 * math.sin(a)) for a in [i * math.tau / 16 for i in range(16)]], .008, brass, cyclic=True))
    door = join(planks, "Door")
    door.data.transform(door.matrix_world)
    door.matrix_world = Matrix.Translation((-.535, -.05, FLOOR))
    export("home")


# one of them by name (blender -b --python props.py -- cockpit), or all
chosen = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
for make in (cockpit, deodars, rocks, roadside, fallen, tunnel, bridge, town, keepsakes, home):
    if not chosen or make.__name__ in chosen:
        make()
